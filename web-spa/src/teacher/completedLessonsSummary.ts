import {COURSE_PROGRESS_IDS} from "./courseProgressIds";
const KEY="crew_teacher_course_progress_v1";
const TEXT_KEY="crew_teacher_course_text_progress_v1";
function localObject<T>(key:string):Record<string,T>{
 try{
  const value:unknown=JSON.parse(localStorage.getItem(key)||"{}");
  return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,T>:{};
 }catch{return{}}
}
/** Mirrors completedLessons without loading courseCatalog or scoring logic. */
export function completedLessonsSummary(trackId?:string):number{
 const voice=localObject<{completed?:unknown}>(KEY),text=localObject<number>(TEXT_KEY);
 return COURSE_PROGRESS_IDS.filter(([id,track])=>(!trackId||track===trackId)&&
  (Boolean(voice[id]?.completed)||(typeof text[id]==="number"&&Number.isFinite(text[id])&&text[id]>0))).length;
}
