import {useCallback,useEffect,useRef,type PointerEvent,type MouseEvent} from "react";
import {loadUiNamespace} from "../i18n";
import {schedulePrimaryRouteWarmup} from "../runtime/primaryNavigation";
import {startPhotoPress} from "./photoCamera";

const preload=()=>Promise.all([import("./PhotoNoteClass"),loadUiNamespace("photoNoteClass")]);
type Press=ReturnType<typeof startPhotoPress> & {button:HTMLButtonElement;timer:number;confirmed:boolean;startX:number;startY:number};
function setOrbSpinRate(button:HTMLButtonElement,rate:number){
 if(typeof button.getAnimations!=="function")return;
 for(const anim of button.getAnimations({subtree:true})){
  if((anim as CSSAnimation).animationName==="home-orb-spin"){
   if(typeof anim.updatePlaybackRate==="function")anim.updatePlaybackRate(rate);
   else anim.playbackRate=rate;
  }
 }
}

export function usePhotoPress(home:boolean,open:()=>void){
 const pending=useRef<Press|null>(null);
 const cancelled=useRef(false),returnTimer=useRef<number|null>(null),burstTimer=useRef<number|null>(null);
 const detach=useCallback((springBack=false)=>{
  const press=pending.current;
  if(press){
   pending.current=null;
   clearTimeout(press.timer);
   press.button.style.removeProperty("--vp-press-x");
   press.button.style.removeProperty("--vp-press-y");
   setOrbSpinRate(press.button,1);
   if(returnTimer.current!==null)window.clearTimeout(returnTimer.current);
   if(springBack&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&press.button.closest(".voice-portal[data-motion=\"on\"]")){
    press.button.dataset.press="cancelled";
    returnTimer.current=window.setTimeout(()=>{if(press.button.dataset.press==="cancelled")delete press.button.dataset.press;returnTimer.current=null},460);
   }else delete press.button.dataset.press;
  }
  return press;
 },[]);
 const cancel=useCallback(()=>{
  const press=detach(true);
  if(press){cancelled.current=true;press.cancel()}
 },[detach]);
 const takeCamera=useCallback(()=>pending.current?.confirmed?detach()?.result:undefined,[detach]);
 useEffect(()=>{
  if(!home)return;
  const stopWarmup=schedulePrimaryRouteWarmup(preload,"home-photo");
  const hide=()=>{if(document.hidden)cancel()};
  document.addEventListener("visibilitychange",hide);
  window.addEventListener("pagehide",cancel);
  return()=>{
   stopWarmup?.();
   const button=pending.current?.button;cancel();
   if(burstTimer.current!==null){window.clearTimeout(burstTimer.current);burstTimer.current=null}
   if(returnTimer.current!==null){window.clearTimeout(returnTimer.current);returnTimer.current=null}
   if(button)delete button.dataset.pressBurst;
   document.removeEventListener("visibilitychange",hide);
   window.removeEventListener("pagehide",cancel);
  };
 },[home,cancel]);

 function onPointerDown(event:PointerEvent<HTMLButtonElement>){
  if(!event.isPrimary||event.button!==0||pending.current?.confirmed)return;
  cancel();
  cancelled.current=false;
  const button=event.currentTarget;
  if(burstTimer.current!==null){window.clearTimeout(burstTimer.current);burstTimer.current=null}
  delete button.dataset.pressBurst;
  button.setPointerCapture(event.pointerId);
  button.dataset.press="down";
  setOrbSpinRate(button,4);
  if(returnTimer.current!==null){window.clearTimeout(returnTimer.current);returnTimer.current=null}
  pending.current={...startPhotoPress(event.pointerId),button,confirmed:false,startX:event.clientX,startY:event.clientY,timer:window.setTimeout(cancel,10000)};
  void preload().catch(()=>{});
 }
 function checkBounds(event:PointerEvent<HTMLButtonElement>){
  const press=pending.current;
  if(!press||press.pointerId!==event.pointerId||press.confirmed)return;
  const r=press.button.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom){cancel();return}
  const dx=Math.max(-14,Math.min(14,(event.clientX-press.startX)*.35));
  const dy=Math.max(-14,Math.min(14,(event.clientY-press.startY)*.35));
  press.button.style.setProperty("--vp-press-x",`${dx}px`);
  press.button.style.setProperty("--vp-press-y",`${dy}px`);
 }
 function onPointerUp(event:PointerEvent<HTMLButtonElement>){
  checkBounds(event);
  const press=pending.current;
  if(!press||press.pointerId!==event.pointerId||press.confirmed)return;
  press.button.dataset.press="released";
  clearTimeout(press.timer);
  press.timer=window.setTimeout(cancel,500); // No click after a cancelled gesture.
 }
 function onPointerCancel(event:PointerEvent<HTMLButtonElement>){
  if(pending.current?.pointerId===event.pointerId)cancel();
 }
 function onClick(event:MouseEvent<HTMLButtonElement>){
  const press=pending.current;
  if(press?.confirmed||(event.detail>0&&cancelled.current))return;
  if(press){
   // Clear the drag transform before open() measures the orb for CaptureFlow.
   press.button.style.removeProperty("--vp-press-x");
   press.button.style.removeProperty("--vp-press-y");
   press.button.dataset.press="released";
   press.button.dataset.pressBurst="true";
   if(burstTimer.current!==null)window.clearTimeout(burstTimer.current);
   burstTimer.current=window.setTimeout(()=>{delete press.button.dataset.pressBurst;burstTimer.current=null},520);
   press.confirmed=true;
   clearTimeout(press.timer);
   press.timer=window.setTimeout(cancel,10000);
  }
  open(); // Keyboard and assistive clicks may have no pointer request.
 }
 return {takeCamera,events:{onPointerDown,onPointerMove:checkBounds,onPointerUp,onPointerCancel,onClick}};
}
