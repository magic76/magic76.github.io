import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {localizedVocabulary,hasLocalizedGloss} from "./vocabularyContent";
import {vocabularyCatalog} from "./vocabularyCatalog";
import {placementState} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {SPEED_SECONDS,startSpeedRound,speedQuestion,scoreSpeedAnswer,speedSecondsLeft,type SpeedRound,type SpeedQuestion} from "./speedVocabulary";
import "./speedVocabulary.css";

const copy={
 zh:["極速單字","60 秒內答出最多單字。答錯先看正解，稍後再考一次。","開始挑戰","答對","連對","下一題","時間到","答題數","本輪錯過的單字","再玩一次","英文單字","選出正確意思","正確答案","題庫不足","完成挑戰","最高連對"],
 ja:["英単語スピード挑戦","60秒でできるだけ多く回答。間違えた単語は後でもう一度出題。","スタート","正解","連続正解","次へ","時間終了","回答数","間違えた単語","もう一度","英単語","意味を選ぶ","正解","問題が不足しています","終了","最高連続正解"],
 en:["Speed Vocabulary","Answer as many words as you can in 60 seconds. Review mistakes, then retry them later.","Start challenge","Correct","Streak","Next word","Time is up","Answers","Words you missed","Play again","English vocabulary","Choose the meaning","Correct answer","Not enough words","Challenge complete","Best streak"]
};
export function speedVocabularyTitle(locale:string){return (locale.startsWith("zh")?copy.zh:locale.startsWith("ja")?copy.ja:copy.en)[0];}
export function SpeedVocabularyChallenge(){
 const {i18n,t}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",labels=locale.startsWith("zh")?copy.zh:locale.startsWith("ja")?copy.ja:copy.en;
 const native=useTeacherStore(s=>s.nativeLanguage);
 const [phase,setPhase]=useState<"ready"|"playing"|"done">("ready");
 const [round,setRound]=useState<SpeedRound|null>(null),[question,setQuestion]=useState<SpeedQuestion>();
 const [seconds,setSeconds]=useState(SPEED_SECONDS),[wrong,setWrong]=useState("");
 const [questionStep,setQuestionStep]=useState(0);
 const [notice,setNotice]=useState(false);
 const deadline=useRef(0),lock=useRef(false),pool=useRef<ReturnType<typeof vocabularyCatalog>>([]);
 const active=useRef(false),currentQuestion=useRef<SpeedQuestion|undefined>(undefined);
 function finish(){active.current=false;lock.current=true;setPhase("done")}
 useEffect(()=>{
  if(phase!=="playing")return;
  const tick=()=>{const remaining=speedSecondsLeft(deadline.current,Date.now());setSeconds(remaining);if(remaining===0){active.current=false;lock.current=true;setPhase("done")}};
  const id=window.setInterval(tick,100);tick();
  return()=>window.clearInterval(id);
 },[phase]);
 function start(){
  const localized=localizedVocabulary(native,"en").filter(w=>hasLocalizedGloss(native,w[0],"en"));
  const enough=new Set(localized.map(w=>w[1].trim())).size>=4;
  pool.current=enough?localized:vocabularyCatalog("en");
  setNotice(!enough&&native!=="zh-TW");
  const next=startSpeedRound(pool.current,placementState("en").score);
  const first=speedQuestion(next,pool.current);
  setRound(next);currentQuestion.current=first;setQuestion(first);setQuestionStep(0);setWrong("");setSeconds(SPEED_SECONDS);
  if(!first){setPhase("ready");return}
  deadline.current=Date.now()+SPEED_SECONDS*1000;lock.current=false;active.current=true;setPhase("playing");
 }
 function advance(next:SpeedRound){
  if(!active.current||Date.now()>=deadline.current){finish();return}
  const item=speedQuestion(next,pool.current);
  if(!item){finish();return}
  currentQuestion.current=item;setQuestion(item);setQuestionStep(step=>step+1);setWrong("");lock.current=false;
 }
 function answer(choice:string){
  if(!active.current||lock.current||!round||!question||currentQuestion.current!==question)return;
  if(Date.now()>=deadline.current){finish();return}
  lock.current=true;
  const correct=choice===question.word[1].trim(),next=scoreSpeedAnswer(round,choice);
  trackUsageEvent("vocabulary_practice");incrementTodayVocabulary("en");recordVocab(question.word[0],correct,"en");
  setRound(next);
  if(correct)advance(next);else setWrong(choice);
 }
 return <section className="crew-learning-quiz crew-speed-vocabulary" aria-label={labels[0]}>
  <h1>{labels[0]}</h1>
  {phase==="ready"?<><p>{labels[1]}</p><button type="button" className="btn primary" onClick={start}>{labels[2]}</button>{round&&!question&&<p role="alert">{labels[13]}</p>}</>:null}
  {phase==="playing"&&round&&question?<><div className="crew-speed-stats"><strong role="timer" aria-live="off">{seconds}s</strong><span>{labels[3]} {round.correct}</span><span>{labels[4]} {round.streak}</span></div>
   <div className="progress-track" role="progressbar" aria-label={labels[0]} aria-valuemin={0} aria-valuemax={SPEED_SECONDS} aria-valuenow={seconds}><div className="progress-fill" style={{width:seconds/SPEED_SECONDS*100+"%"}}/></div>
   <div className="crew-speed-question" key={questionStep}>
   <p>{labels[11]}</p><h2 className="quiz-word">{question.word[0]}</h2>
   {notice&&<p role="status">{t("vocabulary.fallbackNotice")}</p>}
   <div className="quiz-list" role="group" aria-label={labels[11]} key={question.word[0]}>{question.options.map(choice=><button type="button" key={choice} className={"quiz-choice "+(wrong?(choice===question.word[1].trim()?"correct":choice===wrong?"wrong":""):"")} disabled={Boolean(wrong)} onClick={()=>answer(choice)}>{choice}</button>)}</div>
   {wrong&&<div role="status" className="crew-learning-answer-feedback"><strong>{labels[12]}: {question.word[1]}</strong>{question.word[2]&&<p>{question.word[2]}</p>}<button type="button" className="btn primary" onClick={()=>advance(round)}>{labels[5]}</button></div>}
   </div>
  </>:null}
  {phase==="done"&&round?<div className="crew-learning-complete"><h2>{seconds===0?labels[6]:labels[14]}</h2><p>{labels[3]} {round.correct} / {labels[7]} {round.answered} · {labels[15]} {round.bestStreak}</p>
   {round.missed.length>0&&<><h3>{labels[8]}</h3><ul className="crew-speed-missed">{round.missed.map(w=><li key={w[0]}><strong>{w[0]}</strong> · {w[1]}</li>)}</ul></>}
   <button type="button" className="btn primary" onClick={start}>{labels[9]}</button>
  </div>:null}
 </section>;
}
