import {useCallback,useEffect,useRef,type PointerEvent,type MouseEvent} from "react";
import {loadUiNamespace} from "../i18n";
import {schedulePrimaryRouteWarmup} from "../runtime/primaryNavigation";
import {startPhotoPress} from "./photoCamera";

const preload=()=>Promise.all([import("./PhotoNoteClass"),loadUiNamespace("photoNoteClass")]);
type Press=ReturnType<typeof startPhotoPress> & {button:HTMLButtonElement;timer:number;confirmed:boolean};

export function usePhotoPress(home:boolean,open:()=>void){
 const pending=useRef<Press|null>(null);
 const cancelled=useRef(false);
 const detach=useCallback(()=>{
  const press=pending.current;
  if(press){
   pending.current=null;
   clearTimeout(press.timer);
   delete press.button.dataset.press;
  }
  return press;
 },[]);
 const cancel=useCallback(()=>{
  const press=detach();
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
   stopWarmup?.();cancel();
   document.removeEventListener("visibilitychange",hide);
   window.removeEventListener("pagehide",cancel);
  };
 },[home,cancel]);

 function onPointerDown(event:PointerEvent<HTMLButtonElement>){
  if(!event.isPrimary||event.button!==0||pending.current?.confirmed)return;
  cancel();
  cancelled.current=false;
  const button=event.currentTarget;
  button.setPointerCapture(event.pointerId);
  button.dataset.press="down";
  pending.current={...startPhotoPress(event.pointerId),button,confirmed:false,timer:window.setTimeout(cancel,10000)};
  void preload().catch(()=>{});
 }
 function checkBounds(event:PointerEvent<HTMLButtonElement>){
  const press=pending.current;
  if(!press||press.pointerId!==event.pointerId||press.confirmed)return;
  const r=press.button.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)cancel();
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
   press.confirmed=true;
   clearTimeout(press.timer);
   press.timer=window.setTimeout(cancel,10000);
  }
  open(); // Keyboard and assistive clicks may have no pointer request.
 }
 return {takeCamera,events:{onPointerDown,onPointerMove:checkBounds,onPointerUp,onPointerCancel,onClick}};
}
