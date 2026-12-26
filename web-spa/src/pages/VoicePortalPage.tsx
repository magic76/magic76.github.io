import {readPrescription,indices,summary} from "./prescription";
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
import zoePortrait from "../../../assets/friends/crew_friend_zoe.webp";
import {VoicePortalOrb} from "./VoicePortalOrb";
import {GuideHub} from "../guides/GuideHub";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {homeDeepLinkDestination} from "./homeDeepLink.mjs";
import {warmAdjacentPrimaryRoutes} from "./primaryRouteWarmup";
import {schedulePrimaryRouteWarmup,observePrimaryNavigation,finishPrimaryNavigation} from "../runtime/primaryNavigation";
import {usePhotoPress} from "./usePhotoPress";
import {pendingKey,readPendingPhotoNote} from "./photoNotePending";
import "./voicePortal.css";

const HomeShortsPreview=lazy(()=>import("../teacher/HomeShortsPreview").then(m=>({default:m.HomeShortsPreview})));
const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const HomePhotoNote=lazy(()=>import("./PhotoNoteClass").then(m=>({default:m.PhotoNoteClass})));
const HomeSavedNote=lazy(()=>import("./HomeSavedNote").then(m=>({default:m.HomeSavedNote})));
const TEACHER="/teacher/live?intent=continue";
const WARP_MS=450;
const MODES:{id:PortalMode;icon:IconName}[]=[{id:"course",icon:"graduation"},{id:"free",icon:"messages-square"}];

function Chevron(){
 return <svg className="vp-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m7 10 5 5 5-5"/></svg>;
}

function motionRestricted(){
 return typeof window!=="undefined"&&(window.matchMedia("(prefers-reduced-motion: reduce)").matches||Boolean((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData));
}

function FirstSentenceEntry({zh}:{zh:boolean}){
 const [saved]=useState(readPrescription);
 const chips=summary(zh);
 return <Link className="vp-first" to="/first-sentence">
  <strong>{saved?(zh?"繼續練你的第一句":"Continue practicing your first sentence"):(zh?"不知道怎麼開口？":"Not sure what to say?")}</strong>
  <span>{saved?indices(saved).slice(0,2).map((n,i)=>chips[i][n]).join(" · "):(zh?"回答幾個小問題，找出適合你的第一句":"Answer a few quick questions to find your first line")}</span>
 </Link>;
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
 const [orbCue,setOrbCue]=useState(false);
 useEffect(()=>{if(!isHome)return;try{if(!localStorage.getItem("koolo_orb_cue_seen")){setOrbCue(true);localStorage.setItem("koolo_orb_cue_seen","1")}}catch{/* cue is optional */}},[isHome]);
 const [captureMounted,setCaptureMounted]=useState(false),[captureRequest,setCaptureRequest]=useState(0);
 const [savedNote,setSavedNote]=useState<string|null>(null);
 const zh=/^zh(?:-|$)/i.test(locale);
 const homeIdeas=zh
  ?["拍課本一頁問老師","拍菜單或招牌學點餐","拍眼前小物練口說"]
  :["Snap a textbook page to ask","Snap a menu or sign to practice","Snap anything around you to chat"];
 useEffect(()=>{
  if(!isHome||!ready)return;
  const refresh=()=>setSavedNote(readPendingPhotoNote());
  const storage=(event:StorageEvent)=>{if(event.key===pendingKey||event.key===null)refresh()};
  refresh();window.addEventListener("storage",storage);
  return()=>window.removeEventListener("storage",storage);
 },[isHome,ready]);
 const press=usePhotoPress(isHome,()=>{try{navigator.vibrate?.(10)}catch{/* optional haptic */}setCaptureMounted(true);setCaptureRequest(value=>value+1)});
 const orb=useRef<HTMLButtonElement>(null);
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
   <div className="vp-intro"><h1>{isHome?homePhoto("homeOrb.title"):copy.title}</h1>{isHome?<div className="vp-home-ideas"><p>{homePhoto("homeOrb.subtitle")}</p>{homeIdeas.map((line,i)=><span key={i} aria-hidden="true">{line}</span>)}</div>:<div className="vp-mode-descriptions">{MODES.map(item=><p key={item.id} data-active={mode===item.id} aria-hidden={mode!==item.id}>{copy.modes[item.id].description}</p>)}</div>}</div>
   {isHome?<div className="vp-home-orb-stage">
    <button type="button" className="vp-home-orb" data-cue={orbCue||undefined} aria-label={homePhoto("homeOrb.openCamera")} ref={orb} {...press.events}><span className="vp-home-orb-glow"/><span className="vp-home-orb-ring"/><svg className="vp-home-orb-camera" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8Z"/><circle cx="12" cy="13" r="3.6"/></svg><span className="vp-home-orb-label">{homePhoto("homeOrb.tapPhoto")}</span></button>
    <label className="vp-home-gallery-link"><Icon name="image"/><span>{zh?"從相簿選圖":"Choose photo"}</span><input type="file" accept="image/*" hidden onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(!file)return;void import("./homePhotoHandoff").then(({HOME_PHOTO_ROUTE,stageHomePhoto})=>{const homePhotoId=stageHomePhoto(file);navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}})})}}/></label>
    {ready&&savedNote&&<Suspense fallback={null}><HomeSavedNote record={savedNote}/></Suspense>}
    {captureMounted&&<Suspense fallback={null}><HomePhotoNote target={target} native={native} orb={orb} takeCamera={press.takeCamera} openRequest={captureRequest} motionEnabled={!paused&&visible} onSaved={()=>setSavedNote(readPendingPhotoNote())}/></Suspense>}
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
   {isHome&&<div className="vp-entries">
    <div className="vp-home-choice">
     <p className="vp-home-choice-title">{zh?"想直接開口？":"Start a conversation"}</p>
     <nav className="vp-home-links" aria-label={zh?"選擇練習方式":"Choose how to practice"}>
      <Link to={TEACHER} state={{...portalState("free"),startVoice:true}} onClick={()=>trackUsageEvent("home_entry_click","learn")}><TeacherAvatar profile={profile} className="vp-home-link-avatar" decorative/><span className="vp-home-link-copy"><strong>{zh?"跟老師練習":"With a teacher"}</strong><small>{zh?"有引導與回饋":"Guided practice"}</small></span></Link>
      <Link to="/chat" onClick={()=>trackUsageEvent("home_entry_click","friend")}><img className="vp-home-link-avatar" src={zoePortrait} width="24" height="24" alt="" aria-hidden="true"/><span className="vp-home-link-copy"><strong>{zh?"和朋友聊天":"With a friend"}</strong><small>{zh?"自然聊日常":"Casual conversation"}</small></span></Link>
     </nav>
    </div>
    <FirstSentenceEntry zh={zh}/>
   </div>}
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
