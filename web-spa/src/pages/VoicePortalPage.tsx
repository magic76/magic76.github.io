import {lazy,Suspense,useEffect,useRef,useState,type MouseEvent} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {Icon,type IconName} from "../components/Icon";
import {CUSTOM_SCENARIO_MAX,CUSTOM_SCENARIO_PATH,normalizeCustomScenario} from "../teacher/customScenario";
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
const CAFE="We are in a fictional cafe. The AI is the barista and the learner is ordering a drink. Start with a greeting and ask what they would like. Use the learner's selected target language.";
const WARP_MS=280;
type Destination={to:string;script?:string;event:"friend"|"learn"};
const teacher:Destination={to:TEACHER,event:"learn"};
const cafe:Destination={to:CUSTOM_SCENARIO_PATH,script:CAFE,event:"learn"};
const airport:Destination={to:CUSTOM_SCENARIO_PATH,script:"Fictional airport immigration practice. The AI plays the immigration officer and the learner plays a traveler. Ask ordinary travel questions one at a time; use the selected target language and only fictional information.",event:"learn"};

function languageName(code:string,fallback:string,locale:string){
 try{return new Intl.DisplayNames([locale],{type:"language"}).of(code)||fallback}catch{return fallback}
}
function motionRestricted(){
 return typeof window!=="undefined"&&(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
}

export default function VoicePortalPage(){
 const {i18n,t:common}=useTranslation("common"),locale=i18n.resolvedLanguage||i18n.language,copy=portalCopy(locale);
 const {t}=useTranslation("teacher");
 const navigate=useNavigate();
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(selectedProfile);
 const target=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage),region=useTeacherStore(s=>s.languageStyle);
 const accent=accentLabel(target,region,locale);
 const [picker,setPicker]=useState(false);
 const [launching,setLaunching]=useState(false),[paused,setPaused]=useState(motionRestricted);
 const [visible,setVisible]=useState(()=>typeof document==="undefined"||document.visibilityState==="visible");
 const [customOpen,setCustomOpen]=useState(false),[script,setScript]=useState("");
 const timer=useRef<number|null>(null),busy=useRef(false),input=useRef<HTMLTextAreaElement>(null);
 const valid=normalizeCustomScenario(script);
 useEffect(()=>{
  const update=()=>setVisible(document.visibilityState==="visible");
  document.addEventListener("visibilitychange",update);
  return()=>{document.removeEventListener("visibilitychange",update);if(timer.current!==null)window.clearTimeout(timer.current)};
 },[]);
 const launch=(destination:Destination)=>{
  if(busy.current)return;
  busy.current=true;
  trackUsageEvent("home_entry_click",destination.event);
  const go=()=>navigate(destination.to,destination.script?{state:{customScenario:destination.script}}:undefined);
  if(paused||motionRestricted()||!visible){go();return}
  setLaunching(true);
  timer.current=window.setTimeout(go,WARP_MS);
 };
 const follow=(event:MouseEvent<HTMLAnchorElement>,destination:Destination)=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();launch(destination);
 };
 const openCustom=()=>{
  if(busy.current)return;
  setCustomOpen(value=>!value);
 };
 useEffect(()=>{if(customOpen)input.current?.focus()},[customOpen]);
 const mini=(icon:IconName,title:string)=><><span className="vp-mini-icon"><Icon name={icon}/></span><span>{title}</span></>;
 return <main className="voice-portal" data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  <div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-koo-v2.svg" alt="Koolo" width="120" height="36"/></Link>
   <div className="vp-header-tools">
    <label className="vp-language"><span className="vp-language-code" aria-hidden="true">{(TARGET_LANGUAGES.find(lang=>lang.value===target)?.code||"en").toUpperCase()}</span><select aria-label={t("tutor.language")} value={target} disabled={launching} onChange={event=>setTarget(event.target.value)}>{TARGET_LANGUAGES.map(lang=><option key={lang.code} value={lang.value}>{languageName(lang.code,lang.spoken,locale)}</option>)}</select></label>
    <details className="vp-settings"><summary aria-label={common("nav.settings")}><Icon name="settings"/></summary><div className="vp-settings-panel"><LanguageSwitcher/><button type="button" aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?copy.motionOn:copy.motionOff}</button></div></details>
   </div>
  </header>
  <div className="vp-content">
   <div className="vp-intro"><h1>{copy.title}</h1><p>{copy.subtitle}</p></div>
   <div className="vp-orb-stage"><VoicePortalOrb/></div>
   <button type="button" className="vp-teacher-switch" aria-label={t("tutor.change")+" · "+profile.name+" · "+accent} aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}><span className="vp-teacher-icon"><Icon name="audio-lines"/></span><strong>{profile.name}</strong><span className="vp-accent">· {accent}</span><span aria-hidden="true">⌄</span><span className="vp-teacher-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span></button>
   <Link to={TEACHER} className="vp-start" onClick={event=>follow(event,teacher)} aria-disabled={launching} aria-label={copy.start+" · "+profile.name}><span>{copy.start}</span><span aria-hidden="true">→</span></Link>
   {picker&&<Suspense fallback={<p role="status" className="vp-hint">{t("common:loading")}</p>}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   <nav className="vp-destinations" aria-label={copy.other}>
    <button className="vp-mini vp-mini-friend" type="button" disabled={launching} onClick={()=>launch(teacher)}>{mini("chat",copy.friend)}<span className="vp-mini-tutor">· {profile.name}</span></button>
    <button className="vp-mini vp-mini-scene" type="button" disabled={launching} onClick={()=>launch(cafe)}>{mini("scene",copy.sceneDetail)}</button>
    <button className="vp-mini vp-mini-airport" type="button" disabled={launching} onClick={()=>launch(airport)}>{mini("compass",copy.airport)}</button>
    <button className="vp-mini vp-mini-custom" type="button" disabled={launching} aria-expanded={customOpen} aria-controls={customOpen?"vp-custom":undefined} onClick={openCustom}>{mini("sparkles",copy.custom)}</button>
   </nav>
   {customOpen&&<form id="vp-custom" className="vp-custom" onSubmit={event=>{event.preventDefault();if(valid)launch({to:CUSTOM_SCENARIO_PATH,script:valid,event:"learn"})}}>
    <label htmlFor="vp-script">{copy.custom}</label><textarea ref={input} id="vp-script" rows={3} maxLength={CUSTOM_SCENARIO_MAX} value={script} onChange={event=>setScript(event.target.value)} placeholder={copy.placeholder} aria-describedby="vp-custom-help"/>
    <small id="vp-custom-help">{copy.privacy} · {script.length}/{CUSTOM_SCENARIO_MAX}</small>
    <button type="submit" disabled={!valid||launching}>{copy.enter}</button>
   </form>}
   <p className="vp-status" role="status">{launching?copy.warp:""}</p>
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
