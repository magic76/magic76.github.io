import {lazy,Suspense,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {Link,useLocation,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {loadUiNamespace} from "../i18n";
import {trackUsageEvent} from "../analytics/usage";
import {funnelSourceDetail} from "./startFunnelSource";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {FirstSentenceFlow} from "./FirstSentencePage";
import {sceneIndexFor,startCopy} from "./startLandingData";
import seo from "./publicHubSeo.json";
import emma from "../../../assets/teacher/teacher-emma.webp";
import mia from "../../../assets/teacher/teacher-mia.webp";
import james from "../../../assets/teacher/teacher-james.webp";
import sophie from "../../../assets/teacher/teacher-sophie.webp";
import alex from "../../../assets/teacher/teacher-alex.webp";
import zoeFace from "../../../assets/friends/crew_friend_zoe.webp";
const teacherFaces=[["Emma",emma],["Mia",mia],["James",james],["Sophie",sophie],["Alex",alex]] as const;
const reducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Living demo: typing dots -> the line reveals word by word -> listening
   waveform. Loops only while on screen; static final state under
   prefers-reduced-motion. */
function StartDemoCard({line,caption,compact=false,name="Zoe",face=zoeFace}:{line:string;caption:string;compact?:boolean;name?:string;face?:string}){
 const ref=useRef<HTMLDivElement>(null);
 const [phase,setPhase]=useState<"typing"|"words"|"listen">("words");
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const el=ref.current;if(!el||typeof IntersectionObserver==="undefined")return;
  const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.35});
  observer.observe(el);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!visible||reducedMotion())return;
  let timer=0;let cancelled=false;
  const cycle=(next:"typing"|"words"|"listen",delay:number)=>{
   timer=window.setTimeout(()=>{if(cancelled)return;setPhase(next);
    cycle(next==="typing"?"words":next==="words"?"listen":"typing",next==="typing"?1100:next==="words"?2700:2000)},delay);
  };
  setPhase("typing");cycle("words",1100);
  return()=>{cancelled=true;window.clearTimeout(timer)};
 },[visible]);
 const words=line.split(" ");
 return <div className={"start-demo"+(compact?" start-demo-compact":"")} ref={ref} aria-label={caption}>
  {compact
   ?<p className="start-demo-head"><img src={face} alt="" width="34" height="34"/><span>{name}</span></p>
   :<p className="start-demo-caption">{caption}</p>}
  <div className="start-demo-bubble" lang="en">
   <span className="start-demo-words">{words.map((word,i)=><span key={i} style={{transitionDelay:(i*90)+"ms"}} className="is-on">{word} </span>)}</span>
  </div>
  <div className={"start-demo-wave"+(phase==="listen"?" is-live":"")} aria-hidden="true">
   {[0,1,2,3,4,5,6,7,8,9,10,11].map(i=><i key={i} style={{animationDelay:(i*70)+"ms"}}/>)}
  </div>
 </div>;
}
import "./startLanding.css";

// The real photo-note class flow (camera, note, save, call) loads only when a
// visitor actually taps the photo CTA; the landing itself stays light.
const PhotoNoteClass=lazy(()=>Promise.all([import("./PhotoNoteClass"),loadUiNamespace("photoNoteClass")])
 .then(([m])=>({default:m.PhotoNoteClass})));
// Install card sits below the FAQ; its PWA logic loads on demand, not with
// the hero. It renders nothing when install is unavailable or already done.
const CrewInstallInline=lazy(()=>import("../components/CrewInstallEntry").then(m=>({default:m.CrewInstallInline})));

const awkwardScenes=[0,1,3];

