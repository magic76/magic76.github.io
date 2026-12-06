import {AccountListLoading} from "../components/AccountListLoading";
import {useEffect,useRef,useState} from "react";
import {Link,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./purchasedReports.css";
import {chapterVisuals,localizeVedic} from "../../../assets/js/fortune-book-visuals.js";

type BookProgress={completed:number;total:number;busy:boolean};
type ReportItem={id:string;mode:"bazi"|"tarot"|"vedic";title:string;status:"ready"|"generating"|"failed";version:string;createdAt:number;updatedAt:number;amountTwd?:number;orderNo?:string;progress?:BookProgress;background?:boolean};
type ReportDetail={id:string;mode:"bazi"|"tarot"|"vedic";title:string;version:string;createdAt:number;amountTwd?:number;orderNo?:string;adminTest?:boolean;sections:{title:string;body:string}[];visualFacts?:unknown};
type LoadState="loading"|"ready"|"login"|"unavailable"|"error";
const dateLabel=(seconds:number,zh:boolean)=>Number.isFinite(seconds)&&seconds>0?
 new Date(seconds*1000).toLocaleDateString(zh?"zh-TW":"en-US"):"";
const modeLabel=(mode:ReportItem["mode"],zh:boolean)=>({
 bazi:zh?"八字深度命書":"BaZi life book",
 tarot:zh?"塔羅生命靈數命書":"Tarot life-path book",
 vedic:zh?"印度星盤命書":"Vedic chart book"
})[mode];
const isPaidBookVersion=(version:string)=>["bazi-book28-v1","tarot-life-number-v1","vedic-chart-v1"].includes(version);

export function FortunePurchasedReportsPage(){
 const {i18n}=useTranslation();const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const[status,setStatus]=useState<LoadState>("loading");
 const [revision,setRevision]=useState(0);
 const[items,setItems]=useState<ReportItem[]>([]);
 const[running,setRunning]=useState<string|null>(null);
 const[resumeMessage,setResumeMessage]=useState("");
 const runningRef=useRef<AbortController|null>(null);
 useEffect(()=>()=>{runningRef.current?.abort()},[]);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/fortune/reports",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async res=>{
    if(controller.signal.aborted)return;
    if(res.status===401){setStatus("login");return}
    if(res.status===503){setStatus("unavailable");return}
    if(!res.ok)throw Error("Reports request failed");
    const payload=await res.json() as {items?:ReportItem[]};
    if(!Array.isArray(payload.items))throw Error("Unexpected reports response");
    if(controller.signal.aborted)return;
    setItems(payload.items);setStatus("ready");
   })
   .catch(()=>{if(!controller.signal.aborted)setStatus("error")});
  return()=>controller.abort();
 },[revision]);
 const backgroundRunning=items.some(item=>item.background&&item.status==="generating");
 useEffect(()=>{
  if(!backgroundRunning)return;
  const timer=window.setInterval(()=>setRevision(n=>n+1),15000);
  return()=>window.clearInterval(timer);
 },[backgroundRunning]);
 // Legacy rollout fallback: one bounded request per page. Closing this page pauses the sequence;
 // the server checkpoints completed pages and retains its lease until expiry.
 const resume=async(id:string)=>{
  if(runningRef.current)return;
  const controller=new AbortController();
  runningRef.current=controller;setRunning(id);setResumeMessage("");
  try{
   for(let step=0;step<28&&!controller.signal.aborted;step++){
    const res=await fetch("/api/fortune/reports/"+encodeURIComponent(id),{method:"POST",credentials:"same-origin",cache:"no-store",signal:controller.signal});
    if(!res.ok)throw Error("Report generation unavailable");
    const result=await res.json() as {status?:string;progress?:BookProgress;background?:boolean};
    if(controller.signal.aborted)return;
    if(result.background){setResumeMessage(copy("已加入背景製作，可離開頁面。","Queued for background preparation. You may leave this page."));break;}
    if(result.status==="ready"){setResumeMessage(copy("命書已完成。","Your book is ready."));break}
    if(result.status==="failed"||result.status==="busy"){
     setResumeMessage(result.status==="failed"?copy("暫時未完成，已保存進度，可再繼續。","Progress saved. Resume to retry."):copy("另一個請求正在處理，請稍後再繼續。","Another request is processing. Resume later."));
     break;
    }
    const progress=result.progress;
    if(result.status!=="generating"||!progress||!Number.isInteger(progress.completed)||!Number.isInteger(progress.total)||progress.completed<1||progress.completed>=progress.total||progress.total>28)throw Error("Unexpected progress");
    setItems(rows=>rows.map(row=>row.id===id?{...row,status:"generating",progress}:row));
   }
  }catch{if(!controller.signal.aborted)setResumeMessage(copy("暫時無法繼續，請重試或聯絡客服。","Unable to continue. Retry or contact support."))}
  finally{
   if(runningRef.current===controller)runningRef.current=null;
   if(!controller.signal.aborted){setRunning(null);setRevision(n=>n+1)}
  }
 };
 const retry=<button className="btn secondary" type="button" onClick={()=>{setStatus("loading");setRevision(n=>n+1)}}>{copy("重試","Retry")}</button>;
 return <main className="fortune-purchases">
  <Link className="text-button" to="/me">‹ {copy("返回我的 Koolo","Back to My Koolo")}</Link>
  <header className="hero"><span className="kicker">KOOLO FORTUNE</span>
   <h1>{copy("已購買報告","Purchased reports")}</h1>
   <p>{copy("用購買時的帳號登入，就能在手機或電腦重新閱讀完整報告。","Sign in with the account used to purchase to reread reports across devices.")}</p>
  </header>
  {status==="loading"&&<AccountListLoading label={copy("正在載入你的報告…","Loading your reports…")}/>}
  {status==="login"&&<section className="panel section fortune-purchases-message"><h2>{copy("請先登入","Sign in to continue")}</h2><p>{copy("已購買的報告綁定 Koolo 帳號，不會跟著這台裝置的本機命盤同步。","Purchased reports belong to your Koolo account, not this device's local chart history.")}</p><Link className="btn" to="/account">{copy("前往登入","Sign in")}</Link></section>}
  {(status==="unavailable"||status==="error")&&<section className="panel section fortune-purchases-message" role="alert"><p>{copy("暫時讀不到你的報告。","Your reports are temporarily unavailable.")}</p>{retry}</section>}
  {resumeMessage&&<p role="status">{resumeMessage}</p>}
  {status==="ready"&&(items.length?<section className="fortune-purchases-list" aria-label={copy("已購買報告清單","Purchased report list")}>
   {items.map(item=><article className="panel fortune-purchases-item" key={item.id}>
    <div><small>{dateLabel(item.createdAt,zh)} · {modeLabel(item.mode,zh)}{item.amountTwd?` · NT${item.amountTwd}`:""}</small><h2>{item.title}</h2>
     <p>{item.status==="ready"?copy("已完成 · 可隨時閱讀","Ready · Available anytime"):item.progress?copy("已完成 "+item.progress.completed+" / "+item.progress.total+" 章","Completed "+item.progress.completed+" / "+item.progress.total+" chapters"):item.status==="generating"?copy("報告製作中","Preparing your report"):copy("製作未完成，請聯絡客服協助","Preparation needs attention; please contact support")}</p>
     {item.progress&&<progress className="fortune-book-progress" max={item.progress.total} value={item.progress.completed} aria-label={copy("命書製作進度","Book progress")}/>}
     {item.progress&&<small>{item.background?copy("伺服器會在背景繼續製作，可離開頁面，下次登入查看。","Preparation continues in the background. Return anytime."):copy("可離開此頁，下次繼續已保存的進度。","You can leave and resume saved progress later.")}</small>}
    </div>
    {item.status==="ready"&&<Link className="btn secondary" to={"/fortune/purchases/"+encodeURIComponent(item.id)}>{copy("查看完整報告","Read report")}</Link>}
    {item.status!=="ready"&&item.progress&&(!item.background||item.status==="failed")&&<button type="button" className="btn secondary" disabled={running!==null} onClick={()=>void resume(item.id)}>{running===item.id?copy("製作中…","Preparing…"):copy("繼續製作","Resume book")}</button>}
   </article>)}
  </section>:<section className="panel section fortune-purchases-message">
   <h2>{copy("目前沒有已購買報告","No purchased reports yet")}</h2>
   <Link className="btn secondary" to="/fortune/history">{copy("查看我的命盤","View local readings")}</Link>
  </section>)}
 </main>;
}
function PaidChapterVisuals({mode,index,title,body,facts}:{mode:ReportItem["mode"];index:number;title:string;body:string;facts:unknown}){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const element=host.current;if(!element)return;
  element.replaceChildren(chapterVisuals(document,{mode,index,title,body,facts}));
  return()=>element.replaceChildren();
 },[mode,index,title,body,facts]);
 return <div ref={host}/>;
}
export function FortunePurchasedReportDetailPage(){
 const {reportId}=useParams();const {i18n}=useTranslation();
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const[status,setStatus]=useState<LoadState|"missing">("loading");
 const [revision,setRevision]=useState(0);
 const[report,setReport]=useState<ReportDetail|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  setStatus("loading");
  if(!reportId){setStatus("missing");return()=>controller.abort()}
  void fetch("/api/fortune/reports/"+encodeURIComponent(reportId),{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async res=>{
    if(controller.signal.aborted)return;
    if(res.status===401){setStatus("login");return}
    if(res.status===503){setStatus("unavailable");return}
    if(res.status===404){setStatus("missing");return}
    if(!res.ok)throw Error("Report request failed");
    const payload=await res.json() as {report?:ReportDetail};
    if(!payload.report||!Array.isArray(payload.report.sections))throw Error("Unexpected report content");
    if(controller.signal.aborted)return;
    setReport(payload.report);setStatus("ready");
   })
   .catch(()=>{if(!controller.signal.aborted)setStatus("error")});
  return()=>controller.abort();
 },[reportId,revision]);
 return <main className="fortune-purchases">
  <Link className="text-button" to="/fortune/purchases">‹ {copy("已購買報告","Purchased reports")}</Link>
  {status==="loading"&&<p role="status">{copy("正在讀取報告…","Loading report…")}</p>}
  {status==="login"&&<section className="panel section fortune-purchases-message"><h1>{copy("請先登入購買時的帳號","Sign in with the purchasing account")}</h1><Link className="btn" to="/account">{copy("前往登入","Sign in")}</Link></section>}
  {(status==="unavailable"||status==="error")&&<section className="panel section fortune-purchases-message" role="alert">
   <p>{copy("暫時讀不到這份報告。","This report is temporarily unavailable.")}</p>
   <button type="button" className="btn secondary" onClick={()=>{setStatus("loading");setRevision(n=>n+1)}}>{copy("重試","Retry")}</button>
  </section>}
  {status==="missing"&&<section className="panel section fortune-purchases-message" role="alert"><h1>{copy("找不到這份報告","Report not found")}</h1><p>{copy("請確認使用購買時的帳號登入；已退款的報告無法繼續閱讀。","Check that you're signed into the purchasing account. Refunded reports are not available.")}</p></section>}
  {status==="ready"&&report&&isPaidBookVersion(report.version)&&<button className="btn secondary fortune-book-print" type="button" onClick={async()=>{
   try{await fetch("/api/fortune/reports/"+encodeURIComponent(report.id)+"/pdf",{method:"POST",credentials:"same-origin",cache:"no-store"})}catch{}
   window.print();
  }}>{copy("列印／儲存 PDF","Print / save PDF")}</button>}
  {status==="ready"&&report&&(()=>{
   const bazi=report.version==="bazi-book28-v1";
   const modeBook=report.version==="tarot-life-number-v1"||report.version==="vedic-chart-v1";
   const label=report.mode==="tarot"?copy("塔羅生命靈數","TAROT LIFE PATH"):report.mode==="vedic"?copy("印度星盤","VEDIC CHART"):copy("八字深度報告","BAZI DEEP REPORT");
   return <article className={"fortune-purchases-document"+(bazi?" is-book28":"")+(modeBook?" is-mode-book":"")}>
    {modeBook?<header className="fortune-book-cover">
     <div className="fortune-book-cover-top"><span>KOOLO FORTUNE</span><span>PERSONAL EDITION</span></div>
     <div className="fortune-book-cover-mark" aria-hidden="true">{report.mode==="tarot"?"◇":"✺"}</div>
     <span className="fortune-book-cover-kicker">{label}</span>
     <h1>{report.title}</h1>
     <p>{copy("為你整理的命盤觀察與人生主題","A personal reading of your chart and life themes")}</p>
     <small>{dateLabel(report.createdAt,zh)}{report.orderNo?" · "+report.orderNo:""}</small>
    </header>:<header className="hero"><span className="kicker hero-context">{label} · {dateLabel(report.createdAt,zh)}</span><h1>{report.title}</h1></header>}
    {(bazi||modeBook)&&<nav className="fortune-book-contents" aria-label={copy("目錄","Contents")}><h2>{copy("目錄","Contents")}</h2><ol>{report.sections.map((section,i)=><li key={i}><a href={"#book-chapter-"+i}>{section.title}</a></li>)}{modeBook&&<li><a href="#book-back-cover">{copy("封底","Back cover")}</a></li>}</ol></nav>}
    {report.sections.map((section,i)=><section id={"book-chapter-"+i} className="panel section fortune-purchases-section" key={i}>
     <h2>{section.title}</h2>{modeBook&&<PaidChapterVisuals mode={report.mode} index={i} title={section.title} body={report.mode==="vedic"?localizeVedic(section.body):section.body} facts={report.visualFacts}/>}<p>{report.mode==="vedic"?localizeVedic(section.body):section.body}</p>
    </section>)}
    {modeBook?<footer id="book-back-cover" className="fortune-book-back-cover">
     <div className="fortune-book-back-mark" aria-hidden="true">{report.mode==="tarot"?"◇":"✺"}</div>
     <span>KOOLO FORTUNE</span>
     <h2>{copy("命盤提供線索，生活給出答案","A chart offers clues. Life gives the answers.")}</h2>
     <p>{copy("每一段經歷，都讓你更靠近自己想成為的模樣。","Every experience brings you closer to the person you choose to become.")}</p>
     <small>{copy("命理解讀僅供自我探索與娛樂參考，不取代專業建議。","For reflection and entertainment, not professional advice.")}</small>
    </footer>:<p className="fortune-purchases-note">{copy("命理解讀僅供自我探索與娛樂參考，不取代專業建議。","Fortune content is for reflection and entertainment, not professional advice.")}</p>}
   </article>;
  })()}
 </main>;
}
