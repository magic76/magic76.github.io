import {useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {learnStartOption,type LearnMode,type LearnContinuation} from "../teacher/learnStartOptions";
import {Arrow} from "../components/Arrow";

const modes=["scenario","reading","study"] as const;
export function LearnStartCard({target,continuation}:{target:string;continuation:LearnContinuation|null}){
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"});
 const [selected,setSelected]=useState<LearnMode|null>(null);
 const mode=selected??"scenario";
 return <section className="crew-learn-start" aria-labelledby="crew-learn-start-title">
  <h2 id="crew-learn-start-title">{t("title")}</h2>
  <div className="crew-learn-start-modes" role="group" aria-labelledby="crew-learn-start-title">
   {modes.map(value=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>setSelected(value)}>{t(value)}</button>)}
  </div>
  {modes.map(value=>{
   const option=learnStartOption(target,value,continuation);
   return <div className="crew-learn-start-panel" key={value} hidden={mode!==value} data-switched={mode===value&&selected!==null||undefined}>
   <div className="crew-learn-start-copy">
    <strong>{option.title||t(option.titleKey)}</strong>
    {option.phrase?<p lang={option.language}>{option.phrase}</p>:<p>{t(option.detailKey)}</p>}
   </div>
   <Link className="crew-learn-start-action" to={option.href} state={option.phrase?{phrase:option.phrase,language:option.language}:undefined}>{t(option.actionKey)} <Arrow/></Link>
   </div>;
  })}
 </section>;
}
