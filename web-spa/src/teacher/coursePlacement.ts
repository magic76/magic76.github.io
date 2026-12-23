import {COURSE_PLACEMENT_BANK,type PlacementItem,type PlacementLevel} from "./coursePlacementBank";
import {PLACEMENT_LENGTH,PLACEMENT_SKILLS,type PlacementAnswer} from "./coursePlacementContext";
export {PLACEMENT_LENGTH,PLACEMENT_SKILLS,validPlacementAnswers,placementSummary,storeCoursePlacement,loadCoursePlacement,coursePlacementContext,type PlacementAnswer} from "./coursePlacementContext";
const LEVELS:PlacementLevel[]=["A1","A2","B1","B2"];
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
