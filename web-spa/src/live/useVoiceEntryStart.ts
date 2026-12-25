import {useCallback,useEffect,useMemo,useRef} from "react";
import {useLocation,useNavigationType} from "react-router-dom";
import {geminiKey} from "../lib/runtime";
import type {ReturnTypeOfLive} from "./types";

// A click's one-shot intent is separate from the portal return marker.
// Callers may treat any in-app (PUSH) entry as that intent via `legacy`.
// POP (reload, back, forward) never replays an explicit start.
export function useVoiceEntryStart({state,resumePending,start}:Pick<ReturnTypeOfLive,"state"|"resumePending"|"start">,legacy=false,prepare?:()=>void){
 const location=useLocation(),navigation=useNavigationType();
 const pending=useRef(navigation==="PUSH"&&(location.state?.startVoice===true||legacy));
 const attempted=useRef(false);
 const claim=useCallback(()=>{if(!pending.current)return false;pending.current=false;return true},[]);
 const byok=Boolean(geminiKey());
 useEffect(()=>{
  if(!byok||state!=="idle"||resumePending||attempted.current||!pending.current)return;
  const begin=()=>{
   if(document.visibilityState==="hidden"||attempted.current)return;
   if(!claim())return;
   attempted.current=true;prepare?.();void start();
  };
  const timer=window.setTimeout(begin,0);
  document.addEventListener("visibilitychange",begin);
  return()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",begin)};
 },[byok,state,resumePending,start,legacy,prepare,claim]);
 // A manual reconnect is a new one-shot intent, independent of route history.
 return useMemo(()=>Object.assign(()=>claim(),{intent:()=>pending.current,
  retry:(setGranted:(granted:boolean)=>void)=>async()=>{
   pending.current=true;
   setGranted(false);
  },
 }),[claim]);
}
