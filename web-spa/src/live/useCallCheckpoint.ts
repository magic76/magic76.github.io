import {useCallback,useRef,useState} from "react";
import {fetchAccountSession,getAssessmentMemberId} from "../lib/accountSession";
import type {LiveTurn} from "../lib/runtime";
import {checkpointScope,readCheckpoint,writeCheckpoint,discardCheckpoint} from "./callCheckpoint.mjs";

type Config=Parameters<typeof checkpointScope>[0];
type Gate={scope:string;pending:boolean;resume:boolean};
type Run={scope:string;owner:string|null;prefix:LiveTurn[];restore:boolean};
function scopeFor(config:Config){return typeof window==="undefined"?"":checkpointScope(config,window.location.search)}
function read(scope:string){try{return readCheckpoint(window.sessionStorage,scope)}catch{return null}}
function discard(scope:string){if(scope)try{discardCheckpoint(window.sessionStorage,scope)}catch{/* Storage is optional. */}}
function gateFor(scope:string):Gate{return {scope,pending:Boolean(read(scope)),resume:false}}

/** Restore only after explicit choice and a server-confirmed same-tab identity.
 * No historical turns enter reporting, billing, or the voice engine turn list. */
export function useCallCheckpoint(config:Config){
 const latest=useRef(config);latest.current=config;
 const scope=scopeFor(config);
 const [gate,setGate]=useState(()=>gateFor(scope));
 const current=gate.scope===scope?gate:gateFor(scope);
 const gateRef=useRef(current);gateRef.current=current;
 const prefixRef=useRef<{scope:string;owner:string|null;turns:LiveTurn[]}|null>(null);
 const pending=useCallback(()=>gateRef.current.pending,[]);
 const choose=useCallback((resume:boolean)=>{
  const value=gateRef.current;
  if(!value.pending)return;
  if(!resume)discard(value.scope);
  const next={...value,pending:false,resume};gateRef.current=next;setGate(next);
 },[]);
 const offer=useCallback(()=>{
  const next=gateFor(scopeFor(latest.current));gateRef.current=next;setGate(next);
 },[]);
 const clear=useCallback(()=>{
  const currentScope=scopeFor(latest.current);discard(currentScope);prefixRef.current=null;
  const next={scope:currentScope,pending:false,resume:false};gateRef.current=next;setGate(next);
 },[]);
 const prepare=useCallback(async(keep:boolean,continuing:boolean,textOnly:boolean):Promise<Run|null>=>{
  const currentScope=scopeFor(latest.current);
  if(!currentScope||textOnly)return null;
  try{
   const account=await fetchAccountSession();
   if(account.enabled!==true||scopeFor(latest.current)!==currentScope)return null;
   const owner=account.user?.id??null;
   if(owner!==getAssessmentMemberId())return null;
   const gate=gateRef.current,previous=prefixRef.current;
   const saved=read(currentScope);
   const restore=Boolean(!continuing&&!keep&&gate.scope===currentScope&&gate.resume&&saved&&saved.owner===owner);
   const prefix=continuing&&previous?.scope===currentScope&&previous.owner===owner?previous.turns
    :((restore||keep)&&saved?.owner===owner?saved.turns:[]);
   if(saved&&saved.owner!==owner)discard(currentScope);
   prefixRef.current={scope:currentScope,owner,turns:prefix};
   return {scope:currentScope,owner,prefix,restore};
  }catch{return null}
 },[]);
 const write=useCallback((run:Run|null,turns:LiveTurn[])=>{
  if(!run||scopeFor(latest.current)!==run.scope||getAssessmentMemberId()!==run.owner)return;
  try{writeCheckpoint(window.sessionStorage,run.scope,run.owner,[...run.prefix,...turns])}catch{/* Do not interrupt the call. */}
 },[]);
 return {resumePending:current.pending,pending,choose,offer,clear,prepare,write};
}
