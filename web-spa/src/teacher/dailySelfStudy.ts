export const DAILY_STUDY_MINUTES=[5,10,15] as const;
export type DailyStudyMinutes=typeof DAILY_STUDY_MINUTES[number];
export const DAILY_STUDY_TASKS=["material","vocabulary","review"] as const;
export type DailyStudyTask=typeof DAILY_STUDY_TASKS[number];
type Completed=Record<DailyStudyMinutes,DailyStudyTask[]>;
export type DailyStudyState={day:string;minutes:DailyStudyMinutes;completed:Completed};
export const DAILY_SELF_STUDY_KEY="koolo_english_daily_self_study_v1";
const durations:Record<DailyStudyMinutes,readonly [number,number,number]>={5:[2,2,1],10:[4,3,3],15:[6,5,4]};
export const DAILY_MATERIALS=[
 {id:"grammar_a1_be",zh:"Be 動詞",en:"Be verbs",ja:"be動詞"},
 {id:"grammar_a1_present",zh:"一般現在式",en:"Present simple",ja:"現在形"},
 {id:"grammar_a1_articles",zh:"冠詞",en:"Articles",ja:"冠詞"},
 {id:"grammar_a2_past",zh:"過去式",en:"Past simple",ja:"過去形"},
 {id:"grammar_b1_passive",zh:"被動語態",en:"Passive voice",ja:"受動態"},
 {id:"grammar_b2_complex",zh:"複合句型",en:"Complex sentences",ja:"複文"}
] as const;
export function localStudyDay(now=new Date()){
 const pad=(v:number)=>String(v).padStart(2,"0");
 return now.getFullYear()+"-"+pad(now.getMonth()+1)+"-"+pad(now.getDate());
}
export function dailyMaterial(now=new Date()){
 const index=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
 return DAILY_MATERIALS[((index%DAILY_MATERIALS.length)+DAILY_MATERIALS.length)%DAILY_MATERIALS.length];
}
export function taskDurations(minutes:DailyStudyMinutes){return durations[minutes]}
function validMinutes(value:unknown):value is DailyStudyMinutes{return value===5||value===10||value===15}
function validTasks(value:unknown):DailyStudyTask[]{
 return Array.isArray(value)?DAILY_STUDY_TASKS.filter(id=>value.includes(id)):[];
}
export function restoreDailyStudy(raw:unknown,day:string):DailyStudyState{
 const value=raw&&typeof raw==="object"?raw as Partial<DailyStudyState>:null;
 const minutes=validMinutes(value?.minutes)?value.minutes:5;
 const completed:Completed={5:[],10:[],15:[]};
 if(value?.day===day)for(const goal of DAILY_STUDY_MINUTES)completed[goal]=validTasks(value.completed?.[goal]);
 return {day,minutes,completed};
}
export function selectDailyMinutes(state:DailyStudyState,minutes:DailyStudyMinutes):DailyStudyState{
 return validMinutes(minutes)?{...state,minutes}:state;
}
export function checkDailyTask(state:DailyStudyState,task:DailyStudyTask,checked:boolean):DailyStudyState{
 if(!DAILY_STUDY_TASKS.includes(task))return state;
 const done=state.completed[state.minutes],next=checked?[...new Set([...done,task])]:done.filter(item=>item!==task);
 return {...state,completed:{...state.completed,[state.minutes]:next}};
}
export function dailyStudyProgress(state:DailyStudyState){
 const done=state.completed[state.minutes];
 return {done:done.length,total:DAILY_STUDY_TASKS.length,percent:Math.round(100*done.length/DAILY_STUDY_TASKS.length)};
}
export function readDailyStudy(storage:Pick<Storage,"getItem">,day:string){
 try{return {state:restoreDailyStudy(JSON.parse(storage.getItem(DAILY_SELF_STUDY_KEY)||"null"),day),available:true}}
 catch{return {state:restoreDailyStudy(null,day),available:false}}
}
export function writeDailyStudy(storage:Pick<Storage,"setItem">,state:DailyStudyState){
 try{storage.setItem(DAILY_SELF_STUDY_KEY,JSON.stringify(state));return true}catch{return false}
}
