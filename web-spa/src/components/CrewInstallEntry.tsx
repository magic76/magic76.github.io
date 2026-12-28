import {Arrow} from "./Arrow";
import {useEffect,useRef,useState,useSyncExternalStore} from "react";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {
 canOfferCrewInstall,emptyCrewInstallPrompt,getCrewInstallPrompt,
 isCrewEmbeddedBrowser,isCrewIosDevice,isCrewIosSafari,
 requestCrewInstall,registerCrewPwa,subscribeCrewInstall
} from "../runtime/pwa";
import {getCrewInstallCopy} from "./crewInstallCopy";
import {KOOLO_ANDROID_PLAY_URL} from "../lib/platform";
import "./crewInstallEntry.css";

type InstallSource="footer"|"menu"|"nudge"|"fortune"|"start";
const NUDGE_KEY="crew_pwa_install_nudge_v1";
const ENGAGED_KEY="crew_pwa_engaged_v1";
const DAY=24*60*60*1000;
const HOME_VISITED_KEY="crew_pwa_home_visited_v1";
const HOME_VISIT_SESSION_KEY="crew_pwa_home_visit_session_v1";

// Count distinct browser visits, not every navigation back to the homepage.
function hasReturnVisit(){
 try{
  let visit=sessionStorage.getItem(HOME_VISIT_SESSION_KEY);
  if(!visit){
   visit=localStorage.getItem(HOME_VISITED_KEY)==="1"?"return":"first";
   sessionStorage.setItem(HOME_VISIT_SESSION_KEY,visit);
   localStorage.setItem(HOME_VISITED_KEY,"1");
  }
  return visit==="return";
 }catch{return false;}
}
function canShowCrewInstallNudge(engaged:boolean,returning:boolean,snooze:string|null,now:number){
 return (engaged||returning)&&snooze!=="never"&&(!snooze||Number(snooze)<now);
}

function getGuide(copy:ReturnType<typeof getCrewInstallCopy>){
 if(isCrewEmbeddedBrowser())return copy.external;
 if(isCrewIosSafari())return copy.ios;
 if(isCrewIosDevice())return copy.external;
 if(/Android/i.test(navigator.userAgent))return copy.android;
 return copy.desktop;
}
function useInstallAction(source:InstallSource){
 const {i18n}=useTranslation();
 const prompt=useSyncExternalStore(subscribeCrewInstall,getCrewInstallPrompt,emptyCrewInstallPrompt);
 const [supported,setSupported]=useState(false);
 const [guide,setGuide]=useState(false);
 useEffect(()=>{registerCrewPwa();const sync=()=>setSupported(canOfferCrewInstall());sync();return subscribeCrewInstall(sync);},[]);
 const copy=getCrewInstallCopy(i18n.resolvedLanguage||i18n.language);
 const action=()=>{
  trackUsageEvent("pwa_install_click",source);
  if(prompt){
   setGuide(false);
   void requestCrewInstall().then(accepted=>{
    if(!accepted)trackUsageEvent("pwa_install_dismiss","native");
   });
  }else setGuide(true);
 };
 return {supported,prompt,guide,setGuide,copy,action};
}
function InstallGuide({message,closeLabel,onClose}:{message:string;closeLabel:string;onClose:()=>void}){
 return <div className="crew-install-guide" role="status">
  <span>{message}</span>
  <button type="button" aria-label={closeLabel} onClick={onClose}>×</button>
 </div>;
}

/** Existing footer install action remains for browsers that can install. */
export function CrewInstallEntry(){
 const {supported,prompt,guide,setGuide,copy,action}=useInstallAction("footer");
 if(!supported||(!prompt&&!isCrewIosSafari()))return null;
 return <div className="crew-install-entry">
  <button type="button" className="crew-install-action" onClick={action}>{prompt?copy.install:copy.add}</button>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
 </div>;
}

/** Contextual non-modal CTA in lazy routes; with title/desc it renders as a
    quiet card (e.g. /start bottom), otherwise a bare button (fortune). */
