import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {ensureTeacherServices} from "../lib/runtime";
import {learnStartOption,type LearnContinuation} from "../teacher/learnStartOptions";

const FocusPractice=lazy(()=>import("../teacher/FocusPractice").then(m=>({default:m.FocusPractice})));
const PictureTeachingPicker=lazy(()=>import("../teacher/PictureTeachingPicker").then(m=>({default:m.PictureTeachingPicker})));
const LearnHubExtras=lazy(()=>import("./LearnHubExtras").then(m=>({default:m.LearnHubExtras})));
export default function LearnHubDialog({panel,onClose,target,locale,continuation,returnFocus}:{panel:"scenario"|"study"|"focus"|"library";onClose:()=>void;target:string;locale:string;continuation:LearnContinuation|null;returnFocus:HTMLElement|null}){
 const {t}=useTranslation(["teacher","lesson"]),navigate=useNavigate(),[pictures,setPictures]=useState(false),[resume,setResume]=useState<{title:string;page:number;total:number}|null>(null);
 const backRef=useRef<HTMLButtonElement>(null),pictureRef=useRef<HTMLButtonElement>(null),switched=useRef(false);
 useEffect(()=>{if(!switched.current)return;(pictures?backRef.current:pictureRef.current)?.focus()},[pictures]);
 useEffect(()=>{if(panel!=="study")return;let active=true;void ensureTeacherServices().then(async()=>{const last=await window.CrewTextbookStore?.last();if(active&&last)setResume({title:last.plan?.title||t("learn.textbook"),page:(last.currentPage||0)+1,total:Math.max(1,last.images?.length||0)})}).catch(()=>{});return()=>{active=false}},[panel,t]);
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
   {target==="日文"&&item("/teacher/japanese/travel",t("hub.japaneseTravel"),t("learnHub.roleplay"))}
   {target==="英文"&&<><button type="button" ref={pictureRef} className="learn-hub-row" onClick={()=>{switched.current=true;setPictures(true)}}><span><strong>{t("learnHub.pictures")}</strong><small>{t("learnHub.picturesDesc")}</small></span><span aria-hidden="true">›</span></button>{item("/teacher/live?scene=Bedroom",t("learnHub.bedroom"),t("learnHub.bedroomDesc"))}</>}
  </div>)}
  {panel==="study"&&<div className="learn-hub-rows">
   <Link className="learn-hub-row" to="/teacher/textbook?entry=camera"><span><strong>{t("lesson:textbook.modeCamera")}</strong><small>{t("lesson:textbook.camera.placeholderCopy")}</small></span><span aria-hidden="true">›</span></Link>
   <label className="learn-hub-row learn-hub-upload"><span><strong>{t("lesson:textbook.pickImagesAria")}</strong><small>{t("lesson:textbook.empty")}</small></span><span aria-hidden="true">›</span><input className="learn-hub-file-input" type="file" accept="image/*" multiple aria-label={t("lesson:textbook.pickImagesAria")} onChange={event=>{const files=Array.from(event.currentTarget.files||[]).slice(0,4);if(!files.length)return;navigate("/teacher/textbook?entry=photos",{state:{textbookFiles:files}})}}/></label>
   {resume&&item("/teacher/textbook?entry=resume",t("lesson:textbook.resume"),resume.title+" · "+t("lesson:textbook.pageOf",{page:resume.page,total:resume.total}))}
   {target!=="英文"&&study.href!=="/teacher/textbook"&&item(study.href,study.title||t("learnStart."+study.titleKey),t("learnHub.course"))}
  </div>}
  {panel==="focus"&&<FocusPractice locale={locale}/>}
  {panel==="library"&&<LearnHubExtras tools={target==="英文"?[{to:"/teacher/vocabulary",icon:"cards",title:t("hub.words"),desc:t("hub.wordsDesc")}]:[]}/>}
 </Suspense></div></QuickDialog>;
}
