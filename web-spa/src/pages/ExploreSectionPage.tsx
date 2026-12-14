import {Link,useSearchParams} from "react-router-dom";
import {mirrorDailyTopic} from "../souls/timeMirror.mjs";
import {lazy,useEffect,useState} from "react";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {ExploreArtwork} from "./ExploreArtwork";
import {SectionFrame} from "./SectionFrame";
import "./crewExplore.css";

const TimeMirrorPage=lazy(()=>import("../souls/TimeMirrorPage"));
const destinations=[
 {kind:"friends",to:"/chat",detail:"friend"},
 {kind:"games",to:"/adventure",detail:"play"},
 {kind:"fortune",to:"/fortune",detail:"fortune"}
] as const;

export function ExploreSectionPage(){
 const {t,i18n}=useTranslation("home");
 const zh=i18n.language.startsWith("zh");
 const [params]=useSearchParams();
 const [adminCanvas,setAdminCanvas]=useState(false);
 const [dailyMirror,setDailyMirror]=useState<ReturnType<typeof mirrorDailyTopic>|null>(null);
 useEffect(()=>{
  const refresh=()=>setDailyMirror(mirrorDailyTopic());
  refresh();const timer=window.setInterval(refresh,60_000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  void fetchAdminDisplayAccess().then(allowed=>{
   if(!controller.signal.aborted)setAdminCanvas(allowed);
  });
  return()=>controller.abort();
 },[]);
 if(params.get("mirror")==="1")return <SectionFrame section="explore"><TimeMirrorPage/></SectionFrame>;
 return <SectionFrame section="explore">
  <header className="crew-section-heading">
   <span className="kicker">Koolo EXPLORE</span><h1>{t("sectionExplore.title")}</h1><p>{t("sectionExplore.intro")}</p>
  </header>
  <section className="crew-explore-grid" aria-label={t("sectionExplore.destinations")}>
   {destinations.map(({kind,to,detail})=><Link key={to} className="crew-explore-tile" to={to} onClick={()=>trackUsageEvent("explore_entry_click",detail)} data-kind={kind}>
    <div className="crew-explore-art"><ExploreArtwork kind={kind}/></div>
    <span className="crew-explore-text"><strong>{t("sectionExplore."+kind+".title")}</strong><small>{t("sectionExplore."+kind+".desc")}</small></span>
   </Link>)}
   <Link className="crew-explore-tile crew-explore-mirror" data-kind="mirror" to="/explore?mirror=1">
    <div className="crew-explore-art"><div className="crew-explore-illustration crew-explore-photo" aria-hidden="true"><img src="/assets/koolo-artwork/explore-mirror.webp" alt="" width={960} height={540} loading="lazy" decoding="async" draggable="false"/></div></div>
    <span className="crew-explore-text"><strong>{zh?"自我之鏡":"Inner Mirror"}</strong><small>{zh?"從八字出發，讓 AI 主動陪你探索自己":"AI-guided self reflection inspired by your BaZi chart"}</small></span>
   </Link>
   {adminCanvas&&<Link className="crew-explore-tile crew-explore-canvas" data-kind="canvas" to="/friend/live?id=zoe&canvas=1&theater=1">
    <div className="crew-explore-art"><div className="crew-explore-illustration crew-explore-photo" aria-hidden="true"><img src="/assets/koolo-artwork/explore-theater.webp" alt="" width={960} height={540} loading="lazy" decoding="async" draggable="false"/></div></div>
    <span className="crew-explore-text"><strong>{zh?"AI 互動劇場":"AI Live Theater"}</strong><small>{zh?"實驗功能 · 咖啡廳點餐，說話改變場景":"Experiment · Speak to change the cafe scene"}</small></span>
   </Link>}
   {dailyMirror&&<Link className="crew-explore-tile crew-explore-daily" data-kind="mirror" to="/explore?mirror=1&topic=daily"><img className="crew-explore-daily-art" src="/assets/koolo-artwork/mirror-daily.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><span className="crew-explore-text"><small>{zh?"每日一問 · 自我之鏡":"Daily reflection · Inner Mirror"}</small><strong>{zh?dailyMirror.zh:dailyMirror.en}</strong></span></Link>}
  </section>
 </SectionFrame>;
}
export default ExploreSectionPage;
