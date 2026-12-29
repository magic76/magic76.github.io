import {useEffect,useMemo,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type PointerEvent as ReactPointerEvent} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {localizedVocabulary,hasLocalizedGloss} from "./vocabularyContent";
import {vocabularyCatalog,type VocabularyWord} from "./vocabularyCatalog";
import {nativeVocabularyChoicesReady,reviewVocabularyPool,type VocabularyReviewMode} from "./vocabularyQueue";
import {placementState,recordPlacement} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab,todayVocabulary} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {type LearningLanguageCode} from "./learningLanguages";
import {teacherText} from "./teacherLocale";
import {SaveStudyItem} from "./LearningStudyNav";
import {speakLearningText} from "./learningSpeech";
import "./swipeVocabulary.css";

const ROUND_SIZE=10;
type Props={language:LearningLanguageCode;reviewMode?:VocabularyReviewMode};
function shuffle<T,>(source:T[]){const items=[...source];for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items}
function makeRound(native:ReturnType<typeof useTeacherStore.getState>["nativeLanguage"],language:LearningLanguageCode,reviewMode?:VocabularyReviewMode){
 if(reviewMode)return reviewVocabularyPool(reviewMode,native,language);
 const translated=localizedVocabulary(native,language).filter(word=>hasLocalizedGloss(native,word[0],language));
 const pool=nativeVocabularyChoicesReady(native,language)?translated:vocabularyCatalog(language);
 const score=placementState(language).score;
 const shuffled=shuffle(pool).sort((a,b)=>Math.abs(a[5]-score)-Math.abs(b[5]-score));
 return shuffled.slice(0,Math.min(ROUND_SIZE,shuffled.length));
}

