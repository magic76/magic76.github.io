import {useEffect,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {getAssessmentMemberId} from "../lib/accountSession";
import {Icon} from "../components/Icon";
import {isEnglishPlacement,loadCoursePlacement,placementSummary} from "./coursePlacement";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {personalMemoryEnabled} from "./studentMemory";
import {useAssessmentAccount} from "./useAssessmentAccount";
import {CurrentTeacherCard,type TeacherHomeLesson} from "./CurrentTeacherCard";
import {unfinishedPracticeBriefing,type LearnContinuation} from "./learnStartOptions";

type AfterTeacher=(banner:ReactNode,continuation:LearnContinuation|null)=>ReactNode;
type HubActions=(href:string,state:unknown,continuation:LearnContinuation|null,personalized:TeacherHomeLesson|null,hasAssessment:boolean,pending:boolean)=>ReactNode;
type RenderMission=(continuation:LearnContinuation|null)=>ReactNode;
type PlanLesson=TeacherHomeLesson&{continuation:LearnContinuation|null};
export function LearningPlanEntry({withTeacher=false,afterTeacher,renderMission,learnHubHint,hubActions}:{withTeacher?:boolean;afterTeacher?:AfterTeacher;renderMission?:RenderMission;learnHubHint?:string;hubActions?:HubActions}={}){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // Keep the public teacher CTA available on the SSG render and for every language.
 return isEnglishPlacement(ready?language:"英文")?<PlanEntry ready={ready} withTeacher={withTeacher} afterTeacher={afterTeacher} renderMission={renderMission} learnHubHint={learnHubHint} hubActions={hubActions}/>:withTeacher?<><CurrentTeacherCard mission={renderMission?.(null)} learnHubHint={learnHubHint} hubActions={hubActions?(href,state)=>hubActions(href,state,null,null,false,false):undefined}/>{afterTeacher?.(null,null)}</>:null;
}
export function useLearningPlanRecommendation(ready:boolean,withTeacher:boolean){
 const {i18n}=useTranslation("teacher");
 const {account,loading,failed}=useAssessmentAccount();
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  if(!ready||!withTeacher)return;
  const refresh=()=>setRevision(value=>value+1);
  const onVisible=()=>{if(document.visibilityState==="visible")refresh()};
  window.addEventListener("focus",refresh);
  document.addEventListener("visibilitychange",onVisible);
  return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",onVisible)};
 },[ready,withTeacher]);
 const owner=ready&&!loading&&!failed&&account?.enabled?account.user?.id:null;
 const result=owner&&owner===getAssessmentMemberId()?loadEnglishAssessment(personalMemoryEnabled()):null;
 const locale=i18n.resolvedLanguage||"en";
 const key=withTeacher&&result?JSON.stringify([owner,locale,result,revision]):null;
 const [selection,setSelection]=useState<{key:string;lesson:PlanLesson|null}|null>(null);
 useEffect(()=>{
  if(!key||!owner)return;
  let active=true;
  void Promise.all([import("./teacherCallMaterials"),import("./personalizedCoursePlan"),import("./personalizedProgress"),import("./liveCourseGuide")])
   .then(async ([materials,planner,progressApi,guide])=>{
    const {COURSE_LESSONS,courseDisplayTitle}=await materials.loadTeacherCourse();
    if(!active||getAssessmentMemberId()!==owner)return;
    const assessment=loadEnglishAssessment(personalMemoryEnabled());
    if(!assessment||JSON.stringify([owner,locale,assessment,revision])!==key)return;
    const answers=loadCoursePlacement("英文",personalMemoryEnabled()),progress=progressApi.readPersonalizedProgress();
    const review=progressApi.selectDuePersonalizedReview(progress,COURSE_LESSONS);
    const {first,reviewing}=planner.selectPersonalizedLesson(assessment,answers?placementSummary(answers):[],COURSE_LESSONS,progress,review);
    const title=first?courseDisplayTitle(first,locale):"";
    const continuation=first&&!reviewing?unfinishedPracticeBriefing(first,title,progress[first.id]):null;
    setSelection({key,lesson:first?{href:guide.liveCourseHref(first.id)+"&plan=1",title,review:reviewing,continuation}:null});
   }).catch(()=>{if(active)setSelection({key,lesson:null})});
  return()=>{active=false};
 },[key,owner,locale,revision]);
 const next=key&&selection?.key===key?selection.lesson:null;
 return {next,result,member:Boolean(owner),pending:ready&&withTeacher&&(loading||Boolean(key&&selection?.key!==key))};
}
function PlanEntry({ready,withTeacher,afterTeacher,renderMission,learnHubHint,hubActions}:{ready:boolean;withTeacher:boolean;afterTeacher?:AfterTeacher;renderMission?:RenderMission;learnHubHint?:string;hubActions?:HubActions}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const {next,result,member,pending}=useLearningPlanRecommendation(ready,withTeacher);
 const banner=<Link className="crew-section-card crew-learn-tool crew-learning-plan-entry" to="/learn/plan">
  <span className="crew-section-card-icon">{result?<strong>{result.level}</strong>:<Icon name="chart"/>}</span>
  <span className="crew-section-card-copy"><strong>{t(result?"planTitle":"reportTitle")}</strong><small>{result?.focus.length? t("practiceNext")+" "+result.focus.map(f=>t(f==="listening"?"listeningSkill":f)).join(" · "):result?t("reportTitle"):t(member?"duration":"placementSignIn")}</small></span>
 </Link>;
 return <>{withTeacher&&<CurrentTeacherCard next={next} mission={renderMission?.(next?.continuation??null)} learnHubHint={learnHubHint} hubActions={hubActions?(href,state)=>hubActions(href,state,next?.continuation??null,next,Boolean(result),pending):undefined}/>} {withTeacher&&afterTeacher?afterTeacher(banner,next?.continuation??null):banner}</>;
}
