import {useLayoutEffect,useRef} from "react";
import {haptics} from "../lib/haptics";
import type {ReturnTypeOfLive} from "../live/types";
import {nextOpening} from "./callOpening";
import "./callOpening.css";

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
 return stage;
}
