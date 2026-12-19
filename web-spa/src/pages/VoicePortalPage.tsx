import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState,type MouseEvent} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {HeaderControls} from "../components/HeaderControls";
import {Icon,type IconName} from "../components/Icon";
import {useLearningPlanRecommendation} from "../teacher/LearningPlanEntry";
import {useClientReady} from "../lib/useClientReady";
import {isEnglishPlacement} from "../teacher/coursePlacement";
import {readPortalMode,portalState,type PortalMode} from "./portalJourney";
import {trackUsageEvent} from "../analytics/usage";
import {portalCopy} from "./voicePortalCopy";
import {practiceDay,readSentencePractice,saveSentencePractice,selectSentencePractice,finishSentencePractice,sentencePractice,type SentencePracticeState} from "./sentencePractice";
import "./sentencePracticeHome.css";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "../teacher/teacherProfiles";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {cameraCompanionEntryCopy,CAMERA_COMPANION_HOME_ROUTE} from "../teacher/cameraCompanionEntry";
import {VoicePortalOrb} from "./VoicePortalOrb";
import {GuideHub} from "../guides/GuideHub";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {homeDeepLinkDestination} from "./homeDeepLink.mjs";
import {warmAdjacentPrimaryRoutes} from "./primaryRouteWarmup";
import {schedulePrimaryRouteWarmup,observePrimaryNavigation,finishPrimaryNavigation} from "../runtime/primaryNavigation";
import "./voicePortal.css";

const SentencePracticeDialog=lazy(()=>import("./SentencePracticeDialog"));
const HomeShortsPreview=lazy(()=>import("../teacher/HomeShortsPreview").then(m=>({default:m.HomeShortsPreview})));
const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const TEACHER="/teacher/live?intent=continue";
const WARP_MS=450;
const MODES:{id:PortalMode;icon:IconName}[]=[{id:"course",icon:"graduation"},{id:"free",icon:"messages-square"}];

function Chevron(){
 return <svg className="vp-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m7 10 5 5 5-5"/></svg>;
}

