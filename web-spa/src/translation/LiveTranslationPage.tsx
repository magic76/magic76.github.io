import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {FriendAvatar} from "../friends/FriendAvatar";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {defaultActorVoice} from "../live/voiceIdentity";
import {useLiveSession} from "../live/useLiveSession";
import {LiveControls} from "../live/LiveControls";
import {interpreterPrompt} from "./interpreterPolicy.mjs";
import "./liveTranslation.css";

const languages=TARGET_LANGUAGES;
type LanguageCode=typeof languages[number]["code"];
const languageName=(code:LanguageCode)=>languages.find(l=>l.code===code)?.spoken||"English";

export function LiveTranslationPage(){
 const {i18n}=useTranslation("voice");
 const zh=i18n.language==="zh-TW";
 const label=(traditional:string,english:string)=>zh?traditional:english;
 const [first,setFirst]=useState<LanguageCode>("zh"),[second,setSecond]=useState<LanguageCode>("ja");
 const [simultaneous,setSimultaneous]=useState(false),[target,setTarget]=useState<LanguageCode>("zh");
 const [friendId,setFriendId]=useState("zoe"),[faceToFace,setFaceToFace]=useState(false);
 const friend=CREW_FRIENDS.find(f=>f.id===friendId)||CREW_FRIENDS[0];
 const title=label("即時翻譯","Live translation");
 const live=useLiveSession({
  pageKey:"live-translation",title,system:interpreterPrompt(languageName(first),languageName(second)),
  translationTargetLanguage:simultaneous?(target==="zh"?"zh-Hant":target==="pt"?"pt-BR":target):undefined,
  openingPrompt:"",voice:defaultActorVoice("friend",friend),interpreterVoiceRoleId:friend.id,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,rememberPlaybackVolume:true
 });
 const active=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 const last=live.captionTurns[live.captionTurns.length-1];
 const source=live.input||last?.input||"",translation=live.output||last?.output||"";
 const sourcePanel=useRef<HTMLElement>(null),resultPanel=useRef<HTMLElement>(null);
 useEffect(()=>{if(simultaneous){for(const panel of [sourcePanel.current,resultPanel.current])if(panel)panel.scrollTop=panel.scrollHeight}},[simultaneous,source,translation]);
 useLayoutEffect(()=>{document.body.classList.add("teacher-theme","session-page","translation-session-page");return()=>{document.body.classList.remove("teacher-theme","session-page","translation-session-page")}},[]);
 return <div className="live-translation-page">
  <header className="translation-header"><Link to="/explore" aria-label={label("返回探索","Back to Explore")}><Arrow direction="left"/></Link><h1>{title}</h1></header>
  <main className="translation-main">
   <fieldset className="translation-settings" disabled={active}>
    <legend>{label("翻譯語言","Translation languages")}</legend>
    <div className="translation-mode-select" role="group" aria-label={label("翻譯模式","Translation mode")}>
     <button type="button" aria-pressed={!simultaneous} onClick={()=>setSimultaneous(false)}>{label("雙向對話","Conversation")}</button>
     <button type="button" aria-pressed={simultaneous} onClick={()=>setSimultaneous(true)}>{label("同步口譯","Simultaneous")}</button>
    </div>
    {simultaneous?<div className="translation-languages"><span>{label("自動辨識","Auto detect")}</span><span aria-hidden="true">→</span>
     <select aria-label={label("翻譯目標語言","Target language")} value={target} onChange={e=>setTarget(e.target.value as LanguageCode)}>
      {languages.map(l=><option key={l.code} value={l.code}>{zh?l.value:l.spoken}</option>)}
     </select></div>:<div className="translation-languages">
     <select aria-label={label("第一種語言","First language")} value={first} onChange={e=>setFirst(e.target.value as LanguageCode)}>
      {languages.map(l=><option key={l.code} value={l.code} disabled={l.code===second}>{zh?l.value:l.spoken}</option>)}
     </select><span aria-hidden="true">↔</span>
     <select aria-label={label("第二種語言","Second language")} value={second} onChange={e=>setSecond(e.target.value as LanguageCode)}>
      {languages.map(l=><option key={l.code} value={l.code} disabled={l.code===first}>{zh?l.value:l.spoken}</option>)}
     </select>
    </div>}
    <label className="translation-voice"><FriendAvatar friend={friend} decorative/><span>{label("朋友音色","Friend voice")}</span>
     <select value={friendId} onChange={e=>setFriendId(e.target.value)}>
      {CREW_FRIENDS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
     </select></label>
   </fieldset>
   <div className="translation-mode"><p>{simultaneous?label("邊聽邊翻，建議使用耳機避免回音。","Continuous translation. Headphones recommended."):label("雙方直接說話，自動翻譯成另一種語言。","Either person can speak; the interpreter translates into the other language.")}</p>
    {!simultaneous&&<button type="button" aria-pressed={faceToFace} onClick={()=>setFaceToFace(v=>!v)}>{label("面對面","Face to face")}</button>}
   </div>
   <section className={"translation-panels"+(simultaneous?" is-streaming":faceToFace?" is-face-to-face":"")} aria-label={title}>
    <article ref={resultPanel} className="translation-panel translation-result"><small>{label("譯文","Translation")}</small><p dir="auto">{translation||label("譯文將出現在這裡","Translation appears here")}</p></article>
    <article ref={sourcePanel} className="translation-panel"><small>{label("原文","Original")}</small><p dir="auto">{source||label("開始說話","Start speaking")}</p></article>
   </section>
   <div className="translation-controls"><LiveControls live={live} compact={simultaneous} interruptLabel={label("停止播放","Stop playback")}/></div>
   <p className="translation-privacy">{label("使用自備 Gemini Key。對話僅保留於本頁，離開後清除。","Uses your own Gemini key. This page keeps the transcript only until you leave.")}</p>
   {live.captionTurns.length>0&&<section className="translation-history"><h2>{label("本次翻譯紀錄","This session")}</h2>
    {live.captionTurns.map((turn,index)=><article key={index}><p dir="auto">{turn.input}</p><p dir="auto">{turn.output}</p></article>)}
   </section>}
  </main>
 </div>;
}
