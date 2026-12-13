import {ASSESSMENT_FOCUS} from "../live/englishAssessment.mjs";
import {coursePlacementStorageKey,validLevel,type SpeakingLevel} from "./speakingLevelMemory";
export type EnglishAssessmentResult={level:SpeakingLevel;grammar:SpeakingLevel;vocabulary:SpeakingLevel;interaction:SpeakingLevel;pronunciation?:SpeakingLevel;fluency?:SpeakingLevel;focus:string[];evidenceTurns:number};
const key=()=>{const placement=coursePlacementStorageKey("英文");return placement?placement+"_assessment":null};
export function validEnglishAssessment(value:unknown):value is EnglishAssessmentResult{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const r=value as EnglishAssessmentResult;
 return [r.level,r.grammar,r.vocabulary,r.interaction].every(validLevel)&&[r.pronunciation,r.fluency].every(v=>v===undefined||validLevel(v))&&r.evidenceTurns===3&&Array.isArray(r.focus)&&r.focus.length<=2&&r.focus.every(f=>f==="listening"||ASSESSMENT_FOCUS.includes(f));
}
function cleanAssessment(r:EnglishAssessmentResult):EnglishAssessmentResult{
 const {level,grammar,vocabulary,interaction,pronunciation,fluency,focus,evidenceTurns}=r;
 return {level,grammar,vocabulary,interaction,pronunciation,fluency,focus:focus.filter(f=>f!=="listening"),evidenceTurns};
}
export function loadInitialEnglishAssessment(enabled:boolean):EnglishAssessmentResult|null{
 if(!enabled)return null;
 const storageKey=key();if(!storageKey)return null;
 try{const r=JSON.parse(localStorage.getItem(storageKey)||"null");return validEnglishAssessment(r?.initial)?cleanAssessment(r.initial):null}catch{return null}
}
export function loadEnglishAssessment(enabled:boolean):EnglishAssessmentResult|null{
 if(!enabled)return null;
 const storageKey=key();if(!storageKey)return null;
 try{const r:unknown=JSON.parse(localStorage.getItem(storageKey)||"null");if(!validEnglishAssessment(r))return null;return cleanAssessment(r)}catch{return null}
}
export function saveEnglishAssessment(result:EnglishAssessmentResult,enabled:boolean){
 if(!enabled||!validEnglishAssessment(result))return false;
 const storageKey=key();if(!storageKey)return false;
 try{
  // Preserve the first actual assessment available on this device, never reconstruct older results.
  const initial=loadInitialEnglishAssessment(true)||loadEnglishAssessment(true);
  localStorage.setItem(storageKey,JSON.stringify({...cleanAssessment(result),...(initial?{initial}:{})}));return true
 }catch{return false}
}
