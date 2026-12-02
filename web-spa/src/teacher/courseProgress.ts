import{COURSE_LESSONS,courseLesson,lessonsForTrack,type CourseLesson}from"./courseCatalog";
export type CourseProgress={lessonId:string;stars:number;bestScore:number;completed:boolean;lastCompletedTime:number};
const KEY="crew_teacher_course_progress_v1";
const TEXT_KEY="crew_teacher_course_text_progress_v1";
/** Device-local text completion, kept separate from scored speaking sessions. */
function textRecords():Record<string,number>{
 try{
  const data:unknown=JSON.parse(localStorage.getItem(TEXT_KEY)||"{}");
  return data&&typeof data==="object"&&!Array.isArray(data)?data as Record<string,number>:{};
 }catch{return{}}
}
function textDone(records:Record<string,number>,id:string):boolean{
 const at=records[id];return typeof at==="number"&&Number.isFinite(at)&&at>0;
}
export function textLessonCompleted(id:string):boolean{
 return textDone(textRecords(),id);
}
export function textCompletedLessons(trackId?:string):number{
 const records=textRecords();
 return COURSE_LESSONS.filter(x=>(!trackId||x.trackId===trackId)&&textDone(records,x.id)).length;
}
export function lessonCompleted(id:string):boolean{return lessonProgress(id).completed||textLessonCompleted(id)}
export function saveTextLessonProgress(id:string):boolean{
 if(!courseLesson(id)||!lessonUnlocked(id))return false;
 try{
  const data=textRecords();
  if(!textLessonCompleted(id)){data[id]=Date.now();localStorage.setItem(TEXT_KEY,JSON.stringify(data))}
  return true;
 }catch{return false}
}
function all():Record<string,CourseProgress>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return{}}}
function write(value:Record<string,CourseProgress>){localStorage.setItem(KEY,JSON.stringify(value))}
export function lessonProgress(id:string):CourseProgress{return all()[id]||{lessonId:id,stars:0,bestScore:0,completed:false,lastCompletedTime:0}}
export function saveLessonProgress(id:string,stars:number,score:number){
 const data=all(),old=lessonProgress(id);data[id]={lessonId:id,stars:Math.max(old.stars,stars),bestScore:Math.max(old.bestScore,score),completed:old.completed||stars>=1,lastCompletedTime:Date.now()};write(data);return data[id]
}
/** Count completed exchanges without judging language accuracy. */
export function completedVoiceExchanges(turns:Array<{input?:string;output?:string}>):number{
 return turns.filter(t=>Boolean(t.input?.trim()&&t.output?.trim())).length;
}
/** Local speaking practice completion, not a mastery score. */
export function saveVoicePracticeProgress(id:string,turns:Array<{input?:string;output?:string}>):boolean{
 if(!courseLesson(id)||!lessonUnlocked(id)||completedVoiceExchanges(turns)<1)return false;
 try{
  const data=all(),old=lessonProgress(id);
  data[id]={...old,completed:true,lastCompletedTime:Date.now()};
  write(data);return true;
 }catch{return false}
}
export function lessonUnlocked(id:string){
 const lesson=courseLesson(id);if(!lesson)return false;if(lesson.specialty)return true;const list=lessonsForTrack(lesson.trackId),i=list.findIndex(x=>x.id===id);if(i<=0)return true;return lessonCompleted(list[i-1].id)
}
// Read each storage record once per calculation; never cache across writes.
function completionSnapshot(){
 const scored=all(),text=textRecords();
 return (id:string)=>Boolean(scored[id]?.completed||textDone(text,id));
}
function nextFromTrack(list:CourseLesson[],done:(id:string)=>boolean){
 return list.find((lesson,i)=>!done(lesson.id)&&(lesson.specialty||i===0||done(list[i-1].id)))||null;
}
export function nextUnlockedLesson(trackId:string){return nextFromTrack(lessonsForTrack(trackId),completionSnapshot())}
export function completedLessons(trackId?:string){
 const done=completionSnapshot();return COURSE_LESSONS.filter(x=>(!trackId||x.trackId===trackId)&&done(x.id)).length;
}
export function totalStars(){const scored=all();return COURSE_LESSONS.reduce((n,x)=>n+(scored[x.id]?.stars??0),0)}
export function bestNextLesson(){
 const done=completionSnapshot();
 const trackIds=[...new Set(COURSE_LESSONS.map(x=>x.trackId))];let best:{lesson:CourseLesson;completed:number}|null=null;
 for(const id of trackIds){const list=lessonsForTrack(id),lesson=nextFromTrack(list,done);if(!lesson)continue;const completed=list.filter(x=>done(x.id)).length;if(!best||completed>best.completed)best={lesson,completed}}
 return best?.lesson||null
}
export function scoreCourseSession(lesson:CourseLesson,turns:Array<{input?:string;output?:string}>){
 // Match complete words/phrases, not substrings (e.g. "tea" inside "teacher").
 // Keep scoring deterministic; synonyms require explicit curriculum evidence.
 const student=turns.map(x=>x.input||"").join(" ").toLocaleLowerCase().normalize("NFKC");
 const tokens=(s:string)=>s.toLocaleLowerCase().normalize("NFKC").match(/[\\p{L}\\p{N}]+/gu)||[];
 const words=tokens(student);
 const hits=lesson.missions.map(m=>m.keywords.some(keyword=>{
  const phrase=tokens(keyword);
  if(!phrase.length)return false;
  return words.some((_,i)=>phrase.every((part,j)=>words[i+j]===part));
 }));
 const done=hits.filter(Boolean).length,total=Math.max(1,lesson.missions.length),score=Math.round(done/total*100);
 const stars=done===total&&done>0?3:done>=Math.ceil(total*2/3)?2:done>=1&&turns.filter(x=>x.input).length>=2?1:0;
 return{hits,done,total,score,stars}
}
