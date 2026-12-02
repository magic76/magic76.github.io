import type{ReactNode}from"react";
import{Navigate,useSearchParams}from"react-router-dom";
import{useTeacherStore}from"../store/teacherStore";
import{courseLesson}from"./courseCatalog";
/** Gate before the call mounts: no mic or AI requests for an incompatible topic. */
export function TopicCourseGate({children}:{children:ReactNode}){
 const [params]=useSearchParams(),target=useTeacherStore(s=>s.targetLanguage),lesson=courseLesson(params.get("lesson")||"");
 if(params.has("grammar")&&target!=="英文")return <Navigate to="/learn" replace/>;
 if(lesson?.specialty&&target!=="英文")return <Navigate to="/learn" replace/>;
 if(lesson?.specialty&&params.get("chat")==="text")return <Navigate to={"/teacher/course/"+lesson.trackId+"?briefing="+encodeURIComponent(lesson.id)+"#teaching-material"} replace/>;
 return <>{children}</>;
}
