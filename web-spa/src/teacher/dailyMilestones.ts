import {currentMilestoneLearning} from "./learningToday";

const MILESTONE_STORAGE="koolo_learn_daily_milestone_v1";
const FOCUS_STORAGE="koolo_focus_practice_v1";
export type MilestoneStreak={lastGoalDay:string;streak:number};
export type DailyMilestones={practiceSeconds:number;learnerTurns:number;warmup:boolean;goal:boolean;bonus:boolean;streak:number};
export const EMPTY_MILESTONES:DailyMilestones={practiceSeconds:0,learnerTurns:0,warmup:false,goal:false,bonus:false,streak:0};

export function localDay(date:Date):string{
 const pad=(n:number)=>String(n).padStart(2,"0");
 return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}

/** Focus stores only a UTC+8 calendar date, not a completion timestamp. Compare
 * its date label with the local calendar date; exact cross-time-zone recovery is impossible. */
export function completedFocusToday(raw:unknown,now=new Date()):boolean{
 if(!raw||typeof raw!=="object")return false;
 const run=raw as {day?:unknown;index?:unknown};
 return run.day===localDay(now)&&run.index===6;
}

export function milestoneState(practiceSeconds:number,learnerTurns:number,focusComplete:boolean){
 return {warmup:practiceSeconds>=120||learnerTurns>=3||focusComplete,goal:practiceSeconds>=300,bonus:practiceSeconds>=600};
}

export function updateMilestoneStreak(previous:MilestoneStreak|null,goal:boolean,now=new Date()):{stored:MilestoneStreak|null;streak:number}{
 const today=localDay(now);
 const yesterdayDate=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
 const yesterday=localDay(yesterdayDate);
 const valid=previous&&typeof previous.lastGoalDay==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(previous.lastGoalDay)&&Number.isSafeInteger(previous.streak)&&previous.streak>0?previous:null;
 if(goal){
  const stored=valid?.lastGoalDay===today?valid:{lastGoalDay:today,streak:valid?.lastGoalDay===yesterday?valid.streak+1:1};
  return {stored,streak:stored.streak};
 }
 return {stored:valid,streak:valid&&(valid.lastGoalDay===today||valid.lastGoalDay===yesterday)?valid.streak:0};
}

export function nextMilestoneOption(index:number,count:number):number{
 return count>0?(index+1)%count:0;
}

export function currentDailyMilestones(now=new Date()):DailyMilestones{
 const {practiceSeconds,learnerTurns}=currentMilestoneLearning(now);
 let focus:unknown=null,previous:MilestoneStreak|null=null;
 try{focus=JSON.parse(localStorage.getItem(FOCUS_STORAGE)||"null")}catch{/* Storage is optional. */}
 try{previous=JSON.parse(localStorage.getItem(MILESTONE_STORAGE)||"null")}catch{/* Storage is optional. */}
 const state=milestoneState(practiceSeconds,learnerTurns,completedFocusToday(focus,now));
 const result=updateMilestoneStreak(previous,state.goal,now);
 if(state.goal&&result.stored){try{localStorage.setItem(MILESTONE_STORAGE,JSON.stringify(result.stored))}catch{/* Storage is optional. */}}
 return {practiceSeconds,learnerTurns,...state,streak:result.streak};
}
