import {lessonReturn,rememberLesson,takeLesson} from "../lib/lessonContinuation";
import {rememberTeacherVoiceSignIn,takeTeacherVoiceSignIn,TEACHER_VOICE_CONTINUATION,TEACHER_VOICE_ROUTE} from "../lib/teacherVoiceSignIn";
import {clearLegacySpeakingLevels} from "../teacher/speakingLevelMemory";
import {invalidateAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {isCrewAndroidShell} from "../lib/platform";
import {isCrewStandalone} from "../runtime/pwa";
import {accountProviderName,fetchAccountSession,invalidateAccountSession,type AccountSession} from "../lib/accountSession";
import{useEffect,useRef,useState,type MouseEvent}from"react";
import {trackUsageEvent} from "../analytics/usage";
import {funnelSourceDetail} from "./startFunnelSource";
import {rememberCameraCompanionSignIn,takeCameraCompanionSignIn} from "../lib/cameraCompanionSignIn";
import {CAMERA_COMPANION_HOME_ROUTE} from "../teacher/cameraCompanionEntry";
import{useLocation,useNavigate,useSearchParams}from"react-router-dom";
import{accountAuthNoticeKey,consumeAccountAuthError,readLineAuthCode}from"../lib/accountAuthNotice";
import{useTranslation}from"react-i18next";
import"./account.css";
import{GeminiConnectionPanel}from"./GeminiConnectionPanel";
import{AccountLinkPanel}from"./AccountLinkPanel";
import{LinePwaSignIn}from"./LinePwaSignIn";
import{readLastSignInMethod,rememberConfirmedSignIn}from"./lastSignInMethod";
const locationOriginIsKoolo=()=>window.location.origin==="https://koolo.app";
export function AccountPage({onTeacherVoiceSignIn}:{onTeacherVoiceSignIn?:()=>void}={}){
 const {t}=useTranslation(["common","voice"]);const [query]=useSearchParams();const location=useLocation(),navigate=useNavigate();
 const geminiFirst=location.hash==="#settings-gemini"||query.has("returnTo");
 useEffect(()=>{
  if(!geminiFirst)return;
  const frame=requestAnimationFrame(()=>document.getElementById("settings-gemini")?.scrollIntoView({block:"start",behavior:"auto"}));
  return()=>cancelAnimationFrame(frame);
 },[geminiFirst,location.hash]);
 const [state,setState]=useState<AccountSession|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  if(geminiFirst)return;
  const controller=new AbortController();
  void fetchAccountSession()
   .then(s=>{if(!controller.signal.aborted)setState(s)})
   .catch(()=>{if(!controller.signal.aborted)setError(t("auth.unavailable"))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[t,geminiFirst]);
 useEffect(()=>{rememberConfirmedSignIn(state)},[state]);
 useEffect(()=>{
  if(!state?.enabled||!state.user?.id)return;
  try{
   if(sessionStorage.getItem("crew_login_pending_v1")!=="1")return;
   sessionStorage.removeItem("crew_login_pending_v1");
  }catch{return}
  trackUsageEvent("login_complete",funnelSourceDetail());
 },[state]);
 const lineAttemptUntil=useRef(0);
 const pwaLineFallback=isCrewStandalone()&&!isCrewAndroidShell();
 const pwaLineHandoff=pwaLineFallback&&locationOriginIsKoolo();
 useEffect(()=>{
  if(geminiFirst||!pwaLineFallback)return;
  let active=true;
  const recheck=()=>{
   if(document.visibilityState!=="visible"||lineAttemptUntil.current<=Date.now())return;
   void fetchAccountSession({fresh:true}).then(s=>{
    if(active&&s.enabled&&s.user){lineAttemptUntil.current=0;setState(s);setError("");setAuthNotice(null);}
   }).catch(()=>{/* The account page remains available for a manual retry. */});
  };
  document.addEventListener("visibilitychange",recheck);
  window.addEventListener("pageshow",recheck);
  return()=>{active=false;document.removeEventListener("visibilitychange",recheck);window.removeEventListener("pageshow",recheck);};
 },[geminiFirst,pwaLineFallback]);
 const [authNotice,setAuthNotice]=useState(()=>query.get("auth_error"));
 const [lineAuthCode,setLineAuthCode]=useState(()=>readLineAuthCode(query));
 useEffect(()=>{
  if(geminiFirst)return;
  const next=consumeAccountAuthError(new URLSearchParams(location.search));
  if(!next)return;
  const params=new URLSearchParams(location.search);
  setAuthNotice(params.get("auth_error"));
  setLineAuthCode(readLineAuthCode(params));
  const search=next.toString();
  navigate({pathname:location.pathname,search:search?"?"+search:"",hash:location.hash},{replace:true,state:location.state});
 },[geminiFirst,location,navigate]);
 async function signOut(){
  if(busy)return;setBusy(true);setError("");setAuthNotice(null);
  try{
   const r=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});
   if(!r.ok)throw Error("logout");
   invalidateAccountSession();
   clearLegacySpeakingLevels();
   invalidateAdminDisplayAccess();
   setState(prev=>prev?{enabled:prev.enabled,providers:prev.providers,user:null}:prev);
  }catch{setError(t("auth.signOutFailed"))}
  finally{setBusy(false)}
 }
 const lessonSlug=query.get("continue")?.match(/^lesson-([a-z0-9-]+)$/)?.[1]||"";
 const lessonContinuation=lessonReturn(lessonSlug);
 const cameraContinuation=query.get("continue")==="camera-companion";
 const teacherContinuation=Boolean(onTeacherVoiceSignIn)||query.get("continue")===TEACHER_VOICE_CONTINUATION;
 const rememberContinuation=()=>{
  takeLesson();
  if(lessonContinuation){takeTeacherVoiceSignIn();takeCameraCompanionSignIn();rememberLesson(lessonSlug)}
  if(cameraContinuation){takeTeacherVoiceSignIn();rememberCameraCompanionSignIn();}
  if(teacherContinuation){takeCameraCompanionSignIn();rememberTeacherVoiceSignIn();}
 };
 const markVoiceContinuation=(event:MouseEvent<HTMLAnchorElement>)=>{
  if(event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
   rememberContinuation();
   try{sessionStorage.setItem("crew_login_pending_v1","1")}catch{/* Optional attribution marker. */}
  }
 };
 const markLineAttempt=(event:MouseEvent<HTMLAnchorElement>)=>{
  markVoiceContinuation(event);
  if(pwaLineFallback&&event.button===0&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)lineAttemptUntil.current=Date.now()+600_000;
 };
 useEffect(()=>{
  if(geminiFirst||loading)return;
  if(authNotice){takeLesson();takeCameraCompanionSignIn();takeTeacherVoiceSignIn();return}
  if(!state?.enabled||!state.user?.id)return;
  const pendingCamera=takeCameraCompanionSignIn(),pendingTeacher=takeTeacherVoiceSignIn();
  const pendingLesson=takeLesson();
  const lesson=lessonContinuation||(!teacherContinuation&&!cameraContinuation&&pendingLesson);
  if(lesson)navigate(lesson,{replace:true});
  else if(cameraContinuation||(!teacherContinuation&&pendingCamera))navigate(CAMERA_COMPANION_HOME_ROUTE,{replace:true});
  else if(teacherContinuation||pendingTeacher){
   navigate(TEACHER_VOICE_ROUTE,{replace:true,state:{confirmVoiceStart:true}});
   onTeacherVoiceSignIn?.();
  }
 },[lessonContinuation,authNotice,cameraContinuation,teacherContinuation,geminiFirst,loading,navigate,onTeacherVoiceSignIn,state]);
 const noticeKey=!loading&&state?accountAuthNoticeKey(authNotice,Boolean(state.user)):null;
 const lastMethod=!loading&&state?.enabled&&!state.user?readLastSignInMethod():null;
 const lastBadge=<span className="crew-account-last-provider">{t("auth.lastProvider")}</span>;
 const signInPanel=<><section className="panel section crew-account-panel" aria-label={t("auth.title")}>
   {loading?<p role="status">{t("auth.loading")}</p>:
   state?.user?<><div className="crew-account-identity"><div className="crew-account-avatar" aria-hidden="true">{state.user.name.slice(0,1).toUpperCase()}</div><div><strong>{state.user.name}</strong><small>{t("auth.signedIn")} · {accountProviderName(state.user.provider)}</small></div></div>
    <button className="btn secondary" disabled={busy} type="button" onClick={()=>void signOut()}>{t("auth.signOut")}</button></>:
   state?.enabled?<>{!onTeacherVoiceSignIn&&<h2>{t("auth.choose")}</h2>}<div className="crew-account-buttons">
    {state.providers.google&&<a className="btn crew-account-provider" href="/api/auth/google/start" onClick={markVoiceContinuation}>Google{lastMethod==="google"&&lastBadge}</a>}
    {state.providers.github&&<a className="btn secondary crew-account-provider" href="/api/auth/github/start" onClick={markVoiceContinuation}>GitHub{lastMethod==="github"&&lastBadge}</a>}
    {state.providers.line&&<>{pwaLineHandoff?<LinePwaSignIn
     lastUsed={lastMethod==="line"}
     onStart={rememberContinuation}
     onSignedIn={async()=>{
      invalidateAccountSession();
      const session=await fetchAccountSession({fresh:true});
      if(!session.user)throw Error("LINE session missing");
      setAuthNotice(null);setLineAuthCode(null);setError("");setState(session);
     }}/>:<a className="btn secondary crew-account-provider" href="/api/auth/line/start" onClick={markLineAttempt}>LINE{lastMethod==="line"&&lastBadge}</a>}</>}
   </div><p className="crew-account-link-hint">{t("auth.existingAccountHint")}</p></>:<p role="status">{t("auth.unavailable")}</p>}
   {noticeKey&&<p role="alert" className="crew-account-error">{t(noticeKey)}{lineAuthCode&&<> <code>LINE {lineAuthCode}</code></>}</p>}
   {error&&<p role="alert" className="crew-account-error">{error}</p>}
   <p className="crew-account-privacy">{t("auth.localData")}</p>
  </section>
  {!onTeacherVoiceSignIn&&state?.user&&<AccountLinkPanel key={state.user.id} available={state.providers}/>}
 </>;
 if(onTeacherVoiceSignIn)return state?.user?null:signInPanel;
 const aiPanel=<div className="crew-account-ai"><GeminiConnectionPanel section="key"/></div>;
 return <div className="crew-account-page">
  <section className="hero"><h1>{geminiFirst?t("auth.byokTitle"):t("auth.title")}</h1></section>
  {geminiFirst?aiPanel:signInPanel}
 </div>;
}
