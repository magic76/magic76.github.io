import{useEffect,useRef,useState,type ComponentProps}from"react";
import{evaluateCourseSession}from"./courseEvaluation";
import{ensureCore,geminiKey}from"../lib/runtime";
import{topicTextPolicy}from"./liveCourseGuide";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{TextChatPanel}from"../live/TextChatPanel";
import{readSessionTranscript}from"../live/sessionTranscript";
import{lessonUnlocked,nextUnlockedLesson,saveTextLessonProgress,textLessonCompleted}from"./courseProgress";
import{textCourseTasksDone}from"./courseTextAssessment.mjs";
import type{CourseLesson}from"./courseCatalog";
import"./learningFlow.css";

type Props=ComponentProps<typeof TextChatPanel>&{course:CourseLesson|null};

/** Text-course progress does not create any speaking assessment or duration. */
export function TeacherTextCourseChat({course,onExchange,...chat}:Props){
 const{t,i18n}=useTranslation("lesson");
 const zh=(i18n.resolvedLanguage||"en").startsWith("zh");
 const[checking,setChecking]=useState(false),[assessment,setAssessment]=useState("");
 const checkingRef=useRef(false);
 const scope=course?"teacher:course:"+course.id:"";
 const[done,setDone]=useState(()=>Boolean(course&&textLessonCompleted(course.id)));
 useEffect(()=>setDone(Boolean(course&&textLessonCompleted(course.id))),[course?.id]);
 const onCompletedExchange=()=>{
  try{onExchange?.()}catch{/* Auxiliary callbacks must not block progress. */}
  if(!course||course.specialty||done||!lessonUnlocked(course.id))return;
  if(!textCourseTasksDone(course.missions,readSessionTranscript(scope)))return;
  if(saveTextLessonProgress(course.id))setDone(true);
 };
 const checkTopic=async()=>{
  if(!course?.specialty||done||checkingRef.current)return;
  if(!geminiKey()){setAssessment(zh?"可免費練習；正式成果評估目前需要在設定中加入 Gemini API Key。":"Free practice is available. Verified assessment currently requires your own Gemini API key in settings.");return;}
  checkingRef.current=true;setChecking(true);setAssessment("");
  try{const turns:Array<{input:string;output:string}>=[];let pending="";for(const m of readSessionTranscript(scope)){if(m.role==="user")pending=m.text;else if(m.role==="assistant"&&pending){turns.push({input:pending,output:m.text});pending="";}}
   if(turns.length<(course.specialty==="writing"?4:3)){setAssessment(zh?"先完成引導練習和獨立新題。":"Complete guided practice and a new independent task first.");return;}
   await ensureCore();
   const result=await evaluateCourseSession(course,turns,undefined,"text");
   if(result.stars===3&&saveTextLessonProgress(course.id))setDone(true);else setAssessment(zh?"尚未驗證所有目標，請繼續練習及修改。":"Not all goals are verified yet. Continue practicing and revising.");
  }catch{setAssessment(zh?"評估服務未就緒，請確認 AI 連線後重試。":"Assessment unavailable. Check your AI connection and retry.");}finally{checkingRef.current=false;setChecking(false)}
 };
 const next=course&&done?nextUnlockedLesson(course.trackId):null;
 const href=next?"/teacher/course?briefing="+encodeURIComponent(next.id)
  :"/teacher/course?lesson="+encodeURIComponent(course?.id||"");
 const feedback=course&&done?<div className="crew-course-text-feedback" role="status">
  <strong>{t("live.textCourseDone")}</strong>
  <Link className="btn primary" to={href}>{t(next?"live.textCourseNext":"live.textCourseMap")}</Link>
 </div>:course?.specialty?<div className="crew-course-text-feedback"><button type="button" className="btn secondary" disabled={checking} onClick={()=>void checkTopic()}>{checking?(zh?"評估中…":"Checking…"):(zh?"檢查學習成果":"Check my work")}</button>{assessment&&<p role="status">{assessment}</p>}</div>:null;
 return <TextChatPanel {...chat} system={course?.specialty?chat.system+"\n"+topicTextPolicy(course):chat.system} autoStarter={course?.specialty?(zh?"請開始這堂課，先給我診斷題。":"Start this lesson with a diagnostic task."):chat.autoStarter} sessionScope={scope} onExchange={onCompletedExchange} completionFeedback={feedback}/>;
}
