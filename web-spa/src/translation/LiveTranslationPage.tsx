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
import {ensureCore} from "../lib/runtime";
import {spokenInterpreterPrompt,rollingTranslationSystem} from "./interpreterPolicy.mjs";
import {createRollingTranslation,type RollingTranslation,type RollingSnapshot} from "./rollingTranslation.mjs";
import "./liveTranslation.css";

const languages=TARGET_LANGUAGES;
type LanguageCode=typeof languages[number]["code"];
const languageName=(code:LanguageCode)=>code==="zh"?"Traditional Chinese":languages.find(l=>l.code===code)?.spoken||"English";
const emptyRolling:RollingSnapshot={source:"",translation:"",pending:false,failed:false};

export function LiveTranslationPage(){
 const {i18n}=useTranslation("voice");
 const zh=i18n.language==="zh-TW";
 const label=(traditional:string,english:string)=>zh?traditional:english;
 const [mode,setMode]=useState<"listen"|"speak">("listen");
 const [listenTarget,setListenTarget]=useState<LanguageCode>("zh"),[speakTarget,setSpeakTarget]=useState<LanguageCode>("en");
 const [friendId,setFriendId]=useState("zoe");
 const [rolling,setRolling]=useState<RollingSnapshot>(emptyRolling);
 const [displayedSession,setDisplayedSession]=useState("");
 const rollingRef=useRef<RollingTranslation|null>(null);
 const listening=mode==="listen",target=listening?listenTarget:speakTarget;
 const selection=mode+":"+target;
 const friend=CREW_FRIENDS.find(f=>f.id===friendId)||CREW_FRIENDS[0];
 const title=label("即時翻譯","Live translation");
 const reset=()=>{rollingRef.current?.dispose();rollingRef.current=null;setRolling(emptyRolling);setDisplayedSession("")};
 const live=useLiveSession({
  pageKey:"live-translation",title,system:spokenInterpreterPrompt(languageName(target)),
  translationTargetLanguage:listening?(target==="zh"?"zh-Hant":target==="pt"?"pt-BR":target):undefined,
  translationCaptionsOnly:listening,
  openingPrompt:"",voice:listening?"Kore":defaultActorVoice("friend",friend),interpreterVoiceRoleId:listening?undefined:friend.id,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,rememberPlaybackVolume:true,
  onSessionStart:()=>{
   reset();setDisplayedSession(selection);
   if(!listening)return;
   const system=rollingTranslationSystem(languageName(target));
   rollingRef.current=createRollingTranslation({
    translate:async(source,context)=>{
     await ensureCore();
     if(!window.CrewAI)throw Error("Translation unavailable");
     return window.CrewAI.call(JSON.stringify({source,context}),{
      system,preferLive:false,strictModels:true,models:["gemini-3.6-flash","gemini-3.5-flash"],
      temperature:0.1,timeoutMs:3000,textBudgetMs:5000,maxOutputTokens:1800,requireComplete:true
     });
    },publish:setRolling
   });
  },
  onLearnerTranscript:listening?text=>rollingRef.current?.update(text):undefined,
  onConfirmedTranscript:listening?turn=>rollingRef.current?.confirm(turn.input||""):undefined
 });
 const active=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 const show=displayedSession===selection;
 const source=show?(listening?rolling.source:live.input):"",translation=show?(listening?rolling.translation:live.output):"";
 const sourcePanel=useRef<HTMLElement>(null),resultPanel=useRef<HTMLElement>(null);
 useEffect(()=>{if(listening){for(const panel of [sourcePanel.current,resultPanel.current])if(panel)panel.scrollTop=panel.scrollHeight}},[listening,source,translation]);
 useEffect(()=>()=>rollingRef.current?.dispose(),[]);
 useLayoutEffect(()=>{document.body.classList.add("teacher-theme","session-page","translation-session-page");return()=>{document.body.classList.remove("teacher-theme","session-page","translation-session-page")}},[]);
 return <div className="live-translation-page">
  <header className="translation-header"><Link to="/explore" aria-label={label("返回探索","Back to Explore")}><Arrow direction="left"/></Link><h1>{title}</h1></header>
  <main className="translation-main">
   <fieldset className="translation-settings" disabled={active}>
    <legend>{label("翻譯設定","Translation settings")}</legend>
    <div className="translation-mode-select" role="group" aria-label={label("翻譯模式","Translation mode")}>
     <button type="button" aria-pressed={listening} onClick={()=>{if(!listening){reset();setMode("listen")}}}>{label("聽別人說","Listen")}<small>{label("即時字幕","Live captions")}</small></button>
     <button type="button" aria-pressed={!listening} onClick={()=>{if(listening){reset();setMode("speak")}}}>{label("我來說","Speak")}<small>{label("整句語音翻譯","Spoken translation")}</small></button>
    </div>
    <div className="translation-languages"><span>{label("自動辨識","Auto detect")}</span><span aria-hidden="true">→</span>
     <select aria-label={label("翻譯目標語言","Target language")} value={target} onChange={e=>{reset();const value=e.target.value as LanguageCode;if(listening)setListenTarget(value);else setSpeakTarget(value)}}>
      {languages.map(l=><option key={l.code} value={l.code}>{zh?l.value:l.spoken}</option>)}
     </select></div>
    {!listening&&<label className="translation-voice"><FriendAvatar friend={friend} decorative/><span>{label("朋友音色","Friend voice")}</span>
     <select value={friendId} onChange={e=>setFriendId(e.target.value)}>
      {CREW_FRIENDS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
     </select></label>}
   </fieldset>
   <p className="translation-hint">{listening?label("持續收音，整段譯文隨上下文更新，不播放語音。","Continuous captions revised as context grows; no audio playback."):label("說完一整句，稍作停頓後自動播放翻譯。","Finish your sentence and pause to hear the translation.")}</p>
   <section className={"translation-panels"+(listening?" is-streaming":"")} aria-label={title}>
    <article ref={resultPanel} className="translation-panel translation-result"><small>{label("譯文","Translation")}{listening&&show&&rolling.pending?" · "+label("更新中","Updating"):""}</small><p dir="auto">{translation||label("譯文將出現在這裡","Translation appears here")}</p></article>
    <article ref={sourcePanel} className="translation-panel"><small>{label("原文","Original")}</small><p dir="auto">{source||label("開始說話","Start speaking")}</p></article>
   </section>
   {listening&&show&&rolling.failed&&<div className="translation-retry" role="status"><span>{label("字幕翻譯暫停，原文仍會保留。","Caption translation paused. The source transcript is retained.")}</span><button type="button" onClick={()=>rollingRef.current?.retry()}>{label("重試","Retry")}</button></div>}
   <div className="translation-controls"><LiveControls live={live} compact={listening} interruptLabel={label("停止播放","Stop playback")}/></div>
   <p className="translation-privacy">{label("使用自備 Gemini Key。對話僅保留於本頁，離開後清除。","Uses your own Gemini key. This page keeps the transcript only until you leave.")}</p>
   {!listening&&show&&live.captionTurns.length>0&&<section className="translation-history"><h2>{label("本次翻譯紀錄","This session")}</h2>
    {live.captionTurns.map((turn,index)=><article key={index}><p dir="auto">{turn.input}</p><p dir="auto">{turn.output}</p></article>)}
   </section>}
  </main>
 </div>;
}
