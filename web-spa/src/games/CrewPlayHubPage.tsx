import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {gameCatalogMode,gameRequiresVoice} from "../pages/crewNavigation";
import {useTranslation} from "react-i18next";
import "./crewPlay.css";
import {Icon,type IconName} from "../components/Icon";
const gameIcons:Record<string,IconName>={"friend-gomoku":"disc",connect4:"grid","twenty-questions":"chat",reversi:"disc",mystery:"sparkles","1a2b":"number","number-bomb":"bomb",memory:"cards",taboo:"messages-square"};

export const crewGames=[
 {id:"friend-gomoku",icon:"●"},
 {id:"connect4",icon:"◉"},
 {id:"twenty-questions",icon:"?"},
 {id:"reversi",icon:"◐"},
 {id:"mystery",icon:"✦"},
 {id:"1a2b",icon:"1A2B"},
 {id:"number-bomb",icon:"💣"},
 {id:"memory",icon:"🃏"},
 {id:"taboo",icon:"Aa"}
] as const;

type HubFilter="all"|"no-key"|"ai";
const recentGameKey="crew_play_recent_game_v1";
const extraGames=["nonsense","crazy-court"];
const knownGames=new Set<string>([...crewGames.map(game=>game.id),...extraGames]);

export function CrewPlayHubPage(){
 const {t,i18n}=useTranslation("home");
 const zh=i18n.resolvedLanguage?.startsWith("zh");
 const mode=gameCatalogMode(useLocation().search);
 const [filter,setFilter]=useState<HubFilter>("all");
 const [search,setSearch]=useState("");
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
  const required=gameRequiresVoice(id);
  if(mode)return required===(mode==="voice");
  return filter==="all"||required===(filter==="ai");
 };
 const visible=(id:string,title:string,description:string)=>{
  if(!matchesCategory(id))return false;
  const term=search.trim().toLocaleLowerCase();
  return !term||(title+" "+description+" "+id).toLocaleLowerCase().includes(term);
 };
 const extraLabels={
  nonsense:zh?["荒謬新聞直播","AI 主播與現場記者即興播報，可旁聽或插話。"]:["Absurd News Live","Improvised AI news scenes."],
  "crazy-court":zh?["荒謬法庭","AI 法官與雙方律師即興辯論。"]:["Crazy Court","Three AI roles debate silly cases."],
 } as Record<string,string[]>;
 const titleFor=(id:string)=>id==="number-bomb"?(zh?"終極密碼":"Number Bomb"):id==="memory"?(zh?"翻牌記憶":"Memory Match"):t("playHub.games."+id+".title");
 const descFor=(id:string)=>id==="number-bomb"?(zh?"你來猜數字，AI 朋友當主持人公布提示。":"Guess a secret number while your Koolo friend hosts."):
  id==="memory"?(zh?"翻牌找相同圖案，挑戰朋友的記憶力。":"Match pairs and outscore your Koolo friend."):t("playHub.games."+id+".desc");
 const titles:Record<string,string>={};
 for(const game of crewGames)titles[game.id]=titleFor(game.id);
 for(const id of extraGames)titles[id]=extraLabels[id][0];
 const shownCount=[...crewGames.map(game=>({
  id:game.id,title:titles[game.id],desc:descFor(game.id)
 })),...extraGames.map(id=>({id,title:extraLabels[id][0],desc:extraLabels[id][1]}))]
  .filter(game=>visible(game.id,game.title,game.desc)).length;
 return <div className="crew-play-page">
  <header className="crew-play-hero">
   <Link to={mode==="voice"?"/learn":mode==="friend"?"/chat":"/"} className="crew-play-back"><Arrow direction="left"/> {mode==="voice"?(zh?"返回學習":"Back to learning"):mode==="friend"?(zh?"返回朋友":"Back to friends"):t("playHub.back")}</Link>
   <span className="crew-play-eyebrow">{t("playHub.eyebrow")}</span>
   <h1>{mode==="voice"?(zh?"趣味口說":"Speaking games"):mode==="friend"?(zh?"和朋友一起玩":"Play with friends"):t("playHub.heading")}</h1>
   <p>{mode==="voice"?(zh?"透過 AI 語音互動練習表達。":"Practice speaking through live AI interaction."):mode==="friend"?(zh?"不用開啟語音也能玩；想聊天時再開啟語音陪玩。":"Play without voice, or start an optional voice chat."):t("playHub.intro")}</p>
  </header>
  <div className="crew-play-discovery" aria-label={zh?"選擇遊戲":"Find a game"}>
   {recentId&&matchesCategory(recentId)?<Link className="crew-play-resume" to={gameHref(recentId)} onClick={()=>remember(recentId)}>
    <Arrow direction="right"/><span><small>{zh?"再玩上次的遊戲":"Play last game again"}</small><strong>{titles[recentId]}</strong></span>
   </Link>:null}
   {!mode&&<div className="crew-play-filters" role="group" aria-label={zh?"遊戲分類":"Game categories"}>
    {([{id:"all",zh:"全部",en:"All"},{id:"no-key",zh:"可獨立遊玩",en:"Play without voice"},{id:"ai",zh:"趣味口說",en:"Speaking games"}] as const).map(item=>
     <button key={item.id} type="button" className={"crew-play-filter"+(filter===item.id?" is-active":"")}
      aria-pressed={filter===item.id} onClick={()=>setFilter(item.id)}>{zh?item.zh:item.en}</button>)}
   </div>}
   <div className="crew-play-search-row">
    <label className="crew-play-search">
     <span className="sr-only">{zh?"搜尋遊戲":"Search games"}</span>
     <span aria-hidden="true">⌕</span>
     <input type="search" value={search} onChange={event=>setSearch(event.target.value)}
      placeholder={zh?"搜尋遊戲名稱或玩法":"Search games or activities"} />
    </label>
    <span className="crew-play-result-count" role="status" aria-live="polite">{zh?`找到 ${shownCount} 款遊戲`:`${shownCount} games`}</span>
   </div>
  </div>
  <div className="crew-play-catalog">
   {crewGames.map((game,index)=><Link className="crew-play-game-card" hidden={!visible(game.id,titleFor(game.id),descFor(game.id))} onClick={()=>remember(game.id)} to={"/games/"+game.id} key={game.id}>
    <div className={`crew-play-game-art game-${index}`} aria-hidden="true"><Icon name={gameIcons[game.id]}/></div>
    <div className="crew-play-game-info"><strong>{titleFor(game.id)}</strong><small>{descFor(game.id)}</small><span className="crew-play-game-voice-tag">{gameRequiresVoice(game.id)?t("playHub.voiceRequired"):game.id==="taboo"?(zh?"打字練習 · 可開 AI 猜詞":"Typing practice · Optional AI guessing"):game.id==="1a2b"?(zh?"免費遊玩 · 每日同題":"Free · Daily challenge"):game.id==="number-bomb"||game.id==="memory"?(zh?"免費玩 · 語音陪玩可選":"Free play · Optional voice"):t("playHub.offlineOptional")}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>)}
   <Link className="crew-play-game-card nonsense-hub-card" to="/games/nonsense" hidden={!visible("nonsense",extraLabels.nonsense[0],extraLabels.nonsense[1])} onClick={()=>remember("nonsense")}>
    <div className="crew-play-game-art nonsense-hub-art" aria-hidden="true"><Icon name="mic"/></div>
    <div className="crew-play-game-info"><strong>{zh?"荒謬新聞直播":"Absurd News Live"}</strong><small>{zh?"AI 主播與現場記者即興播報，可旁聽或插話。":"150 fictional premises, two AI voices, listen or join in."}</small><span className="crew-play-game-voice-tag">{zh?"Live 語音 · 文字或語音插話":"Live voice · Text or voice input"}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>
   <Link className="crew-play-game-card court-hub-card" to="/games/crazy-court" hidden={!visible("crazy-court",extraLabels["crazy-court"][0],extraLabels["crazy-court"][1])} onClick={()=>remember("crazy-court")}>
    <div className="crew-play-game-art court-hub-art" aria-hidden="true"><Icon name="chart"/></div>
    <div className="crew-play-game-info"><strong>{zh?"荒謬法庭":"Crazy Court"}</strong><small>{zh?"選擇立場、提出證據，AI 法官與雙方律師即興辯論。":"Three AI roles in a fictional trial. Listen or jump in."}</small><span className="crew-play-game-voice-tag">{zh?"Live 語音 · 文字或語音插話":"Live voice · Text or voice input"}</span></div>
    <Arrow direction="right" className="crew-play-open"/>
   </Link>
  </div>
  {shownCount===0?<div className="crew-play-empty" role="status">
   <strong>{zh?"沒有找到符合的遊戲":"No games found"}</strong>
   <p>{zh?"換個關鍵字，或查看全部遊戲。":"Try another keyword or show all games."}</p>
   <button type="button" onClick={()=>{setFilter("all");setSearch("")}}>{mode?(zh?"清除搜尋":"Clear search"):(zh?"顯示全部遊戲":"Show all games")}</button>
  </div>:null}
 </div>;
}
