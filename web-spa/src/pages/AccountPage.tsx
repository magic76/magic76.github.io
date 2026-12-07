import {invalidateAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {fetchAccountSession,invalidateAccountSession,type AccountSession} from "../lib/accountSession";
import {formatVoiceTime} from "../lib/guestTrial";
import{useEffect,useState}from"react";
import{Link,useLocation,useSearchParams}from"react-router-dom";
import{useTranslation}from"react-i18next";
import"./account.css";
import{GeminiConnectionPanel}from"./GeminiConnectionPanel";
export function AccountPage(){
 const {t}=useTranslation(["common","voice"]);const [query]=useSearchParams();const location=useLocation();
 const geminiFirst=location.hash==="#settings-gemini"||query.has("returnTo");
 useEffect(()=>{
  if(!geminiFirst)return;
  const frame=requestAnimationFrame(()=>document.getElementById("settings-gemini")?.scrollIntoView({block:"start",behavior:"auto"}));
  return()=>cancelAnimationFrame(frame);
 },[geminiFirst,location.hash]);
 const [state,setState]=useState<AccountSession|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [quotaRefresh,setQuotaRefresh]=useState(0);
 useEffect(()=>{
  const now=Date.now(),dayMs=86400000,offsetMs=8*3600000;
  const next=Math.floor((now+offsetMs)/dayMs+1)*dayMs-offsetMs;
  const timer=window.setTimeout(()=>setQuotaRefresh(count=>count+1),next-now+1000);
  return()=>window.clearTimeout(timer);
 },[quotaRefresh]);
 useEffect(()=>{
  if(geminiFirst)return;
  const controller=new AbortController();
  void fetchAccountSession()
   .then(s=>{if(!controller.signal.aborted)setState(s)})
   .catch(()=>{if(!controller.signal.aborted)setError(t("auth.unavailable"))})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[t,quotaRefresh,geminiFirst]);
 useEffect(()=>{
  if(geminiFirst)return;
  const refresh=()=>setQuotaRefresh(n=>n+1);
  const visible=()=>{if(document.visibilityState==="visible")refresh()};
  window.addEventListener("crew:guest-trial-used",refresh);document.addEventListener("visibilitychange",visible);
  return()=>{window.removeEventListener("crew:guest-trial-used",refresh);document.removeEventListener("visibilitychange",visible)};
 },[geminiFirst]);
 async function signOut(){
  if(busy)return;setBusy(true);setError("");
  try{
   const r=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});
   if(!r.ok)throw Error("logout");
   invalidateAccountSession();
   invalidateAdminDisplayAccess();
   setState(prev=>prev?{enabled:prev.enabled,providers:prev.providers,user:null}:prev);
  }catch{setError(t("auth.failed"))}
  finally{setBusy(false)}
 }
 const authError=query.get("auth_error");
 const signInPanel=<section className="panel section crew-account-panel" aria-label={t("auth.title")}>
   {loading?<p role="status">{t("auth.loading")}</p>:
   state?.user?<><div className="crew-account-identity"><div className="crew-account-avatar" aria-hidden="true">{state.user.name.slice(0,1).toUpperCase()}</div><div><strong>{state.user.name}</strong><small>{t("auth.signedIn")} · {state.user.provider==="google"?"Google":"GitHub"}</small></div></div>
    {state.freeVoiceTime?.status==="ready"?<section className="crew-account-trial" aria-label={t("guestTrial.title")}>
      <strong>{t("guestTrial.title")}</strong>
      {state.freeVoiceTime.availableSeconds===0
       ?<p role="status">{t("guestTrial.voiceExhausted")}</p>
       :<p role="status">{t("guestTrial.timeLeft")} · {formatVoiceTime(state.freeVoiceTime.availableSeconds)} / {formatVoiceTime(state.freeVoiceTime.dailySeconds)}</p>}
      <p>{t("guestTrial.dailyReset")}</p>
      {state.freeVoiceTime.availableSeconds===0
       ?<Link className="btn secondary small" to="/account#settings-gemini">{t("auth.byokSetup")}</Link>
       :state.freeVoiceTime.availableSeconds>0&&<Link className="btn secondary small" to="/learn">{t("guestTrial.start")}</Link>}
     </section>:state.trial&&<section className="crew-account-trial" aria-label={t("guestTrial.homeTitle")}>
      <strong>{t("guestTrial.homeTitle")}</strong>
      <p role="status">{t("auth.trialCount",{used:state.trial.used,limit:state.trial.limit})}</p>
      {(state.trial.used<state.trial.limit||Number(state.trial.resumeUntil)>Date.now())
       ?<Link className="btn secondary small" to="/learn">{t("guestTrial.start")}</Link>
       :<p role="status">{t("guestTrial.usedMemberNoCount")}</p>}
     </section>}
    <button className="btn secondary" disabled={busy} type="button" onClick={()=>void signOut()}>{t("auth.signOut")}</button></>:
   state?.enabled?<><h2>{t("auth.choose")}</h2><div className="crew-account-buttons">
    {state.providers.google&&<a className="btn crew-account-provider" href="/api/auth/google/start">Google</a>}
    {state.providers.github&&<a className="btn secondary crew-account-provider" href="/api/auth/github/start">GitHub</a>}
   </div></>:<p role="status">{t("auth.unavailable")}</p>}
   {authError&&<p role="alert" className="crew-account-error">{t(authError==="cancelled"?"auth.cancelled":"auth.failed")}</p>}
   {error&&<p role="alert" className="crew-account-error">{error}</p>}
   <p className="crew-account-privacy">{t("auth.localData")}</p>
  </section>;
 const aiPanel=<div className="crew-account-ai"><GeminiConnectionPanel section="key"/></div>;
 return <div className="crew-account-page">
  <section className="hero"><h1>{geminiFirst?t("auth.byokTitle"):t("auth.title")}</h1></section>
  {geminiFirst?aiPanel:signInPanel}
 </div>;
}
