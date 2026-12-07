import {useCallback,useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {ensureLive,type LiveSession,type LiveSessionOptions,type LiveTurn} from "../lib/runtime";
type Balance={availableSeconds:number;reservedSeconds:number};
type Snapshot={free:Balance&{status:string};paid:Balance;freeReady:boolean;paidReady:boolean};
type Source="free"|"paid";
type Phase="idle"|"connecting"|"active"|"closing"|"error";
type Run={session:LiveSession|null;socket:WebSocket|null;done:boolean;settled:boolean;deadline:number};
const clock=(s:number)=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
const API="/api/voice/metered";
const PROTOCOL="koolo-metered-v1";
const validBalance=(v:Balance|undefined)=>Boolean(v&&Number.isSafeInteger(v.availableSeconds)&&v.availableSeconds>=0&&Number.isSafeInteger(v.reservedSeconds)&&v.reservedSeconds>=0);

export function MeteredVoiceAcceptance({onSettlement}:{onSettlement:()=>void}){
 const {i18n}=useTranslation();
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language),copy=(a:string,b:string)=>zh?a:b;
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[phase,setPhase]=useState<Phase>("idle");
 const [source,setSource]=useState<Source>("free"),[max,setMax]=useState("20");
 const [left,setLeft]=useState(0),[used,setUsed]=useState<number|null>(null),[turns,setTurns]=useState<LiveTurn[]>([]);
 const [message,setMessage]=useState("");
 const run=useRef<Run|null>(null),mounted=useRef(false),revision=useRef(0);
 const invalidateRefresh=useCallback(()=>{revision.current++},[]);
 const refresh=useCallback(async()=>{
  const id=++revision.current;
  try{
   const res=await fetch(API,{credentials:"same-origin",cache:"no-store"});
   if(!res.ok)throw Error("Unavailable");
   const data=await res.json() as Snapshot;
   if(data?.free?.status!=="ready"||!validBalance(data.free)||!validBalance(data.paid))throw Error("Unavailable");
   if(mounted.current&&id===revision.current)setSnapshot(data);
  }catch{if(mounted.current&&id===revision.current)setSnapshot(null)}
 },[]);
 useEffect(()=>{
  mounted.current=true;void refresh();
  return()=>{mounted.current=false;invalidateRefresh();const r=run.current;run.current=null;if(r){r.done=true;void r.session?.stop().catch(()=>{});try{r.socket?.close()}catch{}}};
 },[refresh,invalidateRefresh]);
 useEffect(()=>{
  if(phase!=="active")return;
  const tick=()=>{const r=run.current;if(r?.deadline)setLeft(Math.max(0,Math.ceil((r.deadline-performance.now())/1000)))};
  tick();const timer=window.setInterval(tick,250);return()=>window.clearInterval(timer);
 },[phase]);
 const finish=useCallback(async(r:Run)=>{
  if(r.done)return;
  r.done=true;try{await r.session?.stop()}catch{}finally{
   if(run.current===r)run.current=null;
   if(mounted.current){setPhase(r.settled?"idle":"error");setLeft(0);void refresh();onSettlement()}
  }
 },[refresh,onSettlement]);
 const busy=phase==="connecting"||phase==="active"||phase==="closing";
 const seconds=Number(max),cap=source==="free"?300:600;
 const available=snapshot?.[source].availableSeconds??0;
 const allowed=Boolean(snapshot&&(source==="free"?snapshot.freeReady:snapshot.paidReady)&&available>0&&snapshot[source].reservedSeconds===0&&Number.isSafeInteger(seconds)&&seconds>=5&&seconds<=cap);
 async function begin(){
  if(!allowed||run.current||busy)return;
  const r:Run={session:null,socket:null,done:false,settled:false,deadline:0};
  run.current=r;setPhase("connecting");setUsed(null);setLeft(0);setTurns([]);setMessage("");
  try{
   await ensureLive();
   if(r.done||!mounted.current)return;
   let endpoint="wss://"+window.location.host+"/api/voice/metered-socket?seconds="+seconds;
   let protocols:string[]|undefined;
   if(source==="free"){
    const res=await fetch(API,{method:"POST",credentials:"same-origin",cache:"no-store"});
    if(!res.ok)throw Error("Authorization unavailable");
    const data=await res.json() as {ticket?:string};
    if(typeof data.ticket!=="string"||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(data.ticket))throw Error("Authorization unavailable");
    endpoint="wss://p.koolo.app/api/guest/metered?seconds="+seconds;
    protocols=[PROTOCOL,"ticket."+data.ticket];
   }
   if(r.done||!mounted.current)return;
   class RelaySocket extends WebSocket{
    constructor(){
     super(endpoint,protocols);r.socket=this;
     let heartbeat:number|undefined;
     const stopHeartbeat=()=>{if(heartbeat!==undefined){window.clearInterval(heartbeat);heartbeat=undefined}};
     const startHeartbeat=(ms:unknown)=>{
      stopHeartbeat();if(typeof ms!=="number"||!Number.isFinite(ms)||ms<1000||ms>20000)return;
      const beat=()=>{if(r.done||this.readyState!==WebSocket.OPEN){stopHeartbeat();return}try{this.send(JSON.stringify({kooloHeartbeat:true}))}catch{stopHeartbeat();this.close()}};
      heartbeat=window.setInterval(beat,ms);beat();
     };
     this.addEventListener("message",event=>{
      if(r.done||!mounted.current||typeof event.data!=="string")return;
      try{
       const value=JSON.parse(event.data)?.kooloMeter;
       if(value?.type==="active"&&Number.isFinite(value.deadlineMs)&&Number.isFinite(value.serverNowMs)){
        startHeartbeat(value.heartbeatMs);
        r.deadline=performance.now()+Math.max(0,value.deadlineMs-value.serverNowMs);
        setLeft(Math.max(0,Math.ceil((r.deadline-performance.now())/1000)));setPhase("active");
       }else if(value?.type==="closing"){stopHeartbeat();setPhase("closing")}
       else if(value?.type==="settled"&&Number.isSafeInteger(value.usedSeconds)&&value.usedSeconds>=0){
        r.settled=true;setUsed(value.usedSeconds);setPhase("closing");
       }else if(value?.type==="error")setPhase("closing");
      }catch{/* Gemini protocol messages are handled by CrewLive. */}
     });
     this.addEventListener("close",()=>{stopHeartbeat();void finish(r)});
    }
   }
   const options:LiveSessionOptions&{deps:{WebSocket:typeof WebSocket}}={
    system:"你是 Koolo 語音驗收助手。以簡短的繁體中文和使用者自然對話。",openingPrompt:"請簡短打招呼，然後等待使用者說話。",voice:"Sadaltager",volume:1,
    models:["gemini-4-live"],guestAccessToken:"metered-relay-only",maxLiveAttempts:1,connectTimeoutMs:45000,
    deps:{WebSocket:RelaySocket},
    onTranscriptTurn:(_turn,all)=>{if(mounted.current&&!r.done)setTurns(all.slice(-10))},
    onError:()=>{if(mounted.current&&!r.done)setPhase("closing")},
    onTerminal:()=>void finish(r)
   };
   if(!window.CrewLive)throw Error("Voice runtime unavailable");
   r.session=new window.CrewLive.Session(options);
   await r.session.start();
  }catch{void finish(r)}
 }
 function end(){
  const r=run.current;if(!r||r.done)return;
  setPhase("closing");
  if(r.socket?.readyState===WebSocket.OPEN){try{if(r.session&&!r.session.micMuted)r.session.toggleMic();r.socket.send(JSON.stringify({kooloEnd:true}));return}catch{}}
  void finish(r);
 }
 return <section className="panel section koolo-credits-summary" aria-label={copy("正式語音秒數驗收","Real voice metering acceptance")}>
  <h2>{copy("正式語音秒數驗收（管理員）","Real voice metering acceptance (admin)")}</h2>
  <p>{copy("使用正式 D1 餘額與伺服器語音連線。這不是模擬額度，也不使用你的自備 Key。","Uses real D1 balances and a server-relayed voice session, not simulated credits or your personal key.")}</p>
  <p>{copy("會員今日免費可用","Free member time today")}：<strong>{snapshot?clock(snapshot.free.availableSeconds):"—"}</strong> · {copy("預留","Reserved")}：{snapshot?clock(snapshot.free.reservedSeconds):"—"}</p>
  <p>{copy("購買額度可用","Purchased time available")}：<strong>{snapshot?clock(snapshot.paid.availableSeconds):"—"}</strong> · {copy("預留","Reserved")}：{snapshot?clock(snapshot.paid.reservedSeconds):"—"}</p>
  <button type="button" className="btn secondary" disabled={busy} onClick={()=>void refresh()}>{copy("重新整理正式餘額","Refresh actual balance")}</button>
  <label>{copy("驗收額度來源","Acceptance credit source")}<select className="field" value={source} disabled={busy} onChange={e=>setSource(e.target.value==="paid"?"paid":"free")}><option value="free">{copy("會員免費時間","Member free time")}</option><option value="paid">{copy("購買時間","Purchased time")}</option></select></label>
  <label>{copy("本段最長秒數","Maximum segment seconds")}<input className="field" type="number" min={5} max={cap} step={1} value={max} disabled={busy} onChange={e=>setMax(e.target.value)}/></label>
  <div role="status" aria-live="polite">{phase==="active"?copy("伺服器已確認連線","Server confirmed connection"):phase==="connecting"?copy("正在授權與連線","Authorizing and connecting"):phase==="closing"?copy("等待伺服器結算","Awaiting server settlement"):phase==="error"?copy("未收到結算確認。請核對正式餘額，若仍有預留請勿重試。","Settlement not confirmed. Check the actual balance; do not retry while a reservation remains."):copy("準備驗收","Ready")}</div>
  {phase==="active"&&<p>{copy("本段剩餘","Segment remaining")}：<strong>{clock(left)}</strong></p>}
  {used!==null&&<p>{copy("伺服器確認扣除","Server confirmed usage")}：<strong>{used} {copy("秒","seconds")}</strong></p>}
  {busy?<button type="button" className="btn secondary" disabled={phase==="closing"} onClick={end}>{copy("掛斷並結算","End and settle")}</button>:<button type="button" className="btn" disabled={!allowed} onClick={()=>void begin()}>{copy("開始正式驗收通話","Start real acceptance call")}</button>}
  {phase==="active"&&<form onSubmit={e=>{e.preventDefault();if(message.trim()&&run.current?.session?.sendText(message.trim()))setMessage("")}}><input className="field" value={message} onChange={e=>setMessage(e.target.value)} aria-label={copy("測試訊息","Test message")}/><button type="submit" className="btn secondary" disabled={!message.trim()}>{copy("送出","Send")}</button></form>}
  {turns.map((t,i)=><div key={i}>{t.input&&<p>{copy("你","You")}：{t.input}</p>}{t.output&&<p>AI：{t.output}</p>}</div>)}
  <p>{copy("此入口僅驗證單一付費或免費語音連線。一般用戶付費通話、雙連線付費驗收及自動續接仍未啟用。","This entry verifies a single paid or free voice socket. Public paid calls, paid dual-socket acceptance and automatic continuation are not activated.")}</p>
 </section>;
}
