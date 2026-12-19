import {useEffect,useRef,useState} from "react";
import {getAssessmentMemberId} from "../lib/accountSession";
import type {useLiveSession} from "../live/useLiveSession";
import type {LearningFeedback} from "../live/learningFeedback.mjs";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {consumeVoiceTakeaway,readVoiceTakeaway,saveVoiceTakeaway,selectVoiceTakeaway,voiceTakeawayContext,type SavedVoiceTakeaway} from "./voiceTakeaway.mjs";

type Live=Pick<ReturnType<typeof useLiveSession>,"state"|"captionTurns"|"learningFeedback">;

export function useVoiceTakeaway(enabled:boolean,language:string){
 const evidence=useRef(new Map<number,string>());
 const offered=useRef<SavedVoiceTakeaway|null>(null);
 const epoch=useRef<number|null>(null);
 const owner=useRef<string|null>(null);
 function allowed(){
  try{return enabled&&personalMemoryEnabled()&&epoch.current===getPersonalMemoryEpoch()}catch{return false}
 }
 function start(){
   evidence.current.clear();offered.current=null;owner.current=null;
   try{epoch.current=getPersonalMemoryEpoch()}catch{epoch.current=null}
 }
 function context(){
   if(!allowed())return "";
   const member=getAssessmentMemberId();
   owner.current=member;
   try{offered.current=readVoiceTakeaway(localStorage,member,language)}catch{offered.current=null}
   return offered.current?voiceTakeawayContext(offered.current.line):"";
 }
 function spoke(index:number,input:string){
   if(!enabled)return;
   evidence.current.set(index,input);
   if(offered.current&&allowed()&&offered.current.owner===getAssessmentMemberId()){
    try{consumeVoiceTakeaway(localStorage,offered.current)}catch{/* Optional device memory. */}
   }
   offered.current=null;
 }
 return {
  enabled,start,config:enabled?{newCallPracticeContext:context,onSpokenExchange:spoke}:{},
  finish(live:Live){
   const item=enabled?selectVoiceTakeaway(evidence.current,live.captionTurns,live.learningFeedback):null;
   if(item&&allowed()&&owner.current&&owner.current===getAssessmentMemberId()){
    try{saveVoiceTakeaway(localStorage,owner.current,language,item.corrected)}catch{/* Optional device memory. */}
   }
   return item;
  },
 };
}

export function useEndedVoiceTakeaway(live:Live,take:ReturnType<typeof useVoiceTakeaway>,manualEnd:{current:boolean}){
 const [item,setItem]=useState<LearningFeedback|null>(null);
 const finished=useRef(false);
 useEffect(()=>{
  if(live.state!=="ended"){if(finished.current){finished.current=false;setItem(null)}return}
  if(!manualEnd.current&&!finished.current){finished.current=true;setItem(take.finish(live))}
 },[live,take,manualEnd]);
 return live.state==="ended"&&take.enabled?item:null;
}
