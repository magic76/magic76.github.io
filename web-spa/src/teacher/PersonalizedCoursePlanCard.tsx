import {use} from "react";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
import {placementSummary,type PlacementAnswer} from "./coursePlacement";
import {loadTeacherCourse} from "./teacherCallMaterials";
import {liveCourseHref} from "./liveCourseGuide";
import {selectPersonalizedLesson} from "./personalizedCoursePlan";
import {readPersonalizedProgress,selectDuePersonalizedReview} from "./personalizedProgress";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {Icon} from "../components/Icon";
import "./personalizedCoursePlan.css";

export function PersonalizedCoursePlanCard({assessment,answers,compact=false}:{assessment:EnglishAssessmentResult;answers:PlacementAnswer[]|null;compact?:boolean}){
 const journey=portalState(readPortalMode(useLocation().state));
 const {t,i18n}=useTranslation("teacher");
 const {COURSE_LESSONS,courseDisplayTitle,courseDisplayDescription}=use(loadTeacherCourse());
 const labelsReady=useRouteNamespace("lesson");
 const progress=readPersonalizedProgress();
 const review=selectDuePersonalizedReview(progress,COURSE_LESSONS);
 const {plan,group,first,done,total,reviewing}=selectPersonalizedLesson(assessment,answers?placementSummary(answers):[],COURSE_LESSONS,progress,review);
 const locale=i18n.resolvedLanguage||"en";
 if(!first)return null;
 return <section aria-label={t("englishAssessment.planTitle")} className="crew-personalized-course-plan" style={{display:"grid",gap:12}}>
  <div className="panel" style={{display:"grid",gap:8,padding:16}}>
   <p className="meta" style={{margin:0}}>{review&&labelsReady?t("lesson:learnToday.reviewTitle"):t(reviewing?"course.review":"course.nextLesson")}</p>
   <h3 style={{margin:0}}>{courseDisplayTitle(first,locale)}</h3>
   <p style={{margin:0}}>{courseDisplayDescription(first,locale)}</p>
   <Link className="btn primary" to={liveCourseHref(first.id)+"&plan=1"} state={journey}><Icon name="mic"/><span>{t(reviewing?"course.liveReview":"course.liveContinue")}</span></Link>
  </div>
  <div style={{display:"grid",gap:4}}><span className="meta">{t("course.progress")} · #{group} · {done}/{total}</span><progress aria-label={t("course.progress")} value={done} max={Math.max(1,total)} style={{width:"100%"}}/></div>
  {!compact&&<><h3 style={{margin:0}}>{t("course.courseMap")}</h3>
  <ol style={{display:"grid",gap:8,listStyle:"none",margin:0,padding:0}}>
   {plan.map((lesson,index)=><li key={lesson.id} style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
    <span className="meta" aria-hidden="true">{progress[lesson.id]?.practiced?"✓":String(index+1).padStart(2,"0")}</span>
    <Link to={liveCourseHref(lesson.id)+"&plan=1"} state={journey} aria-current={lesson.id===first.id?"step":undefined} style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong>{courseDisplayTitle(lesson,locale)}</strong>{(lesson.level||progress[lesson.id])&&<small className="meta" style={{display:"block"}}>{lesson.level}{lesson.level&&progress[lesson.id]?" · ":""}{progress[lesson.id]&&<>{labelsReady?t("lesson:live.practiceExchanges"):""} {progress[lesson.id].exchanges}{progress[lesson.id].practiced?" · "+t("course.review"):""}</>}</small>}</Link>
   </li>)}
  </ol></>}
 </section>;
}
