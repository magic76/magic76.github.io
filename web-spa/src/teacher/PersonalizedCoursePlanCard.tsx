import {use} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
import {placementSummary,type PlacementAnswer} from "./coursePlacement";
import {loadTeacherCourse} from "./teacherCallMaterials";
import {liveCourseHref} from "./liveCourseGuide";
import {buildPersonalizedCoursePlan} from "./personalizedCoursePlan";

export function PersonalizedCoursePlanCard({assessment,answers}:{assessment:EnglishAssessmentResult;answers:PlacementAnswer[]|null}){
 const {t,i18n}=useTranslation("teacher");
 const {COURSE_LESSONS,courseDisplayTitle,courseDisplayDescription}=use(loadTeacherCourse());
 const plan=buildPersonalizedCoursePlan(assessment,answers?placementSummary(answers):[],COURSE_LESSONS);
 const first=plan[0],locale=i18n.resolvedLanguage||"en";
 if(!first)return null;
 return <section aria-label={t("englishAssessment.planTitle")} style={{display:"grid",gap:12}}>
  <div className="panel" style={{display:"grid",gap:8,padding:16}}>
   <p className="meta" style={{margin:0}}>{assessment.level} · {t("course.nextLesson")}</p>
   <h3 style={{margin:0}}>{courseDisplayTitle(first,locale)}</h3>
   <p style={{margin:0}}>{courseDisplayDescription(first,locale)}</p>
   <Link className="btn primary" to={liveCourseHref(first.id)+"&plan=1"}>{t("course.continue")}</Link>
  </div>
  <h3 style={{margin:0}}>{t("course.courseMap")}</h3>
  <ol style={{display:"grid",gap:8,listStyle:"none",margin:0,padding:0}}>
   {plan.map((lesson,index)=><li key={lesson.id} style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
    <span className="meta" aria-hidden="true">{String(index+1).padStart(2,"0")}</span>
    <Link to={liveCourseHref(lesson.id)+"&plan=1"} style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong>{courseDisplayTitle(lesson,locale)}</strong>{lesson.level&&<small className="meta" style={{display:"block"}}>{lesson.level}</small>}</Link>
   </li>)}
  </ol>
 </section>;
}
