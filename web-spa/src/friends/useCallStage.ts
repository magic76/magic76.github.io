import {useEffect,useLayoutEffect,useRef} from "react";
import {haptics} from "../lib/haptics";
import type {ReturnTypeOfLive} from "../live/types";
import {nextOpening} from "./callOpening";
import {depthVars} from "./callDepth";
import "./callOpening.css";
import "./callDepth.css";

// Depth tilt must never steal a tap or a caption scroll: touch drags only
// count when they start on the portrait/backdrop, mouse hover always counts.
const DEPTH_INTERACTIVE='button,a,textarea,input,select,summary,[role="button"],.friend-phone-captions,.friend-unified-composer,.friend-phone-controls,.call-photo-card,.teacher-movable-photo';

export function useCallStage({state,rejoining}:Pick<ReturnTypeOfLive,"state"|"rejoining">){
 const stage=useRef<HTMLElement>(null);
 const opening=useRef<ReturnType<typeof nextOpening>>("idle");
 // Keep the reveal alive across rapid speaking/listening changes without rerendering the call.
 const ready=state==="listening"||state==="speaking";
 const step=ready?"listening":state;
 useLayoutEffect(()=>{
  const node=stage.current;
  const phase=opening.current=nextOpening(opening.current,step,!!rejoining);
  if(!node)return;
  if(phase==="dialing"||phase==="answered")node.dataset.opening=phase;
  else delete node.dataset.opening;
  if(phase!=="answered")return;
  haptics.success();
  const timer=setTimeout(()=>{delete node.dataset.opening},520);
  return ()=>clearTimeout(timer);
 },[step,rejoining]);
 // A「景深呼吸」pointer parallax: writes CSS vars only, no rerender, no
 // preventDefault, so dock buttons, hints and caption scrolling keep working.
 useEffect(()=>{
  const node=stage.current;
  if(!node||node.dataset.motion==="off")return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let raf=0,dragging=false;
  const apply=(nx:number,ny:number)=>{
   cancelAnimationFrame(raf);
   raf=requestAnimationFrame(()=>{
    for(const [key,value] of Object.entries(depthVars(nx,ny)))node.style.setProperty(key,value);
   });
  };
  const reset=()=>{dragging=false;apply(0,0)};
  const onDown=(event:PointerEvent)=>{
   if(event.pointerType!=="touch")return;
   const target=event.target as Element|null;
   dragging=!!target&&!target.closest(DEPTH_INTERACTIVE);
  };
  const onMove=(event:PointerEvent)=>{
   if(event.pointerType==="touch"&&!dragging)return;
   apply((event.clientX/window.innerWidth-.5)*2,(event.clientY/window.innerHeight-.5)*2);
  };
  node.addEventListener("pointerdown",onDown,{passive:true});
  window.addEventListener("pointermove",onMove,{passive:true});
  window.addEventListener("pointerup",reset,{passive:true});
  window.addEventListener("pointercancel",reset,{passive:true});
  node.addEventListener("pointerleave",reset,{passive:true});
  return ()=>{
   cancelAnimationFrame(raf);
   node.removeEventListener("pointerdown",onDown);
   window.removeEventListener("pointermove",onMove);
   window.removeEventListener("pointerup",reset);
   window.removeEventListener("pointercancel",reset);
   node.removeEventListener("pointerleave",reset);
   for(const key of Object.keys(depthVars(0,0)))node.style.removeProperty(key);
  };
 },[]);
 return stage;
}
