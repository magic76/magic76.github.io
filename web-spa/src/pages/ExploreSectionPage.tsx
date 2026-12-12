import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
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
 const {t}=useTranslation("home");
 return <SectionFrame section="explore">
  <header className="crew-section-heading">
   <span className="kicker">Koolo EXPLORE</span><h1>{t("sectionExplore.title")}</h1><p>{t("sectionExplore.intro")}</p>
  </header>
  <section className="crew-explore-grid" aria-label={t("sectionExplore.destinations")}>
   {destinations.map(({kind,to,detail})=><Link key={to} className="crew-explore-tile" to={to} onClick={()=>trackUsageEvent("explore_entry_click",detail)} data-kind={kind}>
    <div className="crew-explore-art">{kind==="friends"?<span className="crew-explore-friend-icon" aria-hidden="true"><Icon name="chat-heart"/></span>:<ExploreArtwork kind={kind}/>}</div>
    <span className="crew-explore-text"><strong>{t("sectionExplore."+kind+".title")}</strong><small>{t("sectionExplore."+kind+".desc")}</small></span>
   </Link>)}
  </section>
 </SectionFrame>;
}
export default ExploreSectionPage;
