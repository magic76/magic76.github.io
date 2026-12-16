// Course snapshots contain the public curriculum, not a user's saved progress.
export function hasAlternateCourse(){
 try{
  const query=new URLSearchParams(window.location.search);
  return ["lesson","briefing","study"].some(key=>query.has(key))||
   Boolean(localStorage.getItem("crew_teacher_course_progress_v1")||
    localStorage.getItem("crew_teacher_course_text_progress_v1")||
    (localStorage.getItem("crew_teacher_lang")||"英文")!=="英文");
 }catch{return true}
}
