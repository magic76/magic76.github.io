import {Arrow} from "../components/Arrow";
import {useEffect,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./crewPlay.css";
import "./miniGames.css";
export function MiniShell({children}:{children:ReactNode}){
 const {t}=useTranslation("home");
 useEffect(()=>{document.body.classList.add("teacher-theme");return()=>document.body.classList.remove("teacher-theme")},[]);
 return <div className="crew-play-page crew-mini-page">
  <header className="crew-play-game-header crew-play-game-header--compact">
   <Link to="/games" className="crew-play-back"><Arrow direction="left"/> {t("playHub.allGames")}</Link>
   <h1>{t("playHub.games.1a2b.title")}</h1>
   <p>{t("playHub.games.1a2b.desc")}</p>
  </header>
  <div className="crew-play-frame">{children}</div>
 </div>;
}
