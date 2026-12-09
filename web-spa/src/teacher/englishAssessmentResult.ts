import {ASSESSMENT_FOCUS} from "../live/englishAssessment.mjs";
import {coursePlacementStorageKey,validLevel,type SpeakingLevel} from "./speakingLevelMemory";
export type EnglishAssessmentResult={level:SpeakingLevel;grammar:SpeakingLevel;vocabulary:SpeakingLevel;interaction:SpeakingLevel;pronunciation?:SpeakingLevel;listening?:SpeakingLevel;fluency?:SpeakingLevel;focus:string[];evidenceTurns:number};
const key=()=>coursePlacementStorageKey("英文")+"_assessment";
export function validEnglishAssessment(value:unknown):value is EnglishAssessmentResult{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const r=value as EnglishAssessmentResult;
 return [r.level,r.grammar,r.vocabulary,r.interaction].every(validLevel)&&[r.pronunciation,r.listening,r.fluency].every(v=>v===undefined||validLevel(v))&&r.evidenceTurns===3&&Array.isArray(r.focus)&&r.focus.length<=2&&r.focus.every(f=>ASSESSMENT_FOCUS.includes(f));
}
export function loadEnglishAssessment(enabled:boolean):EnglishAssessmentResult|null{
 if(!enabled)return null;
 try{const r:unknown=JSON.parse(localStorage.getItem(key())||"null");return validEnglishAssessment(r)?r:null}catch{return null}
}
export function saveEnglishAssessment(result:EnglishAssessmentResult,enabled:boolean){
 if(!enabled||!validEnglishAssessment(result))return false;
 try{const {level,grammar,vocabulary,interaction,pronunciation,listening,fluency,focus,evidenceTurns}=result;localStorage.setItem(key(),JSON.stringify({level,grammar,vocabulary,interaction,pronunciation,listening,fluency,focus,evidenceTurns}));return true}catch{return false}
}
