import {trackUsageEvent} from "../analytics/usage";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {TEACHER_PROFILES} from "../teacher/teacherProfiles";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {defaultActorVoice} from "../live/voiceIdentity";
import {geminiKey,GEMINI_KEY_CHANGED_EVENT} from "../lib/runtime";
import {TalkSession,MAX_TURNS,LIMIT_MS} from "./talkSession.mjs";
import {SCENARIOS,scenarioFor,type Round,RECORD_MS} from "./guidedTalk.mjs";
import {captureLearner,type LearnerCapture} from "./learnerCapture";
import {DEBATES,debateFor,DEBATE_HINT_TRANSLATIONS,CUSTOM_TOPIC_LIMIT} from "./debateTalk.mjs";
import {translateCallSentence} from "../friends/callTranslate";
import {useTeacherStore} from "../store/teacherStore";
import {resolveCharacterVoice} from "../live/characterVoices";
import {resolveAdminLiveModel,EXPERIMENTAL_LIVE_MODEL} from "../live/adminLiveModel";
import {useAiTalkAvailability} from "./AiTalkLabEntry";
import {GuestDiscussionStarter} from "./GuestDiscussionStarter";
import {discussionTranslator} from "./guestDiscussionTranslation";
import type {GuestDiscussionGrant} from "../lib/guestTrial";
import {isMeteredVoiceToken,openMeteredGuestSocket} from "../lib/meteredGuestVoice";
import "./aiTalk.css";

