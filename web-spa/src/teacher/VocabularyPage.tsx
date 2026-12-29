import {learningLanguageCode} from "./learningLanguages";
import {ContextVocabularyChallenge} from "./ContextVocabularyChallenge";
import {SwipeVocabularyChallenge} from "./SwipeVocabularyChallenge";
import {SpeedVocabularyChallenge,speedVocabularyTitle} from "./SpeedVocabularyChallenge";
import {Arrow} from "../components/Arrow";
import {useEffect,useMemo,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link,useSearchParams} from "react-router-dom";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {vocabularyTopicGroup} from "./vocabularyTopics";
import {useTeacherStore} from "../store/teacherStore";
import {teacherText} from "./teacherLocale";
import {localizedVocabulary} from "./vocabularyContent";
import {type VocabularyWord} from "./vocabularyCatalog";
import {chooseVocabulary,vocabularyChoices,nativeVocabularyChoicesReady,chooseReviewVocabulary,reviewVocabularyPool,type VocabularyReviewMode} from "./vocabularyQueue";
import {placementState,placementLabel,recordPlacement} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab,todayVocabulary,vocabStats} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {speakLearningText} from "./learningSpeech";
import {LearningStudyNav,SaveStudyItem} from "./LearningStudyNav";
import "./learningFlow.css";

const DAILY_GOAL=20;


export function VocabularyPage(){
 const target=useTeacherStore(s=>s.targetLanguage),language=learningLanguageCode(target)||"en";
 const {i18n}=useTranslation("teacher"),contextLocale=i18n.resolvedLanguage||"en";
 const [params]=useSearchParams(),value=params.get("review"),reviewMode=value==="due"||value==="weak"?value:undefined;
 if(language==="en"&&params.get("mode")==="speed")return <div className="crew-learning-focus"><LearningStudyNav active="vocabulary"/><Link className="btn secondary small" to="/teacher/vocabulary">← Vocabulary</Link><SpeedVocabularyChallenge/></div>;
 if(language==="en"&&params.get("mode")==="context")return <div className="crew-learning-focus"><LearningStudyNav active="vocabulary"/><Link className="btn secondary small" to="/teacher/vocabulary">← Vocabulary</Link><ContextVocabularyChallenge locale={contextLocale}/></div>;
 if(params.get("mode")==="choice")return <VocabularySession key={language+":"+(reviewMode||"normal")} language={language} reviewMode={reviewMode}/>;
 return <SwipeVocabularyChallenge key={language+":"+(reviewMode||"normal")} language={language} reviewMode={reviewMode}>
  <SwipeMenu language={language} reviewMode={reviewMode}/>
 </SwipeVocabularyChallenge>;
}

