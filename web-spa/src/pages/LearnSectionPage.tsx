import {getAssessmentMemberId} from "../lib/accountSession";
import type {Shot} from "./photoNoteMedia";
import {lazy,Suspense,useRef,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {ProductDiscoverability} from "../components/ProductDiscoverability";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {GuideHub} from "../guides/GuideHub";
import {LearningPlanEntry} from "../teacher/LearningPlanEntry";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {localizedNativeName} from "../teacher/teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {SectionFrame} from "./SectionFrame";
import {Icon} from "../components/Icon";
import {Arrow} from "../components/Arrow";
import {LearnSlimPrimaryAction} from "./LearnSlimPrimaryAction";
import type {LearnContinuation} from "../teacher/learnStartOptions";
import zoePortrait from "../../../assets/friends/crew_friend_zoe.webp";
import "./learnHub.css";


const PictureEnglishEntryCard=lazy(()=>import("../teacher/PictureEnglishEntryCard"));
const VoiceNotes=lazy(()=>import("./VoiceNotes"));
const LearnHubDialog=lazy(()=>import("./LearnHubDialog"));

const LearningSnapshot=lazy(()=>import("../teacher/LearningSnapshot").then(m=>({default:m.LearningSnapshot})));
type Panel="scenario"|"study"|"focus"|"library";
export function LearnSectionPage({teacherEntry=false}:{teacherEntry?:boolean}={}){
 const camera=useRef<HTMLInputElement>(null),captureOwner=useRef<string|null>(null);
 const [shot,setShot]=useState<Shot|null>(null);
 function capture(){
  captureOwner.current=getAssessmentMemberId();
  if(captureOwner.current)camera.current?.click();
  else setNotesOpen(true);
 }
 const [notesOpen,setNotesOpen]=useState(false);
 const [progressOpen,setProgressOpen]=useState(false),[guidesOpen,setGuidesOpen]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const panelTrigger=useRef<HTMLButtonElement|null>(null);
 const {t,i18n}=useTranslation("home"),{t:teacher}=useTranslation("teacher");
 const clientReady=useClientReady(),targetLanguage=useTeacherStore(s=>s.targetLanguage),nativeLanguage=useTeacherStore(s=>s.nativeLanguage),teachingMode=useTeacherStore(s=>s.teachingMode);
 // Keep the hydration render aligned with the SSG default preferences.
 const shownTarget=clientReady?targetLanguage:"英文",shownNative=clientReady?nativeLanguage:"zh-TW";
 const uiLanguage=i18n.resolvedLanguage||i18n.language;
 const market=internationalLearningCopy(uiLanguage);
 const shownTargetName=t("friends:languages."+shownTarget,{defaultValue:friendSpokenLanguage(shownTarget)});
 const shownNativeName=localizedNativeName(shownNative,uiLanguage);
 const shownHint=t("teacher:languageHint."+(clientReady&&teachingMode==="immersion"?"immersion":"switchHelp"),{native:shownNativeName,target:shownTargetName});
 const loading=<p role="status">{t("common:loading")}</p>;
 function content(banner:ReactNode,continuation:LearnContinuation|null){
  return <>
   <section className="learn-study-group" aria-labelledby="learn-study-title"><h2 id="learn-study-title">{teacher("learnSlim.studyGroup")}</h2><div className="learn-study-list">
    <Link className="learn-study-card" to="/teacher/textbook?entry=camera"><span className="learn-study-icon"><Icon name="book-open"/></span><span><strong>{teacher("learnSlim.myMaterial")}</strong><small>{teacher("learnSlim.myMaterialHint")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    {shownTarget==="英文"?<Suspense fallback={loading}><PictureEnglishEntryCard compactRow/></Suspense>:<Link className="learn-study-card" to={shownTarget==="日文"?"/teacher/japanese":shownTarget==="中文"?"/teacher/chinese":"/teacher/textbook"}><span className="learn-study-icon"><Icon name="scene"/></span><span><strong>{teacher("learnSlim.noMaterial")}</strong><small>{teacher("learnStart.studyHint")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>}
   </div></section>
   <section className="learn-practice-group" aria-labelledby="learn-practice-title"><h2 id="learn-practice-title">{teacher("learnSlim.practiceGroup")}</h2><div className="learn-practice-grid">
    <Link className="learn-practice-card" to="/teacher/pronunciation"><span className="learn-practice-icon"><Icon name="mic"/></span><span><strong>{teacher("learnHub.pronunciation")}</strong><small>{teacher("learnHub.pronunciationDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    <Link className="learn-practice-card" to="/teacher/scenarios"><span className="learn-practice-icon"><Icon name="scene"/></span><span><strong>{teacher("learnHub.scenario")}</strong><small>{teacher("learnHub.scenarioDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    <Link className="learn-practice-card" to="/teacher/vocabulary"><span className="learn-practice-icon"><Icon name="cards"/></span><span><strong>{teacher("learnSlim.vocabulary")}</strong><small>{teacher("learnHub.vocabularyDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    {shownTarget==="英文"&&<button className="learn-practice-card" type="button" onClick={()=>setGuidesOpen(true)}><span className="learn-practice-icon"><Icon name="book-open"/></span><span><strong>{teacher("learnSlim.guides")}</strong><small>{teacher("learnHub.guidesDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></button>}
   </div></section>
   <details className="learn-slim-secondary"><summary><strong>{teacher("learnSlim.specific")}</strong><Arrow direction="down" size={16} className="learn-slim-chevron"/></summary><div className="learn-slim-secondary-content">
    <nav className="learn-slim-secondary-links" aria-label={teacher("learnSlim.specific")}>
     <Link to="/teacher/course"><Icon name="scene"/><span>{teacher("learnSlim.courseMap")}</span><span aria-hidden="true">›</span></Link>
     <button type="button" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel("scenario")}}><Icon name="messages-square"/><span>{teacher("learnHub.pictures")}</span><span aria-hidden="true">›</span></button>
     {shownTarget==="英文"&&<button type="button" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel("focus")}}><Icon name="sparkles"/><span>{teacher("learnHub.focus")}</span><span aria-hidden="true">›</span></button>}
     <button type="button" onClick={()=>setProgressOpen(true)}><Icon name="chart"/><span>{teacher("learnSlim.progress")}</span><span aria-hidden="true">›</span></button>
     <Link to="/teacher/memory"><Icon name="brain"/><span>{teacher("my.memory")}</span><span aria-hidden="true">›</span></Link>
     <button type="button" onClick={capture}><Icon name="image"/><span>{teacher("lesson:voiceNotes.photo")}</span><span aria-hidden="true">›</span></button>
     <button type="button" onClick={()=>setNotesOpen(true)}><Icon name="mic"/><span>{teacher("lesson:voiceNotes.title")}</span><span aria-hidden="true">›</span></button>
    </nav>
    {banner&&<div className="learn-slim-assessment"><h3>{teacher("learnSlim.assessment")}</h3>{banner}</div>}
   </div></details>
   {panel&&<Suspense fallback={loading}><LearnHubDialog panel={panel} onClose={()=>setPanel(null)} target={shownTarget} locale={uiLanguage} continuation={continuation} returnFocus={panelTrigger.current}/></Suspense>}
   {guidesOpen&&<QuickDialog title={teacher("learnSlim.guides")} onClose={()=>setGuidesOpen(false)}><GuideHub hideGeminiKey/></QuickDialog>}
  </>;
 }

 return <SectionFrame section="learn"><header className={teacherEntry?"hero crew-section-heading crew-learn-heading":"crew-section-heading crew-learn-heading"}><div className="crew-learn-heading-row"><h1>{teacherEntry&&market?market.teacherHeading:teacher("learn.title")}</h1>
   <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={event=>{
    const file=event.currentTarget.files?.[0],owner=captureOwner.current;
    event.currentTarget.value="";
    if(!file||!owner||getAssessmentMemberId()!==owner)return;
    setShot({owner,file,time:Date.now(),token:crypto.randomUUID()});setNotesOpen(true);
   }}/>
</div><RolePreferenceSummary role="teacher"/></header>
  <section className="learn-say-group" aria-labelledby="learn-say-title"><h2 id="learn-say-title">{teacher("learnSlim.sayGroup")}</h2><section className="crew-learn-hub-teacher crew-learn-hub-compact crew-learn-friend" aria-label={teacher("learnSlim.aiFriend")}><img className="crew-learn-teacher-portrait" src={zoePortrait} width="40" height="40" alt=""/><span className="crew-learn-teacher-copy"><strong>Zoe</strong><small>{teacher("learnSlim.aiFriend")}</small></span><Link className="crew-learn-teacher-start" to="/friend/live?id=zoe">{teacher("learnSlim.chatFriend")}</Link><div className="crew-learn-hub-links"><Link className="crew-learn-teacher-pick" to="/chat">{/^zh(?:-|$)/i.test(uiLanguage)?"更換朋友":"Change friend"}</Link></div></section>
  <LearningPlanEntry withTeacher learnHubHint={shownHint} afterTeacher={content} hubActions={(href,state,continuation,personalized,hasAssessment,pending)=><div className="learn-slim-session"><LearnSlimPrimaryAction target={shownTarget} personalized={personalized} hasAssessment={hasAssessment} pending={pending}/></div>}/>
  </section>
  {teacherEntry&&<ProductDiscoverability product="teacher"/>}
  <noscript><nav aria-label={teacher("learnHub.library")}><Link to="/teacher/live">{teacher("learnDailyMilestones.start")}</Link><Link to="/learn/plan">{teacher("englishAssessment.reportTitle")}</Link>{shownTarget==="英文"&&<><Link to="/teacher/course/grammar">{teacher("hub.englishGrammar")}</Link><Link to="/teacher/course/writing">{teacher("hub.englishWriting")}</Link></>}<Link to="/teacher/textbook">{teacher("learn.textbook")}</Link><Link to="/teacher/reading-library">{teacher("learn.library")}</Link><Link to="/teacher/confusing-words/">{teacher("learnSlim.vocabulary")}</Link></nav></noscript>
  {notesOpen&&<QuickDialog title={teacher("lesson:voiceNotes.title")} onClose={()=>{setNotesOpen(false);setShot(null)}}><Suspense fallback={loading}><VoiceNotes shot={shot} changeShot={setShot} native={shownNative} target={shownTarget} nativeName={shownNativeName} targetName={shownTargetName}/></Suspense></QuickDialog>}
  {progressOpen&&<QuickDialog title={teacher("my.kicker")} onClose={()=>setProgressOpen(false)}><div className="crew-learn-progress-content"><Suspense fallback={loading}><LearningSnapshot compact/></Suspense><Link className="btn secondary small" to="/teacher/memory">{teacher("my.memory")}</Link></div></QuickDialog>}
 </SectionFrame>;
}
export default LearnSectionPage;
