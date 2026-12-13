import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {courtCases,type CourtLanguage} from "./crazyCourtEngine";
import {RoleScene} from "./RoleScene";
import {courtScene} from "./roleScenePlans";
import "./crewPlay.css";

export function CrazyCourtPage(){
 const {i18n}=useTranslation("home");
 const language:CourtLanguage=i18n.resolvedLanguage?.startsWith("zh")?"zh":"en";
 const zh=language==="zh";
 const L=(a:string,b:string)=>zh?a:b;
 const [caseId,setCaseId]=useState(courtCases[0].id);
 const court=courtCases.find(item=>item.id===caseId)||courtCases[0];
 useEffect(()=>{trackUsageEvent("game_open","crazy-court");document.body.classList.add("teacher-theme");return()=>document.body.classList.remove("teacher-theme")},[]);
 return <div className="crew-play-page role-scene-page">
  <header className="crew-play-game-header">
   <Link to="/games?mode=voice" className="crew-play-back"><Arrow direction="left"/> {L("AI 對話遊戲","AI conversation games")}</Link>
   <h1>{L("荒謬法庭","Crazy Court")}</h1>
   <p>{L("三位 AI 角色認真辯論荒謬案件，你可以閱讀或用文字插話。","Three AI roles debate ridiculous cases. Read or join by text.")}</p>
  </header>
  <RoleScene {...courtScene(court,language)} zh={zh} game="crazy-court" setup={<>
   <label>{L("選擇案件","Choose a case")}
    <select value={court.id} onChange={e=>setCaseId(e.target.value)}>
     {courtCases.map(item=><option value={item.id} key={item.id}>{item.title[language]}</option>)}
    </select>
   </label>
   <div className="role-scene-preview"><h2>{court.title[language]}</h2><p>{court.description[language]}</p></div>
   <details><summary>{L("查看案件線索","Case evidence")}</summary>
    {court.evidence.map(item=><div key={item.id}><strong>{item.icon} {item.title[language]}</strong><p>{item.detail[language]}</p></div>)}
   </details>
  </>}/>
 </div>;
}
