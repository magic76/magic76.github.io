import {getAssessmentMemberId} from "../lib/accountSession";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import type {CourseLesson} from "./courseTypes";

export type PlanPractice={exchanges:number;practiced:boolean;corrections?:number;reviewDueAt?:number;reviewNeedsSupport?:boolean};
export type PlanProgress=Record<string,PlanPractice>;
type PracticeEvidence={correction?:boolean;reviewed?:boolean;reviewHadCorrection?:boolean;now?:number};
const DAY=86400000;
const validId=(id:string)=>/^[a-z][a-z0-9_-]{0,79}$/.test(id);
const key=()=>{const placement=coursePlacementStorageKey("英文");return placement?placement+"_plan":null};
export function readPersonalizedProgress():PlanProgress{
 try{
  if(!personalMemoryEnabled())return {};
  const storageKey=key();if(!storageKey)return {};
  const value:unknown=JSON.parse(localStorage.getItem(storageKey)||"{}");
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  const entries: [string,PlanPractice][]=[];
  for(const [id,row] of Object.entries(value)){
   if(!validId(id)||!row||!Number.isSafeInteger(row.exchanges)||row.exchanges<1||row.exchanges>9999||typeof row.practiced!=="boolean")continue;
   const item:PlanPractice={exchanges:row.exchanges,practiced:row.practiced};
   if(Number.isSafeInteger(row.corrections)&&row.corrections>0&&row.corrections<=9999)item.corrections=row.corrections;
   if(Number.isSafeInteger(row.reviewDueAt)&&row.reviewDueAt>0)item.reviewDueAt=row.reviewDueAt;
   if(row.reviewNeedsSupport===true)item.reviewNeedsSupport=true;
   entries.push([id,item]);
  }
  return Object.fromEntries(entries);
 }catch{return {}}
}
export function personalizedReviewDue(row:PlanPractice|undefined,now=Date.now()):boolean{
 return Boolean(row?.practiced&&row.reviewDueAt&&row.reviewDueAt<=now);
}
/** Review only real curriculum entries which the member has already practised.
 * No observed correction is not a verified pass or a CEFR upgrade. */
export function selectDuePersonalizedReview(progress:PlanProgress,catalog:CourseLesson[],now=Date.now()):CourseLesson|null{
 return catalog.filter(lesson=>personalizedReviewDue(progress[lesson.id],now))
  .sort((a,b)=>progress[a.id].reviewDueAt!-progress[b.id].reviewDueAt!)[0]||null;
}
/** Counts actual completed exchanges, never mastery. Require a real recap
 * exchange plus at least three practice exchanges before advancing.
 * Store only aggregate feedback counts and due dates, never learner speech.
 */
export function recordPersonalizedExchange(id:string,owner:string|null|undefined,epoch:number,recap:boolean,evidence:PracticeEvidence={}):boolean{
 try{
  if(!validId(id)||!owner||getAssessmentMemberId()!==owner||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==epoch||!loadEnglishAssessment(true))return false;
  const storageKey=key();if(!storageKey)return false;
  const data=readPersonalizedProgress(),previous=Object.hasOwn(data,id)?data[id]:undefined,exchanges=Math.min(9999,(previous?.exchanges||0)+1);
  const row:PlanPractice={...previous,exchanges,practiced:Boolean(previous?.practiced||recap&&exchanges>=3)};
  const now=evidence.now??Date.now();
  if(evidence.correction){
   row.corrections=Math.min(9999,(previous?.corrections||0)+1);
   row.reviewDueAt=Math.min(previous?.reviewDueAt||Infinity,now+DAY);
   if(row.corrections>=2)row.reviewNeedsSupport=true;
  }
  // A spaced review is a practice event, not proof of learning. An unfinished
  // review leaves its original due date unchanged; a completed review with no
  // reported corrections is scheduled farther out, never marked mastered.
  if(evidence.reviewed&&personalizedReviewDue(previous,now)){
   row.reviewDueAt=now+(evidence.reviewHadCorrection?1:3)*DAY;
   if(evidence.reviewHadCorrection)row.reviewNeedsSupport=true;
  }
  data[id]=row;
  localStorage.setItem(storageKey,JSON.stringify(data));
  return true;
 }catch{return false}
}
