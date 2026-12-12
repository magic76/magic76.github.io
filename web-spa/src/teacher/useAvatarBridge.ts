import {useEffect,useState} from "react";
import {useLocation,useNavigationType} from "react-router-dom";
import type {ReturnTypeOfLive} from "../live/types";

/** One visual-only entry cue. History POP never replays a clicked CTA. */
export function useAvatarBridge(teacherId:string,live:Pick<ReturnTypeOfLive,"state"|"resumePending">,ordinary:boolean){
 const {key,pathname,search,hash,state}=useLocation(),navigation=useNavigationType();
 const eligible=ordinary&&live.state==="idle"&&!live.resumePending&&navigation==="PUSH"&&/^\/teacher\/live\/?$/.test(pathname)&&!search&&!hash&&state?.learnAvatarBridge===teacherId;
 const [entry,setEntry]=useState(()=>eligible&&typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches?{key,teacherId}:null);
 const active=eligible&&entry?.key===key&&entry.teacherId===teacherId;
 useEffect(()=>{
  if(!entry)return;
  if(!active){setEntry(null);return}
  const motion=window.matchMedia("(prefers-reduced-motion: no-preference)");
  const clear=()=>setEntry(null);
  // The CSS finishes independently; this only discards the visual marker.
  const timer=window.setTimeout(clear,300);
  motion.addEventListener?.("change",clear);
  return()=>{window.clearTimeout(timer);motion.removeEventListener?.("change",clear)};
 },[entry,active]);
 return active;
}
