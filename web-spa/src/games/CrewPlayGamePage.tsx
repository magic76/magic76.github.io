import {Arrow} from "../components/Arrow";
import {useEffect} from "react";
import {Link,Navigate,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {CrewBoardGames} from "./CrewBoardGames";
import {trackUsageEvent} from "../analytics/usage";
import "./crewPlay.css";

export function CrewPlayGamePage(){
 const {gameId}=useParams(),{t,i18n}=useTranslation("home");
 const english=!i18n.resolvedLanguage?.startsWith("zh");
 const valid=gameId==="connect4"||gameId==="reversi";
 useEffect(()=>{if(valid)trackUsageEvent("game_open",gameId)},[gameId,valid]);
 if(gameId!=="connect4"&&gameId!=="reversi")return <Navigate to="/games" replace/>;
 return <div className="crew-play-page">
  <header className="crew-play-game-header">
   <Link to="/games" className="crew-play-back"><Arrow direction="left"/> {t("playHub.allGames")}</Link>
   <h1>{t("playHub.games."+gameId+".title")}</h1>
   <p>{t("playHub.games."+gameId+".desc")}</p>
  </header>
  <div className="crew-play-frame"><CrewBoardGames key={gameId} kind={gameId} english={english} friendName={english?"Computer":"電腦"}/></div>
 </div>;
}
