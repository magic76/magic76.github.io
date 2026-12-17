import {getAssessmentMemberId} from "../lib/accountSession";
/**
 * Local, per-language speaking-difficulty guidance, never a certified CEFR score.
 * Only corroborated teacher report evidence is counted; no raw transcripts are stored.
 */
export type SpeakingLevel="A1"|"A2"|"B1"|"B2";
type Observation={id:string;level:SpeakingLevel};
type Profile={sessions:Observation[];stable:SpeakingLevel|null};
const PREFIX="crew_teacher_speaking_level_v1_";
const levels:SpeakingLevel[]=["A1","A2","B1","B2"];
const MEMBER_PREFIX=PREFIX+"member:";
const scopedPrefix=()=>{const id=getAssessmentMemberId();return id?MEMBER_PREFIX+encodeURIComponent(id)+":":null};
const key=(language:string)=>{const prefix=scopedPrefix();return prefix?prefix+encodeURIComponent(language.normalize("NFKC").trim().toLowerCase()):null};
export const validLevel=(v:unknown):v is SpeakingLevel=>typeof v==="string"&&levels.includes(v as SpeakingLevel);
export function verifiedSpeakingQuote(quote:unknown,utterances:string[]):boolean{
 if(typeof quote!=="string"||!Array.isArray(utterances))return false;
 const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
 const q=normalize(quote);
 if(q.length<12)return false;
 const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(quote);
 if(!cjk&&q.split(/\s+/).length<3)return false;
 return utterances.some(x=>typeof x==="string"&&normalize(x).includes(q));
}
export function nextStableSpeakingLevel(previous:SpeakingLevel|null,history:SpeakingLevel[]):SpeakingLevel|null{
 if(history.length<3)return previous;
 const sorted=history.slice(-5).filter(validLevel).map(v=>levels.indexOf(v)).sort((a,b)=>a-b);
 if(sorted.length<3)return previous;
 const median=sorted[Math.floor(sorted.length/2)],old=previous?levels.indexOf(previous):-1;
 return levels[old<0?median:Math.max(0,Math.min(3,old+Math.sign(median-old)))];
}
function load(language:string):Profile{
 try{
  const storageKey=key(language);if(!storageKey)return{sessions:[],stable:null};
  const value=JSON.parse(localStorage.getItem(storageKey)||"null");
  if(!value||!Array.isArray(value.sessions))return{sessions:[],stable:null};
  const sessions=value.sessions.filter((v:any)=>v&&typeof v.id==="string"&&validLevel(v.level)).slice(-8);
  return{sessions,stable:validLevel(value.stable)?value.stable:null};
 }catch{return{sessions:[],stable:null}}
}
export function storedSpeakingLevel(language:string,enabled=true):SpeakingLevel|null{
 return enabled?load(language).stable:null;
}
// Fallback before "auto": the saved assessment level (coursePlacementStorageKey + "_assessment"); C1/C2 clamp to B2.
export function placementSpeakingLevel(language:string,enabled=true):SpeakingLevel|null{
 if(!enabled)return null;
 try{
  const placement=coursePlacementStorageKey(language);if(!placement)return null;
  const level=JSON.parse(localStorage.getItem(placement+"_assessment")||"null")?.level;
  return validLevel(level)?level:level==="C1"||level==="C2"?"B2":null;
 }catch{return null}
}
export function effectiveSpeakingLevel(language:string,selected:string,enabled=true):SpeakingLevel|"auto"{
 if(validLevel(selected))return selected;
 return storedSpeakingLevel(language,enabled)||placementSpeakingLevel(language,enabled)||"auto";
}
export function recordSpeakingLevel(language:string,sessionId:string,evidence:any,
 utterances:string[],enabled:boolean,canPersist:()=>boolean=()=>true):boolean{
 if(!enabled||!canPersist()||!sessionId||!validLevel(evidence?.level)
  ||!verifiedSpeakingQuote(evidence?.quote,utterances))return false;
 const storageKey=key(language);if(!storageKey)return false;
 const profile=load(language);
 if(profile.sessions.some(s=>s.id===sessionId))return false;
 const sessions=[...profile.sessions,{id:sessionId,level:evidence.level as SpeakingLevel}].slice(-8);
 const stable=nextStableSpeakingLevel(profile.stable,sessions.map(s=>s.level));
 if(!canPersist()||key(language)!==storageKey)return false;
 try{localStorage.setItem(storageKey,JSON.stringify({sessions,stable}));return true}catch{return false}
}
// Placement is a separate, non-speaking observation record; use the same privacy lifecycle.
export function coursePlacementStorageKey(language:string){
 const prefix=scopedPrefix();
 return prefix?prefix+"placement_"+encodeURIComponent(/^(英文|英語|英语|english|en(?:[-_](?:us|gb))?)$/i.test(language.trim())?"en":language.normalize("NFKC").trim().toLowerCase()):null;
}
export function clearLegacySpeakingLevels(){
 try{for(let i=localStorage.length-1;i>=0;i--){
  const k=localStorage.key(i);if(k?.startsWith(PREFIX)&&!k.startsWith(MEMBER_PREFIX))localStorage.removeItem(k);
 }}catch{/* Storage may be unavailable. */}
}
export function clearSpeakingLevel(language:string){
 const speaking=key(language),placement=coursePlacementStorageKey(language);
 if(speaking&&placement){localStorage.removeItem(speaking);localStorage.removeItem(placement);localStorage.removeItem(placement+"_assessment");localStorage.removeItem(placement+"_plan")}
 clearLegacySpeakingLevels();
}
export function clearAllSpeakingLevels(){
 const prefix=scopedPrefix();
 if(prefix)for(let i=localStorage.length-1;i>=0;i--){
  const k=localStorage.key(i);if(k?.startsWith(prefix))localStorage.removeItem(k);
 }
 clearLegacySpeakingLevels();
}
