import {useCallback,useEffect,useRef,useState} from "react";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {suggestWithProvider} from "./secondLiveProvider";
import type {SuggestedReply} from "./suggestReplies";
const KEY="koolo_reply_hints";
export const replyHintsLocked=(state:string)=>["connecting","listening","speaking"].includes(state);
export function useSuggestedReplies({allowed=true,language,nativeLanguage="zh-TW"}:{allowed?:boolean;language:string;nativeLanguage?:string}){
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(KEY)!=="off"}catch{return true}});
 const [hints,setHints]=useState<ReadonlyMap<string,SuggestedReply[]>>(()=>new Map());
 const requestedTurns=useRef(new Set<string>()),epoch=useRef(0);
 const activeRef=useRef(enabled&&allowed);
 activeRef.current=enabled&&allowed;
 const reset=useCallback(()=>{epoch.current++;requestedTurns.current.clear();setHints(new Map())},[]);
 useEffect(()=>{reset();return()=>{epoch.current++}},[language,nativeLanguage,reset]);
 const toggle=useCallback(()=>{setEnabled(value=>{const next=!value;try{localStorage.setItem(KEY,next?"on":"off")}catch{}return next})},[]);
 const generate=useCallback((turns:LiveTurn[])=>{
  if(!activeRef.current||!geminiKey())return;
  const latest=turns.at(-1),id=latest?.id;
  if(!id||!latest?.output?.trim()||requestedTurns.current.has(id))return;
  requestedTurns.current.add(id);const scope=epoch.current;
  const started=typeof performance==="undefined"?undefined:performance.now();
  void suggestWithProvider(turns,language,nativeLanguage).then(replies=>{
   if(epoch.current!==scope)return;
   setHints(previous=>new Map(previous).set(id,replies));
   if(started!==undefined)try{performance.clearMeasures("koolo:voice:reply-hints");performance.measure("koolo:voice:reply-hints",{start:started,end:performance.now()})}catch{/* optional timing */}
  }).catch(()=>{});
 },[language,nativeLanguage]);
 return {enabled:enabled&&allowed,hints,reset,toggle,generate};
}
