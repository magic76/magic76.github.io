import "./briefing.css";
import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {backfillSavedDates,boardView,loadBoard,type Entry,type Tab} from "./board";
import {downloadText,importReviews,readReviews,updateReview} from "./storage";
import type {ReviewMap} from "./types";
const LOAD_ERROR="資料載入失敗";
const dateLabel=(date:string)=>new Date(date+"T12:00:00").toLocaleDateString("zh-TW",{month:"long",day:"numeric"});
export function BriefingBoardPage(){
 const [entries,setEntries]=useState<Entry[]>([]),[reviews,setReviews]=useState<ReviewMap>(()=>readReviews());
 const [busy,setBusy]=useState(true),[error,setError]=useState(""),[note,setNote]=useState(""),[tab,setTab]=useState<Tab>("saved");
 const [failedDays,setFailedDays]=useState(0),[reload,setReload]=useState(0);
 useEffect(()=>{
  let active=true;
  setBusy(true);setError("");
  loadBoard(readReviews()).then(result=>{
   if(!active)return;
   setEntries(result.entries);setFailedDays(result.failedDays);
   setReviews(backfillSavedDates(result.entries));setBusy(false);
  }).catch(e=>{if(active){setError(e instanceof Error?e.message:LOAD_ERROR);setBusy(false)}});
  const onChange=()=>setReviews(readReviews());
  window.addEventListener("crew-briefing-updated",onChange);
  return()=>{active=false;window.removeEventListener("crew-briefing-updated",onChange)};
 },[reload]);
 const views={saved:boardView(entries,reviews,"saved",failedDays),reading:boardView(entries,reviews,"reading",failedDays),finished:boardView(entries,reviews,"finished",failedDays)};
 const {items,empty,incomplete}=views[tab];
 const exportReviews=()=>downloadText("crew-briefing-reviews.json",JSON.stringify({version:1,exportedAt:new Date().toISOString(),reviews},null,2),"application/json");
 return <div className="briefing briefing-reading-list">
  <header className="briefing-head"><div><Link className="briefing-back-link" to="/research"><Arrow direction="left"/> 每日研究</Link><h1>我的閱讀清單</h1><p>把值得回頭看的文章放在一起。收藏與閱讀紀錄只存在這台裝置。</p></div></header>
  <div className="briefing-reading-tabs" role="group" aria-label="閱讀清單分類">
   {([["saved","已收藏"],["reading","閱讀中"],["finished","已讀完"]] as const).map(([key,title])=><button key={key} className={tab===key?"active":""} aria-pressed={tab===key} onClick={()=>setTab(key)}>{title}<small>{views[key].items.length}</small></button>)}
  </div>
  {busy?<div className="briefing-empty">正在載入閱讀清單…</div>:error?<div className="briefing-empty" role="alert">{error}</div>:<>
   {incomplete&&<div className="briefing-empty" role="alert">{LOAD_ERROR}</div>}
   {items.length?
   <div className="briefing-reading-items">{items.map(({item,date})=><article key={item.id} className="briefing-reading-item">
    <div><span className="briefing-topic">{item.topic}</span><small>{dateLabel(date)}</small></div>
    <h2><Link to={"/research/"+date+"/"+encodeURIComponent(item.id)}>{item.title}</Link></h2>
    <p>{item.summary}</p>
    <div className="briefing-reading-item-actions"><Link to={"/research/"+date+"/"+encodeURIComponent(item.id)}>繼續閱讀 <Arrow/></Link>
     {tab==="saved"&&<button onClick={()=>setReviews(updateReview(item.id,{saved:false}))}>移出收藏</button>}
     {tab==="reading"&&<button onClick={()=>setReviews(updateReview(item.id,{status:"finished"}))}>標為已讀完</button>}
    </div>
   </article>)}</div>:empty?
   <div className="briefing-empty"><h2>{tab==="saved"?"還沒有收藏的文章":tab==="reading"?"目前沒有閱讀中的文章":"還沒有完成閱讀的文章"}</h2><p>閱讀報告時可以點選收藏或標記已讀完。</p><Link className="btn secondary" to="/research">探索每日研究</Link></div>:null}</>}
  <details className="briefing-backup"><summary>匯出／匯入閱讀紀錄</summary><p className="meta">更換瀏覽器時可使用備份檔；備份可能包含你的私人筆記，請自行保管。</p>
   <div className="briefing-actions"><button className="btn secondary" onClick={exportReviews}>匯出備份</button><label className="btn secondary" style={{cursor:"pointer"}}>匯入備份<input hidden type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];e.currentTarget.value="";if(!file)return;try{const n=importReviews(await file.text());setReviews(readReviews());setReload(value=>value+1);setNote("已匯入 "+n+" 筆閱讀紀錄")}catch(err){setNote(err instanceof Error?err.message:"匯入失敗")}}}/></label></div>{note&&<p className="meta" role="status">{note}</p>}</details>
 </div>;
}