export function CrewInstallInline({source="fortune",title,desc}:{source?:InstallSource;title?:string;desc?:string}={}){
 const {supported,prompt,guide,setGuide,copy,action}=useInstallAction(source);
 if(!supported||(!prompt&&!isCrewIosSafari()&&!isCrewIosDevice()&&!isCrewEmbeddedBrowser()&&!/Android/i.test(navigator.userAgent)))return null;
 if(!title)return <div className="crew-install-inline">
  <button type="button" className="crew-install-action" onClick={action}>{copy.add}</button>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
 </div>;
 // Android (incl. Threads/FB in-app browsers, where PWA install is blocked):
 // the Play app is the primary ask; home-screen PWA stays as a quiet fallback.
 // iOS and desktop keep the existing card untouched.
 const android=/Android/i.test(navigator.userAgent);
 if(android)return <div className="crew-install-card">
  <img className="crew-install-card-icon" src="/icons/koolo-source-v5.png" alt="" width={56} height={56} loading="lazy" decoding="async"/>
  <span className="crew-install-card-copy"><strong>{copy.playTitle}</strong><small>{copy.playDesc}</small></span>
  <span className="crew-install-card-actions">
   <a className="crew-install-card-action crew-install-card-play" href={KOOLO_ANDROID_PLAY_URL+"&referrer="+encodeURIComponent("utm_source=koolo_start&utm_medium=install_card")} target="_blank" rel="noopener noreferrer" onClick={()=>trackUsageEvent("pwa_install_click","android_app_google_play")}>
    <span aria-hidden="true">▶</span>{copy.play}
   </a>
   <button type="button" className="crew-install-card-secondary" onClick={action}>{copy.orAdd}</button>
  </span>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
 </div>;
 return <div className="crew-install-card">
  <img className="crew-install-card-icon" src="/icons/koolo-source-v5.png" alt="" width={56} height={56} loading="lazy" decoding="async"/>
  <span className="crew-install-card-copy"><strong>{title}</strong>{desc&&<small>{desc}</small>}</span>
  <button type="button" className="crew-install-card-action" onClick={action}>{prompt?copy.install:copy.add}</button>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
 </div>;
}

/** Always discoverable in the hamburger menu; hidden in standalone and Android shell. */
export function CrewInstallMenuAction(){
 const {supported,guide,setGuide,copy,action}=useInstallAction("menu");
 if(!supported)return null;
 return <section className="crew-feature-menu-install-wrap" aria-label={copy.install}>
  <button type="button" className="crew-feature-menu-install-btn" onClick={action}>
   <span className="crew-feature-menu-install-icon" aria-hidden="true">↓</span>
   <span className="crew-feature-menu-install-copy"><strong>{copy.install}</strong><small>{copy.menuDesc}</small></span>
   <Arrow/>
  </button>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
 </section>;
}

/** Non-modal invitation after meaningful use; never interrupts Live or game routes. */
export function CrewInstallNudge(){
 const {supported,prompt,guide,setGuide,copy,action}=useInstallAction("nudge");
 const [engaged,setEngaged]=useState(false);
 const [dismissed,setDismissed]=useState(false);
 const impression=useRef(false);
 useEffect(()=>{
  const returning=hasReturnVisit();
  const eligible=()=>{
   try{
    const snooze=localStorage.getItem(NUDGE_KEY);
    return canShowCrewInstallNudge(localStorage.getItem(ENGAGED_KEY)==="1",returning,snooze,Date.now());
   }catch{return false;}
  };
  setEngaged(eligible());
  const onExperience=()=>setEngaged(eligible());
  window.addEventListener("crew-pwa-engaged",onExperience);
  return()=>window.removeEventListener("crew-pwa-engaged",onExperience);
 },[]);
 const visible=supported&&engaged&&!dismissed&&(Boolean(prompt)||isCrewIosSafari());
 useEffect(()=>{
  if(!visible||impression.current)return;
  impression.current=true;
  // Even if the user navigates away without clicking, don't show repeatedly.
  try{localStorage.setItem(NUDGE_KEY,String(Date.now()+7*DAY));}catch{/* optional */}
  trackUsageEvent("pwa_install_view","nudge");
 },[visible]);
 const dismiss=(never:boolean)=>{
  try{localStorage.setItem(NUDGE_KEY,never?"never":String(Date.now()+14*DAY));}catch{/* optional */}
  trackUsageEvent("pwa_install_dismiss","nudge");
  setDismissed(true);
 };
 if(!visible)return null;
 return <aside className="crew-install-nudge" aria-label={copy.inviteTitle}>
  <div className="crew-install-nudge-heading">
   <span className="crew-install-nudge-icon" aria-hidden="true"><img src="/brand/koolo-wordmark-sticker.png" alt="" width={160} height={56} decoding="async"/></span>
   <span className="crew-install-nudge-copy"><strong>{copy.inviteTitle}</strong><small>{copy.inviteDesc}</small></span>
   <button type="button" className="crew-install-nudge-close" aria-label={copy.close} onClick={()=>dismiss(false)}>×</button>
  </div>
  {guide&&<InstallGuide message={getGuide(copy)} closeLabel={copy.close} onClose={()=>setGuide(false)}/>}
  <div className="crew-install-nudge-actions">
   <button type="button" className="crew-install-nudge-primary" onClick={action}>{prompt?copy.install:copy.add}</button>
   <button type="button" className="crew-install-nudge-later" onClick={()=>dismiss(false)}>{copy.later}</button>
  </div>
  <button type="button" className="crew-install-nudge-never" onClick={()=>dismiss(true)}>{copy.never}</button>
 </aside>;
}
