import type {FortuneReading} from "../fortune/types";
import {buildLocalReport} from "../fortune/report";
import {parseAiReading} from "../fortune/aiReading";
import {fortuneHandoffPhase} from "../fortune/fortuneHandoffPhase";
import {FORTUNE_HANDOFF_SLOT,type FortuneSpeakingContext} from "./fortunePrompt";
export {dailyFortuneTopic,readFortuneSpeakingContext,fortuneSpeakingPolicy,fortuneSpeakingOpening,type FortuneSpeakingKind,type FortuneSpeakingContext} from "./fortunePrompt";

const STORAGE_KEY = FORTUNE_HANDOFF_SLOT;

/** Explicit click only; transfer brief computed evidence, not birth date, place or raw chart. */
export function saveFortuneSpeakingContext(reading:FortuneReading,focus="overview",phaseText?:string):void {
 if(typeof sessionStorage==="undefined")return;
 const chapters=buildLocalReport(reading.mode,reading.result)
  .filter(c=>c.id===focus||["overview","career","relationships","currentCycle","advice"].includes(c.id))
  .sort((a,b)=>Number(b.id===focus)-Number(a.id===focus))
  .map(c=>c.title+"："+c.text).join("\n").slice(0,1700);
 const parsed=parseAiReading(reading.ai||"");
 const aiSummary=[parsed.summary,...parsed.next12.slice(0,3)].filter(Boolean).join("；").slice(0,300);
 const phase=String(phaseText===undefined?fortuneHandoffPhase(reading):phaseText).slice(0,200);
 const context:FortuneSpeakingContext={
  mode:reading.mode,summary:String(reading.summary||"").slice(0,180),
  ...(phase?{phase}:{}),...(aiSummary?{aiSummary}:{}),
  chapters,createdAt:Date.now()
 };
 try{sessionStorage.setItem(STORAGE_KEY,JSON.stringify(context))}catch{/* Private mode/disabled storage. */}
}
