import {useRef,useState} from "react";
import {formatPaidVoiceTime} from "../lib/voiceHistory.mjs";
type Member={userId:string;displayName:string;email:string|null;availableSeconds:number;reservedSeconds:number;version:number;purchasedSeconds:number;consumedSeconds:number};
type Audit={id:string;actorUserId:string;reason:string;deltaSeconds:number;beforeSeconds:number;afterSeconds:number;createdAt:number};
type Lookup={members:Member[];history:Audit[]};
type Adjustment={userId:string;operationId:string;deltaSeconds:number;expectedVersion:number;reason:string};
const endpoint="/api/usage/voice-credits";
const time=(seconds:number)=>formatPaidVoiceTime(seconds,"zh-TW");
export function VoiceCreditAdminPanel(){
 const [query,setQuery]=useState(""),[members,setMembers]=useState<Member[]>([]),[selected,setSelected]=useState<Member|null>(null),[history,setHistory]=useState<Audit[]>([]);
 const [minutes,setMinutes]=useState(""),[reason,setReason]=useState(""),[direction,setDirection]=useState<"add"|"subtract">("add");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(false);
 const lock=useRef(false),pending=useRef<Adjustment|null>(null);
 async function lookup(value:string,select=false){
  const response=await fetch(endpoint+"?q="+encodeURIComponent(value),{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw new Error(response.status===403?"請使用已授權的 Koolo Google 管理員帳號登入":"會員查詢失敗");
  const data=await response.json() as Lookup;
  setMembers(data.members);setSelected(select?data.members.find(m=>m.userId===value)??null:null);setHistory(data.history);
  if(!data.members.length)setMessage("找不到會員");
 }
 async function search(value:string,select=false){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError(false);setMessage("");setSelected(null);setMembers([]);setHistory([]);pending.current=null;
  try{await lookup(value,select)}catch(e){setError(true);setMessage(e instanceof Error?e.message:"查詢失敗")}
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
   <h3>最近調整紀錄</h3>
   {history.length===0?<p>尚無紀錄</p>:<div className="usage-feature-list">{history.map(row=><article key={row.id} style={{overflowWrap:"anywhere"}}><strong>{row.deltaSeconds>0?"+":"−"}{time(Math.abs(row.deltaSeconds))} · {row.reason}</strong><p>{time(row.beforeSeconds)} → {time(row.afterSeconds)} · {new Date(row.createdAt*1000).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}</p><small>操作者：{row.actorUserId}</small></article>)}</div>}
  </>}
  {message&&<p role={error?"alert":"status"}>{message}</p>}
 </section>;
}
