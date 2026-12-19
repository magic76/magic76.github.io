// Same-tab, one-shot continuation to a fixed route, not a general redirect.
export const TEACHER_VOICE_ROUTE="/teacher/live?intent=continue";
export const TEACHER_VOICE_CONTINUATION="teacher-voice";
const KEY="koolo-teacher-voice-sign-in";
const MAX_AGE_MS=10*60*1000;

export function teacherVoiceSignInTo(pathname:string,search:string){
 return pathname.replace(/\/$/,"")+search===TEACHER_VOICE_ROUTE
  ?"/account?continue="+TEACHER_VOICE_CONTINUATION:"/account";
}

export function rememberTeacherVoiceSignIn(now=Date.now()){
 try{sessionStorage.setItem(KEY,String(now))}catch{/* storage can be disabled */}
}

export function takeTeacherVoiceSignIn(now=Date.now()){
 try{
  const value=sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  const age=now-Number(value);
  return value!==null&&Number.isFinite(age)&&age>=0&&age<MAX_AGE_MS;
 }catch{return false}
}