function SwipeMenu({language,reviewMode}:{language:NonNullable<ReturnType<typeof learningLanguageCode>>;reviewMode?:VocabularyReviewMode}){
 const native=useTeacherStore(s=>s.nativeLanguage);
 const {i18n}=useTranslation("teacher");
 const zh=(i18n.resolvedLanguage||"en").startsWith("zh"),ja=(i18n.resolvedLanguage||"en").startsWith("ja");
 const dueCount=reviewVocabularyPool("due",native,language).length,weakCount=reviewVocabularyPool("weak",native,language).length;
 return <div className="crew-learning-focus vocab-practice">
  <LearningStudyNav active="vocabulary"/>
  <div className="crew-vocab-main-modes" aria-label={zh?"單字練習模式":ja?"単語練習モード":"Vocabulary practice modes"}>
   <Link className="btn secondary small" to="/teacher/vocabulary?mode=choice">{zh?"選擇題練習":ja?"選択問題":"Multiple choice"}</Link>
   {language==="en"&&<><Link className="btn secondary small" to="/teacher/vocabulary?mode=speed">{speedVocabularyTitle(i18n.resolvedLanguage||"en")}</Link><Link className="btn secondary small" to="/teacher/vocabulary?mode=context">{zh?"情境單字挑戰":ja?"文脈で英単語":"Vocabulary in context"}</Link></>}
  </div>
  <nav className="vocab-modes" aria-label={zh?"單字複習模式":ja?"単語の復習モード":"Vocabulary review mode"}>
   <Link to="/teacher/vocabulary" aria-current={!reviewMode?"page":undefined}>{zh?"一般練習":ja?"通常練習":"Practice"}</Link>
   <Link to="/teacher/vocabulary?review=due" aria-current={reviewMode==="due"?"page":undefined}>{zh?"到期複習":ja?"復習対象":"Due"} <span>{dueCount}</span></Link>
   <Link to="/teacher/vocabulary?review=weak" aria-current={reviewMode==="weak"?"page":undefined}>{zh?"易錯單字":ja?"苦手な単語":"Weak words"} <span>{weakCount}</span></Link>
  </nav>
  {language==="en"&&<section className="section"><h2>{zh?"單字與片語延伸":ja?"単語・表現の追加練習":"More words and phrases"}</h2><div className="actions"><Link className="btn secondary small" to="/teacher/phrasebook">{zh?"實用片語":ja?"実用表現":"Useful phrases"}</Link><Link className="btn secondary small" to="/teacher/confusing-words/">{zh?"易混淆單字":ja?"間違えやすい英単語":"Confusing words"}</Link><Link className="btn secondary small" to="/teacher/english-tools?group=collocations">{zh?"搭配詞與句型":ja?"コロケーション":"Collocations"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=vocabulary">{zh?"職場單字":ja?"職場の単語":"Workplace vocabulary"}</Link></div></section>}
  </div>;
}
function VocabularySession({language,reviewMode}:{language:NonNullable<ReturnType<typeof learningLanguageCode>>;reviewMode?:VocabularyReviewMode}){
 const {t,i18n}=useTranslation("teacher");
 const zh=(i18n.resolvedLanguage||"en").startsWith("zh"),ja=(i18n.resolvedLanguage||"en").startsWith("ja");
 const {t:tToday}=useTranslation("lesson");
 const stringsReady=useRouteNamespace("lesson");
 const native=useTeacherStore(s=>s.nativeLanguage);
 const[speechError,setSpeechError]=useState("");
 const reviewed=useRef(new Set<string>());
 const[initialReview]=useState(()=>reviewMode?chooseReviewVocabulary(reviewMode,native,language):undefined);
 const[reviewEmpty,setReviewEmpty]=useState(Boolean(reviewMode&&!initialReview));
 const answerLockRef=useRef(false); // Synchronous guard against rapid double taps before React re-renders.
 const autoNextTimeoutRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const[score,setScore]=useState(()=>placementState(language).score);
 const[done,setDone]=useState(()=>todayVocabulary(language));
 const[streak,setStreak]=useState(0);
 const[word,setWord]=useState<VocabularyWord>(()=>initialReview||chooseVocabulary(placementState(language).score,undefined,0,native,language));
 const[revealed,setRevealed]=useState(false);
 const[picked,setPicked]=useState("");
 const[feedback,setFeedback]=useState(()=>teacherText(native,"vocabQuestion"));
 const[showCompletion,setShowCompletion]=useState(()=>!reviewMode&&todayVocabulary(language)>=DAILY_GOAL);
 const[continueAfterGoal,setContinueAfterGoal]=useState(false);
 // Keep the choices stable while the learner reads or selects an answer.
 const options=useMemo(()=>vocabularyChoices(word,native,language),[word,native,language]);
 const usingFallback=native!=="zh-TW"&&!nativeVocabularyChoicesReady(native,language);
 // An answer increments done after recordVocab, so stats refresh on actual progress changes.
 const stats=useMemo(()=>({...vocabStats(localizedVocabulary(native,language).map(x=>x[0]),language),done}),[native,language,done]);
 const weakCount=reviewVocabularyPool("weak",native,language).length,dueCount=reviewVocabularyPool("due",native,language).length;

 // A pending auto-advance must never update a quiz after navigation away.
 useEffect(()=>()=>{if(autoNextTimeoutRef.current!==null)clearTimeout(autoNextTimeoutRef.current)},[]);

 function pronounce(text:string,slow=false){
  setSpeechError("");
  void speakLearningText(text,language,{speed:slow?"slow":"normal"})
   .catch(error=>{console.warn("[learning-speech]",error);setSpeechError(t("vocabulary.speechFailed"))});
 }


 function answer(choice:string){
  if(answerLockRef.current||revealed||showCompletion)return;
  answerLockRef.current=true;
  trackUsageEvent("vocabulary_practice");
  const correct=choice===word[1];
  setRevealed(true);
  setPicked(choice);
  const nextPlacement=recordPlacement(word,correct,language);
  const nextDone=incrementTodayVocabulary(language);
  recordVocab(word[0],correct,language);
  if(reviewMode)reviewed.current.add(word[0]);
  setScore(nextPlacement.score);
  setDone(nextDone);
  setStreak(previous=>correct?previous+1:0);
  setFeedback(correct?teacherText(native,"right"):teacherText(native,"wrong"));
  pronounce(word[0]);
  if(correct){
   // Show success long enough to register, then advance without another tap.
   autoNextTimeoutRef.current=setTimeout(()=>{
    autoNextTimeoutRef.current=null;
    advanceToQuestion(nextPlacement.score,nextDone);
   },350);
  }
 }

 function advanceToQuestion(nextScore:number,nextDone:number){
  answerLockRef.current=false;
  setRevealed(false);
  setPicked("");
  setFeedback(teacherText(native,"vocabQuestion"));
  if(reviewMode){const next=chooseReviewVocabulary(reviewMode,native,language,reviewed.current);if(next)setWord(next);else setReviewEmpty(true);return}
  if(nextDone>=DAILY_GOAL&&!continueAfterGoal){
   setShowCompletion(true);
   return;
  }
  setWord(previous=>chooseVocabulary(nextScore,previous,nextDone,native,language));
 }
 function nextQuestion(){
  if(!revealed||picked===word[1])return;
  advanceToQuestion(score,done);
 }
 function continuePractice(){
  answerLockRef.current=false;
  setContinueAfterGoal(true);
  setShowCompletion(false);
  setRevealed(false);
  setPicked("");
  setFeedback(teacherText(native,"vocabQuestion"));
  setWord(previous=>chooseVocabulary(score,previous,done,native,language));
 }

 return <div className="crew-learning-focus vocab-practice">
  <div className="vocab-toolbar">
   {stringsReady&&<Link className="crew-learn-back-small" to="/learn"><Arrow direction="left"/> {tToday("learnToday.backToLearn")}</Link>}
   <details>
    <summary><h1>{t("learn.vocab")}</h1></summary>
    <LearningStudyNav active="vocabulary"/>
    {language==="en"&&<div className="actions">
     <Link className="btn secondary small" to="/teacher/vocabulary?mode=speed">{speedVocabularyTitle(i18n.resolvedLanguage||"en")}</Link>
     <Link className="btn secondary small" to="/teacher/vocabulary?mode=context">{zh?"情境單字挑戰":ja?"文脈で英単語":"Vocabulary in context"}</Link><Link className="btn secondary small" to="/teacher/vocabulary?mode=swipe">{zh?"單字卡挑戰":ja?"単語カードチャレンジ":"Swipe vocabulary"}</Link>
    </div>}
   </details>
  </div>
  <nav className="vocab-modes" aria-label={zh?"單字複習模式":ja?"単語の復習モード":"Vocabulary practice mode"}>
   <Link to="/teacher/vocabulary" aria-current={!reviewMode?"page":undefined}>{zh?"一般練習":ja?"通常練習":"Practice"}</Link>
   <Link to="/teacher/vocabulary?review=due" aria-current={reviewMode==="due"?"page":undefined}>{zh?"到期複習":ja?"復習対象":"Due"} <span>{dueCount}</span></Link>
   <Link to="/teacher/vocabulary?review=weak" aria-current={reviewMode==="weak"?"page":undefined}>{zh?"易錯單字":ja?"苦手な単語":"Weak words"} <span>{weakCount}</span></Link>
  </nav>
  <section className="crew-learning-quiz" aria-label={t("vocabulary.title")}>
   {reviewMode?<p className="meta">{zh?"本輪已作答":ja?"今回の回答数":"Answered this round"} {reviewed.current.size}</p>:<><div className="crew-learning-quiz-progress">
    <span>{t("vocabulary.progress")}</span>
    <strong>{Math.min(done,DAILY_GOAL)} / {DAILY_GOAL}</strong>
   </div>
   <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={DAILY_GOAL} aria-valuenow={Math.min(done,DAILY_GOAL)} aria-label={t("vocabulary.progress")}>
    <div className="progress-fill" style={{width:Math.min(100,done/DAILY_GOAL*100)+"%"}}/>
   </div></>}
   {reviewEmpty?<div className="crew-learning-complete" role="status"><h2>{initialReview?(zh?"本輪複習完成":ja?"今回の復習が完了":"Review round complete"):(zh?"目前沒有待複習項目":ja?"対象の単語はありません":"No words to review")}</h2><p>{zh?"答錯的單字仍會保留在易錯清單。":ja?"間違えた単語は苦手リストに残ります。":"Incorrect words remain in the weak-word list."}</p><Link className="btn secondary small" to="/teacher/vocabulary">{zh?"回一般練習":ja?"通常練習へ":"Back to practice"}</Link></div>:showCompletion?<div className="crew-learning-complete" role="status">
    <span aria-hidden="true" className="crew-learning-complete-mark">✓</span>
    <h2>{t("vocabulary.goalComplete")}</h2>
    <p>{t("vocabulary.goalCompleteDesc",{count:done})}</p>
    <button className="btn primary crew-learning-full-cta" onClick={continuePractice}>{t("vocabulary.keepGoing")}</button>
    {stringsReady&&<Link className="btn secondary crew-learning-full-cta" to="/learn">{tToday("learnToday.backToLearn")}</Link>}
   </div>:<div className="quiz-card crew-learning-question" data-feedback={revealed?(picked===word[1]?"correct":"wrong"):"idle"} data-streak={streak>=5?"high":"normal"}>
    <div className="quiz-meta"><span className="pill">{placementState(language).attempts<8?t("vocabulary.placementEstimating"):placementLabel({...placementState(language),score})}</span><span className="pill">{t("vocabulary.topics."+vocabularyTopicGroup(word[4]))}</span>{streak>0&&<span className="pill">{t("vocabulary.streak",{count:streak})}</span>}</div>
    <p className="crew-learning-question-prompt">{t("vocabulary.pickMeaning")}</p>
    <div className="quiz-word" key={word[0]} data-word={word[0]}>{word[0]}</div>
    <div className="crew-vocab-pronunciation-actions">
     <button className="btn secondary small" type="button" onClick={()=>pronounce(word[0])}>🔊 {t("vocabulary.listen")}</button>
     <button className="btn secondary small" type="button" onClick={()=>pronounce(word[0],true)}>{t("vocabulary.listenSlow")}</button>
    </div>
    {speechError&&<p className="crew-vocab-voice-error" role="alert">{speechError}</p>}
    {usingFallback&&<p className="crew-learning-translation-note" role="status">{t("vocabulary.fallbackNotice")}</p>}
    <div className="quiz-list" role="group" aria-label={t("vocabulary.pickMeaning")}>
     {options.map((choice,index)=><button key={choice} className={"quiz-choice "+(revealed?(choice===word[1]?"correct":choice===picked?"wrong":""):"")} disabled={revealed} onClick={()=>answer(choice)} aria-label={String.fromCharCode(65+index)+". "+choice}>
      <span className="crew-learning-choice-letter" aria-hidden="true">{String.fromCharCode(65+index)}</span>
      <span>{choice}</span>
      {revealed&&choice===word[1]&&<span aria-hidden="true">✓</span>}
     </button>)}
    </div>
    {revealed&&<div className="crew-learning-answer-feedback" role="status">
     <strong>{feedback} {picked!==word[1]&&" · "+word[1]}</strong>
     <SaveStudyItem key={word[0]} text={word[0]} translation={word[1]} language={language} category="vocab"/>
     {word[2]&&<p>{word[2]}</p>}{word[2]&&<div className="crew-vocab-example-actions">
      <button className="btn secondary small" type="button" onClick={()=>pronounce(word[2])}>🔊 {t("vocabulary.listenExample")}</button>
      <SaveStudyItem key={word[0]+"-example"} text={word[2]} notes={t("vocabulary.fromWord",{word:word[0]})} language={language} category="phrase" label={t("vocabulary.saveExample")}/>
     </div>}
    </div>}
    {revealed&&picked!==word[1]&&<button className="btn primary crew-learning-full-cta" onClick={nextQuestion}>{t("vocabulary.nextQuestion")} <Arrow/></button>}
   </div>}
  </section>
  {language==="en"&&<section className="section"><h2>{zh?"單字與片語延伸":ja?"単語・表現の追加練習":"More words and phrases"}</h2><div className="actions"><Link className="btn secondary small" to="/teacher/phrasebook">{zh?"實用片語":ja?"実用表現":"Useful phrases"}</Link><Link className="btn secondary small" to="/teacher/confusing-words/">{zh?"易混淆單字":ja?"間違えやすい英単語":"Confusing words"}</Link><Link className="btn secondary small" to="/teacher/english-tools?group=collocations">{zh?"搭配詞與句型":ja?"コロケーション":"Collocations"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=vocabulary">{zh?"職場單字":ja?"職場の単語":"Workplace vocabulary"}</Link></div></section>}
  <div className="crew-learning-secondary-meta">{t("vocabulary.progressStats",{done:stats.done,due:stats.due,mastered:stats.mastered})}</div>
 </div>;
}
