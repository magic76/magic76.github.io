import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {learnStartOption,type LearnContinuation} from "../teacher/learnStartOptions";

const FocusPractice=lazy(()=>import("../teacher/FocusPractice").then(m=>({default:m.FocusPractice})));
const PictureTeachingPicker=lazy(()=>import("../teacher/PictureTeachingPicker").then(m=>({default:m.PictureTeachingPicker})));
const LearnHubExtras=lazy(()=>import("./LearnHubExtras").then(m=>({default:m.LearnHubExtras})));
export default function LearnHubDialog({panel,onClose,target,locale,banner,continuation,returnFocus}:{panel:"scenario"|"study"|"focus"|"library";onClose:()=>void;target:string;locale:string;banner:ReactNode;continuation:LearnContinuation|null;returnFocus:HTMLElement|null}){
 const {t}=useTranslation("teacher"),[pictures,setPictures]=useState(false);
 const backRef=useRef<HTMLButtonElement>(null),pictureRef=useRef<HTMLButtonElement>(null),switched=useRef(false);
 useEffect(()=>{if(!switched.current)return;(pictures?backRef.current:pictureRef.current)?.focus()},[pictures]);
 const scenario=learnStartOption(target,"scenario",continuation),study=learnStartOption(target,"study",continuation);
 const loading=<p role="status">{t("common:loading")}</p>;
 const title=pictures?t("learnHub.pictures"):t("learnHub."+panel);
 const item=(href:string,title:string,description:string)=><Link key={href} className="learn-hub-row" to={href}><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true">›</span></Link>;
 return <QuickDialog title={title} onClose={onClose} returnFocus={returnFocus}><div className="learn-hub-dialog-content"><Suspense fallback={loading}>
  {panel==="scenario"&&(pictures?<><button type="button" ref={backRef} className="learn-hub-back" onClick={()=>{switched.current=true;setPictures(false)}}>{t("learnHub.back")}</button><Suspense fallback={loading}><PictureTeachingPicker locale={locale}/></Suspense></>:<div className="learn-hub-rows">
   {item(scenario.href,scenario.title||t("learnStart."+scenario.titleKey),t("learnHub.roleplay"))}
   {target==="英文"&&scenario.title&&scenario.href!=="/teacher/course/travel?briefing=travel_u1_l1"&&item("/teacher/course/travel?briefing=travel_u1_l1",t("learnStart.coffee"),t("learnHub.roleplay"))}
   {target==="英文"&&item("/teacher/course/travel?briefing=travel_u1_l2",t("learnStart.steakhouse"),t("learnHub.roleplay"))}
   {target==="日文"&&item("/teacher/japanese/restaurant",t("learnStart.izakaya"),t("learnHub.roleplay"))}
   {target==="英文"&&<><button type="button" ref={pictureRef} className="learn-hub-row" onClick={()=>{switched.current=true;setPictures(true)}}><span><strong>{t("learnHub.pictures")}</strong><small>{t("learnHub.picturesDesc")}</small></span><span aria-hidden="true">›</span></button>{item("/teacher/live?scene=Bedroom",t("learnHub.bedroom"),t("learnHub.bedroomDesc"))}</>}
  </div>)}
  {panel==="study"&&<div className="learn-hub-rows">{item("/teacher/textbook",t("learn.textbook"),t("learn.textbookDesc"))}{study.href!=="/teacher/textbook"&&item(study.href,study.title||t("learnStart."+study.titleKey),t("learnHub.course"))}</div>}
  {panel==="focus"&&<FocusPractice locale={locale}/>}
  {panel==="library"&&<>{banner}<LearnHubExtras tools={target==="英文"?[{to:"/teacher/vocabulary",icon:"cards",title:t("hub.words"),desc:t("hub.wordsDesc")}]:[]}/></>}
 </Suspense></div></QuickDialog>;
}
