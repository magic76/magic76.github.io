import {COURSE_PLACEMENT_BANK,type PlacementItem,type PlacementLevel,type PlacementSkill} from "./coursePlacementBank";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
export const PLACEMENT_LENGTH=12;
export const PLACEMENT_SKILLS:PlacementSkill[]=["grammar","vocabulary","reading","listening"];
const LEVELS:PlacementLevel[]=["A1","A2","B1","B2"];
export type PlacementAnswer={id:string;answer:number|null};
export const isEnglishPlacement=(language:string)=>/^(英文|英語|英语|english|en(?:[-_](?:us|gb))?)$/i.test(language.trim());
const byId=new Map(COURSE_PLACEMENT_BANK.map(q=>[q.id,q]));
const answered=(a:PlacementAnswer)=>a.answer!==null;
export function nextPlacementItem(history:PlacementAnswer[],seed=0):PlacementItem|null{
 if(history.length>=PLACEMENT_LENGTH)return null;
 const skill=PLACEMENT_SKILLS[history.length%PLACEMENT_SKILLS.length];
 const previous=history.filter(a=>byId.get(a.id)?.skill===skill&&answered(a));
 let level=1;
 for(const a of previous){const item=byId.get(a.id)!;level=Math.max(0,Math.min(3,LEVELS.indexOf(item.level)+(a.answer===0?1:-1)))}
 const pool=COURSE_PLACEMENT_BANK.filter(q=>q.skill===skill&&q.level===LEVELS[level]&&!history.some(a=>a.id===q.id));
 return pool[Math.abs(seed+history.length)%pool.length]||null;
}
export function placementOptions(q:PlacementItem){const offset=(COURSE_PLACEMENT_BANK.indexOf(q)*7+1)%4;return q.answers.map((_,i)=>{const index=(i+offset)%4;return {index,label:q.answers[index]}})}
export function validPlacementAnswers(value:unknown):value is PlacementAnswer[]{
 if(!Array.isArray(value)||value.length!==PLACEMENT_LENGTH)return false;
 const seen=new Set<string>();
 return value.every((a,i)=>{if(!a||typeof a.id!=="string"||seen.has(a.id)||byId.get(a.id)?.skill!==PLACEMENT_SKILLS[i%4]||!(a.answer===null||Number.isInteger(a.answer)&&a.answer>=0&&a.answer<4))return false;seen.add(a.id);return true});
}
export function placementSummary(history:PlacementAnswer[]){
 return PLACEMENT_SKILLS.map(skill=>{
  const items=history.flatMap(a=>{const q=byId.get(a.id);return q?.skill===skill&&answered(a)?[{q,correct:a.answer===0}]:[]});
  return {skill,attempted:items.length,correct:items.filter(x=>x.correct).length,
   demonstrated:items.filter(x=>x.correct).map(x=>({topic:x.q.topic,level:x.q.level})),
   needsCheck:items.filter(x=>!x.correct).map(x=>({topic:x.q.topic,level:x.q.level}))};
 });
}
export function storeCoursePlacement(language:string,answers:PlacementAnswer[],enabled:boolean){
 if(!enabled||!isEnglishPlacement(language)||!validPlacementAnswers(answers))return false;
 const key=coursePlacementStorageKey(language);if(!key)return false;
 try{localStorage.setItem(key,JSON.stringify(answers));return true}catch{return false}
}
export function loadCoursePlacement(language:string,enabled:boolean):PlacementAnswer[]|null{
 if(!enabled||!isEnglishPlacement(language))return null;
 const key=coursePlacementStorageKey(language);if(!key)return null;
 try{const value:unknown=JSON.parse(localStorage.getItem(key)||"null");return validPlacementAnswers(value)?value:null}catch{return null}
}
export function coursePlacementContext(language:string,enabled:boolean){
 const result=loadCoursePlacement(language,enabled);if(!result)return "";
 const summary=placementSummary(result).filter(x=>x.attempted>0);if(!summary.length)return "";
 return "\n[INITIAL OBJECTIVE PLACEMENT — sparse evidence, not a CEFR certification]\n"+JSON.stringify(summary)+
 "\nThese were multiple-choice recognition tasks, NOT independent speech or pronunciation. Each correct or incorrect item is a tentative observation, not mastery or weakness. In natural conversation, first respond to the learner's goal, then use one manageable original prompt to confirm a relevant needsCheck topic. Adjust difficulty based on actual independent answers, respect the chosen language mode and do not repeat the test or announce a grade. Do not claim prior personal conversation or assess untested abilities.\n";
}
