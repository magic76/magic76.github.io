import {useRef} from "react";
import type {LiveTurn} from "../lib/runtime";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {readPersonalizedProgress,recordPersonalizedExchange} from "./personalizedProgress";
import {loadEnglishAssessment} from "./englishAssessmentResult";

type Scope={id:string;epoch:number;seen:Set<string>;recap:boolean};
export function usePersonalizedPractice(id:string|null){
 const scope=useRef<Scope|null>(null);
 function begin(){
  scope.current=null;
  if(id&&personalMemoryEnabled())scope.current={id,epoch:getPersonalMemoryEpoch(),seen:new Set(),recap:false};
 }
 function stageReached(stage:unknown){if(scope.current&&stage===5)scope.current.recap=true}
 function observe(turn:LiveTurn,owner?:string|null){
  const current=scope.current;
  if(!current||current.id!==id||!turn.output?.trim())return;
  const input=String(turn.input||"").normalize("NFKC").toLowerCase().trim();
  // Keep the deduplication text in this call only; never persist learner speech.
  const words=input.match(/[a-z]+(?:['’][a-z]+)?/g)||[];
  if(words.length<3||/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(input))return;
  const signature=words.join(" ");
  if(current.seen.has(signature))return;
  if(recordPersonalizedExchange(current.id,owner,current.epoch,current.recap))current.seen.add(signature);
 }
 function guidance(){
  const current=scope.current;
  if(!current||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==current.epoch)return "";
  const assessment=loadEnglishAssessment(true);if(!assessment)return "";
  const prior=readPersonalizedProgress()[current.id];
  return "\n[PERSONALIZED COURSE] Estimated English level: "+assessment.level+". Suggested practice focus: "+assessment.focus.join(", ")+". Prior recorded practice exchanges for this lesson: "+(prior?.exchanges||0)+". Use the lesson's authored objectives. Adapt the difficulty, proactively correct one important error at a time, and use a fresh independent task. Prior exchanges are practice only, not evidence of mastery. If this is a continuation, briefly check the learner's understanding before continuing; do not pretend to remember the content of previous answers. Give a concise recap when the learner is ready.";
 }
 return {begin,stageReached,observe,guidance};
}
