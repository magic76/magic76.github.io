import {useState} from "react";
import {useTranslation} from "react-i18next";

export function CopyVoiceLog(){
 const {t}=useTranslation("settings");
 const [result,setResult]=useState<{fallback?:string}|null>(null);
 const runtime=typeof window==="undefined"?undefined:window.CrewLive;
 if(!runtime?.hasVoiceLog?.())return null;
 const label=t("gemini.copyVoiceLog");
 const copy=async()=>{
  const log=runtime.getVoiceLog?.();
  if(!log)return;
  try{
   await navigator.clipboard.writeText(log);
   setResult({});
  }catch{
   setResult({fallback:log});
  }
 };
 return <div>
  <button className="btn secondary" type="button" onClick={()=>void copy()}>{label}</button>
  <div role="status">{result&&t(result.fallback?"deviceApp.copyFailed":"deviceApp.copied")}</div>
  {result?.fallback&&<textarea readOnly rows={5} style={{width:"100%",boxSizing:"border-box"}} aria-label={label}
   value={result.fallback} onFocus={event=>event.currentTarget.select()}/>}
 </div>;
}
