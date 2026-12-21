import {getAssessmentMemberId} from "../lib/accountSession";
import type {Shot} from "./photoNoteMedia";
import {lazy,Suspense,useRef,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {LearningPlanEntry} from "../teacher/LearningPlanEntry";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {localizedNativeName} from "../teacher/teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {SectionFrame} from "./SectionFrame";
import {LearnDailyMilestones} from "./LearnDailyMilestones";
import {Icon,type IconName} from "../components/Icon";
import type {LearnContinuation} from "../teacher/learnStartOptions";
import "./learnHub.css";

const PictureEnglishEntryCard=lazy(()=>import("../teacher/PictureEnglishEntryCard"));
const VoiceNotes=lazy(()=>import("./VoiceNotes"));
const LearnHubDialog=lazy(()=>import("./LearnHubDialog"));
const LearningFocusCard=lazy(()=>import("../teacher/LearningFocusCard").then(m=>({default:m.LearningFocusCard})));
const LearningSnapshot=lazy(()=>import("../teacher/LearningSnapshot").then(m=>({default:m.LearningSnapshot})));
type Panel="scenario"|"study"|"focus"|"library";
export function LearnSectionPage(){
 const camera=useRef<HTMLInputElement>(null),captureOwner=useRef<string|null>(null);
 const [shot,setShot]=useState<Shot|null>(null);
 function capture(){
  captureOwner.current=getAssessmentMemberId();
  if(captureOwner.current)camera.current?.click();
  else setNotesOpen(true);
 }
 const [notesOpen,setNotesOpen]=useState(false);
 const [progressOpen,setProgressOpen]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const panelTrigger=useRef<HTMLButtonElement|null>(null);
 const {t,i18n}=useTranslation("home"),{t:teacher}=useTranslation("teacher");
 const clientReady=useClientReady(),targetLanguage=useTeacherStore(s=>s.targetLanguage),nativeLanguage=useTeacherStore(s=>s.nativeLanguage),teachingMode=useTeacherStore(s=>s.teachingMode);
 // Keep the hydration render aligned with the SSG default preferences.
 const shownTarget=clientReady?targetLanguage:"英文",shownNative=clientReady?nativeLanguage:"zh-TW";
 const uiLanguage=i18n.resolvedLanguage||i18n.language;
 const shownTargetName=t("friends:languages."+shownTarget,{defaultValue:friendSpokenLanguage(shownTarget)});
 const shownNativeName=localizedNativeName(shownNative,uiLanguage);
 const shownHint=t("teacher:languageHint."+(clientReady&&teachingMode==="immersion"?"immersion":"switchHelp"),{native:shownNativeName,target:shownTargetName});
 const loading=<p role="status">{t("common:loading")}</p>;
 function content(banner:ReactNode,continuation:LearnContinuation|null){
  const tiles:{id:Panel|"pronunciation";icon:IconName}[]=[{id:"scenario",icon:"messages-square"},{id:"pronunciation",icon:"learn-pronunciation"},{id:"study",icon:"book-open"},...(shownTarget==="英文"?[{id:"focus" as const,icon:"sparkles" as const}]:[])];
  return <>{banner&&<div className="learn-hub-assessment-entry">{banner}</div>}{shownTarget==="英文"&&<Suspense fallback={null}><PictureEnglishEntryCard uiLanguage={uiLanguage}/></Suspense>}<section className="learn-hub-modes" aria-labelledby="learn-hub-modes-title"><h2 id="learn-hub-modes-title">{teacher("learnHub.choose")}</h2><div className="learn-hub-grid">{tiles.map(({id,icon})=>{
   const inner=<><span className="learn-hub-icon"><Icon name={icon}/></span><strong>{teacher("learnHub."+id)}</strong><small>{teacher("learnHub."+id+"Desc")}</small></>;
   return id==="pronunciation"?<Link key={id} className="learn-hub-tile" to="/teacher/pronunciation">{inner}</Link>:<button key={id} type="button" className="learn-hub-tile" aria-haspopup="dialog" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel(id)}}>{inner}</button>;
  })}</div></section>
  <button type="button" className="learn-hub-library" aria-haspopup="dialog" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel("library")}}><span className="learn-hub-icon"><Icon name="book"/></span><span><strong>{teacher("learnHub.library")}</strong><small>{teacher("learnHub.libraryDesc")}</small></span><span aria-hidden="true">›</span></button>
  {panel&&<Suspense fallback={loading}><LearnHubDialog panel={panel} onClose={()=>setPanel(null)} target={shownTarget} locale={uiLanguage} continuation={continuation} returnFocus={panelTrigger.current}/></Suspense>}</>;
 }
 return <SectionFrame section="learn"><header className="crew-section-heading crew-learn-heading"><div className="crew-learn-heading-row"><h1>{teacher("learn.title")}</h1>
   <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={event=>{
    const file=event.currentTarget.files?.[0],owner=captureOwner.current;
    event.currentTarget.value="";
    if(!file||!owner||getAssessmentMemberId()!==owner)return;
    setShot({owner,file,time:Date.now(),token:crypto.randomUUID()});setNotesOpen(true);
   }}/>
   <button type="button" className="btn secondary small crew-learn-camera" onClick={capture} aria-label={teacher("lesson:voiceNotes.photo")} title={teacher("lesson:voiceNotes.photo")}>
    <svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 6h5l2-3h4l2 3h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>
    <span>{teacher("lesson:voiceNotes.photo")}</span></button>
   <button type="button" className="btn secondary small crew-learn-notes-trigger" aria-haspopup="dialog" aria-expanded={notesOpen} onClick={()=>setNotesOpen(true)}><Icon name="mic"/>{teacher("lesson:voiceNotes.title")}</button><button type="button" className="btn secondary small crew-learn-progress-trigger" aria-haspopup="dialog" aria-expanded={progressOpen} onClick={()=>setProgressOpen(true)}>{teacher("my.kicker")}</button></div><RolePreferenceSummary role="teacher"/></header>
  <LearningPlanEntry withTeacher learnHubHint={shownHint} afterTeacher={content} hubActions={(href,state,continuation,personalized)=><LearnDailyMilestones target={shownTarget} continuation={continuation} personalized={personalized} conversationHref={href} conversationState={state} dialogOpen={panel!==null} openFocus={button=>{panelTrigger.current=button;setPanel("focus")}}/>}/>
  <noscript><nav aria-label={teacher("learnHub.library")}><Link to="/teacher/live">{teacher("learnDailyMilestones.start")}</Link><Link to="/learn/plan">{teacher("englishAssessment.reportTitle")}</Link>{shownTarget==="英文"&&<><Link to="/teacher/course/grammar">{teacher("hub.englishGrammar")}</Link><Link to="/teacher/course/writing">{teacher("hub.englishWriting")}</Link></>}<Link to="/teacher/textbook">{teacher("learn.textbook")}</Link><Link to="/teacher/reading-library">{teacher("learn.library")}</Link></nav></noscript>
  {notesOpen&&<QuickDialog title={teacher("lesson:voiceNotes.title")} onClose={()=>{setNotesOpen(false);setShot(null)}}><Suspense fallback={loading}><VoiceNotes shot={shot} changeShot={setShot} native={shownNative} target={shownTarget} nativeName={shownNativeName} targetName={shownTargetName}/></Suspense></QuickDialog>}
  {progressOpen&&<QuickDialog title={teacher("my.kicker")} onClose={()=>setProgressOpen(false)}><div className="crew-learn-progress-content"><Suspense fallback={loading}><LearningFocusCard/><LearningSnapshot compact/></Suspense></div></QuickDialog>}
 </SectionFrame>;
}
export default LearnSectionPage;
