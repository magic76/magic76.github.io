import {useState,type FormEvent} from "react";
import {useTranslation} from "react-i18next";

export function LinePwaSignIn({onStart,onSignedIn,lastUsed=false}:{onStart:()=>void;onSignedIn:()=>Promise<void>;lastUsed?:boolean}){
 const {t}=useTranslation("common");
 const [code,setCode]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 async function finish(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy)return;
  setBusy(true);setError(false);
  try{
   const result=await fetch("/api/auth/line/pwa-finish",{
    method:"POST",credentials:"same-origin",headers:{"X-Koolo-PWA-Exchange":"1"},body:new URLSearchParams({code})
   });
   if(!result.ok)throw Error("LINE handoff");
   await onSignedIn();
  }catch{setError(true)}
  finally{setBusy(false)}
 }
 return <>
  <form className="crew-account-line-start" method="post" action="/api/auth/line/pwa" onSubmit={onStart}>
   <button type="submit" className="btn secondary crew-account-provider">LINE{lastUsed&&<span className="crew-account-last-provider">{t("auth.lastProvider")}</span>}</button>
  </form>
  <details className="crew-account-line-finish">
   <summary>{t("auth.lineHandoffTitle")}</summary>
   <form onSubmit={e=>void finish(e)}>
    <label htmlFor="line-handoff-code">{t("auth.lineHandoffHint")}</label>
    <input id="line-handoff-code" value={code} onChange={e=>setCode(e.target.value.toUpperCase())}
     autoCapitalize="characters" autoComplete="off" spellCheck={false} pattern="[A-HJ-NP-Z2-9]{10}" maxLength={10} required/>
    <button type="submit" className="btn secondary" disabled={busy}>{t("auth.lineHandoffFinish")}</button>
    {error&&<p role="alert">{t("auth.lineHandoffError")}</p>}
   </form>
  </details>
 </>;
}
