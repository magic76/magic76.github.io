import {Link} from "react-router-dom";
import {useEffect,useState} from "react";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {Icon} from "../components/Icon";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {ExploreArtwork} from "./ExploreArtwork";
import {SectionFrame} from "./SectionFrame";
import "./crewExplore.css";

const destinations=[
 {kind:"friends",to:"/chat",detail:"friend"},
 {kind:"games",to:"/adventure",detail:"play"},
 {kind:"fortune",to:"/fortune",detail:"fortune"}
] as const;

export function ExploreSectionPage(){
 const {t,i18n}=useTranslation("home");
 const zh=i18n.language.startsWith("zh");
 const [adminCanvas,setAdminCanvas]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void fetchAdminDisplayAccess().then(allowed=>{
   if(!controller.signal.aborted)setAdminCanvas(allowed);
  });
  return()=>controller.abort();
 },[]);
 return <SectionFrame section="explore">
  <header className="crew-section-heading">
   <span className="kicker">Koolo EXPLORE</span><h1>{t("sectionExplore.title")}</h1><p>{t("sectionExplore.intro")}</p>
  </header>
  <section className="crew-explore-grid" aria-label={t("sectionExplore.destinations")}>
   {destinations.map(({kind,to,detail})=><Link key={to} className="crew-explore-tile" to={to} onClick={()=>trackUsageEvent("explore_entry_click",detail)} data-kind={kind}>
    <div className="crew-explore-art"><ExploreArtwork kind={kind}/></div>
    <span className="crew-explore-text"><strong>{t("sectionExplore."+kind+".title")}</strong><small>{t("sectionExplore."+kind+".desc")}</small></span>
   </Link>)}
   {adminCanvas&&<Link className="crew-explore-tile crew-explore-canvas" data-kind="canvas" to="/friend/live?id=zoe&canvas=1&theater=1">
    <span className="crew-explore-canvas-icon" aria-hidden="true"><Icon name="image"/></span>
    <span className="crew-explore-text"><strong>{zh?"AI 互動劇場":"AI Live Theater"}</strong><small>{zh?"實驗功能 · 咖啡廳點餐，說話改變場景":"Experiment · Speak to change the cafe scene"}</small></span>
   </Link>}
  </section>
 </SectionFrame>;
}
export default ExploreSectionPage;
