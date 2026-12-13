import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {learnStartOption,type LearnMode,type LearnContinuation} from "../teacher/learnStartOptions";
import {Arrow} from "../components/Arrow";
import {Icon} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";

const modes=["scenario","reading","study"] as const;
export function LearnStartCard({target,continuation}:{target:string;continuation:LearnContinuation|null}){
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"});
 const ready=useClientReady(),storageKey="crew_learn_mode_v1:"+target;
 const [selected,setSelected]=useState<Partial<Record<string,LearnMode>>>({});
 const mode=selected[target]??"scenario";
 useEffect(()=>{
  if(!ready)return;
  try{
   const saved=sessionStorage.getItem(storageKey);
   if(saved==="scenario"||saved==="reading"||saved==="study")setSelected(old=>old[target]?old:{...old,[target]:saved});
  }catch{/* Optional tab preference, not learning progress. */}
 },[ready,storageKey,target]);
 function selectMode(value:LearnMode){
  setSelected(old=>({...old,[target]:value}));
  try{sessionStorage.setItem(storageKey,value)}catch{/* Keep in-memory selection. */}
 }
 return <div className="crew-learn-start" role="group" aria-labelledby="crew-learn-start-title">
  <h2 id="crew-learn-start-title">{t("title")}</h2>
  <div className="crew-learn-start-modes" role="group" aria-labelledby="crew-learn-start-title">
   {modes.map(value=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>selectMode(value)}>{t(value)}</button>)}
  </div>
  {modes.map(value=>{
   const option=learnStartOption(target,value,continuation);
   const coffee=value==="scenario"&&option.titleKey==="coffee",ramen=value==="scenario"&&option.titleKey==="ramen";
   const example=coffee?"Could I have a small latte, please?":ramen?"これを一つお願いします。":option.phrase;
   return <div className="crew-learn-start-panel" key={value} hidden={mode!==value} data-switched={mode===value&&selected[target]!==undefined||undefined}>
   <div className="crew-learn-start-copy">
    <div className="crew-learn-mission-title"><span className="crew-learn-mission-symbol" aria-hidden="true">{coffee?"☕":ramen?"🍜":<Icon name={value==="reading"?"mic":value==="study"?"book-open":"scene"}/>}</span><strong>{option.title||t(option.titleKey)}</strong></div>
    {(coffee||ramen)&&<span className="crew-learn-mission-kicker">{t("missionLabel")}</span>}
    <p>{t(coffee?"coffeeMission":ramen?"ramenMission":option.detailKey)}</p>
    {example&&<p className="crew-learn-mission-example" lang={coffee?"en":ramen?"ja":option.language}>{example}</p>}
   </div>
   <Link className="crew-learn-start-action" to={option.href} state={option.phrase?{phrase:option.phrase,language:option.language}:undefined}>{t(coffee?"challengeAction":option.actionKey)} <Arrow/></Link>
   </div>;
  })}
 </div>;
}
