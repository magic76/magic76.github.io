import {coursePlacementStorageKey} from "./speakingLevelMemory";
import type {PlacementLevel,PlacementSkill} from "./coursePlacementBank";

export const PLACEMENT_LENGTH=12;
export const PLACEMENT_SKILLS:PlacementSkill[]=["grammar","vocabulary","reading","listening"];
export type PlacementAnswer={id:string;answer:number|null};
export const isEnglishPlacement=(language:string)=>/^(英文|英語|英语|english|en(?:[-_](?:us|gb))?)$/i.test(language.trim());

/** Lightweight topic index derived from coursePlacementBank.ts (validated 1-to-1 by tests/teacher-course-placement.test.js). */
export const COURSE_PLACEMENT_TOPICS:Record<string,string>={"A1-grammar-1":"be","A1-grammar-2":"present-simple","A1-grammar-3":"plural","A1-grammar-4":"articles","A1-grammar-5":"questions","A1-grammar-6":"prepositions","A1-grammar-7":"can","A1-grammar-8":"possessives","A1-vocabulary-1":"daily-routine","A1-vocabulary-2":"family","A1-vocabulary-3":"food","A1-vocabulary-4":"places","A1-vocabulary-5":"time","A1-vocabulary-6":"transport","A1-vocabulary-7":"clothes","A1-vocabulary-8":"weather","A1-reading-1":"time","A1-reading-2":"places","A1-reading-3":"family","A1-reading-4":"daily-routine","A1-reading-5":"shopping","A1-reading-6":"food","A1-reading-7":"instructions","A1-listening-1":"time","A1-listening-2":"places","A1-listening-3":"numbers","A1-listening-4":"food","A1-listening-5":"daily-routine","A1-listening-6":"weather","A1-listening-7":"shopping","A2-grammar-1":"past-simple","A2-grammar-2":"past-simple","A2-grammar-3":"future","A2-grammar-4":"comparatives","A2-grammar-5":"quantifiers","A2-grammar-6":"past-continuous","A2-grammar-7":"modals","A2-grammar-8":"present-perfect","A2-vocabulary-1":"travel","A2-vocabulary-2":"work","A2-vocabulary-3":"shopping","A2-vocabulary-4":"directions","A2-vocabulary-5":"feelings","A2-vocabulary-6":"daily-routine","A2-vocabulary-7":"food","A2-vocabulary-8":"work","A2-reading-1":"schedule","A2-reading-2":"travel","A2-reading-3":"shopping","A2-reading-4":"work","A2-reading-5":"social","A2-reading-6":"travel","A2-reading-7":"instructions","A2-listening-1":"schedule","A2-listening-2":"travel","A2-listening-3":"shopping","A2-listening-4":"directions","A2-listening-5":"work","A2-listening-6":"social","A2-listening-7":"food","B1-grammar-1":"present-perfect","B1-grammar-2":"first-conditional","B1-grammar-3":"second-conditional","B1-grammar-4":"passive","B1-grammar-5":"relative-clauses","B1-grammar-6":"reported-speech","B1-grammar-7":"gerunds","B1-grammar-8":"past-perfect","B1-vocabulary-1":"work","B1-vocabulary-2":"travel","B1-vocabulary-3":"work","B1-vocabulary-4":"social","B1-vocabulary-5":"planning","B1-vocabulary-6":"communication","B1-vocabulary-7":"work","B1-vocabulary-8":"daily-routine","B1-reading-1":"inference","B1-reading-2":"cause-effect","B1-reading-3":"main-idea","B1-reading-4":"inference","B1-reading-5":"contrast","B1-reading-6":"purpose","B1-reading-7":"cause-effect","B1-listening-1":"inference","B1-listening-2":"contrast","B1-listening-3":"purpose","B1-listening-4":"cause-effect","B1-listening-5":"inference","B1-listening-6":"main-idea","B1-listening-7":"schedule","B2-grammar-1":"third-conditional","B2-grammar-2":"mixed-conditional","B2-grammar-3":"inversion","B2-grammar-4":"concession","B2-grammar-5":"modal-deduction","B2-grammar-6":"causative","B2-grammar-7":"relative-clauses","B2-grammar-8":"subjunctive","B2-vocabulary-1":"precision","B2-vocabulary-2":"work","B2-vocabulary-3":"argument","B2-vocabulary-4":"communication","B2-vocabulary-5":"work","B2-vocabulary-6":"precision","B2-vocabulary-7":"argument","B2-vocabulary-8":"communication","B2-reading-1":"inference","B2-reading-2":"argument","B2-reading-3":"contrast","B2-reading-4":"inference","B2-reading-5":"main-idea","B2-reading-6":"argument","B2-reading-7":"inference","B2-listening-1":"argument","B2-listening-2":"inference","B2-listening-3":"contrast","B2-listening-4":"argument","B2-listening-5":"purpose","B2-listening-6":"inference","B2-listening-7":"main-idea"};

function placementMeta(id:string):{level:PlacementLevel;skill:PlacementSkill;topic:string}|undefined{
 const topic=COURSE_PLACEMENT_TOPICS[id];
 if(!topic)return undefined;
 const [level,skill]=id.split("-") as [PlacementLevel,PlacementSkill];
 return {level,skill,topic};
}

const answered=(a:PlacementAnswer)=>a.answer!==null;

export function validPlacementAnswers(value:unknown):value is PlacementAnswer[]{
 if(!Array.isArray(value)||value.length!==PLACEMENT_LENGTH)return false;
 const seen=new Set<string>();
 return value.every((a,i)=>{if(!a||typeof a.id!=="string"||seen.has(a.id)||placementMeta(a.id)?.skill!==PLACEMENT_SKILLS[i%4]||!(a.answer===null||Number.isInteger(a.answer)&&a.answer>=0&&a.answer<4))return false;seen.add(a.id);return true});
}
export function placementSummary(history:PlacementAnswer[]){
 return PLACEMENT_SKILLS.map(skill=>{
  const items=history.flatMap(a=>{const q=placementMeta(a.id);return q?.skill===skill&&answered(a)?[{q,correct:a.answer===0}]:[]});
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