export default function StartLandingPage(){
 const {i18n}=useTranslation("common");
 const locale=i18n.resolvedLanguage||i18n.language;
 const zh=locale==="zh-TW";
 const copy=startCopy(zh);
 const {search}=useLocation();
 const {scene:sceneParam}=useParams();
 const ready=useClientReady();
 const savedTarget=useTeacherStore(s=>s.targetLanguage);
 const savedNative=useTeacherStore(s=>s.nativeLanguage);
 const target=ready?savedTarget:"英文",native=ready?savedNative:"zh-TW";
 const [presetScene,setPresetScene]=useState<number|null>(()=>sceneIndexFor(sceneParam??new URLSearchParams(search).get("scene")));
 const [flowKey,setFlowKey]=useState(0);
 const [captureMounted,setCaptureMounted]=useState(false);
 const [captureRequest,setCaptureRequest]=useState(0);
 const [sticky,setSticky]=useState(false);
 const [pickedFace,setPickedFace]=useState<string|null>(null);
 const [openedAwkward,setOpenedAwkward]=useState<number|null>(null);
 const [shutter,setShutter]=useState(false);
 const stepsRef=useRef<HTMLOListElement>(null);
 const heroRef=useRef<HTMLElement>(null);
 const tryRef=useRef<HTMLElement>(null);
 const tryVisible=useRef(false);

 useEffect(()=>{
  trackUsageEvent("start_view",funnelSourceDetail()||"start");
 },[]);

 useEffect(()=>{
  const title=seo.find(item=>item.path==="/start"&&item.locale===(zh?"zh-TW":"en"))?.title;
  if(title)document.title=title;
 },[zh]);

 useEffect(()=>{
  const hero=heroRef.current,trySection=tryRef.current;
  if(!hero||typeof IntersectionObserver==="undefined")return;
  let heroPassed=false;
  const update=()=>setSticky(heroPassed&&!tryVisible.current);
  const heroObserver=new IntersectionObserver(([entry])=>{
   heroPassed=!entry.isIntersecting&&entry.boundingClientRect.top<0;
   update();
  });
  heroObserver.observe(hero);
  const faces=document.querySelector(".start-trust-faces");
  const facesObserver=faces?new IntersectionObserver(([entry])=>{
   faces.classList.toggle("is-live",entry.isIntersecting);
  },{threshold:.2}):null;
  if(faces&&facesObserver)facesObserver.observe(faces);
  const tryObserver=trySection?new IntersectionObserver(([entry])=>{
   tryVisible.current=entry.isIntersecting;
   update();
  },{rootMargin:"-40% 0px -40% 0px"}):null;
  if(trySection&&tryObserver)tryObserver.observe(trySection);
  return()=>{heroObserver.disconnect();tryObserver?.disconnect();facesObserver?.disconnect()};
 },[]);

 useEffect(()=>{
  if(typeof IntersectionObserver==="undefined"||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const targets=[...document.querySelectorAll<HTMLElement>(".start-reveal")];
  targets.forEach(el=>el.classList.add("start-reveal-init"));
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("is-in");observer.unobserve(entry.target)}
  },{rootMargin:"0px 0px -8% 0px"});
  targets.forEach(el=>observer.observe(el));
  return()=>observer.disconnect();
 },[]);

 useEffect(()=>{
  if(reducedMotion())return;
  let frame=0;
  const update=()=>{
   frame=0;
   const hero=heroRef.current;
   if(hero){
    const shift=Math.min(window.scrollY,hero.offsetHeight);
    const factor=window.innerWidth<860?.09:.18;
    hero.style.setProperty("--hero-shift",(shift*factor).toFixed(1)+"px");
    hero.style.setProperty("--hero-copy-shift",(shift*-.04).toFixed(1)+"px");
    hero.style.setProperty("--hero-progress",Math.min(1,shift/Math.max(hero.offsetHeight,1)).toFixed(3));
   }
   const steps=stepsRef.current;
   if(steps){
    const rect=steps.getBoundingClientRect();
    const progress=Math.min(1,Math.max(0,(window.innerHeight*.78-rect.top)/Math.max(rect.height,1)));
    steps.style.setProperty("--steps-progress",progress.toFixed(3));
    [...steps.children].forEach((li,i)=>li.classList.toggle("is-active",progress>=(i+.35)/3));
   }
  };
  const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
  update();
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",onScroll);
  return()=>{window.removeEventListener("scroll",onScroll);window.removeEventListener("resize",onScroll);if(frame)cancelAnimationFrame(frame)};
 },[]);

 const tiltPolaroid=(event:ReactPointerEvent<HTMLElement>)=>{
  if(reducedMotion())return;
  const el=event.currentTarget,rect=el.getBoundingClientRect();
  const x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
  el.style.transition="transform 90ms ease-out";
  el.style.transform="perspective(700px) rotateX("+(-y*16).toFixed(2)+"deg) rotateY("+(x*16).toFixed(2)+"deg)";
 };
 const resetTilt=(event:ReactPointerEvent<HTMLElement>)=>{
  const el=event.currentTarget;
  el.style.transition="transform .65s cubic-bezier(.18,1.9,.36,1)";
  el.style.transform="";
 };

 const scrollToTry=()=>{
  tryRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 };
 const pickAwkward=(index:number)=>{
  setOpenedAwkward(index);
  if(reducedMotion()){startQuiz(awkwardScenes[index]);return}
  window.setTimeout(()=>startQuiz(awkwardScenes[index]),680);
 };
 const startQuiz=(scene:number|null)=>{
  trackUsageEvent("start_cta_click","quiz");
  trackUsageEvent("quiz_start",funnelSourceDetail()||"start");
  if(scene!==null){setPresetScene(scene);setFlowKey(key=>key+1)}
  scrollToTry();
 };
 const startPhoto=()=>{
  trackUsageEvent("start_cta_click","photo");
  setCaptureMounted(true);
  setCaptureRequest(value=>value+1);
 };

 return <div className="crew-section-start start-landing" lang={zh?"zh-TW":"en"}>
  <header className="start-header">
   <Link to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-sticker.png" alt="Koolo" width="132" height="46"/></Link>
   <Link className="start-header-enter" to="/">{copy.footerHome}</Link>
  </header>
  <main>
   <section className="start-hero start-snap" ref={heroRef}>
    <div className="start-hero-copy">
     <p className="start-kicker">{copy.kicker}</p>
     <h1 aria-label={copy.heroTitle}>{copy.heroTitleLines.map((line,i)=>
      <span key={line} className={"start-hero-line"+(i===1?" start-hero-line-accent":"")} style={{animationDelay:(i*140)+"ms"}} aria-hidden="true">{line}</span>)}</h1>
     <p className="start-hero-sub">{copy.heroSub}</p>
    </div>
    <div className="start-hero-photo">
     <picture className="start-hero-bg" aria-hidden="true">
      <source media="(max-width:859px)" srcSet="/brand/start-hero-bg-mobile.webp"/>
      <img src="/brand/start-hero-bg.webp" alt="" width="1920" height="1080" fetchPriority="high"/>
     </picture>
     <span className="start-hero-glow" aria-hidden="true"/>
     <figure className="start-hero-note" onPointerDown={tiltPolaroid} onPointerMove={tiltPolaroid} onPointerLeave={resetTilt} onPointerUp={resetTilt}>
      <img src="/brand/start-scenario-onions.webp" alt="" width="960" height="768"/>
      <figcaption>{copy.polaroidNote}</figcaption>
     </figure>
     <div className="start-hero-demo" onPointerDown={tiltPolaroid} onPointerMove={tiltPolaroid} onPointerLeave={resetTilt} onPointerUp={resetTilt}>
      <StartDemoCard line={copy.polaroidLine} caption={copy.demoCaption} compact name={copy.seenTeacher} face={emma}/>
     </div>
     <div className="start-hero-foot">
      <button type="button" className="start-cta-primary" onClick={()=>startQuiz(null)}>{copy.ctaQuiz}<span className="start-cta-arrow" aria-hidden="true">→</span></button>
      <p className="start-hero-note">{copy.heroNote}</p>
      <button type="button" className="start-cta-link" onClick={startPhoto}><Icon name="image"/>{copy.ctaPhoto}</button>
     </div>
    </div>
   </section>

   <section className="start-trust" aria-label={copy.trustTeachers}>
    <div className="start-trust-faces">
     <div className="start-trust-track">
      {[...teacherFaces,...teacherFaces].map(([name,face],i)=>
       <button type="button" key={name+i} className="start-trust-face" aria-label={name}
        onClick={()=>setPickedFace(name)}>
        <img src={face} alt="" width="44" height="44" loading="lazy"/>
       </button>)}
     </div>
    </div>
    <p className="start-trust-teachers">{pickedFace?pickedFace+" · AI "+(zh?"老師":"tutor"):copy.trustTeachers}</p>
    <ul className="start-trust-list">
     {copy.trust.map(item=><li key={item}><Icon name="sparkles"/>{item}</li>)}
    </ul>
   </section>

   <section className="start-section start-reveal start-snap">
    <p className="start-eyebrow">{copy.eyebrows.awkward}</p>
    <h2>{copy.awkwardTitle}</h2>
    <p className="start-section-sub">{copy.awkwardSub}</p>
    <div className="start-awkward-grid">
     {copy.awkward.map(([title,hint],i)=>
      <button type="button" key={title}
       className={"start-awkward-card"+(openedAwkward===i?" is-open":"")}
       aria-expanded={openedAwkward===i} onClick={()=>pickAwkward(i)}>
       <strong>{title}</strong><small>{hint}</small>
       <span className="start-awkward-line" lang="en">{copy.awkwardLines[i]}</span>
      </button>)}
    </div>
   </section>

   <section className="start-section start-band-white start-reveal start-snap" id="start-how">
    <p className="start-eyebrow">{copy.eyebrows.steps}</p>
    <h2>{copy.stepsTitle}</h2>
    <ol className="start-steps" ref={stepsRef}>
     {copy.steps.map(([title,body],i)=>
      <li key={title}>
       {i===0
        ?<span className="start-step-photo" aria-hidden="true"><img src="/brand/start-hero-bg.webp" alt="" width="1920" height="1080" loading="lazy"/></span>
        :<span className="start-step-icon"><Icon name={i===1?"sparkles":"mic"}/></span>}
       <div><strong>{title}</strong><p>{body}</p></div>
      </li>)}
    </ol>
   </section>

   <section className="start-section start-band-deep start-reveal start-snap">
    <div className="start-seen-grid">
     <div className="start-seen-visual">
      <figure className="start-seen-photo">
       <img src="/brand/start-seen-emma-cafe-v2.webp" alt="" width="1200" height="1088" loading="lazy"/>
      </figure>
      <figure className="start-polaroid-demo" onPointerDown={tiltPolaroid} onPointerMove={tiltPolaroid} onPointerLeave={resetTilt} onPointerUp={resetTilt}>
       <img src="/brand/start-hero-bg-mobile.webp" alt="" width="900" height="1130" loading="lazy"/>
       <figcaption lang="en">{copy.demoLine}</figcaption>
      </figure>
     </div>
     <div>
      <p className="start-eyebrow">{copy.eyebrows.seen}</p>
    <h2>{copy.seenTitle}</h2>
      <p className="start-section-sub">{copy.seenSub}</p>
      <div className="start-seen-card">
       <p className="start-seen-demo">{copy.seenDemoLabel}</p>
       <p className="start-seen-user" lang="en">{copy.seenUser}</p>
       <p className="start-seen-row"><Icon name="chat-heart"/><span>{copy.seenGood}</span></p>
       <p className="start-seen-row"><Icon name="bulb"/><span>{copy.seenFix}</span></p>
       <p className="start-seen-teacher">{copy.seenTeacher}</p>
      </div>
      <StartDemoCard line={copy.demoLine} caption={copy.demoCaption}/>
     </div>
    </div>
   </section>

   <section className="start-section start-try start-reveal start-snap" ref={tryRef}>
    <p className="start-eyebrow">{copy.eyebrows.try}</p>
    <h2>{copy.tryTitle}</h2>
    <p className="start-section-sub">{copy.trySub}</p>
    <div className="start-try-card">
     <FirstSentenceFlow key={flowKey} embedded presetScene={presetScene}
      onFirstAnswer={()=>trackUsageEvent("start_quiz_started")}
      onComplete={()=>trackUsageEvent("quiz_complete",funnelSourceDetail()||"start")}/>
    </div>
    <button type="button" className={"start-photo-card"+(shutter?" is-shutter":"")} onClick={startPhoto}
     onPointerDown={()=>{if(reducedMotion())return;setShutter(true);window.setTimeout(()=>setShutter(false),700)}}
     aria-label={copy.ctaPhoto}>
     <span className="start-photo-polaroid" aria-hidden="true">
      <span className="start-photo-frame"><Icon name="image"/><span className="start-photo-flash" aria-hidden="true"/></span>
      <span className="start-photo-caption">{copy.photoCaption}</span>
     </span>
     <span className="start-photo-cta"><Icon name="image"/>{copy.ctaPhoto}</span>
    </button>
   </section>

   <section className="start-section start-band-white start-reveal start-snap">
    <p className="start-eyebrow">{copy.eyebrows.faq}</p>
    <h2>{copy.faqTitle}</h2>
    <div className="start-faq">
     {copy.faq.map(([question,answer])=>
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
    </div>
   </section>

   <Suspense fallback={null}>
    <CrewInstallInline source="start" title={copy.installTitle} desc={copy.installDesc}/>
   </Suspense>

   <section className="start-end start-reveal">
    <h2>{copy.endTitle}</h2>
    <p>{copy.endSub}</p>
    <button type="button" className="start-cta-primary" onClick={()=>startQuiz(null)}>{copy.ctaQuiz}</button>
   </section>
  </main>
  <footer className="start-footer">
   <Link to="/">{copy.footerHome}</Link>
   <Link to="/privacy">{copy.footerPrivacy}</Link>
   <a href="mailto:cs@koolo.app">{copy.footerContact}</a>
  </footer>
  {sticky&&<div className="start-sticky">
   <button type="button" className="start-cta-primary" onClick={()=>startQuiz(null)}>{copy.ctaQuiz}</button>
  </div>}
  {captureMounted&&<Suspense fallback={null}>
   <PhotoNoteClass target={target} native={native} openRequest={captureRequest} motionEnabled={false}/>
  </Suspense>}
 </div>;
}
