import {useEffect,useState} from "react";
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

export function LearningPlanEntry({withTeacher=false}:{withTeacher?:boolean}={}){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // Keep the public teacher CTA available on the SSG render and for every language.
 return isEnglishPlacement(ready?language:"英文")?<PlanEntry ready={ready} withTeacher={withTeacher}/>:withTeacher?<CurrentTeacherCard/>:null;
}
function PlanEntry({ready,withTeacher}:{ready:boolean;withTeacher:boolean}){
 const {t,i18n}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const {account,loading,failed}=useAssessmentAccount();
 const owner=ready&&!loading&&!failed&&account?.enabled?account.user?.id:null;
 const result=owner&&owner===getAssessmentMemberId()?loadEnglishAssessment(personalMemoryEnabled()):null;
 const locale=i18n.resolvedLanguage||"en";
 const key=withTeacher&&result?JSON.stringify([owner,locale,result]):null;
 const [selection,setSelection]=useState<{key:string;lesson:TeacherHomeLesson|null}|null>(null);
 useEffect(()=>{
  if(!key||!owner)return;
  let active=true;
  void Promise.all([import("./teacherCallMaterials"),import("./personalizedCoursePlan"),import("./personalizedProgress"),import("./liveCourseGuide")])
   .then(async ([materials,planner,progressApi,guide])=>{
    const {COURSE_LESSONS,courseDisplayTitle}=await materials.loadTeacherCourse();
    if(!active||getAssessmentMemberId()!==owner)return;
    const assessment=loadEnglishAssessment(personalMemoryEnabled());
    if(!assessment||JSON.stringify([owner,locale,assessment])!==key)return;
    const answers=loadCoursePlacement("英文",personalMemoryEnabled()),progress=progressApi.readPersonalizedProgress();
    const review=progressApi.selectDuePersonalizedReview(progress,COURSE_LESSONS);
    const {first,finished}=planner.selectPersonalizedLesson(assessment,answers?placementSummary(answers):[],COURSE_LESSONS,progress,review);
    setSelection({key,lesson:first?{href:guide.liveCourseHref(first.id)+"&plan=1",title:courseDisplayTitle(first,locale),review:finished||Boolean(review)}:null});
   }).catch(()=>{if(active)setSelection({key,lesson:null})});
  return()=>{active=false};
 },[key,owner,locale]);
 const next=key&&selection?.key===key?selection.lesson:null;
 const banner=<Link className="crew-section-card crew-learn-tool crew-learning-plan-entry" to="/learn/plan">
  <span className="crew-section-card-icon">{result?<strong>{result.level}</strong>:<Icon name="chart"/>}</span>
  <span className="crew-section-card-copy"><strong>{t("planTitle")}</strong><small>{result?.focus.length? t("practiceNext")+" "+result.focus.map(f=>t(f==="listening"?"listeningSkill":f)).join(" · "):result?t("reportTitle"):t("planStart")}</small></span>
 </Link>;
 return <>{withTeacher&&<CurrentTeacherCard next={next}/>} {banner}</>;
}
