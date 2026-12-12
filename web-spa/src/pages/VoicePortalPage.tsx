import {lazy,Suspense,useEffect,useRef,useState,type MouseEvent} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {Icon,type IconName} from "../components/Icon";
import {useLearningPlanRecommendation} from "../teacher/LearningPlanEntry";
import {useClientReady} from "../lib/useClientReady";
import {isEnglishPlacement} from "../teacher/coursePlacement";
import {readPortalMode,portalState,type PortalMode} from "./portalJourney";
import {trackUsageEvent} from "../analytics/usage";
import {portalCopy} from "./voicePortalCopy";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "../teacher/teacherProfiles";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {accentLabel} from "../teacher/teacherAccent";
import {VoicePortalOrb} from "./VoicePortalOrb";
import {adventureLabel} from "./crewNavigation";
import "./voicePortal.css";

const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const TEACHER="/teacher/live?intent=continue";
const WARP_MS=280;
const MODES:{id:PortalMode;icon:IconName}[]=[{id:"free",icon:"messages-square"},{id:"course",icon:"graduation"},{id:"scenario",icon:"scene"},{id:"reading",icon:"book-open"}];

function languageName(code:string,fallback:string,locale:string){
 try{return new Intl.DisplayNames([locale],{type:"language"}).of(code)||fallback}catch{return fallback}
}
function motionRestricted(){
 return typeof window!=="undefined"&&(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
}

export default function VoicePortalPage(){
 const {i18n,t:common}=useTranslation("common"),locale=i18n.resolvedLanguage||i18n.language,copy=portalCopy(locale);
 const {t}=useTranslation("teacher");
 const navigate=useNavigate(),location=useLocation(),ready=useClientReady();
 const [mode,setMode]=useState<PortalMode>(()=>readPortalMode(location.state)||"free");
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(selectedProfile);
 const target=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage),region=useTeacherStore(s=>s.languageStyle);
 const accent=accentLabel(target,region,locale),english=isEnglishPlacement(target);
 const {next,pending}=useLearningPlanRecommendation(ready,mode==="course"&&english);
 const modeCopy=copy.modes[mode];
 const destination=mode==="free"?TEACHER:mode==="course"?(english?next?.href||"/learn/plan":"/learn"):mode==="scenario"?"/teacher/course":"/teacher/pronunciation";
 const preparing=mode==="course"&&english&&(!ready||pending);
 const [picker,setPicker]=useState(false);
 const [launching,setLaunching]=useState(false),[paused,setPaused]=useState(motionRestricted);
 const [visible,setVisible]=useState(()=>typeof document==="undefined"||document.visibilityState==="visible");
 const timer=useRef<number|null>(null),busy=useRef(false);
 useEffect(()=>{
  const update=()=>setVisible(document.visibilityState==="visible");
  document.addEventListener("visibilitychange",update);
  return()=>{document.removeEventListener("visibilitychange",update);if(timer.current!==null)window.clearTimeout(timer.current)};
 },[]);
 const launch=(event:MouseEvent<HTMLAnchorElement>)=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(busy.current)return;
  if(preparing)return;
  busy.current=true;
  trackUsageEvent("home_entry_click","learn");
  const go=()=>navigate(destination,{state:portalState(mode)});
  if(paused||motionRestricted()||!visible){go();return}
  setLaunching(true);
  timer.current=window.setTimeout(go,WARP_MS);
 };
 return <main className="voice-portal" data-mode={mode} data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  <div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-koo-v2.svg" alt="Koolo" width="120" height="36"/></Link>
   <div className="vp-header-tools">
    <label className="vp-language"><span className="vp-language-code" aria-hidden="true">{(TARGET_LANGUAGES.find(lang=>lang.value===target)?.code||"en").toUpperCase()}</span><select aria-label={t("tutor.language")} value={target} disabled={launching} onChange={event=>setTarget(event.target.value)}>{TARGET_LANGUAGES.map(lang=><option key={lang.code} value={lang.value}>{languageName(lang.code,lang.spoken,locale)}</option>)}</select></label>
    <details className="vp-settings"><summary aria-label={common("nav.settings")}><Icon name="settings"/></summary><div className="vp-settings-panel"><LanguageSwitcher/><button type="button" aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?copy.motionOn:copy.motionOff}</button></div></details>
   </div>
  </header>
  <div className="vp-content">
   <div className="vp-intro"><h1>{copy.title}</h1><p>{modeCopy.description}</p></div>
   <div className="vp-orb-stage"><VoicePortalOrb motion={!paused&&visible}/></div>
   <button type="button" className="vp-teacher-switch" aria-label={t("tutor.change")+" · "+profile.name+" · "+accent} aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}><span className="vp-teacher-icon"><Icon name="audio-lines"/></span><strong>{profile.name}</strong><span className="vp-accent">· {accent}</span><span aria-hidden="true">⌄</span><span className="vp-teacher-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span></button>
   {picker&&<Suspense fallback={<p role="status" className="vp-hint">{t("common:loading")}</p>}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   <div className="vp-modes" role="group" aria-label={copy.other}>
    {MODES.map(item=><button key={item.id} type="button" className="vp-mode" data-choice={item.id} aria-pressed={mode===item.id} disabled={launching} onClick={()=>{if(!busy.current)setMode(item.id)}}><span className="vp-mode-icon"><Icon name={item.icon}/></span><span>{copy.modes[item.id].label}</span></button>)}
   </div>
   {mode==="course"&&english&&next&&<p className="vp-next-lesson">{t(next.review?"course.review":"course.nextLesson")} · {next.title}</p>}
   <Link to={destination} state={portalState(mode)} className="vp-start" onClick={launch} aria-disabled={launching||preparing} tabIndex={preparing?-1:undefined}><span>{preparing?common("loading"):modeCopy.start}</span><span aria-hidden="true">→</span></Link>
   <p className="vp-status" role="status">{launching?copy.warp:""}</p>
   <nav className="vp-shortcuts" aria-label={copy.moreOptions} inert={launching}>
    <Link to="/chat" onClick={()=>trackUsageEvent("home_entry_click","friend")}><Icon name="chat-heart"/><span>{copy.friends}</span></Link>
    <Link to="/teacher/shorts" onClick={()=>trackUsageEvent("home_entry_click","shorts")}><Icon name="image"/><span>{copy.moments}</span></Link>
    <Link to="/explore" onClick={()=>trackUsageEvent("home_entry_click","explore")}><Icon name="compass"/><span>{copy.explore}</span></Link>
   </nav>
  </div>
  <nav className="vp-dock" aria-label={common("nav.label")}>
   <Link to="/portal" aria-current="page"><Icon name="nav-home"/><span>{common("nav.home")}</span></Link>
   <Link to="/learn"><Icon name="graduation"/><span>{common("nav.learn")}</span></Link>
   <Link to="/adventure"><Icon name="gamepad"/><span>{adventureLabel(locale)}</span></Link>
   <Link to="/me"><Icon name="profile"/><span>{common("nav.me")}</span></Link>
  </nav>
  <div className="vp-warp" aria-hidden="true"/>
 </main>;
}