/** Short, self-rated vocabulary card round. Swipe direction is never an AI assessment. */
export function SwipeVocabularyChallenge({language,reviewMode}:Props){
 const {i18n,t}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const labels=zh?{title:"單字練習",intro:"想起意思就向右滑；還不熟就向左滑。",know:"知道",again:"還不熟",hint:"直接滑卡片，不用先翻開",round:"本輪",done:"完成這輪",known:"已熟悉",missed:"待複習",retry:"再挑戰待複習單字",restart:"再練一輪",empty:"目前沒有足夠的單字可以開始。",meaning:"意思",listen:"播放發音",example:"例句",progress:"題目進度",result:"這輪完成！",today:"今日進度",listenSlow:"慢速發音"}:ja?{title:"単語練習",intro:"意味を思い出したら右へ。まだなら左へ。",know:"わかる",again:"まだ",hint:"カードをそのままスワイプ",round:"今回",done:"今回の学習が完了",known:"覚えた単語",missed:"復習する単語",retry:"復習する単語に再挑戦",restart:"もう一度",empty:"開始できる単語がありません。",meaning:"意味",listen:"発音を聞く",example:"例文",progress:"進捗",result:"今回の練習が完了！",today:"今日の進捗",listenSlow:"ゆっくり聞く"}:{title:"Vocabulary practice",intro:"Swipe right when you know it. Swipe left when it needs more practice.",know:"I know it",again:"Not yet",hint:"Swipe the card anytime",round:"Round",done:"Round complete",known:"Known",missed:"To review",retry:"Retry words to review",restart:"Play another round",empty:"There are not enough words to start.",meaning:"Meaning",listen:"Listen",example:"Example",progress:"Progress",result:"Round complete!",today:"Today",listenSlow:"Play slowly"};
 const native=useTeacherStore(s=>s.nativeLanguage);
 const initial=useMemo(()=>makeRound(native,language,reviewMode),[native,language,reviewMode]);
 const [cards,setCards]=useState(initial),[index,setIndex]=useState(0),[flipped,setFlipped]=useState(false),[known,setKnown]=useState(0),[streak,setStreak]=useState(0),[missed,setMissed]=useState<VocabularyWord[]>([]),[phase,setPhase]=useState<"playing"|"done">(initial.length?"playing":"done"),[notice,setNotice]=useState("");
 const [drag,setDrag]=useState({x:0,y:0,rotation:0});
 const [speechError,setSpeechError]=useState("");
 const [dailyCount,setDailyCount]=useState(()=>todayVocabulary(language));
 const cardRef=useRef<HTMLDivElement>(null),soundRef=useRef<HTMLAudioElement>(null),startRef=useRef({x:0,y:0}),pointerRef=useRef<number|null>(null),timerRef=useRef<ReturnType<typeof setTimeout>|null>(null),ratedRef=useRef(false),didSwipeRef=useRef(false);
 const word=cards[index];
 useEffect(()=>()=>{if(timerRef.current!==null)clearTimeout(timerRef.current);cardRef.current?.getAnimations().forEach(animation=>animation.cancel())},[]);
 function pronounce(slow=false){if(!word)return;setSpeechError("");void speakLearningText(word[0],language,{speed:slow?"slow":"normal"}).catch(error=>{console.warn("[learning-speech]",error);setSpeechError(t("vocabulary.speechFailed"))})}
 function advance(){
  if(index+1>=cards.length){setPhase("done");return}
  setIndex(value=>value+1);setFlipped(false);setDrag({x:0,y:0,rotation:0});ratedRef.current=false;
 }
 function rate(isKnown:boolean){
  if(!word||ratedRef.current||phase!=="playing")return;
  ratedRef.current=true;trackUsageEvent("vocabulary_practice");setDailyCount(incrementTodayVocabulary(language));recordPlacement(word,isKnown,language);recordVocab(word[0],isKnown,language);
  if(isKnown){setKnown(value=>value+1);setStreak(value=>value+1)}else{setStreak(0);setMissed(value=>value.some(item=>item[0]===word[0])?value:[...value,word])}
  setNotice(isKnown?teacherText(native,"right"):`${teacherText(native,"wrong")} · ${word[1]}`);
  const audio=soundRef.current;if(audio){audio.currentTime=0;void audio.play().catch(()=>{})}
  const direction=isKnown?1:-1;
  setFlipped(!isKnown);
  const card=cardRef.current;
  const radius=Math.max(190,(card?.getBoundingClientRect().width||360)*.56);
  const frames=Array.from({length:9},(_,step)=>{
   const progress=step/8,angle=Math.PI*progress;
   return {transform:`translate(${drag.x+direction*radius*(1-Math.cos(angle))}px,${drag.y-radius*Math.sin(angle)}px) rotate(${drag.rotation+direction*46*Math.sin(angle)}deg)`,opacity:progress<.58?1:Math.max(0,1-(progress-.58)/.42),offset:progress};
  });
  const animation=card?.animate(frames,{duration:560,easing:"linear",fill:"forwards"});
  if(animation){
   void animation.finished.then(()=>{animation.cancel();setNotice("");advance()}).catch(()=>{});
  }else{
   timerRef.current=setTimeout(()=>{setNotice("");advance()},560);
  }
 }
 function onPointerDown(event:ReactPointerEvent<HTMLDivElement>){if(phase!=="playing"||ratedRef.current||event.target instanceof Element&&event.target.closest(".crew-vocab-swipe-card-top button,.crew-vocab-swipe-save button"))return;pointerRef.current=event.pointerId;startRef.current={x:event.clientX,y:event.clientY};event.currentTarget.setPointerCapture(event.pointerId)}
 function onPointerMove(event:ReactPointerEvent<HTMLDivElement>){if(pointerRef.current!==event.pointerId||ratedRef.current)return;const x=event.clientX-startRef.current.x,y=event.clientY-startRef.current.y;setDrag({x,y:y-Math.min(48,Math.abs(x)*.18),rotation:x*.045})}
 function onPointerUp(event:ReactPointerEvent<HTMLDivElement>){if(pointerRef.current!==event.pointerId)return;pointerRef.current=null;const x=event.clientX-startRef.current.x,y=event.clientY-startRef.current.y;if(Math.abs(x)>66&&Math.abs(x)>Math.abs(y)*1.15){didSwipeRef.current=true;rate(x>0);setTimeout(()=>{didSwipeRef.current=false},0)}else setDrag({x:0,y:0,rotation:0})}
 function onKeyDown(event:ReactKeyboardEvent<HTMLDivElement>){if(event.key==="ArrowRight"){event.preventDefault();rate(true)}else if(event.key==="ArrowLeft"){event.preventDefault();rate(false)}}
 function retryMissed(){if(!missed.length)return;setCards(shuffle(missed));setIndex(0);setMissed([]);setKnown(0);setStreak(0);setFlipped(false);setNotice("");setPhase("playing");ratedRef.current=false}
 function restart(){const next=makeRound(native,language,reviewMode);setCards(next);setIndex(0);setKnown(0);setMissed([]);setStreak(0);setFlipped(false);setNotice("");ratedRef.current=false;setPhase(next.length?"playing":"done")}
 return <section className="crew-vocab-swipe" aria-label={labels.title}>
  <audio ref={soundRef} preload="auto" src="/audio/koolo-vocab-swipe.ogg" aria-hidden="true"/>
  {phase==="done"?<div className="crew-vocab-swipe-result" role="status"><span className="crew-vocab-swipe-confetti" aria-hidden="true">✦</span><h2>{cards.length?labels.result:labels.empty}</h2>{cards.length>0&&<><p>{labels.known} {known}　·　{labels.missed} {missed.length}</p>{missed.length>0&&<button type="button" className="btn primary crew-vocab-swipe-cta" onClick={retryMissed}>{labels.retry} →</button>}<button type="button" className="btn secondary crew-vocab-swipe-cta" onClick={restart}>{labels.restart}</button></>}</div>:<>
   <header className="crew-vocab-swipe-header"><div><p className="crew-vocab-swipe-kicker">{labels.round} · {index+1} / {cards.length}</p><h2>{labels.title}</h2></div><span className="crew-vocab-swipe-streak">{labels.today} {dailyCount}/20 · ✨ {streak}</span></header>
   <div className="crew-vocab-swipe-progress" role="progressbar" aria-label={labels.progress} aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={index+1}><span style={{width:`${(index+1)/cards.length*100}%`}}/></div>
   <p className="crew-vocab-swipe-intro">{labels.intro}</p>
   <div className="crew-vocab-swipe-directions" aria-hidden="true"><span>← {labels.again}</span><small>{labels.hint}</small><span>{labels.know} →</span></div>
   <div className="crew-vocab-swipe-card" key={word[0]} ref={cardRef} role="group" tabIndex={0} aria-label={`${word[0]}. ${labels.hint}. ← ${labels.again}. → ${labels.know}`} onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} style={{transform:`translate(${drag.x}px,${drag.y}px) rotate(${drag.rotation}deg)`}}>
    <div className={`crew-vocab-swipe-mark crew-vocab-swipe-mark-left ${drag.x< -14?"is-visible":""}`}>{labels.again} ←</div><div className={`crew-vocab-swipe-mark crew-vocab-swipe-mark-right ${drag.x>14?"is-visible":""}`}>{labels.know} →</div>
    <div className="crew-vocab-swipe-card-top"><span>{index+1} / {cards.length}</span><button type="button" onClick={()=>pronounce()} aria-label={labels.listen}>🔊</button><button type="button" className="crew-vocab-swipe-slow" onClick={()=>pronounce(true)} aria-label={labels.listenSlow}>1×</button></div>
    <button type="button" className={`crew-vocab-swipe-face ${flipped?"is-flipped":""}`} onClick={()=>{if(didSwipeRef.current)return;setFlipped(value=>!value)}} aria-pressed={flipped} aria-label={flipped?`${word[1]}. Tap to hide meaning`:`${word[0]}. Tap to show meaning`}>
     {!flipped?<><span className="crew-vocab-swipe-word">{word[0]}</span><span className="crew-vocab-swipe-prompt">{zh?"想想這個字的意思":"Recall the meaning"}</span></>:<><span className="crew-vocab-swipe-label">{labels.meaning}</span><span className="crew-vocab-swipe-meaning">{word[1]}</span>{word[2]&&<span className="crew-vocab-swipe-example"><small>{labels.example}</small>{word[2]}</span>}</>}
    </button>
    {flipped&&<div className="crew-vocab-swipe-save"><SaveStudyItem key={word[0]} text={word[0]} translation={word[1]} language={language} category="vocab"/>{word[2]&&<SaveStudyItem key={word[0]+"-example"} text={word[2]} notes={t("vocabulary.fromWord",{word:word[0]})} language={language} category="phrase" label={t("vocabulary.saveExample")}/>}</div>}
    {notice&&<div className="crew-vocab-swipe-notice" role="status">{notice}</div>}
    {speechError&&<p className="crew-vocab-swipe-error" role="alert">{speechError}</p>}
   </div>
  </>}
 </section>;
}
