import type{EnglishLevelReport}from"./englishLevelCheck";
export const ENGLISH_LEVEL_RESULT_KEY="koolo.english-level-check.v1";
export function readEnglishLevelResult():EnglishLevelReport|null{
 try{const value=JSON.parse(localStorage.getItem(ENGLISH_LEVEL_RESULT_KEY)||"null");if(!value||!["A1","A2","B1","B2"].includes(value.band)||!Number.isInteger(value.correct)||!value.domainCorrect||!["vocabulary","grammar","reading"].includes(value.weakest))return null;return value as EnglishLevelReport}catch{return null}
}
export function saveEnglishLevelResult(value:EnglishLevelReport|null){
 try{if(value)localStorage.setItem(ENGLISH_LEVEL_RESULT_KEY,JSON.stringify(value));else localStorage.removeItem(ENGLISH_LEVEL_RESULT_KEY)}catch{/* Optional device-local progress. */}
}
