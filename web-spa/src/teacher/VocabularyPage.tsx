import {learningLanguageCode} from "./learningLanguages";
import {ContextVocabularyChallenge} from "./ContextVocabularyChallenge";
import {SwipeVocabularyChallenge} from "./SwipeVocabularyChallenge";
import {SpeedVocabularyChallenge,speedVocabularyTitle} from "./SpeedVocabularyChallenge";
import {Arrow} from "../components/Arrow";
import {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link,useSearchParams} from "react-router-dom";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {vocabularyTopicGroup} from "./vocabularyTopics";
import {useTeacherStore} from "../store/teacherStore";
import {teacherText} from "./teacherLocale";
import {localizedVocabulary} from "./vocabularyContent";
import {type VocabularyWord} from "./vocabularyCatalog";
import {chooseVocabulary,vocabularyChoices,nativeVocabularyChoicesReady,chooseReviewVocabulary,type VocabularyReviewMode} from "./vocabularyQueue";
import {placementState,placementLabel,recordPlacement} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab,todayVocabulary,vocabStats} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {speakVocabularyText} from "./vocabularySpeech";
import {vocabularyIpa} from "./vocabularyIpa";
import {wordCoachCopy} from "./wordPronunciationCopy";
import {TappableEnglishText,WordCoachModal,type WordCoachTarget} from "./WordCoachModal";
import {SaveStudyItem} from "./LearningStudyNav";
import {PracticeRoom} from "./PracticeRoom";
import {StudyMenu} from "./StudyMenu";
import "./learningFlow.css";
const TopicPractice=lazy(()=>import("./TopicPractice").then(m=>({default:m.TopicPractice})));

const DAILY_GOAL=20;


