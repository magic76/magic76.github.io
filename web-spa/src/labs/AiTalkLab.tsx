import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {TEACHER_PROFILES} from "../teacher/teacherProfiles";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {defaultActorVoice} from "../live/voiceIdentity";
import {geminiKey,GEMINI_KEY_CHANGED_EVENT} from "../lib/runtime";
import {TalkSession,MODELS,MAX_TURNS,LIMIT_MS,type Mode} from "./talkSession.mjs";
import {SCENARIOS,scenarioFor,type Round,RECORD_MS} from "./guidedTalk.mjs";
import {captureLearner,type LearnerCapture} from "./learnerCapture";
import {DEBATES,debateFor,DEBATE_HINT_TRANSLATIONS} from "./debateTalk.mjs";
import {translateCallSentence} from "../friends/callTranslate";
import "./aiTalk.css";

export function AiTalkLab(){
 const [access,setAccess]=useState<"checking"|"allowed"|"denied">("checking");
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>r.ok?(await r.json() as {admin?:boolean}):null)
   .then(data=>{if(!controller.signal.aborted)setAccess(data?.admin===true?"allowed":"denied")})
   .catch(()=>{if(!controller.signal.aborted)setAccess("denied")});
  return()=>controller.abort();
 },[]);
 return <main className="ai-talk-lab"><Link to="/explore">‹ 探索</Link><header><small>KOOLO / LIVE LAB</small><h1>AI 引導式口說</h1><p>先聽兩位 AI 聊，再輪到你開口。</p></header>
 {access==="allowed"?<Playground/>:<p role="status">{access==="checking"?"確認管理員權限…":"需要管理員權限。請先登入管理員帳號。"}</p>}</main>;
}
const teacherRoles=TEACHER_PROFILES.map(profile=>({key:"teacher:"+profile.id,kind:"teacher" as const,name:profile.name,title:profile.title,voice:defaultActorVoice("teacher",profile),personality:profile.personaPrompt,avatar:profile.avatar,profile}));
const friendRoles=CREW_FRIENDS.map(profile=>({key:"friend:"+profile.id,kind:"friend" as const,name:profile.name,title:profile.titleZh,voice:defaultActorVoice("friend",profile),personality:profile.personality+" "+profile.interaction,avatar:profile.avatar,profile}));
const allRoles=[...teacherRoles,...friendRoles];
type Line={id:number;name:string;text:string;translation?:string;translationFailed?:boolean};
function Playground(){
 const [ids,setIds]=useState(["teacher:james","friend:zoe"]);
 const [practice,setPractice]=useState<"debate"|"guided"|"free">("debate");
 const guided=practice!=="free";
 const isDebate=practice==="debate";
 const [debate,setDebate]=useState("late");
 const [translation,setTranslation]=useState(true);
 const translationJob=useRef<AbortController|null>(null);
 const [scenario,setScenario]=useState("weekend");
 const [prompt,setPrompt]=useState<{round:Round;index:number;total:number}|null>(null);
 const [answer,setAnswer]=useState("");
 const [captureReady,setCaptureReady]=useState(false);
 const [learnerTurns,setLearnerTurns]=useState(0);
 const capture=useRef<{controller:AbortController;handle?:LearnerCapture;timer?:number}|null>(null);
 const [topic,setTopic]=useState("用英文討論 AI 對日常生活的影響");
 const [model,setModel]=useState(MODELS[0]);
 const [mode,setMode]=useState<Mode>("audio");
 const [status,setStatus]=useState<"idle"|"connecting"|"talking"|"waiting"|"recording">("idle");
 const [connections,setConnections]=useState([false,false]);
 const [speaker,setSpeaker]=useState(-1);
 const [lines,setLines]=useState<Line[]>([]);
 const [partial,setPartial]=useState("");
 const [notice,setNotice]=useState("");
 const [seconds,setSeconds]=useState(0);
 const [hasKey,setHasKey]=useState(()=>Boolean(geminiKey()));
 const session=useRef<TalkSession|null>(null);
 const playback=useRef<AudioContext|null>(null);
 const nextPlay=useRef(0);
 const drainTimer=useRef<number|undefined>(undefined);
 const generation=useRef({value:0});
 const started=useRef(0);
 const scrollEnd=useRef<HTMLDivElement>(null);
 const active=status!=="idle";
 const roles=ids.map(id=>allRoles.find(role=>role.key===id)??teacherRoles[0]);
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
  const keyChange=()=>{refresh();stop()};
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
 useEffect(()=>{scrollEnd.current?.scrollIntoView({block:"nearest"})},[lines,partial]);
 async function start(){
  if(session.current||status!=="idle"||ids[0]===ids[1]||(!guided&&!topic.trim()))return;
  const key=geminiKey();
  if(!key){setNotice("請先設定自己的 Gemini API Key。");return}
  const token=++generation.current.value;
  closePlayback();
  translationJob.current?.abort();
  const translations=new AbortController();translationJob.current=translations;
  let lineId=0;
  function appendLine(name:string,text:string){
   if(generation.current.value!==token)return;
   const id=++lineId;
   setLines(old=>[...old,{id,name,text}]);
   if(!translation||!guided||!text.trim()||name==="你")return;
   const apply=(patch:Partial<Line>)=>{if(!translations.signal.aborted&&generation.current.value===token)setLines(old=>old.map(line=>line.id===id?{...line,...patch}:line))};
   void translateCallSentence(text,"English","zh-TW",()=>{},translations.signal).then(value=>apply({translation:value})).catch(()=>apply({translationFailed:true}));
  }
  setStatus("connecting");setNotice("");setLines([]);setPartial("");setSpeaker(-1);setSeconds(0);setConnections([false,false]);setPrompt(null);setAnswer("");setLearnerTurns(0);setCaptureReady(false);
  started.current=Date.now();
  try{
   const ctx=new AudioContext();
   playback.current=ctx;
   await ctx.resume();
   if(generation.current.value!==token||document.hidden){if(playback.current===ctx){closePlayback();setStatus("idle")}return}
   if(ctx.state!=="running")throw Error("AudioContext unavailable");
   nextPlay.current=ctx.currentTime;
   const live=new TalkSession({key,model,mode,topic:isDebate?debateFor(debate).topic+" in English":guided?scenarioFor(scenario).topic+" in English":topic.trim(),guided,scenario,debate:isDebate?debate:undefined,roles:[roles[0],roles[1]]},{
    now:()=>Date.now(),timer:(fn,ms)=>window.setTimeout(fn,ms),clear:id=>window.clearTimeout(id),
    socket:keyValue=>{
     const ws=new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key="+encodeURIComponent(keyValue));
     ws.binaryType="arraybuffer";return ws;
    },
    state:(value,index)=>{if(generation.current.value===token){setStatus(value);setSpeaker(index);setPartial("")}},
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
     source.start(time);nextPlay.current=time+buffer.duration;
     source.onended=()=>source.disconnect();
    },
    playbackDelay:()=>Math.max(0,(nextPlay.current-ctx.currentTime)*1000)+100,
    prompt:(round,index,total)=>{if(generation.current.value===token){setPrompt(round?{round,index,total}:null);setAnswer("")}},
    learner:text=>{if(generation.current.value===token){appendLine("你",text);setLearnerTurns(n=>n+1)}},
    cancelCapture:()=>{
     const recording=capture.current;capture.current=null;
     if(recording){window.clearTimeout(recording.timer);recording.controller.abort()}
     if(generation.current.value===token)setCaptureReady(false);
    },
    turn:(index,text)=>{if(generation.current.value===token){appendLine(roles[index].name,text);setPartial("")}},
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
   if(generation.current.value===token){session.current?.stop("無法開始對談");session.current=null;closePlayback();setStatus("idle");setNotice("無法啟動音訊或連線。請確認瀏覽器、網路與 Gemini Key。")}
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
 return <>
  {!hasKey&&<p role="status">此實驗只使用個人 Gemini API Key。<Link to="/account#settings-gemini">設定 Key</Link></p>}
  <div className="ai-talk-roles">{roles.map((role,index)=><section key={index} data-speaking={speaker===index}>
   {role.kind==="teacher"?<TeacherAvatar profile={role.profile} className="ai-talk-teacher-avatar" decorative/>:<img src={role.avatar} alt="" width="100" height="100"/>}
   <label>AI {index+1} · {role.kind==="teacher"?"老師":"朋友"}<select value={ids[index]} disabled={active} onChange={e=>setIds(old=>old.map((v,i)=>i===index?e.target.value:v))}>
    <optgroup label="AI 老師">{teacherRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {r.title}</option>)}</optgroup>
    <optgroup label="AI 朋友">{friendRoles.map(r=><option key={r.key} value={r.key} disabled={r.key===ids[1-index]}>{r.name} · {r.title}</option>)}</optgroup>
   </select></label>
   <small>WS {index+1} · {connections[index]?"已連線":"未連線"}{speaker===index?" · 發言中":active&&connections[index]?" · 聆聽中":""}</small>
  </section>)}</div>
  <div className="ai-talk-options">
   <label>練習模式<select value={practice} disabled={active} onChange={e=>setPractice(e.target.value as typeof practice)}><option value="debate">你來評評理</option><option value="guided">引導式英文口說</option><option value="free">雙 AI 自由對談</option></select></label>
   {isDebate?<label>討論話題<select value={debate} disabled={active} onChange={e=>setDebate(e.target.value)}>{DEBATES.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>:guided?<label>練習情境<select value={scenario} disabled={active} onChange={e=>setScenario(e.target.value)}>{SCENARIOS.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>:<label>主題與語言<textarea value={topic} maxLength={500} disabled={active} onChange={e=>setTopic(e.target.value)} rows={2}/></label>}
   {guided&&<label className="ai-talk-translation-toggle"><input type="checkbox" checked={translation} disabled={active} onChange={e=>setTranslation(e.target.checked)}/> 顯示繁體中文翻譯</label>}
   <label>模型<select value={model} disabled={active} onChange={e=>setModel(e.target.value)}>{MODELS.map(m=><option key={m}>{m}</option>)}</select></label>
   {!guided&&<label>轉送模式<select value={mode} disabled={active} onChange={e=>setMode(e.target.value as Mode)}><option value="audio">PCM 音訊 → 音訊（實驗）</option><option value="text">字幕 → 語音（對照）</option></select></label>}
  </div>
  <div className="ai-talk-actions"><button className="btn" disabled={active||!hasKey||(!guided&&!topic.trim())||ids[0]===ids[1]} onClick={()=>void start()}>{guided?"開始練習":"開始對談"}</button><button className="btn secondary" onClick={stop}>停止</button><span role="status">{status==="connecting"?"連線中":status==="talking"?(isDebate?"AI 討論中":"AI 示範／回應中"):status==="waiting"?"輪到你":status==="recording"?"錄音中":"待機"} · {seconds}s · {lines.filter(line=>line.name!=="你").length}/{MAX_TURNS} 次{guided?" · 你的回答 "+learnerTurns+" 次":""}</span></div>
  {notice&&<p role="status">{notice}</p>}
  {guided&&prompt&&<section className="ai-talk-prompt" aria-label="你的口說練習">
   <small>{isDebate?"你怎麼看？":`輪到你 · 第 ${prompt.index}/${prompt.total} 題`}</small>
   <h2>{prompt.round.question}</h2>
   {isDebate&&translation&&lines.filter(line=>line.name!=="你").at(-1)?.translation&&<p className="ai-talk-translation">{lines.filter(line=>line.name!=="你").at(-1)?.translation}</p>}
   <p>不知道怎麼說？可以參考這些句子，也可以自由回答。</p>
   <div className="ai-talk-hints">{prompt.round.hints.map((hint,index)=><p key={hint}>{hint}{isDebate&&translation&&<small className="ai-talk-translation">{DEBATE_HINT_TRANSLATIONS[index]}</small>}</p>)}</div>
   <div className="ai-talk-actions">
    {status==="recording"?<><button className="btn" disabled={!captureReady} onClick={finishRecording}>{captureReady?"說完了 · 送出":"開啟麥克風中…"}</button><button className="btn secondary" onClick={()=>session.current?.cancelLearner()}>取消錄音</button></>:<><button className="btn" disabled={status!=="waiting"} onClick={()=>void record()}>開口回答</button><button className="btn secondary" disabled={status!=="waiting"} onClick={()=>session.current?.skipLearner()}>我先聽</button></>}
   </div>
   {status==="waiting"&&<><form className="ai-talk-answer" onSubmit={e=>{e.preventDefault();if(session.current?.submitText(answer))setAnswer("")}}><input aria-label="文字回答" placeholder="也可以輸入自己的回答" value={answer} maxLength={500} onChange={e=>setAnswer(e.target.value)}/><button className="btn secondary" disabled={!answer.trim()}>送出</button></form><small>{isDebate?"約 15 秒未回答，AI 會自然繼續討論。":"約 15 秒未回答，AI 會再示範，不會算答錯。"}</small></>}
   {status==="recording"&&<small>最多錄音 20 秒；只在此時使用麥克風。</small>}
  </section>}
  <section className="ai-talk-transcript" aria-label="對談字幕"><h2>即時字幕</h2>{!lines.length&&!partial&&<p>開始後，兩個 AI 將先示範，再邀請你加入。</p>}
   {lines.map(line=><article key={line.id}><strong>{line.name}</strong><p>{line.text||"（沒有收到字幕）"}</p>{translation&&line.translation&&<p className="ai-talk-translation">{line.translation}</p>}{translation&&line.translationFailed&&<small>翻譯暫時無法使用</small>}</article>)}
   {partial&&speaker>=0&&<article><strong>{roles[speaker].name} · 即時</strong><p>{partial}</p></article>}<div ref={scrollEnd}/>
  </section>
  <p className="ai-talk-note">管理員 BYOK 實驗，最多 180 秒或 20 次發言。不使用免費語音票券或額外後端。引導模式使用字幕傳遞情境；你的語音回答使用 PCM，只有點擊錄音才會開啟麥克風。切到背景或任一 WS 出錯會結束。兩條連線各自使用 Gemini API 額度；開啟翻譯另使用 Gemini 文字 API，字幕不儲存。</p>
 </>;
}
