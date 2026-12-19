import {useTranslation} from "react-i18next";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {TeacherAvatar} from "./TeacherAvatar";
import {TeacherMovablePhoto} from "./TeacherMovablePhoto";
import {ANIMATED_AVATAR_IDS,CallAvatarStage,type AvatarAudioRef} from "../live/CallAvatarStage";
import type {TeacherProfile} from "./teacherProfiles";
import {formatCallClock} from "../live/paidVoiceContinuation.mjs";
import type {ReturnTypeOfLive} from "../live/types";
import "./teacherImmersive.css";

/** Retain desktop history and the connection clock before the microphone is ready. */
export function TeacherCallHeaderButtons({live,endingCourse,historyOpen,onHistoryToggle}:{live:ReturnTypeOfLive;endingCourse:boolean;historyOpen:boolean;onHistoryToggle:()=>void}){
 const {t}=useTranslation("voice");
 const active=!endingCourse&&["requesting-mic","connecting","listening","speaking"].includes(live.state)&&!(live.micEnabled&&(live.state==="listening"||live.state==="speaking"));
 return <>{active&&<span className="friend-header-clock" aria-hidden="true">{formatCallClock(Math.floor(live.durationMs/1000))}</span>}{!endingCourse&&<button type="button" className="teacher-history-toggle" aria-expanded={historyOpen} aria-label={t("workspace.title.teacher")} title={t("workspace.title.teacher")} onClick={onHistoryToggle}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg></button>}</>;
}

/** Keep the existing larger identity on the pre-call and recovery screen. */
export function TeacherPrecallPortrait({profile,state,hidden=false}:{profile:TeacherProfile;state:string;hidden?:boolean}){
 if(hidden)return null;
 return <div className="friend-voice-avatar-anchor"><div className="teacher-presence-shell" data-state={state}><span className="teacher-presence-orbit" aria-hidden="true"/><div className={"teacher-live-avatar teacher-presence "+state}><TeacherAvatar profile={profile}/></div></div></div>;
}

/** Connected portrait and clock replace the second identity row. */
export function TeacherHeaderIdentity({live,profile,language,connected,movable=false,avatarAudio}:{live:ReturnTypeOfLive;profile:TeacherProfile;language:string;connected:boolean;movable?:boolean;avatarAudio?:AvatarAudioRef}){
 const {t}=useTranslation("lesson");
 const [expanded,setExpanded]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 const speaking=connected&&live.state==="speaking",showPortrait=connected||movable;
 useEffect(()=>{if(!avatarAudio)return;avatarAudio.speaking=speaking;return()=>{avatarAudio.speaking=false}},[avatarAudio,speaking]);
 const close=()=>{setExpanded(false);trigger.current?.focus({preventScroll:true})};
 // Free speech mounts the stage while connecting too, so the immersive portrait and bottom captions are already in place when the call connects.
 const connecting=movable&&["requesting-mic","connecting"].includes(live.state);
 const animated=ANIMATED_AVATAR_IDS.has(profile.id)&&(connected||connecting)&&Boolean(avatarAudio);
 useEffect(()=>{setExpanded(false)},[profile.id,movable]);
 useEffect(()=>{if(!showPortrait||movable&&["idle","ended","error","requesting-mic","connecting"].includes(live.state))setExpanded(false)},[showPortrait,movable,live.state]);
 useEffect(()=>{if(!expanded)return;const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setExpanded(false);trigger.current?.focus({preventScroll:true})}};window.addEventListener("keydown",escape);return()=>window.removeEventListener("keydown",escape)},[expanded]);
 const label=profile.name+" · "+t(expanded?"textbook.camera.restore":"textbook.camera.enlarge");
 return <>{animated&&avatarAudio?<CallAvatarStage id={profile.id} name={profile.name} fallback={profile.avatar} audio={avatarAudio} immersive={movable}><TeacherAvatar profile={profile} decorative/></CallAvatarStage>:showPortrait&&<button ref={trigger} type="button" className="teacher-header-portrait" data-speaking={speaking} aria-label={label} title={label} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><TeacherAvatar profile={profile} decorative/></button>}<div className="app-title"><strong>{profile.name}</strong><small>{connected?language+" · "+formatCallClock(Math.floor(live.durationMs/1000)):"Koolo Teacher · "+language}</small></div>{!animated&&movable&&showPortrait&&expanded&&<TeacherMovablePhoto profile={profile} onClose={close}/>}{!animated&&!movable&&connected&&expanded&&createPortal(<div className="teacher-floating-portrait"><button type="button" className="teacher-floating-portrait-button" data-speaking={speaking} aria-label={label} title={label} onClick={close}><TeacherAvatar profile={profile} decorative/></button></div>,document.body)}</>;
}

/** Keep the existing BYOK reconnect action in the options sheet. */
export function TeacherCallReconnect({live,onClose}:{live:ReturnTypeOfLive;onClose:()=>void}){
 const {t}=useTranslation("voice");
 return <button type="button" className="teacher-call-refresh" aria-label={t("controls.reconnect")} aria-busy={live.state==="connecting"} disabled={live.state!=="listening"&&live.state!=="speaking"} onClick={()=>{live.refreshConnection();onClose()}}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 4v6h-6M20 10a8 8 0 1 0 .3 4"/></svg>{t("controls.reconnect")}</button>;
}

export function useDesktopHistory(){
 const [historyOpen,setHistoryOpen]=useState(false);
 useEffect(()=>{
  if(!historyOpen)return;
  const desktop=window.matchMedia("(min-width:1050px)");
  const closeOnMobile=()=>{if(!desktop.matches)setHistoryOpen(false)};
  closeOnMobile();desktop.addEventListener("change",closeOnMobile);
  return()=>desktop.removeEventListener("change",closeOnMobile);
 },[historyOpen]);
 return [historyOpen,setHistoryOpen] as const;
}
