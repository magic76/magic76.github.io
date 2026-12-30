import {lazy,Suspense,useMemo,useRef,useState,useSyncExternalStore,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {ProductDiscoverability} from "../components/ProductDiscoverability";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {GuideHub} from "../guides/GuideHub";
import {LearningPlanEntry} from "../teacher/LearningPlanEntry";
import {getAssessmentMemberId,subscribeAssessmentMember} from "../lib/accountSession";
import {practiceResume} from "../teacher/practiceResume";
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
const TheaterShelf=lazy(()=>import("../teacher/TheaterShelf"));
const LearnHubDialog=lazy(()=>import("./LearnHubDialog"));

const LearningSnapshot=lazy(()=>import("../teacher/LearningSnapshot").then(m=>({default:m.LearningSnapshot})));
type Panel="scenario"|"study"|"focus"|"library";
function ResumePractice({target}:{target:string}){
 const {t}=useTranslation("teacher");
 const owner=useSyncExternalStore(subscribeAssessmentMember,getAssessmentMemberId,()=>null);
 const items=useMemo(()=>practiceResume(target,owner),[target,owner]);
 if(!items.length)return null;
 return <section className="learn-resume" aria-labelledby="learn-resume-title">
  <h2 id="learn-resume-title">{t("lesson:quickLesson.continuePractice")}</h2>
  <div>{items.map(({kind,count,to,state})=>
   <Link key={kind} to={to} state={state}>
    <Icon name={kind==="photo"?"image":kind==="saved"?"history":"cards"}/>
    <span>{kind==="photo"?t("lesson:quickLesson.latestPhoto"):kind==="saved"?t("hub.saved"):kind==="weak"?t("lesson:quickLesson.trickyWords"):t("continue.vocabularyTitle",{count})}</span>
    {(kind==="saved"||kind==="weak")&&<strong>{count}</strong>}
    <Arrow/>
   </Link>
  )}</div>
 </section>;
}

export function LearnSectionPage({teacherEntry=false,languageGate}:{teacherEntry?:boolean;languageGate?:ReactNode}={}){
 const [progressOpen,setProgressOpen]=useState(false),[guidesOpen,setGuidesOpen]=useState(false),[panel,setPanel]=useState<Panel|null>(null);
 const panelTrigger=useRef<HTMLButtonElement|null>(null);
 const {t,i18n}=useTranslation("home"),{t:teacher}=useTranslation("teacher");
 const clientReady=useClientReady(),targetLanguage=useTeacherStore(s=>s.targetLanguage),nativeLanguage=useTeacherStore(s=>s.nativeLanguage),teachingMode=useTeacherStore(s=>s.teachingMode);
 // Keep the hydration render aligned with the SSG default preferences.
 const shownTarget=clientReady?targetLanguage:"英文",shownNative=clientReady?nativeLanguage:"zh-TW";
 const fullLearning=shownTarget==="英文"||shownTarget==="日文";
 const uiLanguage=i18n.resolvedLanguage||i18n.language;
 const market=internationalLearningCopy(uiLanguage);
 const shownTargetName=t("friends:languages."+shownTarget,{defaultValue:friendSpokenLanguage(shownTarget)});
 const shownNativeName=localizedNativeName(shownNative,uiLanguage);
 const shownHint=t("teacher:languageHint."+(clientReady&&teachingMode==="immersion"?"immersion":"switchHelp"),{native:shownNativeName,target:shownTargetName});
 const zh=uiLanguage.startsWith("zh"),ja=uiLanguage.startsWith("ja"),ko=uiLanguage.startsWith("ko");
 const theaterTitle=zh?"小鴨小貓情境劇場":ja?"アヒルとネコのシーン劇場":ko?"오리와 고양이 상황 극장":"Duck & Cat Scenario Theater";
 const loading=<p role="status">{t("common:loading")}</p>;
 function content(banner:ReactNode,continuation:LearnContinuation|null){
  if(!fullLearning)return null;
  return <>
   <section className="crew-learn-hub-teacher crew-learn-hub-compact crew-learn-friend" aria-label={teacher("learnSlim.aiFriend")}><Link className="learn-avatar-switch" to="/chat" aria-label={t("friends:all")} title={t("friends:all")}><img className="crew-learn-teacher-portrait" src={zoePortrait} width="40" height="40" alt=""/></Link><span className="crew-learn-teacher-copy"><strong>Zoe</strong><small>{teacher("learnSlim.aiFriend")}</small></span><Link className="crew-learn-teacher-start" to="/friend/live?id=zoe">{teacher("learnSlim.chatFriend")}</Link></section>
   <section className="learn-study-group" aria-labelledby="learn-study-title"><h2 id="learn-study-title">{teacher("learnSlim.studyGroup")}</h2><div className="learn-study-list">
    {shownTarget==="英文"?<Suspense fallback={<p className="learn-theater-fallback" role="status">{t("common:loading")}</p>}><TheaterShelf title={theaterTitle} locale={uiLanguage}/></Suspense>:<Link className="learn-study-card" to={shownTarget==="日文"?"/teacher/japanese":shownTarget==="中文"?"/teacher/chinese":"/teacher/textbook"}><span className="learn-study-icon"><Icon name="scene"/></span><span><strong>{teacher("learnSlim.noMaterial")}</strong><small>{teacher("learnStart.studyHint")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>}
    <Link className="learn-study-card" to="/teacher/textbook?entry=camera"><span className="learn-study-icon"><Icon name="book-open"/></span><span><strong>{teacher("learnSlim.myMaterial")}</strong><small>{teacher("learnSlim.myMaterialHint")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
   </div></section>
   <section className="learn-practice-group" aria-labelledby="learn-practice-title"><h2 id="learn-practice-title">{teacher("learnSlim.practiceGroup")}</h2><div className="learn-practice-grid">
    <Link className="learn-practice-card" to="/teacher/pronunciation"><span className="learn-practice-icon"><Icon name="mic"/></span><span><strong>{teacher("learnHub.pronunciation")}</strong><small>{teacher("learnHub.pronunciationDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    {shownTarget!=="英文"&&<Link className="learn-practice-card" to="/teacher/scenarios"><span className="learn-practice-icon"><Icon name="scene"/></span><span><strong>{teacher("learnHub.scenario")}</strong><small>{teacher("learnHub.scenarioDesc")}</small></span><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>}
    {shownTarget==="英文"?<>
     <Link className="learn-practice-card" to="/teacher/vocabulary"><span className="learn-practice-icon"><Icon name="cards"/></span><strong>{teacher("learn.vocab")}</strong><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
     <Link className="learn-practice-card" to="/teacher/phrasebook"><span className="learn-practice-icon"><Icon name="messages-square"/></span><strong>{teacher("learn.phrases")}</strong><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
     <Link className="learn-practice-card" to="/teacher/phrasebook?view=review"><span className="learn-practice-icon"><Icon name="history"/></span><strong>{teacher("hub.saved")}</strong><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    </>:
     <Link className="learn-practice-card" to="/teacher/japanese/vocab"><span className="learn-practice-icon"><Icon name="cards"/></span><strong>{teacher("hub.japaneseVocab")}</strong><span className="learn-practice-arrow" aria-hidden="true">›</span></Link>
    }
   </div></section>
   <details className="learn-slim-secondary"><summary><strong>{teacher("learnSlim.specific")}</strong><Arrow direction="down" size={16} className="learn-slim-chevron"/></summary><div className="learn-slim-secondary-content">
    <nav className="learn-slim-secondary-links" aria-label={teacher("learnSlim.specific")}>
     {shownTarget==="英文"&&<button type="button" onClick={()=>setGuidesOpen(true)}><Icon name="book-open"/><span>{teacher("learnSlim.guides")}</span><span aria-hidden="true">›</span></button>}
     <Link to="/teacher/course"><Icon name="scene"/><span>{teacher("learnSlim.courseMap")}</span><span aria-hidden="true">›</span></Link>
     <button type="button" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel("scenario")}}><Icon name="messages-square"/><span>{teacher("learnHub.pictures")}</span><span aria-hidden="true">›</span></button>
     {shownTarget==="英文"&&<button type="button" onClick={event=>{panelTrigger.current=event.currentTarget;setPanel("focus")}}><Icon name="sparkles"/><span>{teacher("learnHub.focus")}</span><span aria-hidden="true">›</span></button>}
     <button type="button" onClick={()=>setProgressOpen(true)}><Icon name="chart"/><span>{teacher("learnSlim.progress")}</span><span aria-hidden="true">›</span></button>
     <Link to="/teacher/memory"><Icon name="brain"/><span>{teacher("my.memory")}</span><span aria-hidden="true">›</span></Link>
    </nav>
    {banner&&<div className="learn-slim-assessment"><h3>{teacher("learnSlim.assessment")}</h3>{banner}</div>}
   </div></details>
   {panel&&<Suspense fallback={loading}><LearnHubDialog panel={panel} onClose={()=>setPanel(null)} target={shownTarget} locale={uiLanguage} continuation={continuation} returnFocus={panelTrigger.current}/></Suspense>}
   {guidesOpen&&<QuickDialog title={teacher("learnSlim.guides")} onClose={()=>setGuidesOpen(false)}><GuideHub hideGeminiKey/></QuickDialog>}
  </>;
 }

 return <SectionFrame section="learn"><header className={teacherEntry?"hero crew-section-heading crew-learn-heading":"crew-section-heading crew-learn-heading"}><div className="crew-learn-heading-row"><h1>{teacherEntry&&market?market.teacherHeading:teacherEntry?teacher("learn.title"):t("common:nav.learn")}</h1>
<RolePreferenceSummary role="teacher"/></div></header>
  {languageGate}
  {shownTarget==="英文"&&<div className="learn-discovery">
   <div className="learn-challenge"><Suspense fallback={loading}><PictureEnglishEntryCard compactRow/></Suspense></div>
   {clientReady&&<ResumePractice target={shownTarget}/>}
  </div>}
  <section className="learn-say-group" aria-labelledby="learn-say-title"><h2 id="learn-say-title">{teacher("learnSlim.sayGroup")}</h2>
  <LearningPlanEntry withTeacher learnHubHint={shownHint} afterTeacher={content} hubActions={fullLearning?(href,state,continuation,personalized,hasAssessment,pending)=><div className="learn-slim-session"><LearnSlimPrimaryAction target={shownTarget} personalized={personalized} hasAssessment={hasAssessment} pending={pending}/></div>:undefined}/>
  </section>
  {teacherEntry&&<ProductDiscoverability product="teacher"/>}
  <noscript><nav aria-label={teacher("learnHub.library")}><Link to="/teacher/live">{teacher("learnDailyMilestones.start")}</Link><Link to="/learn/plan">{teacher("englishAssessment.reportTitle")}</Link>{shownTarget==="英文"&&<><Link to="/teacher/course/grammar">{teacher("hub.englishGrammar")}</Link><Link to="/teacher/course/writing">{teacher("hub.englishWriting")}</Link></>}<Link to="/teacher/textbook">{teacher("learn.textbook")}</Link><Link to="/teacher/reading-library">{teacher("learn.library")}</Link><Link to="/teacher/confusing-words/">{teacher("learnSlim.vocabulary")}</Link></nav></noscript>
  {progressOpen&&<QuickDialog title={teacher("my.kicker")} onClose={()=>setProgressOpen(false)}><div className="crew-learn-progress-content"><Suspense fallback={loading}><LearningSnapshot compact/></Suspense><Link className="btn secondary small" to="/teacher/memory">{teacher("my.memory")}</Link></div></QuickDialog>}
 </SectionFrame>;
}
export default LearnSectionPage;
