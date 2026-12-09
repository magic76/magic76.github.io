import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {personalMemoryEnabled,getPersonalMemoryEpoch} from "./studentMemory";
import {isEnglishPlacement,nextPlacementItem,placementOptions,placementSummary,loadCoursePlacement,storeCoursePlacement,PLACEMENT_LENGTH,type PlacementAnswer} from "./coursePlacement";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {useAssessmentAccount} from "./useAssessmentAccount";
export function CoursePlacementCard(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // A language change unmounts the entire in-progress test.
 return ready&&isEnglishPlacement(language)?<MemberPlacement language={language}/>:null;
}
function MemberPlacement({language}:{language:string}){
 const {loading,account,failed}=useAssessmentAccount();
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 if(loading)return null;
 if(account?.user)return <PlacementSession key={account.user.id+":"+language} language={language}/>;
 return <section className="section panel"><h2>{t("personalized")}</h2><p>{t(failed?"memberFailed":"placementSignIn")}</p><Link className="btn primary" to="/account?returnTo=%2Flearn">{t("signIn")}</Link></section>;
}
function PlacementSession({language}:{language:string}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const [result,setResult]=useState(()=>loadCoursePlacement(language,personalMemoryEnabled()));
 const [assessment,setAssessment]=useState(()=>loadEnglishAssessment(personalMemoryEnabled()));
 const [active,setActive]=useState(false),[history,setHistory]=useState<PlacementAnswer[]>([]);
 const [seed,setSeed]=useState(0),[epoch,setEpoch]=useState(0),[saved,setSaved]=useState(Boolean(result));
 const [playing,setPlaying]=useState(false),[heard,setHeard]=useState(false),[audioError,setAudioError]=useState(false);
 const q=active?nextPlacementItem(history,seed):null;
 useEffect(()=>()=>stopLearningSpeech(),[]);
 function start(){stopLearningSpeech();setHistory([]);setSeed(Math.floor(Math.random()*10000));setEpoch(getPersonalMemoryEpoch());setHeard(false);setPlaying(false);setAudioError(false);setActive(true)}
 function respond(answer:number|null){
  if(!q||playing||answer!==null&&q.skill==="listening"&&!heard)return;
  stopLearningSpeech();
  const next=[...history,{id:q.id,answer}];setHistory(next);setHeard(false);setAudioError(false);
  if(next.length===PLACEMENT_LENGTH){
   const persisted=storeCoursePlacement(language,next,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch);setSaved(persisted);
   if(persisted){try{localStorage.removeItem(coursePlacementStorageKey(language)+"_assessment")}catch{}setAssessment(null)}
   setResult(next);setActive(false);
  }
 }
 async function play(){
  if(!q?.passage||playing)return;
  setPlaying(true);setAudioError(false);
  try{await speakLearningText(q.passage,"en");setHeard(true)}catch{setAudioError(true)}finally{setPlaying(false)}
 }
 return <section className="section panel" aria-label={t("personalized")} style={{display:"grid",gap:12}}>
  <h2>{t("personalized")}</h2>
  {q?<><p className="meta" role="status">{history.length+1} / {PLACEMENT_LENGTH} · {t(q.skill==="listening"?"listeningSkill":q.skill)}</p>
   {q.skill==="reading"&&<p lang="en">{q.passage}</p>}
   {q.skill==="listening"&&<><button className="btn secondary" type="button" disabled={playing} onClick={()=>void play()}>{t("playAudio")}</button>{audioError&&<p role="status">{t("audioFail")}</p>}</>}
   <h3 lang="en">{q.prompt}</h3>
   <div style={{display:"grid",gap:8}}>{placementOptions(q).map(option=><button key={option.index} type="button" lang="en" className="btn secondary" style={{whiteSpace:"normal",textAlign:"left",justifyContent:"flex-start",minHeight:44}} disabled={playing||q.skill==="listening"&&!heard} onClick={()=>respond(option.index)}>{option.label}</button>)}</div>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>respond(null)}>{t("unknown")}</button>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>setActive(false)}>{t("cancel")}</button>
  </>:<>{result?<><h3>{t("initialProfile")}</h3><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{placementSummary(result).map(s=><div key={s.skill}><strong>{t(s.skill==="listening"?"listeningSkill":s.skill)}</strong><p className="meta">{s.attempted?s.correct+" / "+s.attempted+" "+t("correct"):t("notAssessed")}</p></div>)}</div><p className="meta">{t("placementNote")}</p><p className="meta" role="status">{saved?t("placementSaved"):t("placementUnsaved")}</p></>:<p>{t("placementIntro")}</p>}
   {assessment&&<EnglishAssessmentSummary result={assessment}/>}
   {result?<><Link className="btn primary" to="/teacher/live?intent=assessment">{assessment?t("retake"):t("interview")}</Link><button className="btn secondary" type="button" onClick={start}>{t("placementAgain")}</button></>:<><button className="btn primary" type="button" onClick={start}>{t("placementStart")}</button><Link className="btn secondary" to="/teacher/live?intent=assessment">{t("placementSkip")}</Link></>}
  </>}
 </section>
}
