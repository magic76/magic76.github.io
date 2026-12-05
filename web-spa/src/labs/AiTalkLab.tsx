import {trackUsageEvent} from "../analytics/usage";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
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
import "./aiTalk.css";

export function AiTalkLab(){
 const access=useAiTalkAvailability();
 return access.allowed?<Playground admin={access.admin}/>:<main className="ai-talk-lab ai-talk-setup"><Link to="/learn">‹ 學習</Link><h1>雙 AI 對談</h1><p role="status">{access.checking?"確認可用服務…":"免費試用目前無法使用。你可以設定自己的 Gemini API Key。"}</p>{!access.checking&&<Link to="/account?returnTo=%2Flab%2Fai-talk#settings-gemini">設定 Key</Link>}</main>;
}
const teacherRoles=TEACHER_PROFILES.map(profile=>({key:"teacher:"+profile.id,kind:"teacher" as const,name:profile.name,title:profile.title,voice:defaultActorVoice("teacher",profile),personality:profile.personaPrompt,avatar:profile.avatar,profile}));
const friendRoles=CREW_FRIENDS.map(profile=>({key:"friend:"+profile.id,kind:"friend" as const,name:profile.name,title:profile.titleZh,voice:defaultActorVoice("friend",profile),personality:profile.personality+" "+profile.interaction,avatar:profile.avatar,profile}));
const allRoles=[...teacherRoles,...friendRoles];
type Line={id:number;name:string;text:string;translation?:string;translationFailed?:boolean;interrupted?:boolean};
function Playground({admin}:{admin:boolean}){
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
 const [topic,setTopic]=useState("用英文討論 AI 對日常生活的影響");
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
 const selectedDebate=debateFor(debate,customTopic);
 const heading=isDebate?"你來評評理":guided?"三人情境會話":"沉浸式聽力";
 const subject=isDebate?selectedDebate?.title||"自訂話題":guided?SCENARIOS.find(item=>item.id===scenario)?.title||"英文口說":topic;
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
  if(!grant&&!key){setNotice("請先設定自己的 Gemini API Key。");return}
  if(grant&&Date.parse(grant.expiresAt)<=Date.now()){if(preparedContext&&preparedContext.state!=="closed")void preparedContext.close().catch(()=>{});setNotice("免費憑證已過期，請重新檢查額度。");return}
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
   const limitMs=grant?Math.min(LIMIT_MS,grant.seconds*1000,Date.parse(grant.expiresAt)-Date.now()):LIMIT_MS;
   if(!Number.isFinite(limitMs)||limitMs<=0)throw Error("Expired discussion grant");
   const scheduledSources=new Set<AudioBufferSourceNode>();
   let voiceUsageReported=false;
   const live=new TalkSession({key,model:selectedModel,limitMs,topic:isDebate?(debate==="custom"?"Custom discussion in English":(selectedDebate?.topic||"Discussion")+" in English"):guided?scenarioFor(scenario).topic+" in English":topic.trim(),guided,listening,scenario,debate:isDebate?debate:undefined,customTopic:isDebate&&debate==="custom"?customTopic:undefined,roles:selectedRoles},{
    now:()=>Date.now(),timer:(fn,ms)=>window.setTimeout(fn,ms),clear:id=>window.clearTimeout(id),
    socket:(keyValue,socketModel,index)=>{
     const credential=grant?(index===0?grant.token:grant.partnerToken):keyValue;
     const url=grant?"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=":"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage."+(socketModel===EXPERIMENTAL_LIVE_MODEL?"v1beta":"v1alpha")+".GenerativeService.BidiGenerateContent?key=";
     const ws=new WebSocket(url+encodeURIComponent(credential));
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
     session.current=null;setStatus("idle");setSpeaker(-1);setPartial("");setNotice(reason);
     if(drain&&playback.current===ctx)drainTimer.current=window.setTimeout(()=>{if(playback.current===ctx)closePlayback()},Math.max(0,(nextPlay.current-ctx.currentTime)*1000)+100);
     else closePlayback();
    }
   });
   session.current=live;
   live.start();
  }catch{
   if(generation.current.value===token){session.current?.stop("無法開始對談");session.current=null;closePlayback();setStatus("idle");setNotice(grant?"免費討論連線失敗，請確認網路。":"無法啟動音訊或連線。請確認瀏覽器、網路與 Gemini Key。")}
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
   if(!pcm||!session.current?.submitAudio(pcm)){setNotice("沒有錄到足夠的語音，可以再試一次或先聽。");session.current?.cancelLearner()}
  }catch{setNotice("錄音處理失敗，請再試一次。");session.current?.cancelLearner()}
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
   setNotice("無法使用麥克風。你仍可用文字回答或繼續聽。");live.cancelLearner();
  }
 }
 function stop(){
  translationJob.current?.abort();
  if(session.current){session.current.stop("手動結束");return}
  generation.current.value++;closePlayback();setStatus("idle");setSpeaker(-1);setNotice("手動結束");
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
  <header className="ai-talk-setup-head"><Link to="/learn" className="ai-talk-back">‹ 學習</Link><h1>雙 AI 對談</h1><p>先聽兩位 AI 自然對話，再依你的節奏加入。</p></header>
  {notice&&<p className="ai-talk-key" role="status">{notice}</p>}
  <fieldset className="ai-talk-setup-fields" disabled={guestPreparing}>
  <section className="ai-talk-setup-section" aria-label="練習方式"><h2>想怎麼練習？</h2>
   <div className="ai-talk-topic-list" role="group" aria-label="練習模式">
    {([{id:"debate",title:"你來評評理",desc:"聽不同觀點，再分享你的想法"},{id:"free",title:"沉浸式聽力",desc:"自然對談，想說時再加入"},{id:"guided",title:"三人情境會話",desc:"聽示範，在生活情境中開口"}] as const).map(item=><button type="button" key={item.id} aria-pressed={practice===item.id} disabled={item.id!=="debate"&&(!admin||!hasKey)} onClick={()=>selectPractice(item.id)}><span><strong>{item.title}</strong><br/><small>{item.desc}{item.id!=="debate"&&(!admin||!hasKey)?" · 管理員 BYOK 測試":""}</small></span><span aria-hidden="true">{practice===item.id?"✓":"○"}</span></button>)}
   </div>
  </section>
  <section className="ai-talk-setup-section" aria-label="選擇角色"><h2>今天想跟誰聊？</h2>
   <div className="ai-talk-roles">{roles.map((role,index)=><section key={index}>
    {avatar(index)}<strong>{role.name}</strong><small>{role.kind==="teacher"?"AI 老師":"AI 朋友"} · {role.title}</small>
    <label className="ai-talk-role-picker"><span>更換角色</span><select aria-label={"更換角色 "+(index+1)} value={ids[index]} onChange={e=>setIds(old=>old.map((v,i)=>i===index?e.target.value:v))}>
     <optgroup label="AI 老師">{teacherRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {r.title}</option>)}</optgroup>
     <optgroup label="AI 朋友">{friendRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {r.title}</option>)}</optgroup>
    </select></label>
   </section>)}</div>
  </section>
  <section className="ai-talk-setup-section" aria-label="選擇話題"><h2>選個有趣的話題</h2>
   {isDebate?<><div className="ai-talk-topic-list" role="group" aria-label="討論話題">
    {DEBATES.map(item=><button type="button" key={item.id} aria-pressed={debate===item.id} onClick={()=>setDebate(item.id)}><span>{item.title}</span><span aria-hidden="true">{debate===item.id?"✓":"○"}</span></button>)}
    <button type="button" aria-pressed={debate==="custom"} onClick={()=>setDebate("custom")}><span>＋ 自訂話題</span><span aria-hidden="true">{debate==="custom"?"✓":"○"}</span></button>
   </div>{debate==="custom"&&<label className="ai-talk-custom"><span>你想討論什麼？（中文或英文）</span><textarea value={customTopic} maxLength={CUSTOM_TOPIC_LIMIT} rows={2} onChange={e=>setCustomTopic(e.target.value)} placeholder="例如：AI 會不會取代人類的工作？"/><small>{customTopic.length}/{CUSTOM_TOPIC_LIMIT}</small></label>}</>:guided?<label>練習情境<select value={scenario} onChange={e=>setScenario(e.target.value)}>{SCENARIOS.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>:<label>主題與語言<textarea value={topic} maxLength={500} onChange={e=>setTopic(e.target.value)} rows={2}/></label>}
  </section>
  {<label className="ai-talk-translation-toggle"><input type="checkbox" checked={translation} onChange={toggleTranslation}/> 顯示繁體中文翻譯</label>}
  {admin&&hasKey&&<details className="ai-talk-advanced"><summary>進階設定</summary><div className="ai-talk-options">
   <p className="ai-talk-note">管理員 BYOK 測試：最多 {LIMIT_MS/1000} 秒或 {MAX_TURNS} 次 AI 發言。兩條連線使用 Gemini API 額度；翻譯另使用文字 API。不使用免費額度，字幕不儲存。離開頁面或切到背景會停止。</p>
  </div></details>}
  </fieldset>
  {hasKey?<button className="btn ai-talk-start" disabled={!readyToStart} onClick={()=>void start()}>{isDebate?"加入討論":guided?"開始練習":"開始聽力"}</button>:isDebate?<GuestDiscussionStarter disabled={!validSelection} onBusy={setGuestPreparing} onGrant={start}/>:<p role="status">這個實驗模式需要個人 Key。<button type="button" className="btn secondary" onClick={()=>selectPractice("debate")}>返回評評理</button></p>}
 </main>;
 return <main className="ai-talk-lab ai-talk-call">
  <header className="ai-talk-call-head">
   <button type="button" className="ai-talk-back" onClick={returnToSetup} aria-label="結束並返回設定">‹</button>
   <div><h1>{heading}</h1><p>{subject}</p></div><time>{clock}</time>
  </header>
  <div className="ai-talk-call-roles">{roles.map((role,index)=><section key={index} data-speaking={speaker===index&&status==="talking"}>
   {avatar(index)}<div><strong>{role.name}</strong><small>{!active?"已結束":!connections[index]?"連線中":speaker===index&&status==="talking"?"回應中":"聆聽中"}</small></div>
  </section>)}</div>
  <section className="ai-talk-transcript" aria-label="對談字幕" ref={scrollArea} onScroll={e=>{const area=e.currentTarget;followLatest.current=area.scrollHeight-area.scrollTop-area.clientHeight<80}}>
   {!lines.length&&!partial&&<p className="ai-talk-empty" role="status">{status==="connecting"?"正在連線，準備加入討論…":active?"等待 AI 開口…":"沒有收到字幕"}</p>}
   {lines.map(line=><article key={line.id} data-learner={line.name==="你"}><strong>{line.name}{line.interrupted?" · 已打斷（部分字幕）":""}</strong><div className="ai-talk-bubble"><p>{line.text||"（沒有收到字幕）"}</p>{translation&&line.translation&&<p className="ai-talk-translation">{line.translation}</p>}{translation&&line.translationFailed&&<small>{guestSession?"文字額度不足或翻譯暫時無法使用":"翻譯暫時無法使用"}</small>}</div></article>)}
   {partial&&speaker>=0&&<article><strong>{roles[speaker].name} · 即時</strong><div className="ai-talk-bubble"><p>{partial}</p></div></article>}
   {guided&&prompt&&<section className="ai-talk-prompt" aria-label="回答提示">
    {!isDebate&&<p>{prompt.question}</p>}
    <button type="button" className="ai-talk-hint-toggle" aria-expanded={showHints} onClick={()=>{followLatest.current=true;setShowHints(v=>!v)}}>{showHints?"收起回答提示":"不知道怎麼說？看看回答提示"}</button>
    {showHints&&<div className="ai-talk-hints">{prompt.hints.map((hint,index)=><p key={hint}>{hint}{isDebate&&translation&&<small className="ai-talk-translation">{DEBATE_HINT_TRANSLATIONS[index]}</small>}</p>)}</div>}
   </section>}
  </section>
  <section className="ai-talk-dock" aria-label="對談控制">
   {notice&&<p className="ai-talk-notice" role="status">{notice==="手動結束"?"對談已結束":notice==="180-second limit"||notice==="20-turn limit"||notice==="Guided practice complete"?"本次練習已完成":notice}</p>}
   <div className="ai-talk-call-status" role="status">{status==="connecting"?"正在連線":status==="talking"?(isDebate?"聽聽兩位 AI 怎麼說，也可以隨時插話":listening&&joinPending?"等待自然停頓，接著換你說":"聽聽兩位 AI 怎麼說"):status==="interrupting"?"等待 AI 接續對談":status==="waiting"?"輪到你分享想法":status==="recording"?(captureReady?"錄音中，說完後送出":"正在開啟麥克風"):`已結束 · 你回答了 ${learnerTurns} 次`}</div>
   {(isDebate?active&&status!=="connecting":status==="waiting")&&<form className="ai-talk-answer" onSubmit={e=>{e.preventDefault();const live=session.current;if(live&&(isDebate?live.submitInterruptionText(answer):live.submitText(answer)))setAnswer("")}}><input aria-label="文字回答" placeholder={isDebate?"輸入想法，隨時加入討論…":"或輸入你的想法…"} value={answer} maxLength={500} onChange={e=>setAnswer(e.target.value)} disabled={status==="recording"||status==="interrupting"}/><button type="submit" disabled={!answer.trim()||(status!=="waiting"&&!(isDebate&&status==="talking"))}>送出</button></form>}
   <div className="ai-talk-controls">
    {<button type="button" className="ai-talk-control" aria-pressed={translation} onClick={toggleTranslation}><span aria-hidden="true">譯</span><small>{translation?"翻譯開":"翻譯關"}</small></button>}
    {listening&&active&&status==="talking"&&<button type="button" className="ai-talk-control" disabled={joinPending} onClick={()=>{if(session.current?.requestLearnerTurn())setJoinPending(true)}}><span aria-hidden="true">＋</span><small>{joinPending?"準備加入":"加入對話"}</small></button>}
    {active&&(!listening||status==="waiting"||status==="recording")&&<button type="button" className="ai-talk-control ai-talk-mic" disabled={status!=="waiting"&&!(isDebate&&status==="talking")&&(status!=="recording"||!captureReady)} onClick={()=>status==="recording"?finishRecording():void record()}><span aria-hidden="true">{status==="recording"?"✓":<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/></svg>}</span><small>{status==="recording"?"說完送出":isDebate&&status==="talking"?"插話":"開口回答"}</small></button>}
    {active&&(!listening||status==="waiting"||status==="recording")&&<button type="button" className="ai-talk-control" disabled={status!=="waiting"&&status!=="recording"} onClick={()=>status==="recording"?session.current?.cancelLearner():session.current?.skipLearner()}><span aria-hidden="true">{status==="recording"?"×":"▷"}</span><small>{status==="recording"?"取消錄音":"繼續聽"}</small></button>}
    <button type="button" className="ai-talk-control ai-talk-end" onClick={active?stop:returnToSetup}><span aria-hidden="true">{active?"■":"‹"}</span><small>{active?"結束":"返回設定"}</small></button>
   </div>
  </section>
 </main>;
}
