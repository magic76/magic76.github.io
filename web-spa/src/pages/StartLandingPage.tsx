import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Link,useLocation,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {loadUiNamespace} from "../i18n";
import {trackUsageEvent} from "../analytics/usage";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {FirstSentenceFlow} from "./FirstSentencePage";
import {sceneIndexFor,startCopy} from "./startLandingData";
import seo from "./publicHubSeo.json";
import zoe from "../../../assets/friends/crew_friend_zoe.webp";
import "./startLanding.css";

// The real photo-note class flow (camera, note, save, call) loads only when a
// visitor actually taps the photo CTA; the landing itself stays light.
const PhotoNoteClass=lazy(()=>Promise.all([import("./PhotoNoteClass"),loadUiNamespace("photoNoteClass")])
 .then(([m])=>({default:m.PhotoNoteClass})));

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
 const heroRef=useRef<HTMLElement>(null);
 const tryRef=useRef<HTMLElement>(null);
 const tryVisible=useRef(false);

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
  const tryObserver=trySection?new IntersectionObserver(([entry])=>{
   tryVisible.current=entry.isIntersecting;
   update();
  },{rootMargin:"-40% 0px -40% 0px"}):null;
  if(trySection&&tryObserver)tryObserver.observe(trySection);
  return()=>{heroObserver.disconnect();tryObserver?.disconnect()};
 },[]);

 const scrollToTry=()=>{
  tryRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 };
 const startQuiz=(scene:number|null)=>{
  trackUsageEvent("start_cta_click","quiz");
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
   <section className="start-hero" ref={heroRef}>
    <div className="start-hero-copy">
     <p className="start-kicker">{copy.kicker}</p>
     <h1>{copy.heroTitle}</h1>
     <p className="start-hero-sub">{copy.heroSub}</p>
     <div className="start-hero-ctas">
      <button type="button" className="start-cta-primary" onClick={()=>startQuiz(null)}>{copy.ctaQuiz}</button>
      <button type="button" className="start-cta-secondary" onClick={startPhoto}><Icon name="image"/>{copy.ctaPhoto}</button>
     </div>
     <p className="start-hero-note">{copy.heroNote}</p>
    </div>
    <div className="start-hero-visual" aria-hidden="true">
     <figure className="start-zoe-card">
      <img src={zoe} alt="" width="640" height="800"/>
      <figcaption><strong>{copy.zoeName}</strong><span>{copy.zoeLine}</span></figcaption>
     </figure>
     <figure className="start-polaroid">
      <div className="start-polaroid-scene"><i/><i/><i/></div>
      <figcaption>
       <span className="start-polaroid-note">{copy.polaroidNote}</span>
       <strong lang="en">{copy.polaroidLine}</strong>
       <small>{copy.polaroidGloss}</small>
      </figcaption>
     </figure>
    </div>
   </section>

   <section className="start-section">
    <h2>{copy.awkwardTitle}</h2>
    <p className="start-section-sub">{copy.awkwardSub}</p>
    <div className="start-awkward-grid">
     {copy.awkward.map(([title,hint],i)=>
      <button type="button" key={title} className="start-awkward-card" onClick={()=>startQuiz(awkwardScenes[i])}>
       <strong>{title}</strong><small>{hint}</small>
      </button>)}
    </div>
   </section>

   <section className="start-section">
    <h2>{copy.stepsTitle}</h2>
    <ol className="start-steps">
     {copy.steps.map(([title,body],i)=>
      <li key={title}>
       <span className="start-step-icon"><Icon name={i===0?"image":i===1?"sparkles":"mic"}/></span>
       <div><strong>{title}</strong><p>{body}</p></div>
      </li>)}
    </ol>
   </section>

   <section className="start-section">
    <h2>{copy.seenTitle}</h2>
    <p className="start-section-sub">{copy.seenSub}</p>
    <div className="start-seen-card">
     <p className="start-seen-user" lang="en">{copy.seenUser}</p>
     <p className="start-seen-row"><Icon name="chat-heart"/><span>{copy.seenGood}</span></p>
     <p className="start-seen-row"><Icon name="bulb"/><span>{copy.seenFix}</span></p>
     <p className="start-seen-teacher">{copy.seenTeacher}</p>
    </div>
   </section>

   <section className="start-section start-try" ref={tryRef}>
    <h2>{copy.tryTitle}</h2>
    <p className="start-section-sub">{copy.trySub}</p>
    <div className="start-try-card">
     <FirstSentenceFlow key={flowKey} embedded presetScene={presetScene}
      onFirstAnswer={()=>trackUsageEvent("start_quiz_started")}/>
    </div>
    <button type="button" className="start-cta-secondary start-try-photo" onClick={startPhoto}>
     <Icon name="image"/>{copy.ctaPhoto}
    </button>
   </section>

   <section className="start-section">
    <h2>{copy.faqTitle}</h2>
    <div className="start-faq">
     {copy.faq.map(([question,answer])=>
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
    </div>
   </section>

   <section className="start-end">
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
