import type {CourseLesson} from "./courseTypes";
import {courseDisplayMission} from "./courseLocale";
import {COURSE_STAGES,liveCourseCopy} from "./liveCourseGuide";

export function LiveCourseProgress({lesson,locale,stage,canSend,send}:{lesson:CourseLesson;locale:string;stage:number|null;canSend:boolean;send:(text:string)=>boolean}){
 const copy=liveCourseCopy(locale);
 if(lesson.specialty)copy.stages=locale.startsWith("zh")?["課前診斷","觀念講解","練習與糾錯","獨立應用","複習回饋"]:["Diagnosis","Explanation","Practice & correction","Independent application","Recap"];
 return <section className="teacher-live-course-progress" aria-label={copy.outline}>
  {stage!==null&&<><div className="teacher-live-course-stage"><strong>{stage+1}/{COURSE_STAGES.length} · {copy.stages[stage]}</strong></div>
   <div className="teacher-live-course-track" role="progressbar" aria-label={copy.outline} aria-valuemin={1} aria-valuemax={COURSE_STAGES.length} aria-valuenow={stage+1} aria-valuetext={copy.stages[stage]}>{COURSE_STAGES.map((item,i)=><span key={item} data-active={i<=stage}/>)}</div></>}
  <details><summary>{copy.outline}</summary>
   <ol>{lesson.missions.map((_,i)=><li key={i}>{courseDisplayMission(lesson,i,locale)}</li>)}</ol>
   <div className="teacher-live-course-actions">
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Explain the current point more simply, then invite a short answer.")}>{copy.repeat}</button>
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Give one or two additional useful examples at the current stage.")}>{copy.examples}</button>
    {stage!==null&&stage<COURSE_STAGES.length-1&&<button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Move to the next stage now without claiming I mastered this one. Update the stage tool once.")}>{copy.skip}</button>}
   </div>
  </details>
 </section>;
}
