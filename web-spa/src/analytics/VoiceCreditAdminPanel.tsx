import {useRef,useState} from "react";
import {formatPaidVoiceTime} from "../lib/voiceHistory.mjs";
type Member={userId:string;displayName:string;email:string|null;availableSeconds:number;reservedSeconds:number;version:number;purchasedSeconds:number;consumedSeconds:number};
type Audit={id:string;actorUserId:string;reason:string;deltaSeconds:number;beforeSeconds:number;afterSeconds:number;createdAt:number};
type FreeBalance={status:"ready";day:string;dailySeconds:number;availableSeconds:number;reservedSeconds:number}|{status:"invalid"|"unavailable"};
type FreeAudit={id:string;actorUserId:string;day:string;beforeSeconds:number;afterSeconds:number;createdAt:number};
type FreeVoice={balance:FreeBalance;history:FreeAudit[];maxRemainingSeconds?:number};
type Lookup={members:Member[];history:Audit[];freeVoice?:FreeVoice|null};
type Adjustment={userId:string;operationId:string;deltaSeconds:number;expectedVersion:number;reason:string};
const endpoint="/api/usage/voice-credits";
const time=(seconds:number)=>formatPaidVoiceTime(seconds,"zh-TW");
export function VoiceCreditAdminPanel(){
 const [query,setQuery]=useState(""),[members,setMembers]=useState<Member[]>([]),[selected,setSelected]=useState<Member|null>(null),[history,setHistory]=useState<Audit[]>([]);
 const [minutes,setMinutes]=useState(""),[reason,setReason]=useState(""),[direction,setDirection]=useState<"add"|"subtract">("add");
 const [freeVoice,setFreeVoice]=useState<FreeVoice|null>(null),[freeSeconds,setFreeSeconds]=useState("15");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const lock=useRef(false),pending=useRef<Adjustment|null>(null);
 async function lookup(value:string,select=false){
  const response=await fetch(endpoint+"?q="+encodeURIComponent(value),{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw new Error(response.status===403?"請使用已授權的 Koolo Google 管理員帳號登入":"會員查詢失敗");
  const data=await response.json() as Lookup;
  setMembers(data.members);setSelected(select?data.members.find(m=>m.userId===value)??null:null);setHistory(data.history);setFreeVoice(select?data.freeVoice??null:null);
  if(!data.members.length)setMessage("找不到會員");
 }
 async function search(value:string,select=false){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError(false);setMessage("");setSelected(null);setMembers([]);setHistory([]);setFreeVoice(null);setFreeSeconds("15");pending.current=null;
  try{await lookup(value,select)}catch(e){setError(true);setMessage(e instanceof Error?e.message:"查詢失敗")}
  finally{lock.current=false;setBusy(false)}
 }
 const freeBalance=freeVoice?.balance;
 const freeMax=freeVoice?.maxRemainingSeconds??300;
 const freeAmount=Number(freeSeconds);
 const freeValid=!!selected&&freeBalance?.status==="ready"&&freeBalance.reservedSeconds===0&&freeSeconds.trim()!==""&&Number.isInteger(freeAmount)&&freeAmount>=0&&freeAmount<=freeMax;
 async function applyFree(){
  if(lock.current||!selected||!freeValid||freeBalance?.status!=="ready")return;
  if(!window.confirm("確認將 "+selected.displayName+" 今日剩餘免費通話設定為 "+freeAmount+" 秒？"))return;
  lock.current=true;setBusy(true);setError(false);setMessage("");
  try{
   const response=await fetch(endpoint,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"set_free_voice",userId:selected.userId,operationId:crypto.randomUUID(),remainingSeconds:freeAmount,day:freeBalance.day})});
   if(!response.ok)throw new Error(response.status===409?"免費通話尚未結算、日期已變更或會員目前不適用，請重新確認":"未能確認設定結果，請重新讀取餘額");
   const data=await response.json();
   if(!["adjusted","duplicate"].includes(data.status))throw new Error("免費額度設定失敗");
   await lookup(selected.userId,true);setMessage("今日免費額度已設定");
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:"操作失敗");try{await lookup(selected.userId,true)}catch{setFreeVoice(null)}}
  finally{lock.current=false;setBusy(false)}
 }
 const amount=Number(minutes),delta=amount*60*(direction==="add"?1:-1);
 const valid=!!selected&&Number.isInteger(amount)&&amount>=1&&amount<=1440&&!!reason.trim()&&reason.trim().length<=300&&selected.availableSeconds+delta>=0;
 async function apply(){
  if(lock.current||!selected||!valid)return;
  const current={userId:selected.userId,deltaSeconds:delta,expectedVersion:selected.version,reason:reason.trim()};
  const prior=pending.current;
  const same=prior&&prior.userId===current.userId&&prior.deltaSeconds===current.deltaSeconds&&prior.expectedVersion===current.expectedVersion&&prior.reason===current.reason;
  if(!same&&!window.confirm("確認調整 "+selected.displayName+"（"+selected.userId+"） "+(delta>0?"+":"−")+amount+" 分鐘？"))return;
  const input=same?prior:{...current,operationId:crypto.randomUUID()};
  pending.current=input;lock.current=true;setBusy(true);setError(false);setMessage("");
  try{
   const response=await fetch(endpoint,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
   if(response.status===409){pending.current=null;await lookup(selected.userId,true);throw new Error("餘額已變更或不足，請重新確認後調整")}
   if(!response.ok)throw new Error("未能確認操作結果；請以相同內容重試，勿重複另行贈送");
   pending.current=null;setMinutes("");setReason("");
   try{await lookup(selected.userId,true);setMessage("額度調整成功")}
   catch{setSelected(null);setMessage("額度已調整，但重新讀取失敗，請再次搜尋會員")}
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:"操作失敗")}
  finally{lock.current=false;setBusy(false)}
 }
 return <section className="panel section" aria-label="會員額度管理">
  <div className="section-head"><h2>會員額度管理</h2></div>
  <p>以完整 Google 驗證 Email 或會員 ID 搜尋。贈送額度不建立付款訂單，扣除不影響進行中的通話。</p>
  <form className="usage-toolbar" onSubmit={e=>{e.preventDefault();void search(query.trim())}}>
   <label>會員 Email／ID <input className="field" value={query} maxLength={254} onChange={e=>setQuery(e.target.value)} disabled={busy} required/></label>
   <button type="submit" disabled={busy||!query.trim()}>搜尋</button>
  </form>
  {members.length>0&&!selected&&<div className="usage-feature-list">{members.map(m=><button key={m.userId} type="button" disabled={busy} onClick={()=>void search(m.userId,true)} style={{overflowWrap:"anywhere"}}>{m.displayName} · {m.email||m.userId} · {time(m.availableSeconds)}</button>)}</div>}
  {selected&&<>
   <h3 style={{overflowWrap:"anywhere"}}>{selected.displayName} · {selected.email||selected.userId}</h3>
   <div className="usage-feature-list">
    {[["可用餘額",selected.availableSeconds],["通話預留",selected.reservedSeconds],["累計儲值",selected.purchasedSeconds],["累計使用",selected.consumedSeconds]].map(([label,value])=><div className="usage-feature" key={label}><span>{label}</span><strong>{time(Number(value))}</strong></div>)}
   </div>
   <form onSubmit={e=>{e.preventDefault();void apply()}}>
    <div className="usage-toolbar">
     <label>異動類型 <select className="field" value={direction} onChange={e=>setDirection(e.target.value==="add"?"add":"subtract")} disabled={busy}><option value="add">增加</option><option value="subtract">扣除</option></select></label>
     <label>分鐘 <input className="field" type="number" min="1" max="1440" step="1" value={minutes} onChange={e=>setMinutes(e.target.value)} required disabled={busy}/></label>
    </div>
    <label>調整原因 <textarea className="field" value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} required disabled={busy}/></label>
    {valid&&<p>調整後可用餘額：{time(selected.availableSeconds+delta)}</p>}
    <button type="submit" disabled={busy||!valid}>確認調整</button>
   </form>
   <h3>免費轉付費驗收</h3>
   {freeBalance?.status==="ready"?<>
    <p>今日剩餘免費：{freeBalance.availableSeconds} 秒（預留 {freeBalance.reservedSeconds} 秒）。可設定 0–{freeMax} 秒，不變更付費餘額，台灣午夜重置。</p>
    <form onSubmit={e=>{e.preventDefault();void applyFree()}}>
     <label>今日免費剩餘秒數 <input className="field" type="number" min="0" max={freeMax} step="1" required value={freeSeconds} onChange={e=>setFreeSeconds(e.target.value)} disabled={busy}/></label>
     <div className="usage-toolbar">{[...new Set([0,15,30,60,300,freeMax])].map(n=><button key={n} type="button" disabled={busy} onClick={()=>setFreeSeconds(String(n))}>{n} 秒</button>)}</div>
     {freeBalance.reservedSeconds>0&&<p>請先結束並結算免費通話。</p>}
     <button type="submit" disabled={busy||!freeValid}>套用免費秒數</button>
    </form>
   </>:<p>目前無法讀取免費額度，請重新查詢。</p>}
   <h3>免費額度設定紀錄</h3>
   {!freeVoice?.history.length?<p>尚無紀錄</p>:<div className="usage-feature-list">{freeVoice.history.map(row=><article key={row.id} style={{overflowWrap:"anywhere"}}><strong>{row.beforeSeconds} → {row.afterSeconds} 秒</strong><p>{row.day} · {new Date(row.createdAt*1000).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}</p><small>操作者：{row.actorUserId}</small></article>)}</div>}
   <h3>最近調整紀錄</h3>
   {history.length===0?<p>尚無紀錄</p>:<div className="usage-feature-list">{history.map(row=><article key={row.id} style={{overflowWrap:"anywhere"}}><strong>{row.deltaSeconds>0?"+":"−"}{time(Math.abs(row.deltaSeconds))} · {row.reason}</strong><p>{time(row.beforeSeconds)} → {time(row.afterSeconds)} · {new Date(row.createdAt*1000).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}</p><small>操作者：{row.actorUserId}</small></article>)}</div>}
  </>}
  {message&&<p role={error?"alert":"status"}>{message}</p>}
 </section>;
}
