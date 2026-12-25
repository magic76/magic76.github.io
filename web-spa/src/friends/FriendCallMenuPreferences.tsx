import {useEffect,useState} from "react";
import {useTranslation} from "react-i18next";

const IMMERSIVE_KEY="crew_call_immersive_backdrop_v1";
const IMMERSIVE_EVENT="crew-call-immersive-change";

function readImmersive(){
 try{return localStorage.getItem(IMMERSIVE_KEY)!=="off"}catch{return true}
}
if(typeof document!=="undefined")document.documentElement.dataset.callImmersive=readImmersive()?"true":"false";

export function useImmersiveCallBackdrop(){
 const [enabled,setEnabled]=useState(readImmersive);
 useEffect(()=>{
  document.documentElement.dataset.callImmersive=enabled?"true":"false";
 },[enabled]);
 useEffect(()=>{
  const sync=()=>setEnabled(readImmersive());
  window.addEventListener(IMMERSIVE_EVENT,sync);
  window.addEventListener("storage",sync);
  return()=>{window.removeEventListener(IMMERSIVE_EVENT,sync);window.removeEventListener("storage",sync)};
 },[]);
 const toggle=()=>{
  const next=!readImmersive();
  try{localStorage.setItem(IMMERSIVE_KEY,next?"on":"off")}catch{/* ignore storage errors */}
  document.documentElement.dataset.callImmersive=next?"true":"false";
  setEnabled(next);
  window.dispatchEvent(new Event(IMMERSIVE_EVENT));
 };
 return {enabled,toggle};
}

export function FriendCallMenuPreferences({hintsEnabled,hintsLocked,onHintsToggle,translationEnabled,onTranslationToggle,showHints=true,showTranslation=true,showImmersive=showHints}:{hintsEnabled:boolean;hintsLocked:boolean;onHintsToggle:()=>void;translationEnabled:boolean;onTranslationToggle:()=>void;showHints?:boolean;showTranslation?:boolean;showImmersive?:boolean}){
 const {t,i18n}=useTranslation("voice");
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const immersive=useImmersiveCallBackdrop();
 return <div className="friend-call-menu-preferences">
  {showHints&&<button type="button" className="friend-call-preference-row" role="switch" aria-checked={hintsEnabled} disabled={hintsLocked} onClick={onHintsToggle}>
   <span className="friend-call-preference-label"><span>{t("suggestReplies.label")}</span>{hintsLocked&&<small>{t("suggestReplies.nextCall")}</small>}</span>
   <span className="friend-call-toggle" aria-hidden="true"/>
  </button>}
  {showTranslation&&<button type="button" className="friend-call-preference-row" role="switch" aria-checked={translationEnabled} onClick={onTranslationToggle}>
   <span className="friend-call-preference-label">{t("callCaptions.showTranslation")}</span>
   <span className="friend-call-toggle" aria-hidden="true"/>
  </button>}
  {showImmersive&&<button type="button" className="friend-call-preference-row" role="switch" aria-checked={immersive.enabled} onClick={immersive.toggle}>
   <span className="friend-call-preference-label">{zh?"全屏背景":"Full-screen background"}</span>
   <span className="friend-call-toggle" aria-hidden="true"/>
  </button>}
 </div>;
}
