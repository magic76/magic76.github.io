import type {ReactNode} from "react";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";
import {formatCallClock} from "../live/paidVoiceContinuation.mjs";
import "../live/guestTrialExperience.css";
import "../live/callDock.css";
function HangupIcon(){return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 9c-1.6 0-3.15.25-4.6.72V13c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.65 1.86-.18.18-.43.29-.7.29-.28 0-.53-.11-.71-.29L.29 13.27A1 1 0 0 1 0 12.56c0-.28.11-.53.29-.71C3.34 8.94 7.46 7.15 12 7.15s8.66 1.79 11.71 4.7c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.49 2.49a1 1 0 0 1-1.41 0c-.78-.74-1.67-1.37-2.65-1.86-.33-.16-.56-.51-.56-.9V9.72A14.8 14.8 0 0 0 12 9Z"/></svg>}
/** Shared header status; the ordinary connected dock owns its own status announcement. */
export function CallStatus({setup,state,label}:{setup:boolean;state:string;label:string}){
 return <span className="status connected" data-setup={setup||undefined} data-state={state} role="status" aria-live="polite"><i className="status-dot"/><span>{label}</span></span>;
}
export function FriendCallEnd({live,onEnd}:{live:ReturnTypeOfLive;onEnd:()=>void|Promise<unknown>}){
 const {t}=useTranslation("voice");
 return <button type="button" className="friend-call-menu-trigger friend-call-end" disabled={live.state==="ending"||live.state==="reporting"} onClick={()=>void onEnd()} aria-label={t("callCaptions.hangUp")} title={t("callCaptions.hangUp")}><HangupIcon/></button>;
}
export function FriendCallControls({live,onEnd,accessory,keyboard,disableInterrupt=false,showVoiceBalance=false,manualSpeaking=false,speechMode,interruptLabel,statusLabel,header=false}:{live:ReturnTypeOfLive;onEnd:()=>void|Promise<unknown>;accessory?:ReactNode;keyboard?:ReactNode;disableInterrupt?:boolean;showVoiceBalance?:boolean;manualSpeaking?:boolean;speechMode?:(manual:boolean)=>boolean;interruptLabel?:string;statusLabel?:string;header?:boolean}){
 const {t,i18n}=useTranslation(["voice","common"]);const ready=live.state==="listening"||live.state==="speaking";
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const showBalance=showVoiceBalance&&live.guestMode;
 const remaining=live.paidVoice?live.paidRemainingSeconds:live.guestSecondsLeft;
 const label=live.paidVoice?(zh?"餘額":"Balance"):t("common:guestTrial.timeLeft");
 const soon=typeof remaining==="number"&&remaining>0&&remaining<60;
 const recording=live.readingPhase==="reading",waiting=live.readingPhase==="reviewing"||live.state==="speaking";
 const interruptible=!recording&&(waiting||live.openingProtected);
 const speechLabel=interruptible&&!live.muted&&interruptLabel?interruptLabel:t(live.muted?"controls.unmute":recording?"controls.manualFinish":interruptible?"controls.interruptTeacher":"controls.manualStart");
 const autoLabel=t(live.muted?"controls.unmute":speechMode?"controls.speechAutomatic":"controls.mute");
 const phase=!ready?"inactive":live.muted?"muted":recording?"recording":live.state==="speaking"?"replying":interruptible?"waiting":!manualSpeaking?"listening":"ready";
 const primary=manualSpeaking?<button type="button" data-primary-action="true" className={"friend-phone-button"+(recording?" is-muted":"")} onClick={()=>{if(live.muted)live.toggleMute();else if(recording)live.finishReading();else if(interruptible){if(live.interrupt())window.dispatchEvent(new Event("crew-friend-call-interrupt"))}else live.beginReading()}} disabled={!ready||!live.micEnabled||(!recording&&!live.muted&&interruptible&&disableInterrupt)} aria-pressed={recording} aria-label={speechLabel}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{recording?<rect x="6" y="6" width="12" height="12" rx="2"/>:interruptible?<path d="M4 5v14M8 8v8M12 3v18M16 8v8M20 5v14"/>:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>}</svg><small>{speechLabel}</small>
   </button>:<button type="button" data-primary-action="true" className={"friend-phone-button"+(live.muted?" is-muted":"")} onClick={live.toggleMute} disabled={!ready} aria-pressed={live.muted} aria-label={t(live.muted?"controls.unmute":"controls.mute")}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{speechMode&&!live.muted?<path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/>:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></>}{live.muted?<path d="M3 3l18 18"/>:null}</svg>
    <small>{autoLabel}</small>
   </button>;
 const interrupt=<button type="button" className="friend-phone-button" disabled={disableInterrupt||!ready||(speechMode?!interruptible||live.muted:(live.state!=="speaking"&&!live.openingProtected))} onClick={()=>{window.dispatchEvent(new Event("crew-friend-call-interrupt"));live.interrupt()}} aria-label={t("controls.myTurn")}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 5v14M8 8v8M12 3v18M16 8v8M20 5v14"/></svg>
    <small>{t("controls.myTurn")}</small>
   </button>;
 const choose=(next:boolean)=>{if(next!==manualSpeaking&&speechMode?.(next)){try{navigator.vibrate?.(12)}catch{/* optional device feedback */}}};
 return <div className="friend-phone-controls" aria-label={t("callCaptions.callControls")}>
  <span className="friend-phone-duration">{formatCallClock(Math.floor(live.durationMs/1000))}{showBalance&&<span className={"friend-phone-balance"+(soon?" is-soon":"")} role="timer" aria-label={label}>{typeof remaining==="number"&&remaining>0?` · ${label} ${formatCallClock(remaining)}`:live.paidVoice?(zh?" · 付費通話":" · Paid call"):null}</span>}</span>
  <span className="friend-call-dock-status" role="status" aria-live="polite">{statusLabel||t(!ready?live.state==="ending"||live.state==="reporting"?"compact.finishing":"compact.connecting":live.state==="speaking"?"compact.speaking":live.muted?"controls.unmute":"compact.listening")}</span>
  <div className="friend-phone-buttons is-modern" data-call-phase={phase}>
   <div className="friend-call-side">{keyboard||(header&&<button type="button" className="friend-phone-button friend-phone-keyboard" disabled aria-label={t("textChat.ui.message")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/></svg></button>)}{speechMode&&!manualSpeaking&&interrupt}{accessory}</div>
   <div className="friend-call-primary">{primary}</div>
   {speechMode?<div className="friend-call-mode" role="group" aria-label={t("controls.speechMode")}>
    <button type="button" disabled={!ready||!live.micEnabled} aria-pressed={!manualSpeaking} aria-label={t("controls.speechAutomatic")} title={t("controls.speechAutomatic")} onClick={()=>choose(false)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 10v4M7 6v12M12 3v18M17 6v12M21 10v4"/></svg></button>
    <button type="button" disabled={!ready||!live.micEnabled} aria-pressed={manualSpeaking} aria-label={t("controls.speechManual")} title={t("controls.speechManual")} onClick={()=>choose(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg></button>
   </div>:<div className="friend-call-side">{!manualSpeaking&&interrupt}{!header&&<FriendCallEnd live={live} onEnd={onEnd}/>}</div>}
  </div>

 </div>;
}
