import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {trackUsageEvent} from "../analytics/usage";
import {nonsenseCategories,pickNonsenseTopic,nextNonsenseTopic,customNonsenseTopic,type NonsenseTopic} from "./nonsenseTopics";
import {RoleScene} from "./RoleScene";
import {newsScene} from "./roleScenePlans";
import "./crewPlay.css";

export function NonsenseLiveNewsPage(){
 const {i18n}=useTranslation("home");
 const zh=Boolean(i18n.resolvedLanguage?.startsWith("zh"));
 const language=zh?"zh":"en";
 const L=(a:string,b:string)=>zh?a:b;
 const [category,setCategory]=useState("all");
 const [customTopic,setCustomTopic]=useState("");
 const [topic,setTopic]=useState<NonsenseTopic>(()=>pickNonsenseTopic("all"));
 const liveTopic=category==="custom"?customNonsenseTopic(customTopic):topic;
 const validCustom=category!=="custom"||liveTopic[language].length>=6;
 useEffect(()=>{trackUsageEvent("game_open","nonsense");},[]);
 const chooseCategory=(next:string)=>{
  setCategory(next);
  if(next!=="custom")setTopic(pickNonsenseTopic(next,topic.id));
 };
 const nextBroadcast=()=>{
  const next=nextNonsenseTopic(liveTopic,category);
  setCategory(next.category);setTopic(next.topic);
  return newsScene(next.topic,language);
 };
 return <div className="crew-play-page role-scene-page">
  <header className="crew-play-game-header">
   <Link to="/games?mode=voice" className="crew-play-back"><Arrow direction="left"/> {L("AI 對話遊戲","AI conversation games")}</Link>
   <h1>{L("荒謬新聞直播","Absurd News Live")}</h1>
   <p>{L("AI 主播與現場記者即興播報荒謬事件，你可以旁聽或插話。","An AI anchor and reporter improvise absurd stories. Listen or join in.")}</p>
  </header>
  <RoleScene {...newsScene(liveTopic,language)} zh={zh} game="nonsense" startDisabled={!validCustom} nextScene={nextBroadcast} setup={<>
   <label>{L("新聞分類","News category")}
    <select value={category} onChange={e=>chooseCategory(e.target.value)}>
     <option value="all">{L("全部 150 題","All 150 topics")}</option>
     {nonsenseCategories.map(c=><option key={c.id} value={c.id}>{c[language]}</option>)}
     <option value="custom">{L("自訂新聞題目","Custom headline")}</option>
    </select>
   </label>
   {category==="custom"?<label>{L("你的虛構新聞題目","Your fictional headline")}
    <textarea value={customTopic} maxLength={140} rows={3} onChange={e=>setCustomTopic(e.target.value)} placeholder={L("例如：全台灣的電梯宣布罷工，要求週休三日","For example: Every elevator is on strike demanding three-day weekends")}/>
    <small>{L("至少 6 字元，最多 140 字元。","6–140 characters.")}</small>
   </label>:<>
    <div className="role-scene-preview"><small>{L("虛構頭條","FICTIONAL HEADLINE")}</small><h2>{topic[language]}</h2></div>
    <div className="role-scene-setup-actions"><button type="button" onClick={()=>setTopic(pickNonsenseTopic(category,topic.id))}>{L("換一則新聞","Shuffle premise")}</button></div>
   </>}
  </>}/>
 </div>;
}
