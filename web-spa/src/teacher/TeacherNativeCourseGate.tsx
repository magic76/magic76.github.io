import {use,type ReactNode} from "react";
import {useSearchParams} from "react-router-dom";
import {useTeacherStore} from "../store/teacherStore";
import type {CourseLesson} from "./courseTypes";

type ExplanationMap=Record<string,{overview:string;phrases:Record<string,string>}>;
let travelPending:Promise<ExplanationMap>|undefined;
function loadTravelExplanations(){
 return travelPending??=import("./explanations/zh-TW/travel.json")
  .then(module=>module.default as ExplanationMap)
  .catch(error=>{travelPending=undefined;throw error});
}

/** Suspend before establishing Live so the first teacher prompt includes the native hint. */
export function TeacherNativeCourseGate({lesson,children}:{lesson:CourseLesson|null;children:(hint:string)=>ReactNode}){
 const [params]=useSearchParams(),nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const guided=Boolean(lesson&&(params.get("mode")==="guided-course"||lesson.specialty));
 const entry=guided&&nativeLanguage==="zh-TW"&&lesson?.trackId==="travel"?use(loadTravelExplanations())[lesson.id]:undefined;
 const phrases=entry?(lesson?.warmupPhrases||[]).map(phrase=>phrase.en+": "+(entry.phrases[phrase.en]||"")).join("\n"):"";
 const hint=entry?entry.overview+(phrases?"\n"+phrases:""):"";
 return <>{children(hint)}</>;
}
