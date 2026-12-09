import {clearLegacySpeakingLevels} from "../teacher/speakingLevelMemory";
import {invalidateAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {fetchAccountSession,invalidateAccountSession,type AccountSession} from "../lib/accountSession";
import{useEffect,useState}from"react";
import{useLocation,useSearchParams}from"react-router-dom";
import{useTranslation}from"react-i18next";
import"./account.css";
import{GeminiConnectionPanel}from"./GeminiConnectionPanel";
import{AccountLinkPanel}from"./AccountLinkPanel";
export function AccountPage(){
 const {t}=useTranslation(["common","voice"]);const [query]=useSearchParams();const location=useLocation();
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
 async function signOut(){
  if(busy)return;setBusy(true);setError("");
  try{
   const r=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});
   if(!r.ok)throw Error("logout");
   invalidateAccountSession();
   clearLegacySpeakingLevels();
   invalidateAdminDisplayAccess();
   setState(prev=>prev?{enabled:prev.enabled,providers:prev.providers,user:null}:prev);
  }catch{setError(t("auth.failed"))}
  finally{setBusy(false)}
 }
 const authError=query.get("auth_error");
 const signInPanel=<><section className="panel section crew-account-panel" aria-label={t("auth.title")}>
   {loading?<p role="status">{t("auth.loading")}</p>:
   state?.user?<><div className="crew-account-identity"><div className="crew-account-avatar" aria-hidden="true">{state.user.name.slice(0,1).toUpperCase()}</div><div><strong>{state.user.name}</strong><small>{t("auth.signedIn")} · {state.user.provider==="google"?"Google":"GitHub"}</small></div></div>
    <button className="btn secondary" disabled={busy} type="button" onClick={()=>void signOut()}>{t("auth.signOut")}</button></>:
   state?.enabled?<><h2>{t("auth.choose")}</h2><div className="crew-account-buttons">
    {state.providers.google&&<a className="btn crew-account-provider" href="/api/auth/google/start">Google</a>}
    {state.providers.github&&<a className="btn secondary crew-account-provider" href="/api/auth/github/start">GitHub</a>}
   </div></>:<p role="status">{t("auth.unavailable")}</p>}
   {authError&&<p role="alert" className="crew-account-error">{t(authError==="cancelled"?"auth.cancelled":"auth.failed")}</p>}
   {error&&<p role="alert" className="crew-account-error">{error}</p>}
   <p className="crew-account-privacy">{t("auth.localData")}</p>
  </section>
  {state?.user&&<AccountLinkPanel key={state.user.id} available={state.providers}/>}
 </>;
 const aiPanel=<div className="crew-account-ai"><GeminiConnectionPanel section="key"/></div>;
 return <div className="crew-account-page">
  <section className="hero"><h1>{geminiFirst?t("auth.byokTitle"):t("auth.title")}</h1></section>
  {geminiFirst?aiPanel:signInPanel}
 </div>;
}
