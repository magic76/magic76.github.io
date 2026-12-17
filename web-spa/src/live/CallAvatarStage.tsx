import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {useTranslation} from "react-i18next";
import "./callAvatarStage.css";

const AnimatedPortrait=lazy(()=>import("./CallAnimatedPortrait"));
const HINT_KEY="koolo_call_avatar_hint_v1";
// LY 2026-12-17 verdict: all 17 (Zoe + 16 teachers) approved after
// per-character fixes, so every character expands into the animated
// portrait on the live site.
export const ANIMATED_AVATAR_IDS=new Set(["zoe","emma","alex","james","mia","sophie","lina","oliver","victor","aria","ruby","leo","nora","kai","olivia","ethan","chloe"]);
export type AvatarAudioRef={current:number};
// immersive (teacher free speech only) marks the expanded portrait so teacherImmersive.css can turn it
// into a fixed, non-interactive background; the same portal and canvas stay mounted while captions stream.
export function CallAvatarStage({id,name,audio,active=true,blocked=false,immersive=false,children}:{id:string;name:string;fallback:string;audio:AvatarAudioRef;active?:boolean;blocked?:boolean;immersive?:boolean;children:ReactNode}){
 const {t}=useTranslation("voice");
 const [expanded,setExpanded]=useState(false);
 const [hint,setHint]=useState(false);
 const button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setExpanded(false)},[id,active,blocked]);
 useEffect(()=>{
  if(!active||!ANIMATED_AVATAR_IDS.has(id))return;
  try{if(localStorage.getItem(HINT_KEY))return;localStorage.setItem(HINT_KEY,"1");setHint(true)}catch{/* Private browsing must not prevent calls. */}
 },[active,id]);
 // Preload this character's layers immediately when the call page
 // mounts, so tapping the photo expands straight into the animation.
 // The expanded stage never shows the static photo (gradient + spinner
 // until layers are ready), so preload must not wait for idle.
 useEffect(()=>{
  if(!active||!ANIMATED_AVATAR_IDS.has(id))return;
  void import("./CallAnimatedPortrait").then(m=>m.preloadAvatar(id)).catch(()=>{});
 },[active,id]);
 useEffect(()=>{if(!expanded)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape"){setExpanded(false);button.current?.focus({preventScroll:true})}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[expanded]);
 const stage=expanded&&!blocked?button.current?.closest(".friend-phone-stage")??document.querySelector(".friend-phone-stage")??document.querySelector(".teacher-call-header")??button.current?.closest(".friend-live-page"):null;
 const supported=ANIMATED_AVATAR_IDS.has(id);
 if(!supported||!active)return <>{children}</>;
 return <div className="call-avatar-control" data-expanded={expanded&&!blocked}>
  <button ref={button} type="button" className="call-avatar-trigger" aria-expanded={expanded&&!blocked} aria-label={t(expanded&&!blocked?"avatarExpand.close":"avatarExpand.open",{name})} onClick={()=>{setExpanded(v=>!v);setHint(false)}}>
   {children}
  </button>
  {hint&&<span className="call-avatar-hint" role="status">{t("avatarExpand.hint")}</span>}
  {stage&&createPortal(<div className="call-avatar-expanded" data-immersive={immersive||undefined} aria-label={name}>
   <button type="button" className="call-avatar-expanded-close" aria-label={t("avatarExpand.close",{name})} onClick={()=>{setExpanded(false);button.current?.focus({preventScroll:true})}}>
    <Suspense fallback={<span className="call-avatar-loading" aria-hidden="true" />}>
     <AnimatedPortrait id={id} audio={audio}/>
    </Suspense>
   </button>
  </div>,stage)}
 </div>;
}