export function AiTalkLab(){
 const {t}=useTranslation("lesson");
 const access=useAiTalkAvailability();
 return access.allowed?<Playground admin={access.admin}/>:<main className="ai-talk-lab ai-talk-setup"><Link to="/learn">{t("aiTalk.back")}</Link><h1>{t("aiTalk.title")}</h1><p role="status">{access.checking?t("aiTalk.checking"):t("aiTalk.unavailable")}</p>{!access.checking&&<Link to="/account?returnTo=%2Flab%2Fai-talk#settings-gemini">{t("aiTalk.setKey")}</Link>}</main>;
}
const teacherRoles=TEACHER_PROFILES.map(profile=>({key:"teacher:"+profile.id,kind:"teacher" as const,name:profile.name,title:profile.title,voice:defaultActorVoice("teacher",profile),personality:profile.personaPrompt,avatar:profile.avatar,profile}));
const friendRoles=CREW_FRIENDS.map(profile=>({key:"friend:"+profile.id,kind:"friend" as const,name:profile.name,title:profile.titleZh,voice:defaultActorVoice("friend",profile),personality:profile.personality+" "+profile.interaction,avatar:profile.avatar,profile}));
const allRoles=[...teacherRoles,...friendRoles];
type Line={id:number;name:string;text:string;translation?:string;translationFailed?:boolean;interrupted?:boolean};
function Playground({admin}:{admin:boolean}){
 const {t}=useTranslation("lesson");
 const [ids,setIds]=useState(["teacher:james","friend:zoe"]);
 const [practice,setPractice]=useState<"debate"|"guided"|"free">("debate");
 const guided=practice!=="free";
 const isDebate=practice==="debate";
 const listening=practice==="free";
 const [joinPending,setJoinPending]=useState(false);
 const [debate,setDebate]=useState("late");
 const [customTopic,setCustomTopic]=useState("");
 const [screen,setScreen]=useState<"setup"|"call">("setup");
 const [showHints,setShowHints]=useState(false);
 const [translation,setTranslation]=useState(true);
 const translationJob=useRef<AbortController|null>(null);
 const translationEnabled=useRef(true);
 const requestTranslation=useRef<((line:Line)=>void)|null>(null);
 const [scenario,setScenario]=useState("restaurant");
 const [prompt,setPrompt]=useState<Round|null>(null);
 const [answer,setAnswer]=useState("");
 const [captureReady,setCaptureReady]=useState(false);
 const [learnerTurns,setLearnerTurns]=useState(0);
 const capture=useRef<{controller:AbortController;handle?:LearnerCapture;timer?:number}|null>(null);
 const [topic,setTopic]=useState(()=>t("aiTalk.defaultTopic"));
 const [status,setStatus]=useState<"idle"|"connecting"|"talking"|"waiting"|"recording"|"interrupting">("idle");
 const [connections,setConnections]=useState([false,false]);
 const [speaker,setSpeaker]=useState(-1);
 const [lines,setLines]=useState<Line[]>([]);
 const [partial,setPartial]=useState("");
 const [notice,setNotice]=useState("");
 const [seconds,setSeconds]=useState(0);
 const [hasKey,setHasKey]=useState(()=>Boolean(geminiKey()));
 const [guestPreparing,setGuestPreparing]=useState(false);
 const [guestSession,setGuestSession]=useState(false);
 const session=useRef<TalkSession|null>(null);
 const playback=useRef<AudioContext|null>(null);
 const nextPlay=useRef(0);
 const drainTimer=useRef<number|undefined>(undefined);
 const generation=useRef({value:0});
 const started=useRef(0);
 const scrollArea=useRef<HTMLElement>(null);
 const followLatest=useRef(true);
 const active=status!=="idle";
 const roles=ids.map(id=>allRoles.find(role=>role.key===id)??teacherRoles[0]);
 const roleTitle=(role:typeof allRoles[number])=>t("aiTalk.roles."+role.profile.id);
 const selectedDebate=debateFor(debate,customTopic);
 const heading=t("aiTalk."+practice);
 const subject=isDebate?(debate==="custom"?selectedDebate?.title||t("aiTalk.custom"):t("aiTalk.topics."+debate)):guided?t("aiTalk.scenes."+scenario):topic;
 const validSelection=!active&&ids[0]!==ids[1]&&(isDebate?Boolean(selectedDebate):admin&&(guided||Boolean(topic.trim())));
 const readyToStart=hasKey&&validSelection&&!guestPreparing;
 function selectPractice(next:typeof practice){
  if(next!=="debate"&&(!admin||!hasKey))return;
  setPractice(next);setNotice("");
  const enabled=next!=="free";translationEnabled.current=enabled;setTranslation(enabled);
 }
 function closePlayback(){
  window.clearTimeout(drainTimer.current);
  const ctx=playback.current;
  playback.current=null;
  if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});
 }
 useEffect(()=>{
  const epoch=generation.current;
  const refresh=()=>setHasKey(Boolean(geminiKey()));
  const stop=()=>{translationJob.current?.abort();if(session.current){session.current.stop("頁面離開");return}generation.current.value++;window.clearTimeout(drainTimer.current);const ctx=playback.current;playback.current=null;if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});setStatus("idle");};
  const onVisibility=()=>{if(document.hidden)stop()};
  const keyChange=()=>{refresh();setGuestPreparing(false);stop()};
  window.addEventListener(GEMINI_KEY_CHANGED_EVENT,keyChange);
  window.addEventListener("storage",keyChange);
  window.addEventListener("pagehide",stop);
  document.addEventListener("visibilitychange",onVisibility);
  return()=>{
   window.removeEventListener(GEMINI_KEY_CHANGED_EVENT,keyChange);
   window.removeEventListener("storage",keyChange);
   window.removeEventListener("pagehide",stop);
   document.removeEventListener("visibilitychange",onVisibility);
   epoch.value++;
   translationJob.current?.abort();
   session.current?.stop("頁面離開");
   session.current=null;
   const recording=capture.current;if(recording){recording.controller.abort();window.clearTimeout(recording.timer)}
   window.clearTimeout(drainTimer.current);
   const ctx=playback.current;playback.current=null;
   if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});
  };
 },[]);
 useEffect(()=>{
  if(!active)return;
  const id=window.setInterval(()=>setSeconds(Math.min(LIMIT_MS/1000,Math.floor((Date.now()-started.current)/1000))),250);
  return()=>window.clearInterval(id);
 },[active]);
 useEffect(()=>{const area=scrollArea.current;if(area&&followLatest.current)area.scrollTop=area.scrollHeight},[lines,partial,prompt,showHints,translation,screen]);
 function toggleTranslation(){
  const next=!translationEnabled.current;translationEnabled.current=next;setTranslation(next);
  if(next&&screen==="call")for(const line of lines)requestTranslation.current?.(line);
 }
 async function start(grant?:GuestDiscussionGrant,preparedContext?:AudioContext){
  setGuestPreparing(false);
  if(session.current||!validSelection||(grant&&!isDebate)||document.hidden){if(preparedContext&&preparedContext.state!=="closed")void preparedContext.close().catch(()=>{});return}
  const key=grant?"":geminiKey();
  if(!grant&&!key){setNotice("missingKey");return}
  if(grant&&Date.parse(grant.expiresAt)<=Date.now()){if(preparedContext&&preparedContext.state!=="closed")void preparedContext.close().catch(()=>{});setNotice("expired");return}
  setGuestSession(Boolean(grant));
  const token=++generation.current.value;
  closePlayback();
  translationJob.current?.abort();
  const translations=new AbortController();translationJob.current=translations;
  let lineId=0;
  const responded=new Set<number>();
  let joined=false;
  trackUsageEvent("ai_talk_started");
  const requested=new Set<number>();
  const guestTranslate=grant?discussionTranslator(grant,translations.signal):null;
  function translateLine(line:Line){
   const {id,name,text}=line;
   if(translations.signal.aborted||generation.current.value!==token||!text.trim()||name==="你"||requested.has(id)||line.translation)return;
   requested.add(id);
   const apply=(patch:Partial<Line>)=>{if(!translations.signal.aborted&&generation.current.value===token)setLines(old=>old.map(item=>item.id===id?{...item,...patch}:item))};
   void (guestTranslate?guestTranslate(text):translateCallSentence(text,listening?"the spoken language (detect automatically)":"English","zh-TW",()=>{},translations.signal)).then(value=>apply({translation:value})).catch(()=>apply({translationFailed:true}));
  }
  requestTranslation.current=translateLine;
  function appendLine(name:string,text:string,interrupted=false){
   if(generation.current.value!==token)return;
   const line={id:++lineId,name,text,interrupted};
   setLines(old=>[...old,line]);
   if(translationEnabled.current)translateLine(line);
  }
  followLatest.current=true;setShowHints(false);setScreen("call");
  setStatus("connecting");setNotice("");setLines([]);setPartial("");setSpeaker(-1);setSeconds(0);setConnections([false,false]);setPrompt(null);setAnswer("");setLearnerTurns(0);setCaptureReady(false);setJoinPending(false);
  started.current=Date.now();
  try{
   const ctx=preparedContext??new AudioContext();
   playback.current=ctx;
   await ctx.resume();
   if(generation.current.value!==token||document.hidden){if(playback.current===ctx){closePlayback();setStatus("idle")}return}
   if(ctx.state!=="running")throw Error("AudioContext unavailable");
   nextPlay.current=ctx.currentTime;
   const model=grant?.model??useTeacherStore.getState().liveModel;
   const selectedModel=grant?model:(await resolveAdminLiveModel()||model);
   const selectedRoles=await Promise.all([roles[0],roles[1]].map(async role=>({...role,voice:await resolveCharacterVoice(role.key,role.voice,selectedModel)}))) as [typeof roles[number],typeof roles[number]];
   if(generation.current.value!==token||document.hidden){if(playback.current===ctx){closePlayback();setStatus("idle")}return}
   const limitMs=grant?(isMeteredVoiceToken(grant.token)?Math.min(LIMIT_MS,Date.parse(grant.expiresAt)-Date.now()):Math.min(LIMIT_MS,grant.seconds*1000,Date.parse(grant.expiresAt)-Date.now())):LIMIT_MS;
   if(!Number.isFinite(limitMs)||limitMs<=0)throw Error("Expired discussion grant");
   const scheduledSources=new Set<AudioBufferSourceNode>();
   let voiceUsageReported=false;
   const live=new TalkSession({key,model:selectedModel,limitMs,topic:isDebate?(debate==="custom"?"Custom discussion in English":(selectedDebate?.topic||"Discussion")+" in English"):guided?scenarioFor(scenario).topic+" in English":topic.trim(),guided,listening,scenario,debate:isDebate?debate:undefined,customTopic:isDebate&&debate==="custom"?customTopic:undefined,roles:selectedRoles},{
    now:()=>Date.now(),timer:(fn,ms)=>window.setTimeout(fn,ms),clear:id=>window.clearTimeout(id),
    socket:(keyValue,socketModel,index)=>{
     const credential=grant?(index===0?grant.token:grant.partnerToken):keyValue;
     const url=grant?"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=":"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage."+(socketModel===EXPERIMENTAL_LIVE_MODEL?"v1beta":"v1alpha")+".GenerativeService.BidiGenerateContent?key=";
     const ws=grant&&isMeteredVoiceToken(credential)?openMeteredGuestSocket(credential):new WebSocket(url+encodeURIComponent(credential));
     ws.binaryType="arraybuffer";return ws;
    },
    state:(value,index)=>{if(generation.current.value===token){setStatus(value);if(value==="waiting")setJoinPending(false);setSpeaker(index);setPartial("")}},
    connection:(index,ready)=>{if(generation.current.value===token)setConnections(old=>old.map((v,i)=>i===index?ready:v))},
    transcript:(_index,text)=>{if(generation.current.value===token)setPartial(text)},
    play:samples=>{
     if(generation.current.value!==token||playback.current!==ctx||ctx.state!=="running")throw Error("Playback stopped");
     const buffer=ctx.createBuffer(1,samples.length,24000);
     const floats=buffer.getChannelData(0);
     for(let i=0;i<samples.length;i++)floats[i]=samples[i]/32768;
     const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
     const time=Math.max(ctx.currentTime+.025,nextPlay.current);
     if(time-ctx.currentTime>30)throw Error("Playback queue limit");
     scheduledSources.add(source);
     source.onended=()=>{scheduledSources.delete(source);source.disconnect()};
     source.start(time);nextPlay.current=time+buffer.duration;
    },
    cutPlayback:()=>{
     for(const source of scheduledSources){try{source.stop()}catch{/* already stopped */}source.disconnect()}
     scheduledSources.clear();nextPlay.current=ctx.currentTime;
    },
    playbackDelay:()=>Math.max(0,(nextPlay.current-ctx.currentTime)*1000)+100,
    prompt:round=>{if(generation.current.value===token){setPrompt(round);if(!isDebate)setAnswer("");setShowHints(false);if(round)followLatest.current=true}},
    voiceExchange:()=>{if(generation.current.value===token&&!voiceUsageReported){voiceUsageReported=true;trackUsageEvent("ai_voice_exchange")}},
    learner:text=>{if(generation.current.value===token){if(text.trim()&&!joined){joined=true;trackUsageEvent("ai_talk_learner_joined")}appendLine("你",text);setLearnerTurns(n=>n+1)}},
    cancelCapture:()=>{
     const recording=capture.current;capture.current=null;
     if(recording){window.clearTimeout(recording.timer);recording.controller.abort()}
     if(generation.current.value===token)setCaptureReady(false);
    },
    interruptedTranscript:(index,text)=>{if(generation.current.value===token)appendLine(roles[index].name,text,true)},
    turn:(index,text)=>{if(generation.current.value===token){if(text.trim()&&!responded.has(index)){responded.add(index);if(responded.size===2)trackUsageEvent("ai_talk_exchange")}appendLine(roles[index].name,text);setPartial("")}},
    finished:(reason,drain)=>{
     if(generation.current.value!==token)return;
     if(grant?.auxiliaryToken)translations.abort();
     session.current=null;setStatus("idle");setSpeaker(-1);setPartial("");setNotice(reason==="手動結束"?"manual":reason==="頁面離開"?"left":reason==="180-second limit"||reason==="20-turn limit"||reason==="Guided practice complete"||reason==="Scene complete"?"completed":"sessionError");
     if(drain&&playback.current===ctx)drainTimer.current=window.setTimeout(()=>{if(playback.current===ctx)closePlayback()},Math.max(0,(nextPlay.current-ctx.currentTime)*1000)+100);
     else closePlayback();
    }
   });
   session.current=live;
   live.start();
  }catch{
   if(generation.current.value===token){translations.abort();session.current?.stop("無法開始對談");session.current=null;closePlayback();setStatus("idle");setNotice(grant?"guestConnectFail":"connectFail")}
  }
 }
 function finishRecording(){
  const recording=capture.current;
  if(!recording?.handle)return;
  capture.current=null;
  window.clearTimeout(recording.timer);
  setCaptureReady(false);
  try{
   const pcm=recording.handle.finish();
   if(!pcm||!session.current?.submitAudio(pcm)){setNotice("insufficientAudio");session.current?.cancelLearner()}
  }catch{setNotice("recordingFail");session.current?.cancelLearner()}
  finally{recording.controller.abort()}
 }
 async function record(){
  const live=session.current,ctx=playback.current;
  if(!live||!ctx||capture.current||!live.holdLearner())return;
  const recording:{controller:AbortController;handle?:LearnerCapture;timer?:number}={controller:new AbortController()};
  capture.current=recording;setCaptureReady(false);setNotice("");
  try{
   const handle=await captureLearner(ctx,recording.controller.signal);
   if(capture.current!==recording){handle.stop();return}
   recording.handle=handle;setCaptureReady(true);
   recording.timer=window.setTimeout(finishRecording,RECORD_MS-1000);
  }catch{
   if(capture.current!==recording)return;
   capture.current=null;recording.controller.abort();
   setNotice("micFail");live.cancelLearner();
  }
 }
 function stop(){
  translationJob.current?.abort();
  if(session.current){session.current.stop("手動結束");return}
  generation.current.value++;closePlayback();setStatus("idle");setSpeaker(-1);setNotice("manual");
 }
 function returnToSetup(){
  stop();closePlayback();requestTranslation.current=null;setNotice("");setGuestPreparing(false);setScreen("setup");
 }
 const avatar=(index:number)=>{
  const role=roles[index];
  return role.kind==="teacher"?<TeacherAvatar profile={role.profile} className="ai-talk-teacher-avatar" decorative/>:<img src={role.avatar} alt="" width="100" height="100"/>;
 };
 const clock=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
 if(screen==="setup")return <main className="ai-talk-lab ai-talk-setup">
  <header className="ai-talk-setup-head"><Link to="/learn" className="ai-talk-back">{t("aiTalk.back")}</Link><h1>{t("aiTalk.title")}</h1><p>{t("aiTalk.intro")}</p></header>
  {notice&&<p className="ai-talk-key" role="status">{t("aiTalk."+notice)}</p>}
  <fieldset className="ai-talk-setup-fields" disabled={guestPreparing}>
  <section className="ai-talk-setup-section" aria-label={t("aiTalk.modeSection")}><h2>{t("aiTalk.modeHeading")}</h2>
   <div className="ai-talk-topic-list" role="group" aria-label={t("aiTalk.modeLabel")}>
    {(["debate","free","guided"] as const).map(id=><button type="button" key={id} aria-pressed={practice===id} disabled={id!=="debate"&&(!admin||!hasKey)} onClick={()=>selectPractice(id)}><span><strong>{t("aiTalk."+id)}</strong><br/><small>{t("aiTalk."+id+"Desc")}{id!=="debate"&&(!admin||!hasKey)?" · "+t("aiTalk.admin"):""}</small></span><span aria-hidden="true">{practice===id?"✓":"○"}</span></button>)}
   </div>
  </section>
  <section className="ai-talk-setup-section" aria-label={t("aiTalk.rolesSection")}><h2>{t("aiTalk.rolesHeading")}</h2>
   <div className="ai-talk-roles">{roles.map((role,index)=><section key={index}>
    {avatar(index)}<strong>{role.name}</strong><small>{role.kind==="teacher"?t("aiTalk.teacher"):t("aiTalk.friend")} · {roleTitle(role)}</small>
    <label className="ai-talk-role-picker"><span>{t("aiTalk.changeRole")}</span><select aria-label={t("aiTalk.changeRoleN",{n:index+1})} value={ids[index]} onChange={e=>setIds(old=>old.map((v,i)=>i===index?e.target.value:v))}>
     <optgroup label={t("aiTalk.teacher")}>{teacherRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {roleTitle(r)}</option>)}</optgroup>
     <optgroup label={t("aiTalk.friend")}>{friendRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {roleTitle(r)}</option>)}</optgroup>
    </select></label>
   </section>)}</div>
  </section>
  <section className="ai-talk-setup-section" aria-label={t("aiTalk.topicSection")}><h2>{t("aiTalk.topicHeading")}</h2>
   {isDebate?<><div className="ai-talk-topic-list" role="group" aria-label={t("aiTalk.debateTopic")}>
    {DEBATES.map(item=><button type="button" key={item.id} aria-pressed={debate===item.id} onClick={()=>setDebate(item.id)}><span>{t("aiTalk.topics."+item.id)}</span><span aria-hidden="true">{debate===item.id?"✓":"○"}</span></button>)}
    <button type="button" aria-pressed={debate==="custom"} onClick={()=>setDebate("custom")}><span>{t("aiTalk.custom")}</span><span aria-hidden="true">{debate==="custom"?"✓":"○"}</span></button>
   </div>{debate==="custom"&&<label className="ai-talk-custom"><span>{t("aiTalk.customPrompt")}</span><textarea value={customTopic} maxLength={CUSTOM_TOPIC_LIMIT} rows={2} onChange={e=>setCustomTopic(e.target.value)} placeholder={t("aiTalk.customPlaceholder")}/><small>{customTopic.length}/{CUSTOM_TOPIC_LIMIT}</small></label>}</>:guided?<label>{t("aiTalk.scene")}<select value={scenario} onChange={e=>setScenario(e.target.value)}>{SCENARIOS.map(item=><option key={item.id} value={item.id}>{t("aiTalk.scenes."+item.id)}</option>)}</select></label>:<label>{t("aiTalk.subjectLanguage")}<textarea value={topic} maxLength={500} onChange={e=>setTopic(e.target.value)} rows={2}/></label>}
  </section>
  {<label className="ai-talk-translation-toggle"><input type="checkbox" checked={translation} onChange={toggleTranslation}/> {t("aiTalk.translation")}</label>}
  {admin&&hasKey&&<details className="ai-talk-advanced"><summary>{t("aiTalk.advanced")}</summary><div className="ai-talk-options">
   <p className="ai-talk-note">{t("aiTalk.adminNote",{seconds:LIMIT_MS/1000,turns:MAX_TURNS})}</p>
  </div></details>}
  </fieldset>
  {hasKey?<button className="btn ai-talk-start" disabled={!readyToStart} onClick={()=>void start()}>{isDebate?t("aiTalk.join"):guided?t("aiTalk.startPractice"):t("aiTalk.startListening")}</button>:isDebate?<GuestDiscussionStarter disabled={!validSelection} onBusy={setGuestPreparing} onGrant={start}/>:<p role="status">{t("aiTalk.personalKey")}<button type="button" className="btn secondary" onClick={()=>selectPractice("debate")}>{t("aiTalk.returnDebate")}</button></p>}
 </main>;
 return <main className="ai-talk-lab ai-talk-call">
  <header className="ai-talk-call-head">
   <button type="button" className="ai-talk-back" onClick={returnToSetup} aria-label={t("aiTalk.endBack")}>‹</button>
   <div><h1>{heading}</h1><p>{subject}</p></div><time>{clock}</time>
  </header>
  <div className="ai-talk-call-roles">{roles.map((role,index)=><section key={index} data-speaking={speaker===index&&status==="talking"}>
   {avatar(index)}<div><strong>{role.name}</strong><small>{!active?t("aiTalk.ended"):!connections[index]?t("aiTalk.connecting"):speaker===index&&status==="talking"?t("aiTalk.speaking"):t("aiTalk.listening")}</small></div>
  </section>)}</div>
  <section className="ai-talk-transcript" aria-label={t("aiTalk.transcript")} ref={scrollArea} onScroll={e=>{const area=e.currentTarget;followLatest.current=area.scrollHeight-area.scrollTop-area.clientHeight<80}}>
   {!lines.length&&!partial&&<p className="ai-talk-empty" role="status">{status==="connecting"?t("aiTalk.preparing"):active?t("aiTalk.waitingVoice"):t("aiTalk.noTranscript")}</p>}
   {lines.map(line=><article key={line.id} data-learner={line.name==="你"}><strong>{line.name==="你"?t("aiTalk.you"):line.name}{line.interrupted?t("aiTalk.interrupted"):""}</strong><div className="ai-talk-bubble"><p>{line.text||t("aiTalk.noTranscript")}</p>{translation&&line.translation&&<p className="ai-talk-translation">{line.translation}</p>}{translation&&line.translationFailed&&<small>{guestSession?t("aiTalk.quotaTranslation"):t("aiTalk.translationFailed")}</small>}</div></article>)}
   {partial&&speaker>=0&&<article><strong>{roles[speaker].name} · {t("aiTalk.live")}</strong><div className="ai-talk-bubble"><p>{partial}</p></div></article>}
   {guided&&prompt&&<section className="ai-talk-prompt" aria-label={t("aiTalk.hints")}>
    {!isDebate&&<p>{prompt.question}</p>}
    <button type="button" className="ai-talk-hint-toggle" aria-expanded={showHints} onClick={()=>{followLatest.current=true;setShowHints(v=>!v)}}>{showHints?t("aiTalk.hideHints"):t("aiTalk.showHints")}</button>
    {showHints&&<div className="ai-talk-hints">{prompt.hints.map((hint,index)=><p key={hint}>{hint}{isDebate&&translation&&<small className="ai-talk-translation">{DEBATE_HINT_TRANSLATIONS[index]}</small>}</p>)}</div>}
   </section>}
  </section>
  <section className="ai-talk-dock" aria-label={t("aiTalk.control")}>
   {notice&&<p className="ai-talk-notice" role="status">{t("aiTalk."+notice)}</p>}
   <div className="ai-talk-call-status" role="status">{status==="connecting"?t("aiTalk.connecting"):status==="talking"?(isDebate?t("aiTalk.debateStatus"):listening&&joinPending?t("aiTalk.joiningStatus"):t("aiTalk.listenStatus")):status==="interrupting"?t("aiTalk.interruptStatus"):status==="waiting"?t("aiTalk.yourTurn"):status==="recording"?(captureReady?t("aiTalk.recording"):t("aiTalk.openingMic")):t("aiTalk.endCount",{count:learnerTurns})}</div>
   {(isDebate?active&&status!=="connecting":status==="waiting")&&<form className="ai-talk-answer" onSubmit={e=>{e.preventDefault();const live=session.current;if(live&&(isDebate?live.submitInterruptionText(answer):live.submitText(answer)))setAnswer("")}}><input aria-label={t("aiTalk.textAnswer")} placeholder={isDebate?t("aiTalk.debatePlaceholder"):t("aiTalk.answerPlaceholder")} value={answer} maxLength={500} onChange={e=>setAnswer(e.target.value)} disabled={status==="recording"||status==="interrupting"}/><button type="submit" disabled={!answer.trim()||(status!=="waiting"&&!(isDebate&&status==="talking"))}>{t("aiTalk.send")}</button></form>}
   <div className="ai-talk-controls">
    {<button type="button" className="ai-talk-control" aria-pressed={translation} onClick={toggleTranslation}><span aria-hidden="true">文/A</span><small>{translation?t("aiTalk.translationOn"):t("aiTalk.translationOff")}</small></button>}
    {listening&&active&&status==="talking"&&<button type="button" className="ai-talk-control" disabled={joinPending} onClick={()=>{if(session.current?.requestLearnerTurn())setJoinPending(true)}}><span aria-hidden="true">＋</span><small>{joinPending?t("aiTalk.joinPending"):t("aiTalk.joinTalk")}</small></button>}
    {active&&(!listening||status==="waiting"||status==="recording")&&<button type="button" className="ai-talk-control ai-talk-mic" disabled={status!=="waiting"&&!(isDebate&&status==="talking")&&(status!=="recording"||!captureReady)} onClick={()=>status==="recording"?finishRecording():void record()}><span aria-hidden="true">{status==="recording"?"✓":<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/></svg>}</span><small>{status==="recording"?t("aiTalk.sendRecording"):isDebate&&status==="talking"?t("aiTalk.interrupt"):t("aiTalk.speak")}</small></button>}
    {active&&(!listening||status==="waiting"||status==="recording")&&<button type="button" className="ai-talk-control" disabled={status!=="waiting"&&status!=="recording"} onClick={()=>status==="recording"?session.current?.cancelLearner():session.current?.skipLearner()}><span aria-hidden="true">{status==="recording"?"×":"▷"}</span><small>{status==="recording"?t("aiTalk.cancelRecording"):t("aiTalk.keepListening")}</small></button>}
    <button type="button" className="ai-talk-control ai-talk-end" onClick={active?stop:returnToSetup}><span aria-hidden="true">{active?"■":"‹"}</span><small>{active?t("aiTalk.end"):t("aiTalk.backSetup")}</small></button>
   </div>
  </section>
 </main>;
}
