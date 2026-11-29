import {Arrow} from "../components/Arrow";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LiveControls} from "../live/LiveControls";
import {boardNotes,type BoardCard} from "./boardProtocol";
import {boardViewport} from "./boardDiagnostics.mjs";
import {TeachingCard,cardKindName} from "./TeachingCard";
import {findLesson,lessonLabel} from "./boardLessons";
import {GuidedLessonPanel} from "./GuidedLessonPanel";
import {BoardQuickControls} from "./BoardQuickControls";
import {BoardTutorPanel} from "./BoardTutorPanel";
import {BoardPresentationBar} from "./BoardPresentationBar";
import {BoardReviewBanner} from "./BoardReviewBanner";
import {EMPTY_DIRECTOR,type DirectorState} from "./teachingDirector";
import {useBoardReviewState} from "./useBoardReviewState";

// Presentation is separate from the teacher's single active Live session and director.
export function TeacherBoardView({v}:{v:Record<string,any>}){
 const {t}=useTranslation("teacher");
 const navigate=useNavigate();
 const {s,profile,live,english,includeDiagnosticText,setIncludeDiagnosticText,diagnosticStatus,setDiagnosticStatus,journal,following,latestId,preparing,active,hint,ask,lessonId,lessonStep,progress,pendingTopic,startLesson,startFreeTopic,record,navigateCard,goLessonStep,endTopic,topicEnded,hasTopic,zh,deckRef,setFollowing,setFocusedId,lessonTransitioning,lessonExplained,currentStepDone,completeCurrentStep,answers,clickAnswer,submitSpeaking,coachFlashcard,rateFlashcard,speakingAssessment,requestHint,reviewReturn,returnToQuestion,reviewCard,nextExercise,notesOpen,setNotesOpen,copyNotes,copyStatus,setPendingTopic,cardRef,setCards,setAnswers,setLatestId,changeDirector,answersRef,lessonRef,setLessonId,setLessonStep,speechAssessmentRef,setSpeakingAssessment,reviewReturnRef,setReviewReturn,showFormats,showingDemo,hasLivePatch,toolsUnavailable,memoryEnabled,startDueReview,choosePresentation}=v;
 const cards:BoardCard[]=v.cards;
 const focusedCard:BoardCard|undefined=v.focusedCard;
 const lesson:ReturnType<typeof findLesson>=v.lesson;
 const director:DirectorState=v.director;
 const reviews:ReturnType<typeof useBoardReviewState>=v.reviews;
 const completedSteps:Record<string,boolean>=v.completedSteps;
 async function copyDiagnostics(){
  try{const report=journal.current!.exportReport(includeDiagnosticText,{language:s.targetLanguage,teacher:profile.id,state:live.state,following,visibleCard:focusedCard?.id||null,latestId,viewport:boardViewport(),cards:cards.map(c=>({id:c.id,type:c.type}))});
   await navigator.clipboard.writeText(JSON.stringify(report,null,2));setDiagnosticStatus(english?"Report copied":"診斷報告已複製");
  }catch{setDiagnosticStatus(english?"Copy failed":"複製失敗");}
 }
 const phase=live.state==="speaking"?t("board.speaking"):live.state==="listening"?t("board.listening"):live.state==="connecting"||live.state==="requesting-mic"?t("board.connecting"):live.state==="error"?t("board.offline"):t("board.ready");

 return <>
  <header className="teaching-board-top"><Link to="/learn" className="teaching-board-back" aria-label={t("board.back")}><Arrow direction="left"/></Link>
   <div><strong>{t("board.title")}</strong><small>{s.targetLanguage} · {profile.name}</small></div>
   <span className="teaching-board-connection" data-state={live.state}>{phase}</span>
   <details className="teaching-board-diagnostics"><summary aria-label={english?"Report lesson problem":"回報教學問題"}>{english?"Report":"回報"}</summary><div className="teaching-board-diagnostics-panel"><strong>{english?"Lesson diagnostics":"教學診斷報告"}</strong><p>{english?"Session only. Nothing is uploaded. Optionally include transcript and card content. No audio or credential configuration is collected.":"僅保留本頁工作階段，不會上傳。勾選後才會在報告加入對話與教材內容；不收集原始錄音或金鑰設定。"}</p><label><input type="checkbox" checked={includeDiagnosticText} onChange={e=>{setIncludeDiagnosticText(e.target.checked);setDiagnosticStatus("")}}/>{english?"Include transcript and card content":"包含對話及教材內容"}</label><button type="button" onClick={()=>void copyDiagnostics()}>{english?"Copy diagnostics":"複製診斷報告"}</button><small role="status">{diagnosticStatus}</small></div></details>
  </header>
  <main className={"teaching-board-layout"+(preparing?" is-preparing":" is-teaching")}>
   <BoardTutorPanel live={live} profile={profile} targetLanguage={s.targetLanguage} english={english} hint={hint} onAsk={ask} preparing={preparing}/>
   <GuidedLessonPanel lesson={lesson} lessonId={lessonId} lessonStep={lessonStep} progress={progress} english={english}
    onStart={startLesson} active={active} pendingTopic={pendingTopic} onTopic={startFreeTopic}/>
   <section className="teaching-board-workspace">
   <section className="teaching-board-canvas" aria-label={t("board.canvas")}>
    <BoardQuickControls english={english} active={active} guided={!!lesson} hasCards={cards.length>0&&!topicEnded} step={lessonStep} steps={lesson?.cards.length||0} onNext={()=>goLessonStep(lessonStep+1)} onEnd={endTopic} onLesson={startLesson} onTopic={startFreeTopic} voiceControls={<LiveControls live={live} compact prominentInterrupt english={english} onEnd={async()=>{record("call-end");await live.stop(true);navigate("/learn")}}/>}/>
    {topicEnded&&<p className="teaching-board-topic-ended" role="status">{english?"Topic finished. Your notes remain below for review. Choose Change topic when ready.":"這個話題已結束。下方教材保留供回顧，想繼續時可選擇「換個話題」。"}</p>}
    {hasTopic&&<div className="teaching-board-canvas-head"><div><h1>{lesson?lessonLabel(lesson,zh):pendingTopic}</h1></div></div>}

    {cards.length>0&&<div className={"teaching-board-navigator"+(lesson?" is-guided":"")}>
     <div className="teaching-board-navigator-head"><strong>{t("board.lessonCards",{count:cards.length})}</strong>
      <small>{following?t("board.following"):t("board.paused")}</small>
      {!following&&<button className="teaching-board-follow" type="button" onClick={()=>{record("follow-latest");setFollowing(true);setFocusedId(null)}}>{t("board.followLatest")} <Arrow direction="right"/></button>}
     </div>
     <div className="teaching-board-deck" ref={deckRef} role="tablist" aria-label={t("board.lessonCards",{count:cards.length})}>
      {cards.map((card,index)=><button key={card.id} type="button" role="tab" id={"teaching-board-tab-"+card.id}
       aria-controls="teaching-board-active-panel" aria-selected={focusedCard?.id===card.id}
       className={"teaching-board-deck-tab"+(focusedCard?.id===card.id?" is-active":"")}
       onClick={()=>{if(lessonId)goLessonStep(index);else{record("card-selected",{cardId:card.id});setFollowing(false);setFocusedId(card.id)}}}>
       <small>{index+1} · {cardKindName(card.type,english)}{!lesson&&latestId===card.id?" · "+t("board.latest"):""}</small><span>{card.title}</span>
      </button>)}
     </div>
    </div>}
    {lesson&&<div className="teaching-board-curriculum-note" role="status"><p>{english?"Step":"教材"} {lessonStep+1} / {lesson.cards.length} · {lesson.goal}</p><p>{lessonTransitioning?(english?"Switching explanation…":"正在切換講解…"):(lessonExplained?(english?"Explanation ready":"老師已完成本段講解"):(english?"Listen to this lesson before completing it":"先聽老師講解這份教材"))}</p><button type="button" disabled={currentStepDone||lessonTransitioning||((focusedCard?.type==="quiz")?!progress?.quiz:(focusedCard?.type==="speaking")?!progress?.speaking:!lessonExplained)} onClick={completeCurrentStep}>{currentStepDone?(english?"Completed ✓":"已完成 ✓"):(english?"Mark this step complete":"完成這一節")}</button><span>{Object.keys(completedSteps).filter(id=>completedSteps[id]&&lesson.cards.some(card=>card.id===id)).length} / {lesson.cards.length}</span></div>}
     {!preparing&&<div className={"teaching-board-stage"+(focusedCard?" has-card":"")} data-following={following} role="tabpanel" id="teaching-board-active-panel"
     aria-label={focusedCard?.title||t("board.canvas")} aria-labelledby={focusedCard?"teaching-board-tab-"+focusedCard.id:undefined}>
     {!focusedCard?<div className="teaching-board-empty"><strong>{t("board.emptyTitle")}</strong><p>{t("board.emptyDesc")}</p></div>:
      <TeachingCard key={focusedCard.id} card={focusedCard} answers={answers} onAnswer={clickAnswer} onExplain={text=>ask(t("board.explainPrefix")+text)} english={english}
       focusIndex={director.cardId===focusedCard.id?director.focusIndex:-1}
       revealCount={director.cardId===focusedCard.id?director.revealed:null}
       quizIndex={director.cardId===focusedCard.id?director.quizIndex:0} onNavigate={index=>navigateCard(focusedCard.id,index)}
       onSpeakingSubmit={text=>submitSpeaking(text,true)} onFlashcardPractice={coachFlashcard} onFlashcardRate={rateFlashcard} speakingAssessment={director.cardId===focusedCard.id?speakingAssessment:null}/>}
    </div>}
    {focusedCard&&following&&director.cardId===focusedCard.id&&<div className="teaching-board-director-status" role="status">
     {director.phase==="awaiting"&&<button type="button" onClick={requestHint}>{t("board.lessonPicker.hint")}</button>}
     {director.phase==="awaiting"&&director.hintText&&<span className="teaching-board-director-hint">{director.hintText}</span>}
     {reviewReturn&&<button type="button" onClick={returnToQuestion}>{t("board.lessonPicker.retry")}</button>}
     <span className={"teaching-board-director-phase is-"+director.phase}>{t("board.director."+director.phase)}</span>
     {director.phase==="feedback"&&director.result==="incorrect"&&director.reviewCardId&&<button type="button" onClick={reviewCard}>{t("board.director.review")}</button>}
     {director.phase==="feedback"&&focusedCard.type==="quiz"&&<button type="button" onClick={nextExercise}>{director.quizIndex+1<focusedCard.questions.length?t("board.director.next"):t("board.director.another")}</button>}
    </div>}
    {cards.length>0&&<div className="teaching-board-footer">
     <button type="button" onClick={()=>setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>{t("board.notes")}</button>
     <button type="button" onClick={()=>void copyNotes()}>{t("board.copy")}</button>
     <button type="button" onClick={()=>{setPendingTopic("");cardRef.current=[];setCards([]);setAnswers({});setNotesOpen(false);setLatestId(null);setFocusedId(null);setFollowing(true);changeDirector(EMPTY_DIRECTOR);answersRef.current={};lessonRef.current=null;setLessonId(null);setLessonStep(0);speechAssessmentRef.current=null;setSpeakingAssessment(null);reviewReturnRef.current=null;setReviewReturn(null)}}>{t("board.clear")}</button>
     {copyStatus&&<small role="status">{copyStatus}</small>}
    </div>}
    <details className="teaching-board-more"><summary>{english?"Board tools & review":"白板工具與複習"}{reviews.due.length>0?" · "+reviews.due.length:""}</summary><div className="teaching-board-canvas-actions">{!lesson&&<button type="button" className="teaching-board-formats-button" onClick={showFormats}>{t("board.showFormats")}</button>}
     <p className="teaching-board-mode-hint">{t(showingDemo?"board.demoHint":hasLivePatch?"board.liveHint":(!toolsUnavailable)?"board.fallbackHint":"board.modelFallbackHint")}</p><span className="teaching-board-mode">{showingDemo?t("board.demoMode"):hasLivePatch?t("board.liveMode"):t("board.turnMode")}</span></div>
    <BoardReviewBanner due={reviews.due.length} total={reviews.total} enabled={memoryEnabled}
     blocked={director.phase==="awaiting"} onStart={startDueReview} onClear={reviews.clear}/>
    {!lessonId&&<BoardPresentationBar onChoose={choosePresentation} disabled={!active||director.phase==="awaiting"}/>}</details>
    {notesOpen&&<section className="teaching-board-notes"><h2>{t("board.notes")}</h2><pre>{boardNotes(cards)}</pre></section>}
   </section>
   </section>
  </main>
 </>;
}
