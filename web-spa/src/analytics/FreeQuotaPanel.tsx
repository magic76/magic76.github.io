import {useCallback,useEffect,useState} from "react";
type Report={day:string;enabled:boolean;voiceCap:number;voiceUsed:number;guestVoiceSeconds:number;memberVoiceSeconds:number};
const duration=(seconds:number)=>`${Math.floor(seconds/60)} 分 ${seconds%60} 秒`;
const endpoint="/api/usage/report?view=free-quota";
export function FreeQuotaPanel(){
 const [data,setData]=useState<Report|null>(null),[enabled,setEnabled]=useState(true);
 const [voiceCap,setVoiceCap]=useState("100");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const apply=useCallback((value:Report)=>{setData(value);setEnabled(value.enabled);setVoiceCap(String(value.voiceCap))},[]);
 const load=useCallback(async()=>{
  setBusy(true);setMessage("");
  try{
   const res=await fetch(endpoint,{credentials:"same-origin",cache:"no-store"});
   if(!res.ok)throw Error("查詢失敗（HTTP "+res.status+"）");
   apply(await res.json());
  }catch(e){setData(null);setMessage(e instanceof Error?e.message:"無法讀取額度")}
  finally{setBusy(false)}
 },[apply]);
 useEffect(()=>{void load()},[load]);
 async function save(){
  if(!data||busy)return;
  if(!window.confirm("確定更新全站免費服務設定？調低上限可能立即停止今日新請求。"))return;
  setBusy(true);setMessage("");
  try{
   const res=await fetch(endpoint,{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({enabled,voiceCap:Number(voiceCap)})});
   if(!res.ok)throw Error("儲存失敗（HTTP "+res.status+"）");
   apply(await res.json());setMessage("已儲存；新免費請求使用新設定。");
  }catch(e){setMessage(e instanceof Error?e.message:"更新失敗")}
  finally{setBusy(false)}
 }
 const valid=Number.isInteger(Number(voiceCap))&&Number(voiceCap)>=1&&Number(voiceCap)<=1000;
 return <section id="free-quota" className="panel section" aria-label="免費語音額度管理">
  <div className="section-head"><h2>免費語音額度管理</h2><small>台灣時間每日 00:00 重置</small></div>
  <p className="usage-explain">訪客每日免費 3 分鐘；登入會員每日免費 10 分鐘。全站憑證上限由訪客與會員共用，不影響自備 Key、付費語音或命書。</p>
  {data&&<>
   <div className="usage-feature-list">
    <div className="usage-feature"><span>全站今日免費語音憑證核發</span><strong>{data.voiceUsed} / {data.voiceCap} 次</strong></div>
    <div className="usage-feature"><span>{data.day} 訪客免費通話（已結算）</span><strong>{duration(data.guestVoiceSeconds)}</strong></div>
    <div className="usage-feature"><span>今日會員免費通話（已結算）</span><strong>{duration(data.memberVoiceSeconds)}</strong></div>
   </div>
   <form onSubmit={e=>{e.preventDefault();void save()}} style={{display:"grid",gap:12,maxWidth:480}}>
    <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} disabled={busy}/> 開放全站免費服務</label>
    <label>全站每日免費語音憑證上限（次）<input type="number" min="1" max="1000" step="1" value={voiceCap} onChange={e=>setVoiceCap(e.target.value)} required disabled={busy}/></label>
    <button type="submit" className="btn" disabled={busy||!valid}>儲存設定</button>
   </form>
  </>}
  {message&&<p role="status">{message}</p>}
  <button type="button" className="btn secondary" onClick={()=>void load()} disabled={busy}>{busy?"處理中…":"重新整理"}</button>
  <p className="usage-explain">憑證核發次數不等於通話次數或分鐘數；多聲道可能使用多份憑證。通話時間僅統計已結算的免費用量，不含進行中通話。免費服務開關亦控制舊版相容文字端點；暫停只限制新免費請求。</p>
 </section>
}
