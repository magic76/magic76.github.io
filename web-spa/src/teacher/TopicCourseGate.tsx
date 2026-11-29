import type{ReactNode}from"react";
import{Navigate,useSearchParams}from"react-router-dom";
import{useTeacherStore}from"../store/teacherStore";
import{courseLesson}from"./courseCatalog";
/** Gate before the call mounts: no mic or AI requests for an incompatible topic. */
export function TopicCourseGate({children}:{children:ReactNode}){
 const [params]=useSearchParams(),target=useTeacherStore(s=>s.targetLanguage),lesson=courseLesson(params.get("lesson")||"");
 if(lesson?.specialty&&target!=="英文")return <Navigate to="/learn" replace/>;
 if(lesson?.specialty==="writing"&&params.get("chat")!=="text"){const next=new URLSearchParams(params);next.set("chat","text");return <Navigate to={"/teacher/live?"+next.toString()} replace/>;}
 return <>{children}</>;
}
