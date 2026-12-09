import {getAssessmentMemberId} from "../lib/accountSession";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {loadEnglishAssessment} from "./englishAssessmentResult";

export type PlanPractice={exchanges:number;practiced:boolean};
export type PlanProgress=Record<string,PlanPractice>;
const validId=(id:string)=>/^[a-z][a-z0-9_-]{0,79}$/.test(id);
const key=()=>{const placement=coursePlacementStorageKey("英文");return placement?placement+"_plan":null};
export function readPersonalizedProgress():PlanProgress{
 try{
  if(!personalMemoryEnabled())return {};
  const storageKey=key();if(!storageKey)return {};
  const value:unknown=JSON.parse(localStorage.getItem(storageKey)||"{}");
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  return Object.fromEntries(Object.entries(value).filter(([id,row])=>validId(id)&&row&&Number.isSafeInteger(row.exchanges)&&row.exchanges>0&&row.exchanges<=9999&&typeof row.practiced==="boolean"));
 }catch{return {}}
}
/** Counts actual completed exchanges, never mastery. Require a real recap
 * exchange plus at least three practice exchanges before advancing.
 * Account scope and memory epoch must still match the originating Live call.
 */
export function recordPersonalizedExchange(id:string,owner:string|null|undefined,epoch:number,recap:boolean):boolean{
 try{
  if(!validId(id)||!owner||getAssessmentMemberId()!==owner||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==epoch||!loadEnglishAssessment(true))return false;
  const storageKey=key();if(!storageKey)return false;
  const data=readPersonalizedProgress(),previous=Object.hasOwn(data,id)?data[id]:undefined,exchanges=Math.min(9999,(previous?.exchanges||0)+1);
  data[id]={exchanges,practiced:Boolean(previous?.practiced||recap&&exchanges>=3)};
  localStorage.setItem(storageKey,JSON.stringify(data));
  return true;
 }catch{return false}
}
