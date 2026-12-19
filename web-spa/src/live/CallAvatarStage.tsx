import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {useTranslation} from "react-i18next";
import "./callAvatarStage.css";

const AnimatedPortrait=lazy(()=>import("./CallAnimatedPortrait"));
const HINT_KEY="koolo_call_avatar_hint_v1";
// Teacher free speech opens the immersive background by default; "1" remembers that the learner hid it.
const HIDDEN_PREF="koolo_teacher_immersive_hidden_v1";
const immersiveHidden=()=>{try{return localStorage.getItem(HIDDEN_PREF)==="1"}catch{return false}};
const rememberImmersive=(show:boolean)=>{try{if(show)localStorage.removeItem(HIDDEN_PREF);else localStorage.setItem(HIDDEN_PREF,"1")}catch{/* Private browsing keeps the default. */}};
// LY 2026-12-17 verdict: all 17 (Zoe + 16 teachers) approved after
// per-character fixes, so every character expands into the animated
// portrait on the live site.
export const ANIMATED_AVATAR_IDS=new Set(["zoe","emma","alex","james","mia","sophie","lina","oliver","victor","aria","ruby","leo","nora","kai","olivia","ethan","chloe"]);
export type AvatarAudioRef={current:number;speaking?:boolean};
// immersive (teacher free speech only) marks the expanded portrait so teacherImmersive.css can turn it
// into a fixed, non-interactive background; the same portal and canvas stay mounted while captions stream.
export function CallAvatarStage({id,name,audio,active=true,blocked=false,immersive=false,children}:{id:string;name:string;fallback:string;audio:AvatarAudioRef;active?:boolean;blocked?:boolean;immersive?:boolean;children:ReactNode}){
 const {t}=useTranslation("voice");
 // Only immersive (teacher free speech) starts expanded; AI friend and other calls keep tap-to-expand.
 const autoOpen=immersive&&active&&!blocked&&ANIMATED_AVATAR_IDS.has(id);
 const [expanded,setExpanded]=useState(()=>autoOpen&&!immersiveHidden());
 const [hint,setHint]=useState(false);
 const button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setExpanded(autoOpen&&!immersiveHidden())},[id,active,blocked,autoOpen]);
 const toggle=(show:boolean)=>{setExpanded(show);if(immersive)rememberImmersive(show)};
 const close=()=>{setExpanded(false);if(immersive)rememberImmersive(false);button.current?.focus({preventScroll:true})};
 useEffect(()=>{
  if(!active||!ANIMATED_AVATAR_IDS.has(id)||autoOpen&&!immersiveHidden())return;
  try{if(localStorage.getItem(HINT_KEY))return;localStorage.setItem(HINT_KEY,"1");setHint(true)}catch{/* Private browsing must not prevent calls. */}
 },[active,id,autoOpen]);
 // Preload this character's layers immediately when the call page
 // mounts, so tapping the photo expands straight into the animation.
 // The expanded stage never shows the static photo (gradient + spinner
 // until layers are ready), so preload must not wait for idle.
 useEffect(()=>{
  if(!active||!ANIMATED_AVATAR_IDS.has(id))return;
  void import("./CallAnimatedPortrait").then(m=>m.preloadAvatar(id)).catch(()=>{});
 },[active,id]);
 useEffect(()=>{if(!expanded)return;const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape"){setExpanded(false);if(immersive)rememberImmersive(false);button.current?.focus({preventScroll:true})}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[expanded,immersive]);
 const stage=expanded&&!blocked?button.current?.closest(".friend-phone-stage")??document.querySelector(".friend-phone-stage")??document.querySelector(".teacher-call-header")??button.current?.closest(".friend-live-page"):null;
 const supported=ANIMATED_AVATAR_IDS.has(id),open=expanded&&!blocked,label=t(open?"avatarExpand.close":"avatarExpand.open",{name});
 if(!supported||!active)return <>{children}</>;
 return <div className="call-avatar-control" data-expanded={expanded&&!blocked}>
  <button ref={button} type="button" className="call-avatar-trigger" aria-expanded={expanded&&!blocked} aria-label={label} title={label} onClick={()=>{toggle(!open);setHint(false)}}>
   {children}
   {immersive&&<svg className="call-avatar-hide-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.6 4.2 9.7 7a12 12 0 0 1-2.6 3.8M6.5 6.6A12.3 12.3 0 0 0 2.3 12C3.4 14.8 7 19 12 19a9.6 9.6 0 0 0 4.9-1.4M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}
  </button>
  {hint&&<span className="call-avatar-hint" role="status">{t("avatarExpand.hint")}</span>}
  {stage&&createPortal(<div className="call-avatar-expanded" data-immersive={immersive||undefined} aria-label={name}>
   <button type="button" className="call-avatar-expanded-close" aria-label={t("avatarExpand.close",{name})} onClick={close}>
    <Suspense fallback={<span className="call-avatar-loading" aria-hidden="true" />}>
     <AnimatedPortrait id={id} audio={audio}/>
    </Suspense>
   </button>
  </div>,stage)}
 </div>;
}
