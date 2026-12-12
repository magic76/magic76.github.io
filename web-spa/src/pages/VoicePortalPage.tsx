import {lazy,Suspense,useEffect,useRef,useState,type MouseEvent} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {Icon,type IconName} from "../components/Icon";
import {CUSTOM_SCENARIO_MAX,CUSTOM_SCENARIO_PATH,normalizeCustomScenario} from "../teacher/customScenario";
import {trackUsageEvent} from "../analytics/usage";
import {portalCopy} from "./voicePortalCopy";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile,TEACHER_PROFILES} from "../teacher/teacherProfiles";
import {adventureLabel} from "./crewNavigation";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import "./voicePortal.css";

const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const TEACHER="/teacher/live?intent=continue";
const FRIEND="/friend/live?id=zoe&intent=speak";
const CAFE="We are in a fictional cafe. The AI is the barista and the learner is ordering a drink. Start with a greeting and ask what they would like. Use the learner's selected target language.";
const WARP_MS=280;
type Destination={to:string;script?:string;event:"friend"|"learn"};
const teacher:Destination={to:TEACHER,event:"learn"};
const friend:Destination={to:FRIEND,event:"friend"};
const cafe:Destination={to:CUSTOM_SCENARIO_PATH,script:CAFE,event:"learn"};

function motionRestricted(){
 return typeof window!=="undefined"&&(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
}

export default function VoicePortalPage(){
 const {i18n,t:common}=useTranslation("common"),locale=i18n.resolvedLanguage||i18n.language,copy=portalCopy(locale);
 const {t}=useTranslation("teacher");
 const navigate=useNavigate();
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(selectedProfile);
 const selectTeacher=useTeacherStore(s=>s.setTeacherProfile);
 const [picker,setPicker]=useState(false);
 const rail=useRef<HTMLDivElement>(null);
 const selectedIndex=TEACHER_PROFILES.findIndex(item=>item.id===profile.id);
 const [launching,setLaunching]=useState(false),[paused,setPaused]=useState(motionRestricted);
 const [visible,setVisible]=useState(()=>typeof document==="undefined"||document.visibilityState==="visible");
 const [customOpen,setCustomOpen]=useState(false),[script,setScript]=useState("");
 const timer=useRef<number|null>(null),busy=useRef(false),input=useRef<HTMLTextAreaElement>(null);
 const valid=normalizeCustomScenario(script);
 const moveTeacher=(direction:number)=>{if(busy.current)return;const next=TEACHER_PROFILES[selectedIndex+direction];if(next)selectTeacher(next.id)};
 useEffect(()=>{
  const row=rail.current,card=row?.querySelector<HTMLElement>('[data-teacher-id="'+profile.id+'"]');
  if(!row||!card)return;
  const outer=row.getBoundingClientRect(),inner=card.getBoundingClientRect();
  if(inner.left<outer.left||inner.right>outer.right)row.scrollBy({left:inner.left-outer.left-(row.clientWidth-card.offsetWidth)/2,behavior:"auto"});
 },[profile.id]);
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
 const mini=(icon:IconName,title:string,detail:string)=><><span className="vp-mini-icon"><Icon name={icon}/></span><span className="vp-mini-copy"><strong>{title}</strong><small>{detail}</small></span></>;
 return <main className="voice-portal" data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  <div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-koo-v2.svg" alt="Koolo" width="120" height="36"/></Link>
   <div className="vp-header-tools"><LanguageSwitcher/></div>
  </header>
  <div className="vp-content">
   <div className="vp-intro"><span className="vp-intro-arc" aria-hidden="true"><i/></span><h1>{copy.title}</h1><p>{copy.subtitle}</p></div>
   <section className="vp-showcase" aria-labelledby="vp-teacher-name">
    <div className="vp-showcase-portrait"><TeacherAvatar profile={profile} className="vp-featured-portrait" decorative/></div>
    <div className="vp-showcase-copy">
     <h2 id="vp-teacher-name">{profile.name}</h2>
     <p>{t("hub.profile."+profile.id)}</p>
     <Link to={TEACHER} className="vp-start" onClick={event=>follow(event,teacher)} aria-disabled={launching} aria-label={copy.start+" · "+profile.name}><span>{t("tutor.start",{name:profile.name})}</span><span className="vp-start-arrow" aria-hidden="true">→</span></Link>
    </div>
    <svg className="vp-showcase-wave" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="vp-wave-gradient"><stop stopColor="#bc83ff"/><stop offset=".5" stopColor="#e6bcff"/><stop offset="1" stopColor="#58f1e2"/></linearGradient></defs><path d="M-30 75C150 210 235 12 350 70S510 110 630 25" fill="none" stroke="url(#vp-wave-gradient)" strokeWidth="2"/><path d="M-30 100C140 220 255 35 370 82S530 100 630 48" fill="none" stroke="url(#vp-wave-gradient)" strokeWidth="1" opacity=".45"/></svg>
   </section>
   <section className="vp-teacher-gallery" aria-label={t("picker.choose")}>
    <div className="vp-gallery-row">
     <button className="vp-gallery-arrow" type="button" aria-label={t("board.flash.previous")} disabled={launching||selectedIndex<=0} onClick={()=>moveTeacher(-1)}>‹</button>
     <div className="vp-gallery-rail" ref={rail}>
      {TEACHER_PROFILES.map(item=><button key={item.id} data-teacher-id={item.id} className="vp-gallery-card" type="button" aria-pressed={profile.id===item.id} disabled={launching} onClick={()=>{if(!busy.current&&item.id!==profile.id)selectTeacher(item.id)}}><img src={item.avatar} alt="" width="96" height="96" loading="lazy" decoding="async"/><span>{item.name}</span></button>)}
     </div>
     <button className="vp-gallery-arrow" type="button" aria-label={t("board.flash.next")} disabled={launching||selectedIndex>=TEACHER_PROFILES.length-1} onClick={()=>moveTeacher(1)}>›</button>
    </div>
    <div className="vp-gallery-meta"><span>{selectedIndex+1} / {TEACHER_PROFILES.length}</span><button type="button" className="vp-teacher-switch" aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}>{t("tutor.change")} <span aria-hidden="true">→</span></button></div>
   </section>
   {picker&&<Suspense fallback={<p role="status" className="vp-hint">{t("common:loading")}</p>}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   <nav className="vp-destinations" aria-label={copy.other}>
    <Link className="vp-mini vp-mini-friend" to={FRIEND} onClick={event=>follow(event,friend)} aria-disabled={launching}>{mini("chat",copy.friend,copy.friendDetail)}</Link>
    <button className="vp-mini vp-mini-scene" type="button" disabled={launching} onClick={()=>launch(cafe)}>{mini("scene",copy.scene,copy.sceneDetail)}</button>
    <button className="vp-mini vp-mini-custom" type="button" disabled={launching} aria-expanded={customOpen} aria-controls="vp-custom" onClick={openCustom}>{mini("sparkles",copy.custom,copy.customDetail)}</button>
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
  <footer className="vp-footer"><Link to="/">{copy.home}</Link><button type="button" aria-pressed={paused} onClick={()=>setPaused(value=>!value)}>{paused?copy.motionOn:copy.motionOff}</button></footer>
  <div className="vp-warp" aria-hidden="true"/>
 </main>;
}
