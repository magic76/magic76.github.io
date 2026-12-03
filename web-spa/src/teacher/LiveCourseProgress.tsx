import type {CourseLesson} from "./courseTypes";
import {use} from "react";
import {loadTeacherCourse} from "./teacherCallMaterials";
import {COURSE_STAGES,liveCourseCopy} from "./liveCourseGuide";

export function LiveCourseProgress({lesson,locale,stage,canSend,send}:{lesson:CourseLesson;locale:string;stage:number|null;canSend:boolean;send:(text:string)=>boolean}){
 const {courseDisplayMission}=use(loadTeacherCourse());
 const copy=liveCourseCopy(locale);
 if(lesson.specialty)copy.stages=locale.startsWith("zh")?["課前診斷","觀念講解","練習與糾錯","獨立應用","複習回饋"]:locale.startsWith("ja")?["理解度の確認","解説","練習と訂正","応用","振り返り"]:["Diagnosis","Explanation","Practice & correction","Independent application","Recap"];
 return <section className="teacher-live-course-progress" aria-label={copy.outline}>
  {stage!==null&&<><div className="teacher-live-course-stage"><strong>{stage+1}/{COURSE_STAGES.length} · {copy.stages[stage]}</strong>
   {stage<COURSE_STAGES.length-1&&<div className="teacher-live-course-actions"><button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Move to the next stage now without claiming I mastered this one. Update the stage tool once.")}>{copy.skip} ›</button></div>}</div>
   <div className="teacher-live-course-track" role="progressbar" aria-label={copy.outline} aria-valuemin={1} aria-valuemax={COURSE_STAGES.length} aria-valuenow={stage+1} aria-valuetext={copy.stages[stage]}>{COURSE_STAGES.map((item,i)=><span key={item} data-active={i<=stage}/>)}</div></>}
  <details><summary>{copy.outline}</summary>
   {stage!==null&&<ol className="teacher-live-course-steps">{copy.stages.map((label,i)=><li key={COURSE_STAGES[i]} aria-current={i===stage?"step":undefined}>{label}</li>)}</ol>}
   <ol>{lesson.missions.map((_,i)=><li key={i}>{courseDisplayMission(lesson,i,locale)}</li>)}</ol>
   <div className="teacher-live-course-actions">
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Explain the current point more simply, then invite a short answer.")}>{copy.repeat}</button>
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Give one or two additional useful examples at the current stage.")}>{copy.examples}</button>
   </div>
  </details>
 </section>;
}
