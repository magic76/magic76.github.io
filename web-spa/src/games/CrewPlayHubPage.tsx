import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {gameCatalogMode,gameRequiresAI} from "../pages/crewNavigation";
import {useTranslation} from "react-i18next";
import "./crewPlay.css";

export const crewGames=[
 {id:"friend-gomoku",icon:"●"},
 {id:"connect4",icon:"◉"},
 {id:"reversi",icon:"◐"},
 {id:"1a2b",icon:"1A2B"}
] as const;

type HubFilter="all"|"no-key"|"ai";
const recentGameKey="crew_play_recent_game_v1";
const extraGames=["nonsense","crazy-court"];
const knownGames=new Set<string>([...crewGames.map(game=>game.id),...extraGames]);

export function CrewPlayHubPage(){
 const {t}=useTranslation("home");
 const mode=gameCatalogMode(useLocation().search);
 const [filter,setFilter]=useState<HubFilter>("all");
 const [recentId,setRecentId]=useState("");
 useEffect(()=>{
  try{
   const saved=window.localStorage.getItem(recentGameKey);
   if(saved&&knownGames.has(saved))setRecentId(saved);
  }catch{/* Browsing stays available in private mode. */}
 },[]);
 const gameHref=(id:string)=>"/games/"+id;
 const remember=(id:string)=>{
  setRecentId(id);
  try{window.localStorage.setItem(recentGameKey,id)}catch{/* Optional convenience. */}
 };
 const matchesCategory=(id:string)=>{
  const required=gameRequiresAI(id);
  if(mode)return required===(mode==="voice");
  return filter==="all"||required===(filter==="ai");
 };
 const titleFor=(id:string)=>t("playHub.games."+id+".title");
 const descFor=(id:string)=>t("playHub.games."+id+".desc");
 const titles:Record<string,string>={};
 for(const id of knownGames)titles[id]=titleFor(id);
 return <div className="crew-play-page">
  <header className="crew-play-hero">
   <Link to={mode==="voice"?"/learn":mode==="friend"?"/chat":"/"} className="crew-play-back"><Arrow direction="left"/> {mode==="voice"?(t("playHub.discovery.backLearn")):mode==="friend"?(t("playHub.discovery.backFriends")):t("playHub.back")}</Link>
   <span className="crew-play-eyebrow">{t("playHub.eyebrow")}</span>
   <h1>{mode==="voice"?(t("playHub.discovery.speaking")):mode==="friend"?(t("playHub.discovery.friends")):t("playHub.heading")}</h1>
   <p>{mode==="voice"?(t("playHub.discovery.voiceIntro")):mode==="friend"?(t("playHub.discovery.friendsIntro")):t("playHub.intro")}</p>
  </header>
  <div className="crew-play-discovery" aria-label={t("playHub.discovery.find")}>
   {recentId&&matchesCategory(recentId)?<Link className="crew-play-resume" to={gameHref(recentId)} onClick={()=>remember(recentId)}>
    <Arrow direction="right"/><span><small>{t("playHub.discovery.resume")}</small><strong>{titles[recentId]}</strong></span>
   </Link>:null}
   {!mode&&<div className="crew-play-filters" role="group" aria-label={t("playHub.discovery.categories")}>
    {([{id:"all",label:"all"},{id:"ai",label:"speaking"},{id:"no-key",label:"independent"}] as const).map(item=>
     <button key={item.id} type="button" className={"crew-play-filter"+(filter===item.id?" is-active":"")}
      aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)}>{t("playHub.discovery."+item.label)}</button>)}
   </div>}
  </div>
  <div className="crew-play-catalog">
   <h2 className="crew-play-category-heading" hidden={!extraGames.some(id=>matchesCategory(id))}>{t("playHub.discovery.speaking")}</h2>
   <Link className="crew-play-game-card nonsense-hub-card" to="/games/nonsense" hidden={!matchesCategory("nonsense")} onClick={()=>remember("nonsense")}>
    <div className="crew-play-game-art" data-game="nonsense" aria-hidden="true"/>
    <div className="crew-play-game-info"><strong>{titleFor("nonsense")}</strong><small>{descFor("nonsense")}</small><span className="crew-play-game-voice-tag">{t("playHub.discovery.liveTag")}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>
   <Link className="crew-play-game-card court-hub-card" to="/games/crazy-court" hidden={!matchesCategory("crazy-court")} onClick={()=>remember("crazy-court")}>
    <div className="crew-play-game-art" data-game="crazy-court" aria-hidden="true"/>
    <div className="crew-play-game-info"><strong>{titleFor("crazy-court")}</strong><small>{descFor("crazy-court")}</small><span className="crew-play-game-voice-tag">{t("playHub.discovery.liveTag")}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>
   <h2 className="crew-play-category-heading" hidden={!crewGames.some(game=>matchesCategory(game.id))}>{t("playHub.discovery.independent")}</h2>
   {crewGames.map(game=><Link className="crew-play-game-card" hidden={!matchesCategory(game.id)} onClick={()=>remember(game.id)} to={"/games/"+game.id} key={game.id}>
    <div className="crew-play-game-art" data-game={game.id} aria-hidden="true"/>
    <div className="crew-play-game-info"><strong>{titleFor(game.id)}</strong><small>{descFor(game.id)}</small><span className="crew-play-game-voice-tag">{game.id==="1a2b"?t("playHub.discovery.dailyTag"):t("playHub.offlineOptional")}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>)}
  </div>
 </div>;
}