export function VocabularyPage(){
 const target=useTeacherStore(s=>s.targetLanguage),language=learningLanguageCode(target)||"en";
 const {i18n}=useTranslation("teacher"),contextLocale=i18n.resolvedLanguage||"en";
 const [params]=useSearchParams(),value=params.get("review"),reviewMode=value==="due"||value==="weak"?value:undefined;
 const zh=contextLocale.startsWith("zh"),ja=contextLocale.startsWith("ja"),topic=params.get("topic");
 const back="/teacher/vocabulary?mode=swipe";
 const timed=language==="en"&&(params.get("mode")==="speed"||(params.get("mode")==="choice"&&params.get("timed")==="1"));
 if(language==="en"&&params.get("mode")==="context")return <PracticeRoom language={language} title={zh?"情境填空":ja?"文脈で英単語":"Vocabulary in context"} back={back}>
  <ContextVocabularyChallenge locale={contextLocale}/>
 </PracticeRoom>;
 if(params.get("mode")==="choice"||timed)return <PracticeRoom key={timed?"timed":"choice"} language={language} title={zh?"選擇題練習":ja?"選択問題":"Multiple choice"} back={back} extra={<>
  <nav className="practice-resources">
   <Link to="/teacher/vocabulary?mode=choice&review=due">{zh?"測驗到期單字":ja?"復習テスト":"Test due words"}</Link>
   <Link to="/teacher/vocabulary?mode=choice&review=weak">{zh?"測驗易錯單字":ja?"苦手な単語テスト":"Test weak words"}</Link>
  </nav>
  {language==="en"&&<nav className="practice-resources">
   <Link to="/teacher/confusing-words/">{zh?"易混淆單字詳解":ja?"間違えやすい英単語":"Confusing words guide"}</Link>
   <Link to="/teacher/english-tools?group=collocations">{zh?"搭配詞與句型查詢":ja?"コロケーション":"Collocations lookup"}</Link>
   <Link to="/teacher/workplace-english?view=vocabulary">{zh?"職場單字查詢":ja?"職場の単語":"Workplace vocabulary lookup"}</Link>
  </nav>}
 </>}>
  {language==="en"&&<nav className="practice-tabs">
   <Link to="/teacher/vocabulary?mode=choice" aria-current={!timed&&!reviewMode?"page":undefined}>{zh?"一般測驗":ja?"通常テスト":"Practice"}</Link>
   <Link to="/teacher/vocabulary?mode=choice&timed=1" aria-current={timed?"page":undefined}>{speedVocabularyTitle(contextLocale)}</Link>
  </nav>}
  {timed?<SpeedVocabularyChallenge/>:<VocabularySession key={language+":"+(reviewMode||"normal")} language={language} reviewMode={reviewMode}/>}
 </PracticeRoom>;
 if(language==="en"&&(topic==="workplace"||topic==="confusing"))return <Suspense fallback={<p role="status">…</p>}><TopicPractice topic={topic} zh={zh}/></Suspense>;
 return <SwipeVocabularyChallenge key={language+":"+(reviewMode||"normal")} language={language} reviewMode={reviewMode}>
  <StudyMenu language={language}/>
 </SwipeVocabularyChallenge>;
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
 const[coachTarget,setCoachTarget]=useState<WordCoachTarget|null>(null);
 // Keep the choices stable while the learner reads or selects an answer.
 const options=useMemo(()=>vocabularyChoices(word,native,language),[word,native,language]);
 const usingFallback=native!=="zh-TW"&&!nativeVocabularyChoicesReady(native,language);
 // An answer increments done after recordVocab, so stats refresh on actual progress changes.
 const stats=useMemo(()=>({...vocabStats(localizedVocabulary(native,language).map(x=>x[0]),language),done}),[native,language,done]);
 // A pending auto-advance must never update a quiz after navigation away.
 useEffect(()=>()=>{if(autoNextTimeoutRef.current!==null)clearTimeout(autoNextTimeoutRef.current)},[]);

 function pronounce(text:string,slow=false){
  setSpeechError("");
  void speakLearningText(text,language,{speed:slow?"slow":"normal"})
   .catch(error=>{console.warn("[learning-speech]",error);setSpeechError(t("vocabulary.speechFailed"))});
 }
 function pronounceWord(text:string,slow=false){
  setSpeechError("");
  stopLearningSpeech();
  void speakVocabularyText(text,language,slow?"slow":"normal")
   .catch(error=>{console.warn("[vocabulary-speech]",error);setSpeechError(t("vocabulary.speechFailed"))});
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
  pronounceWord(word[0]);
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
  setCoachTarget(null);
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
  setCoachTarget(null);
  setFeedback(teacherText(native,"vocabQuestion"));
  setWord(previous=>chooseVocabulary(score,previous,done,native,language));
 }

 return <div className="vocab-practice">
  <section className="crew-learning-quiz" aria-label={t("vocabulary.title")}>
   {reviewMode?<p className="meta">{reviewMode==="due"?(zh?"到期複習":ja?"復習対象":"Due"):(zh?"易錯單字":ja?"苦手な単語":"Weak words")} · {zh?"本輪已作答":ja?"今回の回答数":"Answered this round"} {reviewed.current.size}</p>:<><div className="crew-learning-quiz-progress">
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
     <button className="btn secondary small" type="button" onClick={()=>pronounceWord(word[0])}>🔊 {t("vocabulary.listen")}</button>
     <button className="btn secondary small" type="button" onClick={()=>pronounceWord(word[0],true)}>{t("vocabulary.listenSlow")}</button>
     {language==="en"&&vocabularyIpa(word[0])&&<button className="btn secondary small" type="button" onClick={()=>setCoachTarget({word:word[0],ipa:vocabularyIpa(word[0]),meaning:revealed?word[1]:undefined})}>{wordCoachCopy(i18n.resolvedLanguage||i18n.language||"zh-TW").practiceBtn}</button>}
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
     {word[2]&&<p>{language==="en"?<TappableEnglishText text={word[2]} highlight={word[0]} onPickWord={w=>setCoachTarget({word:w,ipa:vocabularyIpa(w),meaning:w===word[0].toLowerCase()?word[1]:undefined})}/>:word[2]}</p>}{word[2]&&<div className="crew-vocab-example-actions">
      <button className="btn secondary small" type="button" onClick={()=>pronounce(word[2])}>🔊 {t("vocabulary.listenExample")}</button>
      <SaveStudyItem key={word[0]+"-example"} text={word[2]} translation={word[1]} notes={t("vocabulary.fromWord",{word:word[0]})} language={language} category="phrase" label={t("vocabulary.saveExample")}/>
     </div>}
    </div>}
    {revealed&&picked!==word[1]&&<button className="btn primary crew-learning-full-cta" onClick={nextQuestion}>{t("vocabulary.nextQuestion")} <Arrow/></button>}
   </div>}
  </section>
  <div className="crew-learning-secondary-meta">{t("vocabulary.progressStats",{done:stats.done,due:stats.due,mastered:stats.mastered})}</div>
  <WordCoachModal target={coachTarget} onClose={()=>setCoachTarget(null)}/>
 </div>;
}
