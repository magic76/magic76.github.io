import {useEffect,useId,useRef,useState,type FormEvent,type KeyboardEvent} from "react";
import {flushSync} from "react-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import type {ReturnTypeOfLive} from "../live/types";
import "./friendUnifiedComposer.css";

type Props={
 live:ReturnTypeOfLive;
 hasKey?:boolean;
 focusOnMount?:boolean;
 connectedOnly?:boolean;
 blocked?:boolean;
 starters?:string[];
 autoStarter?:string;
 verificationReady?:boolean;
 onVerificationNeeded?:()=>void;
 collapsed?:boolean;
 inputId?:string;
 onClose?:()=>void;
};

/** Keep the composer mounted so closing the keyboard never discards a draft. */
export function useCallComposerDock(enabled:boolean){
 const {t}=useTranslation("voice");
 const inputId=useId();
 const buttonRef=useRef<HTMLButtonElement>(null);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{if(!enabled)setExpanded(false)},[enabled]);
 const close=()=>{
  if(!enabled||!expanded)return;
  setExpanded(false);
  buttonRef.current?.focus({preventScroll:true});
 };
 const toggle=()=>{
  if(expanded){close();return}
  // Commit the visible textarea within the click gesture for mobile keyboards.
  flushSync(()=>setExpanded(true));
  document.getElementById(inputId)?.querySelector("textarea")?.focus({preventScroll:true});
 };
 const button=enabled?<button ref={buttonRef} type="button" className="friend-phone-button friend-phone-keyboard" aria-label={t("textChat.ui.message")} aria-expanded={expanded} aria-controls={inputId} onClick={toggle}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/></svg>
  <small>{t("textChat.ui.message")}</small>
 </button>:undefined;
 return {button,composerProps:{collapsed:enabled&&!expanded,inputId,onClose:enabled?close:undefined}};
}

/** One keyboard for the voice and text-first paths. Both call live.sendText. */
export function FriendUnifiedComposer({live,hasKey=false,focusOnMount,connectedOnly=false,blocked=false,starters=[],autoStarter,verificationReady=false,onVerificationNeeded,collapsed=false,inputId,onClose}:Props){
 const {t}=useTranslation("voice");
 const inputRef=useRef<HTMLTextAreaElement>(null);
 const autoSent=useRef(false);
 const pendingText=useRef("");
 const [draft,setDraft]=useState("");
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [micBusy,setMicBusy]=useState(false);
 const connected=live.state==="listening"||live.state==="speaking";
 const connecting=live.state==="requesting-mic"||live.state==="connecting"||live.state==="ending"||live.state==="reporting";
 useEffect(()=>{if(focusOnMount)inputRef.current?.focus({preventScroll:true})},[focusOnMount]);
 const send=async(value:string)=>{
  const text=value.trim();
  if(!text||busy||(connectedOnly&&!connected))return;
  if(blocked){setNotice(t("friendLive.preparingPost"));return}
  if(connecting){setNotice(t(onVerificationNeeded?"friendLive.connectingText":"friendLive.preparingPost"));return}
  if(!connected&&!hasKey){
   if(!onVerificationNeeded){setNotice(t("guestTrial.homeDesc",{ns:"common"}));return}
   // Keep the submitted message until verification grants a text-only Live socket.
   pendingText.current=text;autoSent.current=true;
   setNotice(t(verificationReady?"friendLive.connectingText":"friendLive.verifyBeforeSend"));
   onVerificationNeeded?.();
   return;
  }
  setBusy(true);setNotice("");
  try{
   if(!connected)await live.start(undefined,true);
   if(!(connectedOnly?live.sendText(text,true):live.sendText(text)))throw Error("Live unavailable");
   setDraft(current=>current.trim()===text?"":current);
   if(onClose)onClose();else inputRef.current?.focus({preventScroll:true});
  }catch{
   setDraft(current=>current||text);
   setNotice(t("guestTrial.serviceUnavailable",{ns:"common"}));
  }finally{setBusy(false)}
 };
 // After Turnstile and the guest grant, send the queued message exactly once.
 useEffect(()=>{
  if(!connected||busy||blocked||!pendingText.current)return;
  const text=pendingText.current;pendingText.current="";void send(text);
 },[connected,busy,blocked]);
 useEffect(()=>{
  if(pendingText.current)setNotice(t(verificationReady?"friendLive.connectingText":"friendLive.verifyBeforeSend"));
 },[verificationReady,t]);
 const submit=(event:FormEvent)=>{event.preventDefault();void send(draft)};
 const keyDown=(event:KeyboardEvent<HTMLTextAreaElement>)=>{
  if(event.key==="Escape"&&onClose){event.preventDefault();onClose();return}
  if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){
   event.preventDefault();void send(draft);
  }
 };
 const enableMic=async()=>{
  if(micBusy)return;
  setMicBusy(true);setNotice("");
  try{await live.enableMicrophone()}
  catch{setNotice(t("controls.micBlocked"))}
  finally{setMicBusy(false)}
 };
 // The explicit fortune handoff auto-sends once. Ordinary visitors still decide when to start.
 useEffect(()=>{
  if(autoSent.current||!autoStarter?.trim()||blocked||busy||live.turns.length)return;
  if(!connected&&!hasKey)return;
  autoSent.current=true;void send(autoStarter);
 },[autoStarter,blocked,connected,hasKey,busy,live.turns.length]);
 const quick=[...new Set(starters.map(v=>v.trim()).filter(Boolean))].slice(0,2);
 return <div className="friend-unified-composer" data-live-input="unified" data-collapsed={collapsed&&!notice&&!(quick.length>0&&live.turns.length===0)||undefined}>
  {quick.length>0&&live.turns.length===0&&<div className="friend-unified-starters" aria-label={t("friendLive.stageAria",{name:""})}>
   {quick.map(value=><button type="button" key={value} onClick={()=>void send(value)} disabled={busy||connecting||blocked}>{value}</button>)}
  </div>}
  {connected&&!live.micEnabled&&<button className="friend-unified-enable-mic" type="button" disabled={micBusy} onClick={()=>void enableMic()}>{t("friendLive.useVoice")}</button>}
  <form id={inputId} className="friend-unified-input-row" hidden={collapsed} onSubmit={submit}>
   <textarea ref={inputRef} rows={1} value={draft} onChange={event=>setDraft(event.target.value)} onKeyDown={keyDown}
    aria-label={t("textChat.ui.message")} placeholder={t("textChat.ui.placeholder")} disabled={live.state==="ending"||live.state==="reporting"}
    maxLength={2000}/>
   <button type="submit" disabled={!draft.trim()||busy||connecting||blocked||(connectedOnly&&!connected)} aria-label={t("textChat.ui.send")}><Arrow direction="up" className="crew-arrow--plain"/></button>
  </form>
  {notice&&<p className="friend-unified-notice" role={notice===t("friendLive.verifyBeforeSend")?"alert":"status"}>{notice}</p>}
 </div>;
}