function motionRestricted(){
 return typeof window!=="undefined"&&(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
}

export default function VoicePortalPage(){
 const {i18n,t:common}=useTranslation("common"),locale=i18n.resolvedLanguage||i18n.language,copy=portalCopy(locale);
 const {t}=useTranslation("teacher");
 const navigate=useNavigate(),location=useLocation(),ready=useClientReady();
 const isHome=location.pathname.replace(/\/+$/,"")==="";
 const showShorts=location.pathname.replace(/\/+$/,"")==="/portal";
 const [mode,setMode]=useState<PortalMode>("course");
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(ready?selectedProfile:"emma");
 const savedTarget=useTeacherStore(s=>s.targetLanguage),target=ready?savedTarget:"英文";
 const english=isEnglishPlacement(target);
 const quickPractice=isHome&&locale==="zh-TW"&&english&&import.meta.env.MODE!=="tv-compat";
 const [practiceState,setPracticeState]=useState<SentencePracticeState>({next:0,pending:null});
 const [day,setDay]=useState(0);
 const [practiceOpen,setPracticeOpen]=useState<ReturnType<typeof selectSentencePractice>|null>(null);
 const practiceButton=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!quickPractice)return;
  function sync(){
   setDay(practiceDay(new Date()));
   try{setPracticeState(readSentencePractice(window.localStorage))}catch{/* Storage may be disabled. */}
  }
  sync();
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("focus",sync);
  return()=>{document.removeEventListener("visibilitychange",sync);window.removeEventListener("focus",sync)};
 },[quickPractice]);
 const practice=selectSentencePractice(practiceState,day),exercise=sentencePractice[practice.index];
 const reviewPractice=practice.kind==="review";
 const closePractice=()=>{setPracticeOpen(null);requestAnimationFrame(()=>practiceButton.current?.focus({preventScroll:true}))};
 const submitPractice=()=>{
  if(!practiceOpen)return;
  const next=finishSentencePractice(practiceState,practiceOpen.index,practiceOpen.kind,practiceDay(new Date()));
  setPracticeState(next);
  try{saveSentencePractice(window.localStorage,next)}catch{/* Keep the current session usable. */}
 };
 const {next,pending}=useLearningPlanRecommendation(ready,english);
 const destinationFor=(mode:PortalMode)=>mode==="free"?TEACHER:mode==="course"?(english?next?.href||"/learn/plan":"/learn"):mode==="scenario"?"/teacher/course":"/teacher/pronunciation";
 const targetCode=(TARGET_LANGUAGES.find(lang=>lang.value===target)||TARGET_LANGUAGES[0]).code.toUpperCase();
 const modeLabel=(choice:PortalMode,kind:"label"|"start")=>isHome&&choice==="free"?copy.quickChat:choice==="course"&&english&&next?.review?t("course.review"):copy.modes[choice][kind];
 const preparing=english&&(!ready||pending);
 const [picker,setPicker]=useState(false);
 const [launching,setLaunching]=useState(false),[paused,setPaused]=useState(false);
 const [visible,setVisible]=useState(true);
 const timer=useRef<number|null>(null),busy=useRef(false);
 const resources=useRef<HTMLDetailsElement>(null);
 const shortsSlot=useRef<HTMLDivElement>(null);
 const [shortsNear,setShortsNear]=useState(false);
 useEffect(()=>{
  const node=shortsSlot.current;
  if(!showShorts||!node||shortsNear)return;
  if(typeof IntersectionObserver==="undefined"){setShortsNear(true);return;}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setShortsNear(true);observer.disconnect();}
  });
  observer.observe(node);
  return()=>observer.disconnect();
 },[showShorts,shortsNear]);
 useLayoutEffect(()=>{
  const disclosure=resources.current;
  if(!disclosure)return;
  const desktop=window.matchMedia("(min-width:768px)");
  const sync=()=>{disclosure.open=desktop.matches};
  sync();
  if(typeof desktop.addEventListener==="function"){
   desktop.addEventListener("change",sync);
   return()=>desktop.removeEventListener("change",sync);
  }
  desktop.addListener(sync);
  return()=>desktop.removeListener(sync);
 },[isHome]);
 useLayoutEffect(()=>{setMode(readPortalMode(location.state)||"course")},[location.state]);
 useEffect(()=>{
  setPaused(motionRestricted());
  const update=()=>setVisible(document.visibilityState==="visible");
  update();
  document.addEventListener("visibilitychange",update);
  return()=>{document.removeEventListener("visibilitychange",update);if(timer.current!==null)window.clearTimeout(timer.current)};
 },[]);
 useEffect(()=>{
  if(!isHome)return;
  const target=homeDeepLinkDestination(location.search);
  if(target){navigate(target,{replace:true});return}
  observePrimaryNavigation();
  finishPrimaryNavigation("/");
  return schedulePrimaryRouteWarmup(()=>warmAdjacentPrimaryRoutes("/"),"/");
 },[isHome,location.search,navigate]);
 useEffect(()=>{if(isHome)document.title=common("seo.home")},[isHome,common]);
 const market=internationalLearningCopy(locale);
 const orb=<VoicePortalOrb motion={!paused&&visible&&!launching&&!practiceOpen}/>;
 const launch=(event:MouseEvent<HTMLAnchorElement>,choice:PortalMode)=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(busy.current)return;
  if(choice==="course"&&preparing)return;
  busy.current=true;
  trackUsageEvent("home_entry_click","learn");
  const go=()=>navigate(destinationFor(choice),{state:{...portalState(choice),startVoice:true}});
  if(quickPractice||paused||motionRestricted()||!visible){go();return}
  setLaunching(true);
  timer.current=window.setTimeout(go,WARP_MS);
 };
 return <><main className="voice-portal" data-home={isHome?"true":undefined} data-sentence-practice={quickPractice?"true":undefined} data-mode={mode} data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  <div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-sticker.png" alt="Koolo" width="160" height="56"/></Link>
   <HeaderControls dark disabled={launching} motion={{paused,onToggle:()=>setPaused(value=>!value),enableLabel:copy.motionOn,disableLabel:copy.motionOff}}/>
  </header>
  {quickPractice?<div className="vp-quick-content">
   <div className="vp-quick-orb" aria-hidden="true">{orb}</div>
   <div className="vp-quick-intro"><span>KOOLO PRACTICE</span><h1>每天一句，說得更順。</h1><p>練一點今天用得上的英文。</p></div>
   <section className="vp-quick-card" aria-labelledby="home-practice-title">
    <div className="vp-quick-meta"><span>{reviewPractice?"上次練過 · 複習":practice.kind==="repeat"?"今天練過":"今日一練 · "+exercise.topic.split(" · ")[0]}</span><span>約 30 秒</span></div>
    <h2 id="home-practice-title">{reviewPractice?"上次那句，還會說嗎？":exercise.title}</h2>
    <p>{reviewPractice?exercise.topic.split(" · ")[1]+" · 先想一句，忘了再看答案。":practice.kind==="repeat"?"想再練一次也可以，下次回來會接著複習。":"選一句最適合的說法，馬上看懂差在哪。"}</p>
    <button ref={practiceButton} type="button" data-quick-practice onClick={()=>setPracticeOpen(selectSentencePractice(practiceState,practiceDay(new Date())))} disabled={launching||!!practiceOpen}>{reviewPractice||practice.kind==="repeat"?"再試一次":"開始練這句"}<span aria-hidden="true">→</span></button>
    <small>不用開麥克風</small>
    <noscript><Link to="/learn/plan">前往學習計畫</Link></noscript>
   </section>
   <div className="vp-launch-rail" role="group" aria-label={copy.other} inert={launching||!!practiceOpen}>
    <Link data-choice="free" to={TEACHER} state={portalState("free")} onClick={event=>launch(event,"free")}><Icon name="messages-square"/>{copy.quickChat}</Link>
    <Link className="vp-quick-camera" to={CAMERA_COMPANION_HOME_ROUTE} onClick={()=>trackUsageEvent("home_entry_click","learn")}><Icon name="book"/>{cameraCompanionEntryCopy(locale)[0]}</Link>
   </div>
   {launching&&<p className="vp-status" role="status">{copy.warp}</p>}
  </div>:<div className="vp-content">
   <div className="vp-intro"><h1>{copy.title}</h1><div className="vp-mode-descriptions">{MODES.map(item=><p key={item.id} data-active={mode===item.id} aria-hidden={mode!==item.id}>{copy.modes[item.id].description}</p>)}</div></div>
   <div className="vp-orb-stage">{orb}</div>
   <div className="vp-teacher-anchor" inert={launching}>
    <button type="button" className="vp-teacher-switch" aria-label={t("tutor.change")+" · "+profile.name+" · "+t("learn.targetLabel")+" "+targetCode} aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}><TeacherAvatar profile={profile} className="vp-teacher-avatar" decorative/><strong>{profile.name} · {copy.teacher.split(" · ")[0]} {targetCode}</strong><Chevron/></button>
    {isHome&&<Link className="vp-camera-companion" to={CAMERA_COMPANION_HOME_ROUTE} onClick={()=>trackUsageEvent("home_entry_click","learn")}>
     <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 7V4h3m12 0h3v3m0 10v3h-3M6 20H3v-3M7 8h3l2 1.5L14 8h3v8h-3l-2 1.5L10 16H7zm5 1.5v8"/></svg>
     <span>{cameraCompanionEntryCopy(locale)[0]}</span>
    </Link>}
   </div>
   {picker&&<Suspense fallback={null}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   <div className="vp-launch-rail" role="group" aria-label={copy.other} inert={launching}>
    {MODES.map(item=><Link key={item.id} data-choice={item.id} to={destinationFor(item.id)} state={portalState(item.id)} className="vp-start" aria-current={mode===item.id?"true":undefined} aria-label={modeLabel(item.id,"start")} onClick={event=>launch(event,item.id)} aria-disabled={launching||(item.id==="course"&&preparing)} tabIndex={item.id==="course"&&preparing?-1:undefined}>
     <Icon name={item.icon}/><span>{item.id==="course"&&preparing?common("loading"):modeLabel(item.id,"label")}</span><svg className="vp-start-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>
    </Link>)}
   </div>
   {!isHome&&<div className="vp-launch-dots" aria-hidden="true">{MODES.map(item=><i key={item.id} data-active={mode===item.id}/>)}</div>}
   <p className="vp-next-lesson">{mode==="course"&&english&&next?<>{t(next.review?"course.review":"course.nextLesson")} · {next.title}</>:null}</p>
   <p className="vp-status" role="status">{launching?copy.warp:""}</p>

  </div>}

 {quickPractice&&practiceOpen&&<Suspense fallback={<span className="vp-quick-loading" role="status">{common("loading")}</span>}><SentencePracticeDialog exercise={sentencePractice[practiceOpen.index]} review={practiceOpen.kind==="review"} onClose={closePractice} onComplete={submitPractice}/></Suspense>}
 </main>{showShorts&&<div className="vp-home-shorts" ref={shortsSlot}>
  <Suspense fallback={<Link className="vp-shorts-fallback" to="/teacher/shorts">{copy.moments}</Link>}>
   {shortsNear?<HomeShortsPreview maxPosts={3} compact motionEnabled={!paused&&visible}/>:<Link className="vp-shorts-fallback" to="/teacher/shorts">{copy.moments}</Link>}
  </Suspense>
 </div>}{isHome&&<section className="vp-home-resources" aria-label={copy.moreOptions}>
  <div className="vp-home-resources-inner"><details className="vp-resource-disclosure" ref={resources}>
   <summary><span>{copy.resources}</span><Chevron/></summary>
   <div className="vp-resource-content"><h2>{market?.homeHeading??copy.teacher}</h2><p>{market?.homeBody??copy.subtitle}</p><GuideHub/></div>
  </details><footer className="vp-home-footer"><Link to="/features">{copy.moreOptions}</Link><Link to="/feedback?from=%2F">{common("contact.feedback")}</Link><a href="mailto:cs@koolo.app">{common("contact.label")}</a></footer></div>
 </section>}</>;
}
