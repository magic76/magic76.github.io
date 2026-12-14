import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {learnStartOption,type LearnMode,type LearnContinuation} from "../teacher/learnStartOptions";
import {Arrow} from "../components/Arrow";
import {Icon} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";

const modes=["scenario","reading","study"] as const;
const sceneAlternatives={
 "英文":{href:"/teacher/course/travel?briefing=travel_u1_l2",titleKey:"steakhouse",example:"I’d like my steak medium-rare, please.",language:"en",art:"steakhouse"},
 "日文":{href:"/teacher/japanese/restaurant",titleKey:"izakaya",example:"二人です。おすすめは何ですか。",language:"ja",art:"izakaya"},
} as const;
export function LearnStartCard({target,continuation}:{target:string;continuation:LearnContinuation|null}){
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"});
 const ready=useClientReady(),storageKey="crew_learn_mode_v1:"+target;
 const [selected,setSelected]=useState<Partial<Record<string,LearnMode>>>({});
 const mode=selected[target]??"scenario";
 const sceneKey="crew_learn_scene_v1:"+target;
 const [scenes,setScenes]=useState<Partial<Record<string,0|1>>>({});
 const alternate=target==="英文"||target==="日文"?sceneAlternatives[target]:null;
 const scene=scenes[target]??0;
 const start=useRef<{x:number;y:number}|null>(null);
 const swiped=useRef(false);
 useEffect(()=>{
  if(!ready||!alternate)return;
  try{if(sessionStorage.getItem(sceneKey)==="1")setScenes(old=>old[target]===undefined?{...old,[target]:1}:old)}
  catch{/* Optional tab preference. */}
 },[ready,alternate,sceneKey,target]);
 function selectScene(value:0|1){
  setScenes(old=>({...old,[target]:value}));
  try{sessionStorage.setItem(sceneKey,String(value))}catch{/* Keep the in-memory selection. */}
 }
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
   const carousel=value==="scenario"&&alternate!==null&&!option.title;
   const second=carousel&&scene===1?alternate:null;
   const firstTitle=t(target==="英文"?"coffee":"ramen");
   const secondTitle=alternate?t(alternate.titleKey):"";
   const art=second?.art??(target==="英文"?"coffee":"ramen");
   const coffee=!second&&value==="scenario"&&option.titleKey==="coffee",ramen=!second&&value==="scenario"&&option.titleKey==="ramen";
   const example=second?.example??(coffee?"Could I have a small latte, please?":ramen?"これを一つお願いします。":option.phrase);
   return <div className="crew-learn-start-panel" key={value} hidden={mode!==value} data-switched={mode===value&&selected[target]!==undefined||undefined}>
   {carousel&&alternate&&<div className="crew-learn-scene-strip" role="group" aria-labelledby="crew-learn-start-title"
    onKeyDown={event=>{
     if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight"&&event.key!=="Home"&&event.key!=="End")return;
     event.preventDefault();
     selectScene(event.key==="ArrowLeft"||event.key==="Home"?0:1);
    }}
    onPointerDown={event=>{
     swiped.current=false;
     if(event.pointerType==="touch"||event.pointerType==="pen")start.current={x:event.clientX,y:event.clientY};
    }}
    onPointerCancel={()=>{start.current=null}}
    onPointerUp={event=>{
     const initial=start.current;
     start.current=null;
     if(!initial)return;
     const dx=event.clientX-initial.x,dy=event.clientY-initial.y;
     if(Math.abs(dx)<38||Math.abs(dx)<Math.abs(dy)*1.4)return;
     swiped.current=true;
     selectScene(dx<0?1:0);
    }}
    onClickCapture={event=>{if(swiped.current&&event.detail>0){swiped.current=false;event.stopPropagation()}}}>
    <div className="crew-learn-scene-art" data-scene={art} aria-hidden="true"/>
    <button type="button" className="crew-learn-scene-peek" data-scene={scene===0?alternate.art:target==="英文"?"coffee":"ramen"}
     aria-label={scene===0?secondTitle:firstTitle} onClick={()=>selectScene(scene===0?1:0)}/>
    <div className="crew-learn-scene-dots">
     {[firstTitle,secondTitle].map((label,index)=><button key={index} type="button" aria-label={label}
      aria-pressed={scene===index} onClick={()=>selectScene(index===0?0:1)}/>)}
    </div>
   </div>}
   {!carousel&&<div className="crew-learn-mode-art" data-mode={value} aria-hidden="true"/>}
   <div className="crew-learn-start-copy">
    <div className="crew-learn-mission-title"><span className="crew-learn-mission-symbol" aria-hidden="true">{coffee?"☕":ramen?"🍜":<Icon name={value==="reading"?"mic":value==="study"?"book-open":"scene"}/>}</span><strong>{second?t(second.titleKey):option.title||t(option.titleKey)}</strong></div>
    {(coffee||ramen)&&<span className="crew-learn-mission-kicker">{t("missionLabel")}</span>}
    <p>{t(coffee?"coffeeMission":ramen?"ramenMission":option.detailKey)}</p>
    {example&&<p className="crew-learn-mission-example" lang={second?.language??(coffee?"en":ramen?"ja":option.language)}>{example}</p>}
   </div>
   <Link className="crew-learn-start-action" to={second?.href??option.href} state={option.phrase?{phrase:option.phrase,language:option.language}:undefined}>{t(coffee?"challengeAction":option.actionKey)} <Arrow/></Link>
   </div>;
  })}
 </div>;
}
