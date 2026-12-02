import{use,useEffect,useState,type ComponentProps}from"react";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{TextChatPanel}from"../live/TextChatPanel";
import{readSessionTranscript}from"../live/sessionTranscript";
import{loadTeacherCourse}from"./teacherCallMaterials";
import{textCourseTasksDone}from"./courseTextAssessment.mjs";
import type{CourseLesson}from"./courseTypes";
import"./learningFlow.css";
type Props=ComponentProps<typeof TextChatPanel>&{course:CourseLesson|null};
/** Legacy scenario text progress only; topic study material is static. */
export function TeacherTextCourseChat({course,onExchange,...chat}:Props){
 const{t}=useTranslation("lesson");
 const scope=course?"teacher:course:"+course.id:"";
 const api=course?use(loadTeacherCourse()):null,courseId=course?.id;
 const[done,setDone]=useState(()=>Boolean(courseId&&api?.textLessonCompleted(courseId)));
 useEffect(()=>setDone(Boolean(courseId&&api?.textLessonCompleted(courseId))),[courseId,api]);
 const onCompletedExchange=()=>{
  try{onExchange?.()}catch{/* Auxiliary callbacks must not block progress. */}
  if(!course||!api||course.specialty||done||!api.lessonUnlocked(course.id))return;
  if(!textCourseTasksDone(course.missions,readSessionTranscript(scope)))return;
  if(api.saveTextLessonProgress(course.id))setDone(true);
 };
 const next=course&&done?api?.nextUnlockedLesson(course.trackId):null;
 const href=next?"/teacher/course?briefing="+encodeURIComponent(next.id):"/teacher/course?lesson="+encodeURIComponent(course?.id||"");
 const feedback=course&&done?<div className="crew-course-text-feedback" role="status"><strong>{t("live.textCourseDone")}</strong><Link className="btn primary" to={href}>{t(next?"live.textCourseNext":"live.textCourseMap")}</Link></div>:null;
 return <TextChatPanel {...chat} sessionScope={scope} onExchange={onCompletedExchange} completionFeedback={feedback}/>;
}
