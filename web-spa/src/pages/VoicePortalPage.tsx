import {cameraCompanionEntryCopy,CAMERA_COMPANION_PREVIEW_ROUTE} from "../teacher/cameraCompanionEntry";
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
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "../teacher/teacherProfiles";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {VoicePortalOrb} from "./VoicePortalOrb";
import {freeKeyGuideHref} from "./HomeProductLinks";
import {GuideHub} from "../guides/GuideHub";
import {internationalLearningCopy} from "../i18n/internationalLearningCopy";
import {homeDeepLinkDestination} from "./homeDeepLink.mjs";
import {warmAdjacentPrimaryRoutes} from "./primaryRouteWarmup";
import {schedulePrimaryRouteWarmup,observePrimaryNavigation,finishPrimaryNavigation} from "../runtime/primaryNavigation";
import "./voicePortal.css";

const HomeShortsPreview=lazy(()=>import("../teacher/HomeShortsPreview").then(m=>({default:m.HomeShortsPreview})));
const TeacherProfilePicker=lazy(()=>import("../teacher/TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));
const TEACHER="/teacher/live?intent=continue";
const WARP_MS=450;
const MODES:{id:PortalMode;icon:IconName}[]=[{id:"free",icon:"messages-square"},{id:"course",icon:"graduation"},{id:"scenario",icon:"scene"},{id:"reading",icon:"book-open"}];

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
 const [mode,setMode]=useState<PortalMode>("free");
 const selectedProfile=useTeacherStore(s=>s.teacherProfile),profile=getTeacherProfile(ready?selectedProfile:"emma");
 const savedTarget=useTeacherStore(s=>s.targetLanguage),target=ready?savedTarget:"英文";
 const english=isEnglishPlacement(target);
 const {next,pending,member}=useLearningPlanRecommendation(ready,mode==="course"&&english);
 const destinationFor=(mode:PortalMode)=>mode==="free"?TEACHER:mode==="course"?(english?next?.href||"/learn/plan":"/learn"):mode==="scenario"?"/teacher/course":"/teacher/pronunciation";
 const destination=destinationFor(mode);
 const targetCode=(TARGET_LANGUAGES.find(lang=>lang.value===target)||TARGET_LANGUAGES[0]).code.toUpperCase();
 const modeLabel=(choice:PortalMode,kind:"label"|"start")=>choice==="course"&&mode==="course"&&english&&!next?t(member?"englishAssessment.planTitle":"englishAssessment.reportTitle"):copy.modes[choice][kind];
 const preparing=mode==="course"&&english&&(!ready||pending);
 const [picker,setPicker]=useState(false);
 const [launching,setLaunching]=useState(false),[paused,setPaused]=useState(false);
 const [visible,setVisible]=useState(true);
 const timer=useRef<number|null>(null),busy=useRef(false);
 const rail=useRef<HTMLDivElement>(null);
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
 const centerMode=(choice:PortalMode,behavior:ScrollBehavior="smooth")=>{
  const list=rail.current,card=list?.querySelector<HTMLElement>('[data-choice="'+choice+'"]');
  if(list&&card)list.scrollTo({left:card.offsetLeft+card.offsetWidth/2-list.clientWidth/2,behavior});
 };
 useLayoutEffect(()=>{
  const list=rail.current,choice=readPortalMode(location.state)||"free";
  setMode(choice);
  const card=list?.querySelector<HTMLElement>('[data-choice="'+choice+'"]');
  if(list&&card)list.scrollLeft=card.offsetLeft+card.offsetWidth/2-list.clientWidth/2;
 },[location.state]);
 const syncMode=()=>{
  const list=rail.current;
  if(!list||busy.current)return;
  const center=list.scrollLeft+list.clientWidth/2;
  let nearest:PortalMode|null=null,distance=Infinity;
  for(const card of list.querySelectorAll<HTMLElement>("[data-choice]")){
   const delta=Math.abs(card.offsetLeft+card.offsetWidth/2-center);
   // Track the gesture without a React render for every scroll position.
   card.style.setProperty("--vp-scroll-emphasis",`${100*Math.max(0,1-delta/Math.max(1,card.offsetWidth))}%`);
   if(delta<distance){distance=delta;nearest=readPortalMode({portalMode:card.dataset.choice})}
  }
  if(nearest)setMode(nearest);
 };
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
  if(choice!==mode){centerMode(choice,paused||motionRestricted()?"auto":"smooth");return}
  if(preparing)return;
  busy.current=true;
  trackUsageEvent("home_entry_click","learn");
  const go=()=>navigate(destination,{state:{...portalState(mode),startVoice:true}});
  if(paused||motionRestricted()||!visible){go();return}
  setLaunching(true);
  timer.current=window.setTimeout(go,WARP_MS);
 };
 return <><main className="voice-portal" data-mode={mode} data-motion={paused||!visible?"off":"on"} data-launching={launching?"true":"false"} aria-busy={launching}>
  <div className="vp-space" aria-hidden="true"><i className="vp-nebula vp-nebula-a"/><i className="vp-nebula vp-nebula-b"/><i className="vp-horizon"/><div className="vp-stars">{Array.from({length:32},(_,i)=><i key={i} style={{left:((i*37+13)%101)+"%",top:((i*53+7)%97)+"%",animationDelay:-(i%9)*.7+"s",opacity:.25+(i%5)*.13}}/>)}</div></div>
  <header className="vp-header">
   <Link to="/" className="vp-logo" aria-label={copy.home}><img src="/brand/koolo-wordmark-sticker.png" alt="Koolo" width="160" height="56"/></Link>
   <HeaderControls dark disabled={launching} motion={{paused,onToggle:()=>setPaused(value=>!value),enableLabel:copy.motionOn,disableLabel:copy.motionOff}}/>
  </header>
  <div className="vp-content">
   <div className="vp-intro"><h1>{copy.title}</h1><div className="vp-mode-descriptions">{MODES.map(item=><p key={item.id} data-active={mode===item.id} aria-hidden={mode!==item.id}>{copy.modes[item.id].description}</p>)}</div></div>
   <div className="vp-orb-stage"><VoicePortalOrb motion={!paused&&visible&&!launching}/>
    {isHome&&!launching&&<a className="vp-free-key-ribbon" href={freeKeyGuideHref(locale)} onClick={()=>trackUsageEvent("home_entry_click","gemini-key-for-ai-practice")}><strong>{copy.freeKeyRibbon}</strong><span>{copy.freeKeyRibbonSub} <span aria-hidden="true">↗</span></span></a>}
   </div>
   <div className="vp-teacher-anchor">
    <button type="button" className="vp-teacher-switch" aria-label={t("tutor.change")+" · "+profile.name+" · "+t("learn.targetLabel")+" "+targetCode} aria-haspopup="dialog" aria-expanded={picker} disabled={launching} onClick={()=>setPicker(true)}><TeacherAvatar profile={profile} className="vp-teacher-avatar" decorative/><strong>{profile.name} · {copy.teacher.split(" · ")[0]} {targetCode}</strong><Chevron/></button>
   </div>
   {picker&&<Suspense fallback={null}><TeacherProfilePicker onClose={()=>setPicker(false)}/></Suspense>}
   <div className="vp-launch-rail" ref={rail} onScroll={syncMode} role="group" aria-label={copy.other} inert={launching}>
    {MODES.map(item=><Link key={item.id} data-choice={item.id} to={destinationFor(item.id)} state={portalState(item.id)} className="vp-start" aria-current={mode===item.id?"true":undefined} aria-label={modeLabel(item.id,"start")} onClick={event=>launch(event,item.id)} aria-disabled={launching||(mode===item.id&&preparing)} tabIndex={mode===item.id&&preparing?-1:undefined}>
     <Icon name={item.icon}/><span>{mode===item.id&&preparing?common("loading"):modeLabel(item.id,"label")}</span><svg className="vp-start-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>
    </Link>)}
   </div>
   <div className="vp-launch-dots" aria-hidden="true">{MODES.map(item=><i key={item.id} data-active={mode===item.id}/>)}</div>
   {isHome&&!launching&&<Link className="vp-camera-companion" to={CAMERA_COMPANION_PREVIEW_ROUTE} onClick={()=>trackUsageEvent("home_entry_click","learn")}>
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 7V4h3m12 0h3v3m0 10v3h-3M6 20H3v-3M7 8h3l2 1.5L14 8h3v8h-3l-2 1.5L10 16H7zm5 1.5v8"/></svg>
    <span>{cameraCompanionEntryCopy(locale)[0]}</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>
   </Link>}
   <p className="vp-next-lesson">{mode==="course"&&english&&next?<>{t(next.review?"course.review":"course.nextLesson")} · {next.title}</>:null}</p>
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
  </details><footer className="vp-home-footer"><Link to="/explore?mirror=1&topic=daily">{locale.startsWith("zh")?"每日一問 · 自我之鏡":"Daily reflection · Inner Mirror"}</Link><Link to="/features">{copy.moreOptions}</Link><Link to="/feedback?from=%2F">{common("contact.feedback")}</Link><a href="mailto:cs@koolo.app">{common("contact.label")}</a></footer></div>
 </section>}</>;
}
