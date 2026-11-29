import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {TEACHER_PROFILES} from "../teacher/teacherProfiles";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {defaultActorVoice} from "../live/voiceIdentity";
import {geminiKey,GEMINI_KEY_CHANGED_EVENT} from "../lib/runtime";
import {TalkSession,MODELS,MAX_TURNS,LIMIT_MS,type Mode} from "./talkSession.mjs";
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
 return <main className="ai-talk-lab"><Link to="/explore">‹ 探索</Link><header><small>KOOLO / LIVE LAB</small><h1>AI 雙人對談</h1><p>兩個獨立 Live Session，真正互相聽見對方。</p></header>
 {access==="allowed"?<Playground/>:<p role="status">{access==="checking"?"確認管理員權限…":"需要管理員權限。請先登入管理員帳號。"}</p>}</main>;
}
const teacherRoles=TEACHER_PROFILES.map(profile=>({key:"teacher:"+profile.id,kind:"teacher" as const,name:profile.name,title:profile.title,voice:defaultActorVoice("teacher",profile),personality:profile.personaPrompt,avatar:profile.avatar,profile}));
const friendRoles=CREW_FRIENDS.map(profile=>({key:"friend:"+profile.id,kind:"friend" as const,name:profile.name,title:profile.titleZh,voice:defaultActorVoice("friend",profile),personality:profile.personality+" "+profile.interaction,avatar:profile.avatar,profile}));
const allRoles=[...teacherRoles,...friendRoles];
type Line={name:string;text:string};
function Playground(){
 const [ids,setIds]=useState(["teacher:james","friend:zoe"]);
 const [topic,setTopic]=useState("用英文討論 AI 對日常生活的影響");
 const [model,setModel]=useState(MODELS[0]);
 const [mode,setMode]=useState<Mode>("audio");
 const [status,setStatus]=useState<"idle"|"connecting"|"talking">("idle");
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
  const stop=()=>{if(session.current){session.current.stop("頁面離開");return}generation.current.value++;window.clearTimeout(drainTimer.current);const ctx=playback.current;playback.current=null;if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});setStatus("idle");};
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
   session.current?.stop("頁面離開");
   session.current=null;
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
  if(session.current||status!=="idle"||ids[0]===ids[1]||!topic.trim())return;
  const key=geminiKey();
  if(!key){setNotice("請先設定自己的 Gemini API Key。");return}
  const token=++generation.current.value;
  closePlayback();
  setStatus("connecting");setNotice("");setLines([]);setPartial("");setSpeaker(-1);setSeconds(0);setConnections([false,false]);
  started.current=Date.now();
  try{
   const ctx=new AudioContext();
   playback.current=ctx;
   await ctx.resume();
   if(generation.current.value!==token||document.hidden){if(playback.current===ctx){closePlayback();setStatus("idle")}return}
   if(ctx.state!=="running")throw Error("AudioContext unavailable");
   nextPlay.current=ctx.currentTime;
   const live=new TalkSession({key,model,mode,topic:topic.trim(),roles:[roles[0],roles[1]]},{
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
    turn:(index,text)=>{if(generation.current.value===token){setLines(old=>[...old,{name:roles[index].name,text}]);setPartial("")}},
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
 function stop(){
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
   <label>主題與語言<textarea value={topic} maxLength={500} disabled={active} onChange={e=>setTopic(e.target.value)} rows={2}/></label>
   <label>模型<select value={model} disabled={active} onChange={e=>setModel(e.target.value)}>{MODELS.map(m=><option key={m}>{m}</option>)}</select></label>
   <label>轉送模式<select value={mode} disabled={active} onChange={e=>setMode(e.target.value as Mode)}><option value="audio">PCM 音訊 → 音訊（實驗）</option><option value="text">字幕 → 語音（對照）</option></select></label>
  </div>
  <div className="ai-talk-actions"><button className="btn" disabled={active||!hasKey||!topic.trim()||ids[0]===ids[1]} onClick={()=>void start()}>開始對談</button><button className="btn secondary" onClick={stop}>停止</button><span role="status">{status==="connecting"?"連線中":status==="talking"?"對談中":"待機"} · {seconds}s · {lines.length}/{MAX_TURNS} 次</span></div>
  {notice&&<p role="status">{notice}</p>}
  <section className="ai-talk-transcript" aria-label="對談字幕"><h2>即時字幕</h2>{!lines.length&&!partial&&<p>開始後，兩個 AI 將輪流發言。</p>}
   {lines.map((line,index)=><article key={index}><strong>{line.name}</strong><p>{line.text||"（沒有收到字幕）"}</p></article>)}
   {partial&&speaker>=0&&<article><strong>{roles[speaker].name} · 即時</strong><p>{partial}</p></article>}<div ref={scrollEnd}/>
  </section>
  <p className="ai-talk-note">管理員 BYOK 實驗，最多 180 秒或 20 次發言。不使用免費語音票券、麥克風或額外後端。切到背景或任一 WS 出錯會結束。兩條連線各自使用 Gemini API 額度；字幕不儲存。</p>
 </>;
}
