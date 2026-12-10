import {getAssessmentMemberId} from "../lib/accountSession";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {personalMemoryEnabled,getPersonalMemoryEpoch} from "./studentMemory";
import {isEnglishPlacement,nextPlacementItem,placementOptions,placementSummary,loadCoursePlacement,storeCoursePlacement,PLACEMENT_LENGTH,type PlacementAnswer} from "./coursePlacement";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {PersonalizedCoursePlanCard} from "./PersonalizedCoursePlanCard";
import {useAssessmentAccount} from "./useAssessmentAccount";
function PlanHeading({level,onOpen,disabled=false}:{level?:string;onOpen?:()=>void;disabled?:boolean}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 return <header className="crew-section-heading">
  <Link to="/learn" className="btn secondary small">{t("back")}</Link><h1>{t("planTitle")}</h1>
  {onOpen&&<button type="button" className="btn secondary crew-learning-plan-level" aria-haspopup="dialog" aria-label={t("reportTitle")+" · "+(level??t("notAssessed"))} disabled={disabled} onClick={onOpen}>{level??t("notAssessed")}<span aria-hidden="true">›</span></button>}
 </header>;
}
function AssessmentDialog({children,onClose}:{children:ReactNode;onClose:()=>void}){
 const {t}=useTranslation("teacher");
 const ref=useRef<HTMLDialogElement>(null),titleId=useId();
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  const focused=document.activeElement instanceof HTMLElement?document.activeElement:null,overflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow="hidden";
  return()=>{if(dialog.open)dialog.close();document.body.style.overflow=overflow;if(focused?.isConnected)focused.focus()};
 },[]);
 return <dialog ref={ref} className="crew-learning-plan-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose()}}}>
  <header className="crew-learning-plan-dialog-header"><h2 id={titleId}>{t("englishAssessment.reportTitle")}</h2><button className="btn secondary small" type="button" autoFocus onClick={onClose} aria-label={t("picker.close")}>×</button></header>
  {children}
 </dialog>;
}
export function CoursePlacementCard(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // A language change unmounts the entire in-progress test.
 return ready&&isEnglishPlacement(language)?<MemberPlacement language={language}/>:null;
}
function MemberPlacement({language}:{language:string}){
 const {loading,account,failed}=useAssessmentAccount();
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 if(loading)return <PlanHeading/>;
 if(account?.user)return <PlacementSession key={account.user.id+":"+language} language={language} memberId={account.user.id}/>;
 return <><PlanHeading/><section className="section panel"><h2>{t("personalized")}</h2><p>{t(failed?"memberFailed":"placementSignIn")}</p><Link className="btn primary" to="/account?returnTo=%2Flearn%2Fplan">{t("signIn")}</Link></section></>;
}
function PlacementSession({language,memberId}:{language:string;memberId:string}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const [reportOpen,setReportOpen]=useState(false);
 const [result,setResult]=useState(()=>loadCoursePlacement(language,personalMemoryEnabled()));
 const [assessment]=useState(()=>loadEnglishAssessment(personalMemoryEnabled()));
 const [active,setActive]=useState(false),[history,setHistory]=useState<PlacementAnswer[]>([]);
 const [seed,setSeed]=useState(0),[epoch,setEpoch]=useState(0),[saved,setSaved]=useState(Boolean(result));
 const [playing,setPlaying]=useState(false),[heard,setHeard]=useState(false),[audioError,setAudioError]=useState(false);
 const q=active?nextPlacementItem(history,seed):null;
 const hasPlan=Boolean(assessment&&personalMemoryEnabled());
 useEffect(()=>()=>stopLearningSpeech(),[]);
 function start(){setReportOpen(false);stopLearningSpeech();setHistory([]);setSeed(Math.floor(Math.random()*10000));setEpoch(getPersonalMemoryEpoch());setHeard(false);setPlaying(false);setAudioError(false);setActive(true)}
 function respond(answer:number|null){
  if(!q||playing||answer!==null&&q.skill==="listening"&&!heard)return;
  stopLearningSpeech();
  const next=[...history,{id:q.id,answer}];setHistory(next);setHeard(false);setAudioError(false);
  if(next.length===PLACEMENT_LENGTH){
   const persisted=storeCoursePlacement(language,next,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch&&getAssessmentMemberId()===memberId);setSaved(persisted);
   setResult(next);setActive(false);
  }
 }
 async function play(){
  if(!q?.passage||playing)return;
  setPlaying(true);setAudioError(false);
  try{await speakLearningText(q.passage,"en");setHeard(true)}catch{setAudioError(true)}finally{setPlaying(false)}
 }
 return <><PlanHeading level={assessment?.level} onOpen={()=>setReportOpen(true)} disabled={active}/><section className="section panel crew-learning-plan-session" aria-label={t("personalized")} style={{display:"grid",gap:12}}>
  {q?<h2>{t("placementStart")}</h2>:!hasPlan&&<h2>{t("planStart")}</h2>}
  {q?<><p className="meta" role="status">{history.length+1} / {PLACEMENT_LENGTH} · {t(q.skill==="listening"?"listeningSkill":q.skill)}</p>
   {q.skill==="reading"&&<p lang="en">{q.passage}</p>}
   {q.skill==="listening"&&<><button className="btn secondary" type="button" disabled={playing} onClick={()=>void play()}>{t("playAudio")}</button>{audioError&&<p role="status">{t("audioFail")}</p>}</>}
   <h3 lang="en">{q.prompt}</h3>
   <div style={{display:"grid",gap:8}}>{placementOptions(q).map(option=><button key={option.index} type="button" lang="en" className="btn secondary" style={{whiteSpace:"normal",textAlign:"left",justifyContent:"flex-start",minHeight:44}} disabled={playing||q.skill==="listening"&&!heard} onClick={()=>respond(option.index)}>{option.label}</button>)}</div>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>respond(null)}>{t("unknown")}</button>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>setActive(false)}>{t("cancel")}</button>
  </>:<>
   {assessment&&personalMemoryEnabled()&&<PersonalizedCoursePlanCard assessment={assessment} answers={saved?result:null}/>}
   {!hasPlan&&<div className="crew-learning-plan-setup">
    {!assessment&&!result&&<p>{t("placementIntro")}</p>}
    {result&&!assessment&&saved&&<p role="status">{t("placementSaved")}</p>}
    <div className="english-assessment-actions">
     {assessment||result?<Link className="btn primary" to="/teacher/live?intent=assessment">{assessment?t("retake"):t("interview")}</Link>:<><button className="btn primary" type="button" onClick={start}>{t("placementStart")}</button><Link className="btn secondary" to="/teacher/live?intent=assessment">{t("placementSkip")}</Link></>}
    </div>
   </div>}
   {result&&!saved&&<p className="meta" role="status">{t("placementUnsaved")}</p>}

  </>}
 </section>
 {reportOpen&&<AssessmentDialog onClose={()=>setReportOpen(false)}>
    <div className="crew-learning-plan-details">
     {assessment&&<EnglishAssessmentSummary result={assessment} embedded/>}
     {!assessment&&<section className="crew-learning-plan-initial"><strong>{t("notAssessed")}</strong>{!result&&<p>{t("placementIntro")}</p>}</section>}
     {result&&<section className="crew-learning-plan-initial">
      <h3>{t("initialProfile")}</h3>
      <div className="crew-learning-plan-profile" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{placementSummary(result).map(s=><div key={s.skill}><strong>{t(s.skill==="listening"?"listeningSkill":s.skill)}</strong><p className="meta">{s.attempted?s.correct+" / "+s.attempted+" "+t("correct"):t("notAssessed")}</p></div>)}</div>
      <p className="meta">{t("placementNote")}</p>
     </section>}
     {result&&!saved&&<p className="meta" role="status">{t("placementUnsaved")}</p>}
    </div>
    <div className="crew-learning-plan-details english-assessment-actions">
     <Link className="btn secondary" to="/teacher/live?intent=assessment">{assessment?t("retake"):t("interview")}</Link>
     <button className="btn secondary" type="button" onClick={start}>{t(result?"placementAgain":"placementStart")}</button>
    </div>
 </AssessmentDialog>}
 </>;
}
