import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState,type MouseEvent} from "react";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {HeaderControls} from "../components/HeaderControls";
import {Icon,type IconName} from "../components/Icon";
import {useLearningPlanRecommendation} from "../teacher/LearningPlanEntry";
import {useClientReady} from "../lib/useClientReady";
import {isEnglishPlacement} from "../teacher/coursePlacementContext";
import {readPortalMode,portalState,type PortalMode} from "./portalJourney";
import {trackUsageEvent} from "../analytics/usage";
import {portalCopy} from "./voicePortalCopy";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "../teacher/teacherProfiles";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {VoicePortalOrb} from "./VoicePortalOrb";
import {GuideHub} from "../guides/GuideHub";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {homeDeepLinkDestination} from "./homeDeepLink.mjs";
import {warmAdjacentPrimaryRoutes} from "./primaryRouteWarmup";
import {schedulePrimaryRouteWarmup,observePrimaryNavigation,finishPrimaryNavigation} from "../runtime/primaryNavigation";
import {setSharedCamera,sharedCamera,registerOrbVideo,returnOrbVideo} from "./cameraStream";
import "./voicePortal.css";

const HomeShortsPreview=lazy(()=>import("../teacher/HomeShortsPreview").then(m=>({default:m.HomeShortsPreview})));
const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const HomePhotoNote=lazy(()=>import("./PhotoNoteClass").then(m=>({default:m.PhotoNoteClass})));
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
 const {t}=useTranslation("teacher"),{t:homePhoto}=useTranslation("homePhoto");
 const navigate=useNavigate(),location=useLocation(),ready=useClientReady();
 const isHome=location.pathname.replace(/\/+$/,"")==="";
 const showShorts=location.pathname.replace(/\/+$/,"")==="/portal";
 const [mode,setMode]=useState<PortalMode>(isHome?"free":"course");
 const availableModes=MODES;
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(ready?selectedProfile:"emma");
 const savedTarget=useTeacherStore(s=>s.targetLanguage),target=ready?savedTarget:"英文",savedNative=useTeacherStore(s=>s.nativeLanguage),native=ready?savedNative:"zh-TW";
 const english=isEnglishPlacement(target);
 const {next,pending}=useLearningPlanRecommendation(ready&&!isHome,english);
 const destinationFor=(mode:PortalMode)=>mode==="free"?TEACHER:mode==="course"?(english?next?.href||"/learn/plan":"/learn"):mode==="scenario"?"/teacher/course":"/teacher/pronunciation";
 const targetCode=(TARGET_LANGUAGES.find(lang=>lang.value===target)||TARGET_LANGUAGES[0]).code.toUpperCase();
 const modeLabel=(choice:PortalMode,kind:"label"|"start")=>choice==="course"&&english&&next?.review?t("course.review"):copy.modes[choice][kind];
 const preparing=english&&(!ready||pending);
 const [picker,setPicker]=useState(false);
 const [captureMounted,setCaptureMounted]=useState(false),[captureRequest,setCaptureRequest]=useState(0);
 const orbVideo=useRef<HTMLVideoElement>(null),orbStream=useRef<MediaStream|null>(null),[orbLive,setOrbLive]=useState(false);
 useEffect(()=>{const stop=()=>{orbStream.current?.getTracks().forEach(track=>track.stop());orbStream.current=null;setSharedCamera(null);returnOrbVideo();setOrbLive(false);if(orbVideo.current)orbVideo.current.srcObject=null};window.addEventListener("koolo-home-camera-close",stop);return()=>window.removeEventListener("koolo-home-camera-close",stop)},[]);
 useEffect(()=>{if(!isHome)return;const idle=window.requestIdleCallback?window.requestIdleCallback(()=>{void import("./PhotoNoteClass")},{timeout:2500}):window.setTimeout(()=>{void import("./PhotoNoteClass")},1200);return()=>{if(window.cancelIdleCallback)window.cancelIdleCallback(idle as number);else window.clearTimeout(idle as number)}},[isHome]);
 const openCapture=async()=>{
  if(!sharedCamera()){try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});orbStream.current=stream;setSharedCamera(stream);if(orbVideo.current){orbVideo.current.srcObject=stream;await orbVideo.current.play().catch(()=>{})}setOrbLive(true);await new Promise(resolve=>window.setTimeout(resolve,140))}catch{/* Fallback page offers skip/album. */}}
  setCaptureMounted(true);setCaptureRequest(value=>value+1);
 };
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
 useLayoutEffect(()=>{setMode(isHome?"free":readPortalMode(location.state)||"course")},[isHome,location.state]);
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
 const launch=(event:MouseEvent<HTMLAnchorElement>,choice:PortalMode)=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  if(busy.current)return;
  if(choice==="course"&&preparing)return;
  busy.current=true;
  trackUsageEvent("home_entry_click","learn");
  const go=()=>navigate(destinationFor(choice),{state:{...portalState(choice),startVoice:true}});
  if(paused||motionRestricted()||!visible){go();return}
  setLaunching(true);
  timer.current=window.setTimeout(go,WARP_MS);
 };
 return <><main className="voice-portal" data-home={isHome?"true":undefined} data-mode={mode} data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  {!isHome&&<div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>}
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-sticker.png" alt="Koolo" width="160" height="56"/></Link>
   <HeaderControls dark={!isHome} disabled={launching} motion={{paused,onToggle:()=>setPaused(value=>!value),enableLabel:copy.motionOn,disableLabel:copy.motionOff}}/>
  </header>
   <div className="vp-content">
   <div className="vp-intro"><h1>{isHome?homePhoto("homeOrb.title"):copy.title}</h1>{isHome?<p>{homePhoto("homeOrb.subtitle")}</p>:<div className="vp-mode-descriptions">{MODES.map(item=><p key={item.id} data-active={mode===item.id} aria-hidden={mode!==item.id}>{copy.modes[item.id].description}</p>)}</div>}</div>
   {isHome?<div className="vp-home-orb-stage">
    <button type="button" className="vp-home-orb" aria-label={homePhoto("homeOrb.openCamera")} onClick={()=>{void openCapture()}}><span className="vp-home-orb-glow"/><span className="vp-home-orb-ring"/><video ref={node=>{orbVideo.current=node;registerOrbVideo(node,node?.parentElement||null)}} className="vp-home-orb-live" data-live={orbLive?"true":"false"} autoPlay muted playsInline aria-hidden="true"/><svg className="vp-home-orb-camera" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8Z"/><circle cx="12" cy="13" r="3.6"/></svg><span className="vp-home-orb-label">{homePhoto("homeOrb.tapPhoto")}</span></button>
    {captureMounted&&<Suspense fallback={null}><HomePhotoNote target={target} native={native} homeMode openRequest={captureRequest} motionEnabled={!paused&&visible}/></Suspense>}
   </div>:<div className="vp-orb-stage"><VoicePortalOrb motion={!paused&&visible&&!launching}/></div>}
   {!isHome&&<div className="vp-teacher-anchor" inert={launching}>
    <button type="button" className="vp-teacher-switch" aria-label={t("tutor.change")+" · "+profile.name+" · "+t("learn.targetLabel")+" "+targetCode} aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}><TeacherAvatar profile={profile} className="vp-teacher-avatar" decorative/><strong>{profile.name} · {copy.teacher.split(" · ")[0]} {targetCode}</strong><Chevron/></button>
   </div>}
   {picker&&<Suspense fallback={null}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   {!isHome&&<div className="vp-launch-rail" role="group" aria-label={copy.other} inert={launching}>
    {availableModes.map(item=><Link key={item.id} data-choice={item.id} to={destinationFor(item.id)} state={portalState(item.id)} className="vp-start" aria-current={mode===item.id?"true":undefined} aria-label={modeLabel(item.id,"start")} onClick={event=>launch(event,item.id)} aria-disabled={launching||(item.id==="course"&&preparing)} tabIndex={item.id==="course"&&preparing?-1:undefined}>
     <Icon name={item.icon}/><span>{item.id==="course"&&preparing?common("loading"):modeLabel(item.id,"label")}</span><svg className="vp-start-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>
    </Link>)}
   </div>}
   {isHome&&<nav className="vp-home-links" aria-label={copy.other}>
    <Link to={TEACHER} state={{...portalState("free"),startVoice:true}} onClick={()=>trackUsageEvent("home_entry_click","learn")}>{homePhoto("homeOrb.chat")}</Link>
    <Link to="/learn" onClick={()=>trackUsageEvent("home_entry_click","learn")}>{homePhoto("homeOrb.learn")}</Link>
   </nav>}
   {!isHome&&<div className="vp-launch-dots" aria-hidden="true">{MODES.map(item=><i key={item.id} data-active={mode===item.id}/>)}</div>}
   {!isHome&&<p className="vp-next-lesson">{mode==="course"&&english&&next?<>{t(next.review?"course.review":"course.nextLesson")} · {next.title}</>:null}</p>}
   <p className="vp-status" role="status">{launching?copy.warp:""}</p>

  </div>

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
