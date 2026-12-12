import {getAssessmentMemberId} from "../lib/accountSession";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
import {getPersonalMemoryEpoch,personalMemoryEnabled} from "./studentMemory";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import type {CourseLesson} from "./courseTypes";

export type PlanPractice={exchanges:number;practiced:boolean;corrections?:number;reviewDueAt?:number;reviewNeedsSupport?:boolean;practiceDays?:string[];durationMs?:number;lastSession?:{at:number;exchanges:number;corrections:number}};
export type PlanProgress=Record<string,PlanPractice>;
type PracticeEvidence={correction?:boolean;reviewed?:boolean;reviewHadCorrection?:boolean;now?:number};
const DAY=86400000;
const dateKey=(now:number)=>{const d=new Date(now);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const positiveInteger=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const validDay=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);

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
   if(Array.isArray(row.practiceDays))item.practiceDays=[...new Set<string>(row.practiceDays.filter(validDay))].sort().slice(-366);
   if(positiveInteger(row.durationMs))item.durationMs=row.durationMs;
   const session=row.lastSession;
   if(session&&positiveInteger(session.at)&&positiveInteger(session.exchanges)&&Number.isSafeInteger(session.corrections)&&session.corrections>=0&&session.corrections<=session.exchanges)item.lastSession={at:session.at,exchanges:session.exchanges,corrections:session.corrections};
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
/** Counts actual completed exchanges, never mastery. The caller confirms
 * at least three distinct valid exchanges in the session before marking practice.
 * Store only aggregate feedback counts and due dates, never learner speech.
 */
export function recordPersonalizedExchange(id:string,owner:string|null|undefined,epoch:number,practiceThresholdReached:boolean,evidence:PracticeEvidence={}):boolean{
 try{
  if(!validId(id)||!owner||getAssessmentMemberId()!==owner||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==epoch||!loadEnglishAssessment(true))return false;
  const storageKey=key();if(!storageKey)return false;
  const data=readPersonalizedProgress(),previous=Object.hasOwn(data,id)?data[id]:undefined,exchanges=Math.min(9999,(previous?.exchanges||0)+1);
  const row:PlanPractice={...previous,exchanges,practiced:Boolean(previous?.practiced||practiceThresholdReached&&exchanges>=3)};
  const now=evidence.now??Date.now();
  row.practiceDays=[...new Set([...(previous?.practiceDays||[]),dateKey(now)])].sort().slice(-366);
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

/** Aggregate only current member's real plan practice; dates and durations were not recorded by older versions. */
export function summarizePersonalizedPractice(progress:PlanProgress,catalog:CourseLesson[],now=Date.now()){
 const cutoff=dateKey(now-364*DAY),today=dateKey(now);
 const days=new Set<string>();let topics=0,exchanges=0,durationMs=0,hasDuration=false;
 let latest:{id:string;at:number;exchanges:number;corrections:number}|null=null;
 for(const {id} of catalog){
  const row=progress[id];if(!row)continue;
  if(row.practiced)topics++;
  exchanges+=row.exchanges;
  if(row.durationMs){durationMs+=row.durationMs;hasDuration=true}
  for(const day of row.practiceDays||[])if(day>=cutoff&&day<=today)days.add(day);
  if(row.lastSession&&(!latest||row.lastSession.at>latest.at))latest={id,...row.lastSession};
 }
 return {topics,exchanges,days:days.size,durationMs:hasDuration?durationMs:null,latest};
}
export function recordPersonalizedSession(id:string,owner:string,epoch:number,durationMs:number,exchanges:number,corrections:number):boolean{
 try{
  if(!validId(id)||getAssessmentMemberId()!==owner||!personalMemoryEnabled()||getPersonalMemoryEpoch()!==epoch||!loadEnglishAssessment(true))return false;
  if(!positiveInteger(exchanges)||!Number.isSafeInteger(corrections)||corrections<0||corrections>exchanges||!Number.isFinite(durationMs)||durationMs<=0)return false;
  const storageKey=key();if(!storageKey)return false;
  const data=readPersonalizedProgress(),row=data[id];if(!row)return false;
  row.durationMs=Math.min(Number.MAX_SAFE_INTEGER,(row.durationMs||0)+Math.round(Math.min(durationMs,4*60*60*1000)));
  row.lastSession={at:Date.now(),exchanges,corrections};
  localStorage.setItem(storageKey,JSON.stringify(data));return true;
 }catch{return false}
}
