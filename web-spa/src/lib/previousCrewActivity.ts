/** Shared first-run device activity check. Fails closed when local storage is blocked. */
export function hasPreviousCrewActivity():boolean{
 try{
  const prefixes=["crew_teacher_","crew_story_","crew_fortune_","crew_friend_","crew_home_last_activity_","crew_gemini_"];
  for(const storage of [localStorage,sessionStorage]){
   for(let index=0;index<storage.length;index++){
    const key=storage.key(index)||"";
    if(key!=="crew_teacher_spa_state"&&prefixes.some(prefix=>key.startsWith(prefix)))return true;
   }
  }
  return Boolean(localStorage.getItem("koolo_prescription_v1")||sessionStorage.getItem("koolo_prescription_v1")||localStorage.getItem("crew_pwa_engaged_v1"));
 }catch{return true}
}
