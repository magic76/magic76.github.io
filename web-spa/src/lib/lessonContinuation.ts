// Same-tab OAuth continuation, fixed destinations only. This grants no access.
declare const __LESSON_SLUGS__:string[];
const lessonSlugs=__LESSON_SLUGS__;
export function lessonReturn(slug:string){
 return lessonSlugs.includes(slug)?"/learn/"+slug+"?step=speak":undefined;
}
const key="koolo-lesson-return";
export function rememberLesson(slug:string){
 try{sessionStorage.setItem(key,JSON.stringify({slug,at:Date.now()}))}catch{/* storage disabled */}
}
export function takeLesson(){
 try{
  const raw=sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  if(!raw)return;
  const {slug,at}=JSON.parse(raw);
  const age=Date.now()-at;
  if(age>=0&&age<600_000)return lessonReturn(slug);
 }catch{/* storage disabled */}
}
