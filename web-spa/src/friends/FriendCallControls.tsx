export {useCallStage} from "./useCallStage";
import {VoiceOrb} from "../components/VoiceOrb";
import {useEffect,useRef,useState,type ReactNode,type TouchEvent} from "react";
import type {useCallComposerDock} from "../live/LiveComposer";
import {useTranslation} from "react-i18next";
import {useAndroidCallBack} from "../runtime/androidBack";
import type {ReturnTypeOfLive} from "../live/types";
import {CallConnectionHint} from "../live/CallConnectionHint";
import {formatCallClock} from "../live/paidVoiceContinuation.mjs";
import "../live/guestTrialExperience.css";
import "../live/callDock.css";
function HangupIcon(){return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 9c-1.6 0-3.15.25-4.6.72V13c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.65 1.86-.18.18-.43.29-.7.29-.28 0-.53-.11-.71-.29L.29 13.27A1 1 0 0 1 0 12.56c0-.28.11-.53.29-.71C3.34 8.94 7.46 7.15 12 7.15s8.66 1.79 11.71 4.7c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.49 2.49a1 1 0 0 1-1.41 0c-.78-.74-1.67-1.37-2.65-1.86-.33-.16-.56-.51-.56-.9V9.72A14.8 14.8 0 0 0 12 9Z"/></svg>}
/** Distinct pictograms for turn-taking and the two input modes. No icon font or network assets. */
function TurnIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 14V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-1a6 6 0 0 1-4.7-2.3L3.5 14a1.5 1.5 0 0 1 2.2-2L8 14"/></svg>}
function MicIcon({muted=false}:{muted?:boolean}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>{muted&&<path d="M3 3l18 18"/>}</svg>}
/** Mode pictograms, no visible text (LY): auto = sound bars (always listening),
    manual = finger tap. Selected state is the sliding pink-violet disc. */
function InputModeIcon({manual}:{manual:boolean}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{manual?<><path d="M10 11.5V6a1.8 1.8 0 0 1 3.6 0v5l3.2 1.2a3.2 3.2 0 0 1 2.1 3.7l-.9 4.6H11.4l-4.9-5.7a1.8 1.8 0 0 1 2.6-2.4l.9.9"/><path d="M4.5 4.5 6 6M19.5 4.5 18 6M12 2.5v2"/></>:<path d="M4 10v4M8 7v10M12 4.5v15M16 7v10M20 10v4"/>}</svg>}
/** Shared header status; the ordinary connected dock owns its own status announcement. */
export function CallStatus({live,state,label}:{live:ReturnTypeOfLive;state:string;label:string}){
 const setup=live.state==="error"&&live.errorKind==="key";
 return <span className="status connected" data-setup={setup||undefined} data-state={state} role="status" aria-live="polite"><i className="status-dot"/><span>{label}</span></span>;
}
export function FriendCallEnd({live,onEnd,label}:{live:ReturnTypeOfLive;onEnd:()=>void|Promise<unknown>;label?:string}){
 const {t}=useTranslation("voice");const accessibleLabel=label||t("callCaptions.hangUp");
 useAndroidCallBack(live.state,onEnd,accessibleLabel);
 return <button type="button" className="friend-call-menu-trigger friend-call-end" disabled={live.state==="ending"||live.state==="reporting"} onClick={()=>void onEnd()} aria-label={accessibleLabel} title={accessibleLabel}><HangupIcon/></button>;
}
export function FriendCallControls({live,onEnd,accessory,keyboard,dock,textMode=false,disableInterrupt=false,showVoiceBalance=false,manualSpeaking=false,speechMode,interruptLabel,statusLabel,endLabel,header=false,splitSideControls=false,retrySpeech=false}:{live:ReturnTypeOfLive;onEnd:()=>void|Promise<unknown>;accessory?:ReactNode;keyboard?:ReactNode;dock?:ReturnType<typeof useCallComposerDock>;textMode?:boolean;disableInterrupt?:boolean;showVoiceBalance?:boolean;manualSpeaking?:boolean;speechMode?:(manual:boolean)=>boolean;interruptLabel?:string;statusLabel?:string;endLabel?:string;header?:boolean;splitSideControls?:boolean;retrySpeech?:boolean}){
 const {t,i18n}=useTranslation(["voice","common"]);const ready=live.state==="listening"||live.state==="speaking";
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const showBalance=showVoiceBalance&&live.guestMode;
 const remaining=live.paidVoice?live.paidRemainingSeconds:live.guestSecondsLeft;
 const label=live.paidVoice?(zh?"餘額":"Balance"):t("common:guestTrial.timeLeft");
 const soon=typeof remaining==="number"&&remaining>0&&remaining<60;
 const recording=live.readingPhase==="reading",waiting=live.readingPhase==="reviewing"||live.state==="speaking";
 // A recording always keeps the original voice stop control available.
 const textControls=textMode&&!recording;
 const interruptible=!recording&&(waiting||live.openingProtected);
 const speechLabel=interruptible&&!live.muted&&interruptLabel?interruptLabel:t(live.muted?"controls.unmute":recording?"controls.manualFinish":interruptible?"controls.interruptTeacher":"controls.manualStart");
 const autoLabel=t(live.muted?"controls.unmute":"controls.mute");
 const phase=live.rejoining?"waiting":!ready?"inactive":live.muted?"muted":recording?"recording":live.state==="speaking"?"replying":interruptible?"waiting":!manualSpeaking?"listening":"ready";
 const manualIdle=!textControls&&manualSpeaking&&phase==="ready"&&live.micEnabled&&!["recovering","no-transcript","no-reply"].includes(live.voicePhase);
 const canRetry=retrySpeech&&live.state==="listening"&&live.micEnabled&&!live.muted&&!recording&&!dock?.expanded&&
  !textControls&&!live.rejoining&&!live.openingProtected&&!live.quotaExhausted&&live.connectionHint!=="disconnected"&&
  (live.voicePhase==="no-transcript"||live.voicePhase==="no-reply");
 const hideDockStatus=manualIdle||(manualSpeaking&&recording)||canRetry;
 const [showIdleTip,setShowIdleTip]=useState(false);
 const touch=useRef<{x:number;y:number}|null>(null);
 const barDrag=useRef<{x:number;dx:number;moved:boolean}|null>(null);
 const swipeStart=(event:TouchEvent<HTMLDivElement>)=>{const p=event.touches[0];touch.current=event.touches.length===1?{x:p.clientX,y:p.clientY}:null};
 const swipeEnd=(event:TouchEvent<HTMLDivElement>)=>{const start=touch.current;touch.current=null;const p=event.changedTouches[0];if(!start||!p||!dock?.button)return;const dx=p.clientX-start.x,dy=p.clientY-start.y;if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.5)return;if(dx>0&&!dock.expanded)dock.open();else if(dx<0&&dock.expanded)dock.close()};
 const dragStart=(event:TouchEvent<HTMLButtonElement>)=>{event.stopPropagation();const p=event.touches[0];barDrag.current=event.touches.length===1?{x:p.clientX,dx:0,moved:false}:null};
 const dragMove=(event:TouchEvent<HTMLButtonElement>)=>{event.stopPropagation();const d=barDrag.current,p=event.touches[0];if(!d||!p||!dock?.button)return;const raw=p.clientX-d.x,clamped=dock.expanded?Math.max(-32,Math.min(0,raw)):Math.max(0,Math.min(32,raw));if(Math.abs(raw)>6)d.moved=true;d.dx=clamped;event.currentTarget.dataset.dragging="true";event.currentTarget.style.setProperty("--bar-drag-x",clamped+"px")};
 const dragEnd=(event:TouchEvent<HTMLButtonElement>)=>{event.stopPropagation();const d=barDrag.current;barDrag.current=null;delete event.currentTarget.dataset.dragging;event.currentTarget.style.removeProperty("--bar-drag-x");if(!d||!d.moved||!dock?.button)return;event.preventDefault();if(!dock.expanded&&d.dx>=18)dock.open();else if(dock.expanded&&d.dx<=-18)dock.close()};
 const dragCancel=(event:TouchEvent<HTMLButtonElement>)=>{barDrag.current=null;delete event.currentTarget.dataset.dragging;event.currentTarget.style.removeProperty("--bar-drag-x")};
 useEffect(()=>{
  if(!manualIdle){setShowIdleTip(false);return}
  const timer=window.setTimeout(()=>setShowIdleTip(true),10_000);
  return()=>window.clearTimeout(timer);
 },[manualIdle]);
 const orbPhase=phase==="listening"&&live.voicePhase==="hearing"?"recording":phase==="listening"&&live.voicePhase==="processing"?"waiting":phase;
 const autoInterrupt=!manualSpeaking&&!live.muted&&interruptible&&!disableInterrupt;
 const primary=<>
   {(live.rejoining||ready&&live.micEnabled)&&!live.muted&&(!dock?.expanded||recording)&&<VoiceOrb phase={orbPhase} observe={live.observeOutputLevel} observeInput={live.observeInputLevel}/>}
   {manualSpeaking?<button type="button" data-primary-action="true" className={"friend-phone-button"+(recording?" is-muted":"")} onClick={()=>{if(live.muted)live.toggleMute();else if(recording)live.finishReading();else if(interruptible){if(live.interrupt())window.dispatchEvent(new Event("crew-friend-call-interrupt"))}else live.beginReading()}} disabled={!ready||!live.micEnabled||(!recording&&!live.muted&&interruptible&&disableInterrupt)} aria-pressed={recording} aria-label={speechLabel} title={speechLabel}>
    {live.muted?<MicIcon muted/>:recording?<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/></svg>:phase==="waiting"?<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>:interruptible?<TurnIcon/>:<MicIcon/>}
   </button>:autoInterrupt?<button type="button" data-primary-action="true" className="friend-phone-button" onClick={()=>{if(live.interrupt())window.dispatchEvent(new Event("crew-friend-call-interrupt"))}} disabled={!ready} aria-label={speechLabel} title={speechLabel}>
    <TurnIcon/>
   </button>:<button type="button" data-primary-action="true" className={"friend-phone-button"+(live.muted?" is-muted":"")} onClick={live.toggleMute} disabled={!ready} aria-pressed={live.muted} aria-label={autoLabel} title={autoLabel}>
    <MicIcon muted={live.muted}/>
   </button>}
  </>;
 const interrupt=<button type="button" className="friend-phone-button" disabled={disableInterrupt||!ready||(speechMode?!interruptible||live.muted:(live.state!=="speaking"&&!live.openingProtected))} onClick={()=>{window.dispatchEvent(new Event("crew-friend-call-interrupt"));live.interrupt()}} aria-label={t("controls.myTurn")} title={t("controls.myTurn")}>
    <TurnIcon/>
   </button>;
 const choose=(next:boolean)=>{if(next!==manualSpeaking&&speechMode?.(next)){try{navigator.vibrate?.(12)}catch{/* optional device feedback */}}};
 return <div className="friend-phone-controls" data-composer-mode={textControls?"text":dock?.button?(dock.expanded&&!recording?"text":"voice"):undefined} onTouchStart={!textControls&&dock?.button?swipeStart:undefined} onTouchEnd={!textControls&&dock?.button?swipeEnd:undefined} onTouchCancel={()=>{touch.current=null}} aria-label={t("callCaptions.callControls")}>
  <span className="friend-phone-duration" data-header-clock={header&&!showBalance?"true":undefined}>{formatCallClock(Math.floor(live.callClockMs/1000))}{showBalance&&<span className={"friend-phone-balance"+(soon?" is-soon":"")} role="timer" aria-label={label}>{typeof remaining==="number"&&remaining>0?` · ${label} ${formatCallClock(remaining)}`:live.paidVoice?(zh?" · 付費通話":" · Paid call"):null}</span>}</span>
  {!live.rejoining&&(!canRetry||live.connectionHint!=="slow")&&<CallConnectionHint hint={live.connectionHint}/>}
  {canRetry&&<div className="call-speech-retry"><span role="status">{statusLabel}</span><button type="button" onClick={live.retrySpeech}>{t("controls.sayAgain")}</button></div>}
  <div className="call-composer-switch-row">
  {!textControls&&dock?.button&&<button type="button" id={dock.composerProps.inputId+"-mode"} className="call-composer-switch" aria-label={t(dock.expanded?"compact.aria":"textChat.ui.message")} title={t(dock.expanded?"compact.aria":"textChat.ui.message")} aria-controls={dock.composerProps.inputId} onTouchStart={dragStart} onTouchMove={dragMove} onTouchEnd={dragEnd} onTouchCancel={dragCancel} onClick={dock.expanded?dock.close:dock.open}>{dock.expanded?<MicIcon/>:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/></svg>}</button>}
  <span className="friend-call-dock-status" data-idle={hideDockStatus||undefined} role="status" aria-live="polite">{!canRetry&&(statusLabel||t(!ready?live.state==="ending"||live.state==="reporting"?"compact.finishing":"compact.connecting":live.state==="speaking"?"compact.speaking":live.muted?"controls.unmute":"compact.listening"))}{(phase==="listening"||phase==="recording")&&<span className="call-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>}<span className="call-dots" aria-hidden="true"/></span>
  </div>
  {!textControls&&<div className="friend-phone-buttons is-modern" data-call-phase={phase}>
   <div className="friend-call-side">{keyboard||(header&&<button type="button" className="friend-phone-button friend-phone-keyboard" disabled aria-label={t("textChat.ui.message")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/></svg></button>)}{speechMode&&!manualSpeaking&&interrupt}{splitSideControls&&!speechMode&&!manualSpeaking&&interrupt}{accessory}</div>
   <div className="friend-call-primary">{primary}</div>
   {showIdleTip&&<span className="friend-call-idle-tip" role="status" aria-live="polite">{t("controls.manualStart")}</span>}
   {speechMode?<div className="friend-call-mode" role="group" aria-label={t("controls.speechMode")}>
    <button type="button" disabled={!ready||!live.micEnabled} aria-pressed={!manualSpeaking} aria-label={t("controls.speechAutomatic")} title={t("controls.speechAutomatic")} onClick={()=>choose(false)}><InputModeIcon manual={false}/></button>
    <button type="button" disabled={!ready||!live.micEnabled} aria-pressed={manualSpeaking} aria-label={t("controls.speechManual")} title={t("controls.speechManual")} onClick={()=>choose(true)}><InputModeIcon manual/></button>
    {!header&&<FriendCallEnd live={live} onEnd={onEnd} label={endLabel}/>}
   </div>:<div className="friend-call-side">{!splitSideControls&&!manualSpeaking&&interrupt}{!header&&<FriendCallEnd live={live} onEnd={onEnd} label={endLabel}/>}</div>}
  </div>}

 </div>;
}
