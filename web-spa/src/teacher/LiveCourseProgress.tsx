import type {CourseLesson} from "./courseTypes";
import {use} from "react";
import {loadTeacherCourse} from "./teacherCallMaterials";
import {liveCourseCopy} from "./liveCourseGuide";

export function LiveCourseProgress({lesson,locale,canSend,send}:{lesson:CourseLesson;locale:string;canSend:boolean;send:(text:string)=>boolean}){
 const {courseDisplayMission}=use(loadTeacherCourse());
 const copy=liveCourseCopy(locale);
 return <section className="teacher-live-course-progress" aria-label={copy.outline}>
  <details><summary>{copy.outline}</summary>
   <ol>{lesson.missions.map((_,i)=><li key={i}>{courseDisplayMission(lesson,i,locale)}</li>)}</ol>
   <div className="teacher-live-course-actions">
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Explain the current point more simply, then invite a short answer.")}>{copy.repeat}</button>
    <button type="button" disabled={!canSend} onClick={()=>send("[COURSE LEARNER REQUEST] Give one or two additional useful examples.")}>{copy.examples}</button>
   </div>
  </details>
 </section>;
}
