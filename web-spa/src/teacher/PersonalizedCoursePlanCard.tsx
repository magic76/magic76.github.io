import {use} from "react";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadInitialEnglishAssessment,type EnglishAssessmentResult} from "./englishAssessmentResult";
import {EnglishAssessmentRadar} from "./EnglishAssessmentRadar";
import {ASSESSMENT_AXES} from "../live/assessmentMeta.mjs";
import {personalMemoryEnabled} from "./studentMemory";
import {placementSummary,type PlacementAnswer} from "./coursePlacementContext";
import {loadTeacherCourse} from "./teacherCallMaterials";
import {liveCourseHref} from "./liveCourseMeta";
import {selectPersonalizedLesson} from "./personalizedCoursePlan";
import {readPersonalizedProgress,selectDuePersonalizedReview,summarizePersonalizedPractice} from "./personalizedProgress";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {Icon} from "../components/Icon";
import "./personalizedCoursePlan.css";

export function PersonalizedCoursePlanCard({assessment,answers,compact=false}:{assessment:EnglishAssessmentResult;answers:PlacementAnswer[]|null;compact?:boolean}){
 const journey={...portalState(readPortalMode(useLocation().state)),startVoice:true};
 const {t,i18n}=useTranslation("teacher");
 const {COURSE_LESSONS,courseDisplayTitle,courseDisplayDescription}=use(loadTeacherCourse());
 const labelsReady=useRouteNamespace("lesson");
 const progress=readPersonalizedProgress();
 const review=selectDuePersonalizedReview(progress,COURSE_LESSONS);
 const {plan,first,reviewing}=selectPersonalizedLesson(assessment,answers?placementSummary(answers):[],COURSE_LESSONS,progress,review);
 const locale=i18n.resolvedLanguage||"en";
 const initial=loadInitialEnglishAssessment(personalMemoryEnabled());
 const stats=summarizePersonalizedPractice(progress,COURSE_LESSONS);
 const last=stats.latest&&COURSE_LESSONS.find(lesson=>lesson.id===stats.latest?.id);
 const seconds=stats.durationMs===null?null:Math.floor(stats.durationMs/1000);
 const duration=seconds===null?"—":Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
 const a=(key:string)=>t("englishAssessment."+key);
 if(!first)return null;
 return <section aria-label={t("englishAssessment.planTitle")} className="crew-personalized-course-plan" style={{display:"grid",gap:12}}>
  <div className="panel" style={{display:"grid",gap:8,padding:16}}>
   <p className="meta" style={{margin:0}}>{review&&labelsReady?t("lesson:learnToday.reviewTitle"):t(reviewing?"course.review":"course.nextLesson")}</p>
   <h3 style={{margin:0}}>{courseDisplayTitle(first,locale)}</h3>
   <p style={{margin:0}}>{courseDisplayDescription(first,locale)}</p>
   <Link className="btn primary" to={liveCourseHref(first.id)+"&plan=1"} state={journey}><Icon name="mic"/><span>{t(reviewing?"course.liveReview":"course.liveContinue")}</span></Link>
  </div>
  <section className="crew-growth-panel">
   <EnglishAssessmentRadar result={assessment} initial={initial} initialLabel={a("growthInitial")} latestLabel={a("growthLatest")} title={a("chartTitle")} labels={ASSESSMENT_AXES.map(skill=>a(skill))} unassessed={a("notAssessed")}/>
   <p className="meta">{a("chartNote")}</p>
   {!initial&&<p className="meta">{a("growthCompare")}</p>}
   {assessment.focus.length>0&&<p><strong>{a("practiceNext")}</strong> {assessment.focus.map(f=>a(f)).join(" · ")}</p>}
   <Link className="btn secondary small" to="/teacher/live?intent=assessment">{a("retake")}</Link>
  </section>
  <section className="crew-growth-panel">
   <h3>{a("growthPractice")}</h3>
   <div className="crew-growth-stats">
    <div><strong>{duration}</strong><small>{a("growthTime")}</small></div>
    <div><strong>{stats.days}</strong><small>{a("growthDays")}</small></div>
    <div><strong>{stats.topics}</strong><small>{a("growthTopics")}</small></div>
   </div>
   <p className="meta">{a("growthNote")}</p>
   {stats.latest&&last&&<div className="crew-growth-last"><h3>{a("growthLast")}</h3><strong>{courseDisplayTitle(last,locale)}</strong><small>{a("growthExchanges")}: {stats.latest.exchanges} · {a("growthCorrections")}: {stats.latest.corrections}</small></div>}
  </section>
  {!compact&&<details className="crew-growth-topics"><summary>{t("course.courseMap")}</summary>
  <ol style={{display:"grid",gap:8,listStyle:"none",margin:0,padding:0}}>
   {plan.map(lesson=><li key={lesson.id} style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
    <Link to={liveCourseHref(lesson.id)+"&plan=1"} state={journey} aria-current={lesson.id===first.id?"step":undefined} style={{flex:1,minWidth:0,overflowWrap:"anywhere"}}><strong>{courseDisplayTitle(lesson,locale)}</strong>{(lesson.level||progress[lesson.id])&&<small className="meta" style={{display:"block"}}>{lesson.level}{lesson.level&&progress[lesson.id]?" · ":""}{progress[lesson.id]&&<>{labelsReady?t("lesson:live.practiceExchanges"):""} {progress[lesson.id].exchanges}{progress[lesson.id].practiced?" · "+t("course.review"):""}</>}</small>}</Link>
   </li>)}
  </ol></details>}
 </section>;
}
