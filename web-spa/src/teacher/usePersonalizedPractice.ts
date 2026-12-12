import {useRef} from "react";
import {COURSE_STAGE_FUNCTION} from "./liveCourseGuide";
import type {LiveTurn} from "../lib/runtime";
import type {LearningFeedback} from "../live/learningFeedback.mjs";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {readPersonalizedProgress,recordPersonalizedExchange,personalizedReviewDue,recordPersonalizedSession} from "./personalizedProgress";
import {loadEnglishAssessment} from "./englishAssessmentResult";

type Scope={id:string;epoch:number;seen:Set<string>;recap:boolean;reviewing?:boolean;reviewExchanges:number;reviewCorrections:number;owner?:string;corrections:number;finished?:boolean};
export function usePersonalizedPractice(id:string|null){
 const scope=useRef<Scope|null>(null);
 function begin(){
  scope.current=null;
  if(id&&personalMemoryEnabled())scope.current={id,epoch:getPersonalMemoryEpoch(),seen:new Set(),recap:false,reviewExchanges:0,reviewCorrections:0,corrections:0};
 }
 function stageReached(stage:unknown){if(scope.current&&stage===5)scope.current.recap=true}
 function observe(turn:LiveTurn,owner?:string|null,feedback?:LearningFeedback["type"]){
  const current=scope.current;
  if(!current||current.finished||current.id!==id||!owner||current.owner&&current.owner!==owner||!turn.output?.trim())return;
  const input=String(turn.input||"").normalize("NFKC").toLowerCase().trim();
  // Keep the deduplication text in this call only; never persist learner speech.
  const words=input.match(/[a-z]+(?:['’][a-z]+)?/g)||[];
  if(words.length<3||/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(input))return;
  const signature=words.join(" ");
  if(current.seen.has(signature))return;
  const now=Date.now(),correction=feedback==="grammar"||feedback==="wording";
  const reviewing=current.reviewing??personalizedReviewDue(readPersonalizedProgress()[current.id],now);
  const reviewExchanges=current.reviewExchanges+(reviewing?1:0),reviewCorrections=current.reviewCorrections+(reviewing&&correction?1:0);
  const reviewed=reviewing&&current.recap&&reviewExchanges>=3;
  if(recordPersonalizedExchange(current.id,owner,current.epoch,current.recap,{now,correction,reviewed,reviewHadCorrection:reviewCorrections>0})){
   current.owner=owner;current.corrections+=correction?1:0;current.seen.add(signature);current.reviewing=reviewing&&!reviewed;current.reviewExchanges=reviewExchanges;current.reviewCorrections=reviewCorrections;
  }
 }
 function finish(durationMs:number){
  const current=scope.current;
  if(!current||current.finished||!current.owner||current.id!==id||!current.seen.size)return;
  current.finished=true;
  recordPersonalizedSession(current.id,current.owner,current.epoch,durationMs,current.seen.size,current.corrections);
 }
 function guidance(){
  const current=scope.current;
  if(!current||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==current.epoch)return "";
  const assessment=loadEnglishAssessment(true);if(!assessment)return "";
  const prior=readPersonalizedProgress()[current.id];
  const review=personalizedReviewDue(prior)?" This lesson is due for spaced review: begin with a fresh retrieval task before showing an example; do not infer mastery from the absence of a correction.":"";
  const support=prior?.reviewNeedsSupport?" Prior feedback suggests more support: use short prompts, one worked example and a simpler independent task at the same curriculum level.":"";
  return "\n[PERSONALIZED COURSE] Estimated English level: "+assessment.level+". Suggested practice focus: "+assessment.focus.join(", ")+". Prior recorded practice exchanges for this lesson: "+(prior?.exchanges||0)+". Use the lesson's authored objectives. Adapt the difficulty, proactively correct one important error at a time, and use a fresh independent task. Prior exchanges are practice only, not evidence of mastery. If this is a continuation, briefly check the learner's understanding before continuing; do not pretend to remember the content of previous answers. Give a concise recap when the learner is ready. Use the existing silent feedback tool for one grounded grammar or wording suggestion when warranted; an optional natural alternative is not an error. If corrections recur, reduce the next task's complexity and offer scaffolding; remove scaffolding only after the learner independently demonstrates the skill. Do not change their CEFR estimate."+review+support;
 }
 function callbacks(onCourseExchange:(turn:LiveTurn)=>unknown,handle:(call:{id?:string;name:string;args?:unknown})=>Record<string,unknown>){
  return {
   onObservedExchange:(turn:LiveTurn,owner?:string|null,feedback?:LearningFeedback["type"])=>{onCourseExchange(turn);observe(turn,owner,feedback)},
   onToolCall:(call:{id?:string;name:string;args?:unknown})=>{
    const result=handle(call);
    if(call.name===COURSE_STAGE_FUNCTION&&result?.ok&&"stage" in result)stageReached(result.stage);
    return result;
   }
  };
 }
 return {begin,stageReached,observe,guidance,callbacks,finish};
}
