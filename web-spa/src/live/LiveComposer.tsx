import {useEffect,useId,useImperativeHandle,useRef,useState,type FormEvent,type KeyboardEvent,type Ref} from "react";
import {flushSync} from "react-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import type {ReturnTypeOfLive} from "./types";
import "./liveComposer.css";

type Props={
 live:ReturnTypeOfLive;
 blocked?:boolean;
 postPending?:boolean;
 starters?:string[];
 collapsed?:boolean;
 inputId?:string;
 onClose?:()=>void;
 draftRef?:Ref<(value:string)=>void>;
};

/** Keep the composer mounted so closing the keyboard never discards a draft. */
export function useCallComposerDock(enabled:boolean,buttonClassName="friend-phone-button friend-phone-keyboard"){
 const {t}=useTranslation("voice");
 const inputId=useId();
 const buttonRef=useRef<HTMLButtonElement>(null);
 const draftRef=useRef<((value:string)=>void)|null>(null);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{if(!enabled)setExpanded(false)},[enabled]);
 const close=()=>{
  if(!enabled||!expanded)return;
  setExpanded(false);
  document.getElementById(inputId)?.querySelector("textarea")?.blur();
  (document.getElementById(inputId+"-mode")||buttonRef.current)?.focus({preventScroll:true});
 };
 const toggle=()=>{
  if(expanded){close();return}
  // Commit the visible textarea within the click gesture for mobile keyboards.
  flushSync(()=>setExpanded(true));
  document.getElementById(inputId)?.querySelector("textarea")?.focus({preventScroll:true});
 };
 const button=enabled?<button ref={buttonRef} type="button" className={buttonClassName} aria-label={t("textChat.ui.message")} aria-expanded={expanded} aria-controls={inputId} onClick={toggle}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/></svg>
  <small>{t("textChat.ui.message").replace(/^(輸入|输入)(?:訊息|消息)$/u,"$1")}</small>
 </button>:undefined;
 const open=()=>{if(!enabled)return;if(expanded)document.getElementById(inputId)?.querySelector("textarea")?.focus({preventScroll:true});else toggle()};
 const prefill=(value:string)=>{
  if(!enabled||!draftRef.current||!value.trim())return false;
  draftRef.current(value);
  open();
  return true;
 };
 return {button,buttonRef,open,close,prefill,expanded:enabled&&expanded,composerProps:{collapsed:!enabled||!expanded,inputId,onClose:enabled?close:undefined,draftRef}};
}

/** Keyboard input on the existing voice connection; never starts a new session. */
export function LiveComposer({live,blocked=false,postPending=false,starters=[],collapsed=false,inputId,onClose,draftRef}:Props){
 const {t}=useTranslation("voice");
 const inputRef=useRef<HTMLTextAreaElement>(null);
 const [draft,setDraft]=useState("");
 // Draft only. Keep any typed text; the existing submit/Enter action is the sole sender.
 useImperativeHandle(draftRef,()=>value=>setDraft(current=>{
  if(!current.trim()||current.trim()===value.trim())return value;
  if(current.split("\n").includes(value))return current;
  return (current+"\n"+value).slice(0,2000);
 }),[]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const connected=live.state==="listening"||live.state==="speaking";
 const blockedNotice=blocked&&!collapsed?t(live.readingPhase==="reading"?"controls.composerFinishRecording":postPending?"friendLive.preparingPost":"controls.composerWaitForReply"):"";
 const send=async(value:string)=>{
  const text=value.trim();
  if(!text||busy||!connected||!live.micEnabled)return;
  if(blocked)return;
  setBusy(true);setNotice("");
  try{
   if(!live.sendText(text,true))throw Error("Live unavailable");
   setDraft(current=>current.trim()===text?"":current);
   if(onClose)onClose();else inputRef.current?.focus({preventScroll:true});
  }catch{
   setDraft(current=>current||text);
   setNotice(t("guestTrial.serviceUnavailable",{ns:"common"}));
  }finally{setBusy(false)}
 };
 const submit=(event:FormEvent)=>{event.preventDefault();void send(draft)};
 const keyDown=(event:KeyboardEvent<HTMLTextAreaElement>)=>{
  if(event.key==="Escape"&&onClose){event.preventDefault();onClose();return}
  if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){
   event.preventDefault();void send(draft);
  }
 };
 const quick=[...new Set(starters.map(v=>v.trim()).filter(Boolean))].slice(0,2);
 return <div className="friend-unified-composer" data-live-input="unified" data-collapsed={collapsed&&!notice&&!live.pendingImage&&!(quick.length>0&&live.turns.length===0)||undefined}>
  {quick.length>0&&live.turns.length===0&&<div className="friend-unified-starters" aria-label={t("friendLive.stageAria",{name:""})}>
   {quick.map(value=><button type="button" key={value} onClick={()=>void send(value)} disabled={busy||!connected||!live.micEnabled||blocked}>{value}</button>)}
  </div>}
  {live.pendingImage&&<div className="teacher-photo-draft" data-voice-only={live.pendingImage.voiceOnly||undefined}><img src={live.pendingImage.preview} alt={t("lesson:live.tools.latest")}/><div><strong>{t("lesson:live.tools.latest")}</strong><small>{live.pendingImage.voiceOnly?t("lesson:textbook.camera.gestureLook"):t("teacher:board.ready")}</small></div>{!live.pendingImage.voiceOnly&&<button type="button" onClick={()=>{if(!live.sendStagedImage())setNotice(t("common:guestTrial.serviceUnavailable"));else setNotice("")}} disabled={!connected||blocked||busy||live.visionSending} aria-label={t("textChat.ui.send")}>{t("textChat.ui.send")}</button>}<button type="button" className="teacher-photo-remove" onClick={()=>{live.discardStagedImage();setNotice("")}} aria-label={t("teacher:englishAssessment.cancel")}>×</button></div>}
  <form id={inputId} className="friend-unified-input-row" hidden={collapsed} onSubmit={submit}>
   <textarea ref={inputRef} rows={1} value={draft} onChange={event=>setDraft(event.target.value)} onKeyDown={keyDown}
    aria-label={t("textChat.ui.message")} placeholder={t("textChat.ui.placeholder")} disabled={!connected||!live.micEnabled}
    maxLength={2000}/>
   <button type="submit" disabled={!draft.trim()||busy||!connected||!live.micEnabled||blocked} aria-label={t("textChat.ui.send")}><Arrow direction="up" className="crew-arrow--plain"/></button>
  </form>
  {(blockedNotice||notice)&&<p className="friend-unified-notice" role="status">{blockedNotice||notice}</p>}
 </div>;
}
