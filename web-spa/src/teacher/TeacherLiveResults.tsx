import {liveCourseHref} from "./liveCourseGuide";
import {useTranslation} from "react-i18next";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {Link,useLocation} from "react-router-dom";
import {use} from "react";
import {loadTeacherCourse} from "./teacherCallMaterials";
import type {CourseLesson} from "./courseTypes";
export type VoicePracticeResult={durationMs:number;exchanges:number;recorded:boolean};
export function TeacherLiveResults({guidedCourse=false,course,result,finishError}:{guidedCourse?:boolean;course:CourseLesson;result:VoicePracticeResult|null;finishError:boolean}){
 const portalMode=readPortalMode(useLocation().state),journey=portalState(portalMode);
 const {nextUnlockedLesson,courseDisplayTitle}=use(loadTeacherCourse());
 const {t,i18n}=useTranslation(["lesson","teacher"]);
 const retryHref=guidedCourse?liveCourseHref(course.id):"/teacher/live?mode=course&lesson="+encodeURIComponent(course.id);
 const seconds=Math.max(0,Math.floor((result?.durationMs||0)/1000));
 const elapsed=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
 const next=result?.recorded?nextUnlockedLesson(course.trackId):null;
 return <section className="report-card course-complete-card" aria-label={t("live.endingTitle")}>
  <div><h3>{t("live.endingTitle")}</h3><p>{courseDisplayTitle(course,i18n.resolvedLanguage||"en")}</p></div>
  {finishError?<p role="alert">{t("live.endFailed")}</p>:result&&<>
   <div className="report-grid" style={{gridTemplateColumns:"repeat(2,minmax(0,1fr))"}}>
    <div className="report-stat"><b>{elapsed}</b><span>{t("live.practiceDuration",{defaultValue:"Practice time"})}</span></div>
    <div className="report-stat"><b>{result.exchanges}</b><span>{t("live.practiceExchanges",{defaultValue:"Completed exchanges"})}</span></div>
   </div>
   <div className="report-body" role="status">{result.recorded?t("live.practiceRecorded",{defaultValue:"Your speaking practice is recorded (no score)."}):t("live.practiceNotRecorded",{defaultValue:"This session was not recorded as lesson completion."})}</div>
  </>}
  <div className="actions">
   {next&&<Link className="btn primary small" to={"/teacher/course?lesson="+encodeURIComponent(next.id)} state={journey}>{t("live.course.next")}</Link>}
   {result&&<Link reloadDocument={!portalMode} className="btn secondary small" to={retryHref} state={journey}>{t("learnToday.retryLesson")}</Link>}
   <Link className="btn secondary small" to={"/teacher/course?lesson="+encodeURIComponent(course.id)} state={journey}>{t("live.course.map")}</Link>
   {portalMode?<Link className="btn secondary small" to="/portal" state={journey}>{t("common:nav.home")}</Link>:<Link className="btn secondary small" to="/learn">{t("lesson:learnToday.backToLearn")}</Link>}
  </div>
 </section>;
}
