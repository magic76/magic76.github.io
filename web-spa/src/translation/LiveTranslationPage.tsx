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
const emptyRolling:RollingSnapshot={source:"",translation:"",pending:false,failed:false,error:null};

export function LiveTranslationPage(){
 const {i18n}=useTranslation("voice");
 const zh=i18n.language==="zh-TW";
 const label=(traditional:string,english:string)=>zh?traditional:english;
 const [mode,setMode]=useState<"listen"|"speak">("listen");
 const [restartMode,setRestartMode]=useState<"listen"|"speak"|null>(null);
 const [listenTarget,setListenTarget]=useState<LanguageCode>("zh"),[speakTarget,setSpeakTarget]=useState<LanguageCode>("en");
 const [friendId,setFriendId]=useState("zoe");
 const [rolling,setRolling]=useState<RollingSnapshot>(emptyRolling);
 const [speechFallback,setSpeechFallback]=useState("");
 const speechEpoch=useRef(0);
 const [displayedSession,setDisplayedSession]=useState("");
 const rollingRef=useRef<RollingTranslation|null>(null);
 const listening=mode==="listen",target=listening?listenTarget:speakTarget;
 const selection=mode+":"+target;
 const friend=CREW_FRIENDS.find(f=>f.id===friendId)||CREW_FRIENDS[0];
 const title=label("即時翻譯","Live translation");
 const reset=()=>{speechEpoch.current++;setSpeechFallback("");rollingRef.current?.dispose();rollingRef.current=null;setRolling(emptyRolling);setDisplayedSession("")};
 const translateText=async(source:string,context:string,system:string):Promise<string>=>{
  await ensureCore();
  if(!window.CrewAI)throw Error("Translation unavailable");
  return window.CrewAI.call(JSON.stringify({source,context}),{
   system,preferLive:false,strictModels:true,models:["gemini-3.6-flash","gemini-3.8-flash"],
   thinking:"low",temperature:0.1,timeoutMs:10000,textBudgetMs:20000,maxOutputTokens:2400,requireComplete:true
  });
 };
 const live=useLiveSession({
  pageKey:"live-translation",title,system:spokenInterpreterPrompt(languageName(target)),
  transcriptionOnly:listening,
  openingPrompt:"",voice:listening?"Kore":defaultActorVoice("friend",friend),interpreterVoiceRoleId:listening?undefined:friend.id,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,rememberPlaybackVolume:true,
  onSessionStart:()=>{
   reset();setDisplayedSession(selection);
   if(!listening)return;
   const system=rollingTranslationSystem(languageName(target));
   rollingRef.current=createRollingTranslation({
    translate:(source,context)=>translateText(source,context,system),publish:setRolling
   });
  },
  onLearnerTranscript:listening?text=>rollingRef.current?.update(text):()=>{speechEpoch.current++;setSpeechFallback("")},
  onConfirmedTranscript:listening?turn=>rollingRef.current?.confirm(turn.input||""):turn=>{
   if(turn.output?.trim()||!turn.input?.trim())return;
   const epoch=++speechEpoch.current;
   void translateText(turn.input,"",rollingTranslationSystem(languageName(target))).then(value=>{if(epoch===speechEpoch.current)setSpeechFallback(value)}).catch(()=>{/* Keep the visible source and existing Live status. */});
  }
 });
 const active=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 const switching=restartMode!==null;
 const translationError=rolling.error==="key"?label("Gemini API Key 無效或未授權。","Gemini API key is invalid or unauthorized."):
  rolling.error==="quota"?label("文字翻譯額度不足，請確認 Gemini 用量。","Text translation quota exceeded. Check Gemini usage."):
  rolling.error==="model"?label("文字翻譯模型暫不可用。","Text translation model unavailable."):
  rolling.error==="network"?label("文字翻譯連線逾時或中斷。","Text translation timed out or lost connection."):
  rolling.error==="response"?label("文字翻譯未收到完整結果。","Text translation returned no complete result."):
  label("文字翻譯服務暫不可用。","Text translation service temporarily unavailable.");
 const switchMode=async(next:"listen"|"speak")=>{
  if(next===mode||switching||live.state==="ending"||live.state==="reporting")return;
  if(active){setRestartMode(next);await live.stop()}
  reset();setMode(next);
 };
 const startLive=live.start;
 useEffect(()=>{
  if(restartMode===mode&&!active){setRestartMode(null);void startLive()}
 },[restartMode,mode,active,startLive]);
 const show=displayedSession===selection;
 const last=live.captionTurns.at(-1);
 const source=show?(listening?rolling.source:live.input||last?.input||""):"",translation=show?(listening?rolling.translation:live.output||speechFallback||""):"";
 const sourcePanel=useRef<HTMLElement>(null),resultPanel=useRef<HTMLElement>(null);
 useEffect(()=>{if(listening){for(const panel of [sourcePanel.current,resultPanel.current])if(panel)panel.scrollTop=panel.scrollHeight}},[listening,source,translation]);
 useEffect(()=>()=>{speechEpoch.current++;rollingRef.current?.dispose()},[]);
 useLayoutEffect(()=>{document.body.classList.add("teacher-theme","session-page","translation-session-page");return()=>{document.body.classList.remove("teacher-theme","session-page","translation-session-page")}},[]);
 return <div className="live-translation-page">
  <header className="translation-header"><Link to="/explore" aria-label={label("返回探索","Back to Explore")}><Arrow direction="left"/></Link><h1>{title}</h1></header>
  <main className="translation-main">
   <fieldset className="translation-settings" disabled={active||switching}>
    <legend>{label("翻譯設定","Translation settings")}</legend>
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
   {listening&&show&&rolling.failed&&<div className="translation-retry" role="status"><span>{translationError} {label("原文仍會保留。","The source transcript is retained.")}</span><button type="button" onClick={()=>rollingRef.current?.retry()}>{label("重試","Retry")}</button></div>}

   <p className="translation-privacy">{label("使用自備 Gemini Key。對話僅保留於本頁，離開後清除。","Uses your own Gemini key. This page keeps the transcript only until you leave.")}</p>
   {!listening&&show&&live.captionTurns.length>0&&<section className="translation-history"><h2>{label("本次翻譯紀錄","This session")}</h2>
    {live.captionTurns.map((turn,index)=><article key={index}><p dir="auto">{turn.input}</p><p dir="auto">{turn.output}</p></article>)}
   </section>}
  </main>
   <footer className="translation-controls">
    <div className="translation-mode-select" role="group" aria-label={label("翻譯模式","Translation mode")}>
     <button type="button" aria-pressed={listening} disabled={switching||live.state==="ending"||live.state==="reporting"} onClick={()=>void switchMode("listen")}>{label("聽別人說","Listen")}</button>
     <button type="button" aria-pressed={!listening} disabled={switching||live.state==="ending"||live.state==="reporting"} onClick={()=>void switchMode("speak")}>{label("我來說","Speak")}</button>
    </div>
    {switching?<p className="translation-hint" role="status">{label("正在切換翻譯模式…","Switching translation mode…")}</p>:<LiveControls live={live} compact prominentInterrupt={!listening} interruptLabel={label("停止播放","Stop playback")}/>}
   </footer>
 </div>;
}
