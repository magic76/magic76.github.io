import {useCallback,useEffect,useRef,useState} from "react";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {suggestWithProvider} from "./secondLiveProvider";
import type {SuggestedReply} from "./suggestReplies";
const KEY="koolo_reply_hints";
export type TurnAssist={replies:SuggestedReply[]};
export const replyHintsLocked=(state:string)=>["connecting","listening","speaking"].includes(state);
export function useSuggestedReplies({allowed=true,language,nativeLanguage="zh-TW",guestAuxiliary=false}:{allowed?:boolean;language:string;nativeLanguage?:string;guestAuxiliary?:boolean}){
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(KEY)!=="off"}catch{return true}});
 const [assists,setAssists]=useState<ReadonlyMap<string,TurnAssist>>(()=>new Map());
 const requestedTurns=useRef(new Set<string>()),pending=useRef<AbortController|null>(null);
 const activeRef=useRef(enabled&&allowed);
 activeRef.current=enabled&&allowed;
 const invalidate=useCallback(()=>{pending.current?.abort();pending.current=null;requestedTurns.current.clear()},[]);
 const reset=useCallback(()=>{invalidate();setAssists(new Map())},[invalidate]);
 useEffect(()=>{reset();return invalidate},[language,nativeLanguage,reset,invalidate]);
 const toggle=useCallback(()=>{setEnabled(value=>{const next=!value;try{localStorage.setItem(KEY,next?"on":"off")}catch{}if(!next)reset();return next})},[reset]);
 const generate=useCallback((turns:LiveTurn[])=>{
  const latest=turns.at(-1),id=latest?.id;
  if(!activeRef.current||(!guestAuxiliary&&!geminiKey())||!id||!latest?.output?.trim()||requestedTurns.current.has(id))return;
  requestedTurns.current.add(id);
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  void suggestWithProvider(turns,language,nativeLanguage,controller.signal).then(replies=>{
   if(!controller.signal.aborted&&activeRef.current&&replies.length)setAssists(new Map([[id,{replies}]]));
  }).catch(()=>{});
 },[language,nativeLanguage,guestAuxiliary]);
 return {enabled:enabled&&allowed,assists,reset,toggle,generate};
}
