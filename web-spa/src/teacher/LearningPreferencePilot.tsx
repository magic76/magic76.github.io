import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {fetchAdminDisplayAccess,invalidateAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {learningPreferencePilotCopy,type LearningGoal} from "./learningPreferencePilotCopy";
import {readPilotPreferences,applyPilotPreferences,canSavePilotGoal,type PilotPreferences} from "./learningPreferencePilotState";
import "./learningPreferencePilot.css";

const LEVELS=["auto","A1","A2","B1","B2"] as const;
const GOALS=["daily","work","travel","fluency","grammar"] as const;
const CORRECTIONS=["natural","practice"] as const;
const PACES=["slow","normal","fast"] as const;

export function LearningPreferencePilot({onClose,onSaved}:{onClose:()=>void;onSaved:()=>void}){
 const {t,i18n}=useTranslation("teacher");
 const copy=learningPreferencePilotCopy(i18n.resolvedLanguage||i18n.language);
 const [step,setStep]=useState(0),[draft,setDraft]=useState<PilotPreferences>(readPilotPreferences);
 const [saving,setSaving]=useState(false),[error,setError]=useState<"denied"|"error"|null>(null);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const memory=canSavePilotGoal();
 const choose=<K extends keyof PilotPreferences>(key:K,value:PilotPreferences[K])=>setDraft(old=>({...old,[key]:value}));
 async function save(){
  setSaving(true);setError(null);
  // UI gate only; preferences are device-local and no privileged API is exposed.
  invalidateAdminDisplayAccess();
  const allowed=await fetchAdminDisplayAccess().catch(()=>false);
  if(!mounted.current)return;
  if(!allowed){setSaving(false);setError("denied");return}
  try{applyPilotPreferences(draft);onSaved()}catch{setError("error");setSaving(false)}
 }
 function option(label:string,selected:boolean,onClick:()=>void,key:string){
  return <button key={key} type="button" className="btn secondary crew-pilot-option" aria-pressed={selected} disabled={saving} onClick={onClick}>{label}</button>;
 }
 return <div className="crew-learning-preference-pilot">
  <p className="meta">{copy.intro}</p>
  <progress value={step+1} max={4} aria-label={copy.entry}/>
  <p className="meta">{step+1} / 4</p>
  <h3>{copy.titles[step]}</h3>
  <div className="crew-pilot-options" role="group" aria-label={copy.titles[step]}>
   {step===0&&LEVELS.map(value=>option(copy.levels[value],draft.level===value,()=>choose("level",value),value))}
   {step===1&&<>{memory?GOALS.map((value:LearningGoal)=>option(copy.goals[value],draft.goal===value,()=>choose("goal",value),value)):<p className="meta">{copy.memoryOff}</p>}{option(copy.noGoal,draft.goal===null,()=>choose("goal",null),"keep")}</>}
   {step===2&&CORRECTIONS.map(value=>option(copy.corrections[value],draft.correction===value,()=>choose("correction",value),value))}
   {step===3&&PACES.map(value=>option(t("tutor.speed."+value),draft.pace===value,()=>choose("pace",value),value))}
  </div>
  {error&&<p role="alert">{copy[error]}</p>}
  <div className="crew-pilot-actions">
   {step>0&&<button type="button" className="btn secondary" disabled={saving} onClick={()=>setStep(n=>n-1)}>{copy.back}</button>}
   <button type="button" className="btn primary" disabled={saving} onClick={()=>step===3?void save():setStep(n=>n+1)}>{saving?copy.checking:step===3?copy.apply:copy.next}</button>
  </div>
  <button type="button" className="btn secondary" disabled={saving} onClick={onClose}>{copy.skip}</button>
  <p className="meta">{copy.local}</p>
 </div>;
}
