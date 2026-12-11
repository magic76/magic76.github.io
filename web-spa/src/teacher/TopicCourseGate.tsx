import type{ReactNode}from"react";
import{Navigate,useLocation,useSearchParams}from"react-router-dom";
import{readCustomScenario}from"./customScenario";
import{useTeacherStore}from"../store/teacherStore";
import type{CourseLesson}from"./courseTypes";
/** Gate before the call mounts: no mic or AI requests for an incompatible topic. */
export function TopicCourseGate({children,lesson}:{children:ReactNode;lesson:CourseLesson|null}){
 const [params]=useSearchParams(),target=useTeacherStore(s=>s.targetLanguage),{state}=useLocation();
 if(params.has("custom")&&!readCustomScenario(params,state))return <Navigate to="/teacher/course" replace/>;
 if(params.has("grammar")&&target!=="英文")return <Navigate to="/learn" replace/>;
 if(lesson?.specialty&&target!=="英文")return <Navigate to="/learn" replace/>;
 if(lesson?.specialty&&params.get("chat")==="text")return <Navigate to={"/teacher/course/"+lesson.trackId+"?briefing="+encodeURIComponent(lesson.id)+"#teaching-material"} replace/>;
 return <>{children}</>;
}
