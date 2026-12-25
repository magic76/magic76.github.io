import {Link,useSearchParams} from "react-router-dom";
import {lazy} from "react";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {ExploreArtwork} from "./ExploreArtwork";
import {SectionFrame} from "./SectionFrame";
import exploreMirrorArt from "../../../assets/koolo-artwork/explore-mirror.webp";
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
    <div className="crew-explore-art"><div className="crew-explore-illustration crew-explore-photo" aria-hidden="true"><img src={exploreMirrorArt} alt="" width={960} height={540} loading="lazy" decoding="async" draggable="false"/></div></div>
    <span className="crew-explore-text"><strong>{zh?"自我之鏡":"Inner Mirror"}</strong><small>{zh?"從八字出發，讓 AI 主動陪你探索自己":"AI-guided self reflection inspired by your BaZi chart"}</small></span>
   </Link>
  </section>
 </SectionFrame>;
}
export default ExploreSectionPage;
