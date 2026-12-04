import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {flushSync} from "react-dom";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {FriendAvatar} from "../friends/FriendAvatar";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {defaultActorVoice} from "../live/voiceIdentity";
import {useLiveSession} from "../live/useLiveSession";
import {LiveControls} from "../live/LiveControls";
import {ensureCore,geminiKey,GEMINI_KEY_CHANGED_EVENT} from "../lib/runtime";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {GuestTrialCountdown} from "../live/GuestTrialExperience";
import {replaceInterpreterGrant,type GuestTrialGrant} from "../lib/guestTrial";
import {spokenInterpreterPrompt,rollingTranslationSystem,liveCaptionInterpreterPrompt,translationDirection,shouldRestartInterpreter} from "./interpreterPolicy.mjs";
import "./liveTranslation.css";

const languages=TARGET_LANGUAGES;
type LanguageCode=typeof languages[number]["code"];
const languageName=(code:LanguageCode)=>code==="zh"?"Traditional Chinese":languages.find(l=>l.code===code)?.spoken||"English";


export function LiveTranslationPage(){
 const {i18n}=useTranslation("voice");
 const zh=i18n.language==="zh-TW";
 const label=(traditional:string,english:string)=>zh?traditional:english;
 const [mode,setMode]=useState<"listen"|"speak">("listen");
 const [switching,setSwitching]=useState(false);
 const [guestStarted,setGuestStarted]=useState(false),[trialPreparing,setTrialPreparing]=useState(false);
 const [switchesLeft,setSwitchesLeft]=useState(0),[switchError,setSwitchError]=useState("");
 const trialGrant=useRef<GuestTrialGrant|null>(null),switchRequest=useRef<AbortController|null>(null);
 const [hasKey,setHasKey]=useState<boolean|null>(null);
 useEffect(()=>{
  const refresh=()=>{try{setHasKey(Boolean(geminiKey()))}catch{setHasKey(false)}};
  refresh();window.addEventListener(GEMINI_KEY_CHANGED_EVENT,refresh);
  return()=>window.removeEventListener(GEMINI_KEY_CHANGED_EVENT,refresh);
 },[]);
 const switchingRef=useRef(false);
 const [mine,setMine]=useState<LanguageCode>("zh"),[other,setOther]=useState<LanguageCode>("en");
 const [friendId,setFriendId]=useState("zoe");
 const [speechFallback,setSpeechFallback]=useState("");
 const speechEpoch=useRef(0);
 const [displayedSession,setDisplayedSession]=useState("");
 const listening=mode==="listen",{source:sourceCode,target}=translationDirection(listening,mine,other);
 const languageLabel=(code:LanguageCode)=>{const lang=languages.find(l=>l.code===code);return (zh?lang?.value:lang?.spoken)||code};
 const selection=mode+":"+sourceCode+":"+target;
 const providerLanguage=(code:LanguageCode)=>code==="zh"?"zh-Hant":code==="pt"?"pt-BR":code;
 const interpreterMode=listening?providerLanguage(target):"speak";
 const friend=CREW_FRIENDS.find(f=>f.id===friendId)||CREW_FRIENDS[0];
 const title=label("即時翻譯","Live translation");
 const reset=()=>{speechEpoch.current++;setSpeechFallback("");setDisplayedSession("")};
 const translateText=async(source:string,context:string,system:string):Promise<string>=>{
  await ensureCore();
  if(!window.CrewAI)throw Error("Translation unavailable");
  return window.CrewAI.call(JSON.stringify({source,context}),{
   system,preferLive:false,strictModels:true,models:["gemini-3.6-flash","gemini-3.8-flash"],
   thinking:"low",temperature:0.1,timeoutMs:10000,textBudgetMs:20000,maxOutputTokens:2400,requireComplete:true
  });
 };
 const live=useLiveSession({
  pageKey:"live-translation",title,system:listening?liveCaptionInterpreterPrompt(languageName(sourceCode),languageName(target)):spokenInterpreterPrompt(languageName(target),languageName(sourceCode)),
  translationTargetLanguage:listening?providerLanguage(target):undefined,
  translationCaptionsOnly:listening,
  openingPrompt:"",voice:listening?"Kore":defaultActorVoice("friend",friend),interpreterVoiceRoleId:listening?undefined:friend.id,
  persistHistory:false,teacherReport:false,trackSpeakingLevel:false,rememberPlaybackVolume:true,
  onSessionStart:()=>{
   reset();setDisplayedSession(selection);
  },
  onLearnerTranscript:listening?undefined:()=>{speechEpoch.current++;setSpeechFallback("")},
  onConfirmedTranscript:listening?undefined:turn=>{
   if(turn.output?.trim()||!turn.input?.trim())return;
   const epoch=++speechEpoch.current;
   void translateText(turn.input,"",rollingTranslationSystem(languageName(target))).then(value=>{if(epoch===speechEpoch.current)setSpeechFallback(value)}).catch(()=>{/* Keep the visible source and existing Live status. */});
  }
 });
 const active=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 const guestReady=guestStarted&&(live.state==="listening"||live.state==="speaking");
 const modeLocked=trialPreparing||switching||live.state==="ending"||live.state==="reporting"||(guestStarted&&active&&(!guestReady||switchesLeft===0));
 const startGuest=async(grant:GuestTrialGrant)=>{
  trialGrant.current=grant;setSwitchesLeft(grant.interpreterSwitchesLeft||0);setSwitchError("");setGuestStarted(true);
  await live.start(grant);
 };
 const returnToGate=()=>{trialGrant.current=null;setGuestStarted(false);setSwitchError("");setSwitchesLeft(0)};
 const switchMode=async(next:"listen"|"speak")=>{
  if(next===mode||switchingRef.current||modeLocked)return;
  const restart=shouldRestartInterpreter(live.state);
  switchingRef.current=true;setSwitching(true);setSwitchError("");
  try{
   if(guestStarted&&restart){
    if(!guestReady||!trialGrant.current)return;
    // Acquire a fresh one-use constrained token before changing direction.
    // A rejected replacement leaves the current call running.
    const controller=new AbortController();switchRequest.current=controller;
    const timer=window.setTimeout(()=>controller.abort(),12000);
    let grant:GuestTrialGrant;
    try{grant=await replaceInterpreterGrant(trialGrant.current,next==="listen"?providerLanguage(mine):"speak",controller.signal)}
    finally{window.clearTimeout(timer);switchRequest.current=null}
    if(controller.signal.aborted)return;
    trialGrant.current=grant;setSwitchesLeft(grant.interpreterSwitchesLeft||0);
    flushSync(()=>{reset();setMode(next)});
    if(!await live.switchInterpreter(grant))await live.stop();
    return;
   }
   // Commit the new prompt/direction before invoking the session action.
   flushSync(()=>{reset();setMode(next)});
   if(!restart||!hasKey)return;
   if(await live.switchInterpreter())return;
   await live.stop();await live.start();
  }catch(error){
   const code=error instanceof Error?error.message:"";
   if(code==="INTERPRETER_SWITCH_LIMIT")setSwitchesLeft(0);
   setSwitchError(code==="INTERPRETER_SWITCH_LIMIT"?label("本次免費切換次數已用完。","Free switches used up."):label("切換暫時失敗，請重試。","Could not switch. Please try again."));
  }finally{switchingRef.current=false;setSwitching(false)}
 };
 const show=displayedSession===selection;
 const last=live.captionTurns.at(-1);
 const source=show?(listening?[...live.captionTurns.map(t=>t.input),live.input].filter(Boolean).join("\n"):live.input||last?.input||""):"";
 const translation=show?(listening?[...live.captionTurns.map(t=>t.output),live.output].filter(Boolean).join("\n"):live.output||speechFallback||""):"";
 const sourcePanel=useRef<HTMLElement>(null),resultPanel=useRef<HTMLElement>(null);
 useEffect(()=>{if(listening){for(const panel of [sourcePanel.current,resultPanel.current])if(panel)panel.scrollTop=panel.scrollHeight}},[listening,source,translation]);
 useEffect(()=>()=>{speechEpoch.current++;switchRequest.current?.abort();trialGrant.current=null},[]);
 useLayoutEffect(()=>{document.body.classList.add("teacher-theme","session-page","translation-session-page");return()=>{document.body.classList.remove("teacher-theme","session-page","translation-session-page")}},[]);
 return <div className="live-translation-page">
  <header className="translation-header"><Link to="/explore" aria-label={label("返回探索","Back to Explore")}><Arrow direction="left"/></Link><h1>{title}</h1></header>
  <main className="translation-main">
   <fieldset className="translation-settings" disabled={active||switching||trialPreparing}>
    <legend>{label("翻譯設定","Translation settings")}</legend>
    <div className="translation-languages">
     <label><span>{label("我的語言","My language")}</span><select value={mine} onChange={e=>{reset();const value=e.target.value as LanguageCode;if(value===other)setOther(mine);setMine(value)}}>
      {languages.map(l=><option key={l.code} value={l.code}>{languageLabel(l.code)}</option>)}
     </select></label>
     <span aria-hidden="true">↔</span>
     <label><span>{label("對方的語言","Other speaker's language")}</span><select value={other} onChange={e=>{reset();const value=e.target.value as LanguageCode;if(value===mine)setMine(other);setOther(value)}}>
      {languages.map(l=><option key={l.code} value={l.code}>{languageLabel(l.code)}</option>)}
     </select></label></div>
    {!listening&&<label className="translation-voice"><FriendAvatar friend={friend} decorative/><span>{label("朋友音色","Friend voice")}</span>
     <select value={friendId} onChange={e=>setFriendId(e.target.value)}>
      {CREW_FRIENDS.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
     </select></label>}
   </fieldset>
   <p className="translation-hint">{listening?label("持續收音，即時顯示譯文，不播放語音。","Continuous translated captions; no audio playback."):label("說完一整句，稍作停頓後自動播放翻譯。","Finish your sentence and pause to hear the translation.")}</p>
   <section className={"translation-panels"+(listening?" is-streaming":"")} aria-label={title}>
    <article ref={resultPanel} className="translation-panel translation-result"><small>{languageLabel(target)} · {label("譯文","Translation")}</small><p dir="auto">{translation||label("譯文將出現在這裡","Translation appears here")}</p></article>
    <article ref={sourcePanel} className="translation-panel"><small>{languageLabel(sourceCode)} · {label("原文","Original")}</small><p dir="auto">{source||label("開始說話","Start speaking")}</p></article>
   </section>

   <p className="translation-privacy">{label("免費試用每次最長 5 分鐘，自備 Gemini Key 不受限制。對話僅保留於本頁。","Free trial up to 5 minutes; use your own Gemini key without the trial time limit. Captions stay on this page.")}</p>
   {!listening&&show&&live.captionTurns.length>0&&<section className="translation-history"><h2>{label("本次翻譯紀錄","This session")}</h2>
    {live.captionTurns.map((turn,index)=><article key={index}><p dir="auto">{turn.input}</p><p dir="auto">{turn.output}</p></article>)}
   </section>}
  </main>
   <footer className="translation-controls">
    <div className="translation-mode-select" role="group" aria-label={label("翻譯模式","Translation mode")}>
     <button type="button" aria-pressed={listening} disabled={modeLocked} onClick={()=>void switchMode("listen")}>{label("對方說","Listen")}<small>{languageLabel(other)} → {languageLabel(mine)}</small></button>
     <button type="button" aria-pressed={!listening} disabled={modeLocked} onClick={()=>void switchMode("speak")}>{label("我來說","Speak")}<small>{languageLabel(mine)} → {languageLabel(other)}</small></button>
    </div>
    {switchError&&<p className="translation-hint" role="alert">{switchError}</p>}
    {guestStarted&&active&&<><GuestTrialCountdown secondsLeft={live.guestSecondsLeft}/><p className="translation-hint">{label("本次剩餘切換","Switches left this trial")}: {switchesLeft}</p></>}
    {switching?<p className="translation-hint" role="status">{label("正在切換翻譯模式…","Switching translation mode…")}</p>:hasKey===null&&!guestStarted?<p className="translation-hint" role="status">{label("正在確認試用設定…","Checking trial settings…")}</p>:!hasKey&&!guestStarted?<GuestLiveStarter role="friend" interpreter={interpreterMode} onStartingChange={setTrialPreparing} onGrant={startGuest}/>:guestStarted&&(live.state==="ended"||live.state==="error")?<div className="translation-guest-finish" role="status"><p>{live.guestExpired?label("本次免費試用已結束。","Free trial ended."):live.state==="error"?label("翻譯連線中斷。","Translation disconnected."):label("本次翻譯已結束。","Translation ended.")}</p><button type="button" onClick={returnToGate}>{label("返回翻譯設定","Back to translation settings")}</button></div>:<LiveControls live={live} compact prominentInterrupt={!listening} interruptLabel={label("停止播放","Stop playback")}/>}
   </footer>
 </div>;
}
