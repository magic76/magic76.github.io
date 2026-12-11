import {AccountListLoading} from "../components/AccountListLoading";
import {useEffect,useRef,useState} from "react";
import {Link,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./purchasedReports.css";
import {FortuneDailyCard} from "./FortuneDailyCard";
import {DailyProfileManager} from "./DailyProfileManager";
import {readDailyProfiles,DAILY_PROFILE_EVENT} from "./dailyProfileSelection";
import {chapterVisuals,localizeVedic} from "../../../assets/js/fortune-book-visuals.js";
import {createReader} from "../../../assets/js/fortune-report-lab-reader.js";
import {bookReaderCss} from "../../../server/koolo-fortune-lab-html.mjs";

type BookProgress={completed:number;total:number;busy:boolean};
type ReportItem={id:string;mode:"bazi"|"tarot"|"vedic";title:string;status:"ready"|"generating"|"failed";version:string;createdAt:number;updatedAt:number;amountTwd?:number;orderNo?:string;progress?:BookProgress;background?:boolean;retryAvailable?:boolean};
type ReportDetail={id:string;mode:"bazi"|"tarot"|"vedic";title:string;version:string;createdAt:number;amountTwd?:number;orderNo?:string;adminTest?:boolean;sections:{title:string;body:string}[];visualFacts?:unknown};
type LoadState="loading"|"ready"|"login"|"unavailable"|"error";
const dateLabel=(seconds:number,zh:boolean)=>Number.isFinite(seconds)&&seconds>0?
 new Date(seconds*1000).toLocaleDateString(zh?"zh-TW":"en-US"):"";
const modeLabel=(mode:ReportItem["mode"],zh:boolean)=>({
 bazi:zh?"八字專屬命書":"BaZi life book",
 tarot:zh?"塔羅生命靈數命書":"Tarot life-path book",
 vedic:zh?"印度星盤命書":"Vedic chart book"
})[mode];
const isPaidBookVersion=(version:string)=>["bazi-book28-v1","tarot-life-number-v1","vedic-chart-v1"].includes(version);
const bookTitle=(item:Pick<ReportItem,"version"|"mode"|"title">,zh:boolean)=>isPaidBookVersion(item.version)?modeLabel(item.mode,zh):item.title;
const progressPercent=(progress:BookProgress)=>progress.total>0?Math.round(Math.min(1,Math.max(0,progress.completed/progress.total))*100):0;

export function FortunePurchasedReportsPage(){
 const {t,i18n}=useTranslation("fortune");const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const [hasProfile,setHasProfile]=useState<boolean|null>(null);
 useEffect(()=>{
  const refresh=()=>setHasProfile(readDailyProfiles().length>0);
  refresh();window.addEventListener("focus",refresh);window.addEventListener("storage",refresh);window.addEventListener(DAILY_PROFILE_EVENT,refresh);
  return()=>{window.removeEventListener("focus",refresh);window.removeEventListener("storage",refresh);window.removeEventListener(DAILY_PROFILE_EVENT,refresh)};
 },[]);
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
    if(result.background){
     setResumeMessage(result.status==="busy"?copy("背景任務仍在處理或等待安全恢復，已保存進度。","The background job is still processing or waiting for safe recovery. Progress is saved."):copy("已加入背景製作，可離開頁面。","Queued for background preparation. You may leave this page."));
     break;
    }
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
  <Link className="text-button" to="/fortune">‹ {copy("返回命理首頁","Back to Fortune")}</Link>
  <header className="hero"><h1>{copy("我的命書","My books")}</h1></header>
  <section className="fortune-purchases-daily" aria-labelledby="fortune-books-daily-title">
   <h2 id="fortune-books-daily-title">{t("homeV2.dailyTitle")}</h2>
   {hasProfile===true?<FortuneDailyCard/>:hasProfile===false?<div className="panel fortune-purchases-daily-empty"><p>{t("homeV2.dailyEmpty")}</p><Link className="btn" to="/fortune">{t("homeV2.start")}</Link></div>:<p aria-live="polite">{t("home.loading")}</p>}
   <DailyProfileManager/>
  </section>
  {status==="loading"&&<AccountListLoading label={copy("正在載入命書…","Loading your books…")}/>}
  {status==="login"&&<section className="panel section fortune-purchases-message"><h2>{copy("請先登入","Sign in to continue")}</h2><p>{copy("登入購買時使用的帳號，即可查看命書。","Sign in with the purchasing account to view your books.")}</p><Link className="btn" to="/account">{copy("前往登入","Sign in")}</Link></section>}
  {(status==="unavailable"||status==="error")&&<section className="panel section fortune-purchases-message" role="alert"><p>{copy("暫時無法讀取命書。","Your books are temporarily unavailable.")}</p>{retry}</section>}
  {resumeMessage&&<p role="status">{resumeMessage}</p>}
  {status==="ready"&&(items.length?<section className="fortune-purchases-list" aria-label={copy("我的命書","My books")}>
   {items.map(item=>{
    const title=bookTitle(item,zh),progress=item.progress,percent=progress?progressPercent(progress):0;
    const waiting=item.status==="generating"&&progress?.completed===0&&!progress.busy&&running!==item.id;
    const state=item.status==="ready"?copy("製作完成","Ready"):item.status==="failed"?copy("製作暫停","Preparation paused"):item.retryAvailable?copy("等待恢復製作","Waiting to resume"):waiting?copy("等待製作","Waiting to start"):copy("製作中","Preparing");
    return <article className="panel fortune-purchases-item" key={item.id}>
     <div className="fortune-shelf-heading">
      <div className={"fortune-shelf-cover "+item.mode} aria-hidden="true"><span>KOOLO</span><b>{item.mode==="tarot"?"◇":item.mode==="vedic"?"✺":"✦"}</b><span>{modeLabel(item.mode,zh)}</span></div>
      <div className="fortune-shelf-meta"><h2>{title}</h2><small>{dateLabel(item.createdAt,zh)}</small><p className="fortune-shelf-state" data-state={item.status}>{state}</p></div>
     </div>
     {item.status!=="ready"&&progress&&<div className="fortune-shelf-progress">
      <div className="fortune-shelf-progress-label"><small>{copy("製作進度","Preparation progress")}</small><strong>{percent}%</strong></div>
      <progress className="fortune-book-progress" max={progress.total} value={progress.completed} aria-label={copy("命書製作進度","Book progress")} aria-valuetext={percent+"%"}/>
      <small>{item.status==="failed"?copy("已保存進度，可繼續製作。","Progress saved. Resume to continue."):item.background?copy("可離開頁面，完成後回來閱讀。","You may leave and return when it is ready."):copy("已保存進度，下次可繼續。","Progress is saved; you can resume later.")}</small>
     </div>}
     {item.status==="failed"&&!progress&&<p>{copy("製作未完成，請聯絡客服協助。","Preparation needs attention; please contact support.")}</p>}
     {item.status==="ready"&&<div className="fortune-shelf-actions"><Link className="btn" to={"/fortune/purchases/"+encodeURIComponent(item.id)}>{copy("閱讀命書","Read book")}</Link>{isPaidBookVersion(item.version)&&<small>{copy("開啟後可儲存 PDF","Save as PDF in the reader")}</small>}</div>}
     {item.status!=="ready"&&progress&&(!item.background||item.status==="failed"||item.retryAvailable)&&<button type="button" className="btn secondary" disabled={running!==null} onClick={()=>void resume(item.id)}>{running===item.id?copy("製作中…","Preparing…"):item.retryAvailable?copy("重新檢查並繼續製作","Check and resume"):copy("繼續製作","Resume book")}</button>}
    </article>;
   })}
  </section>:<section className="panel section fortune-purchases-message">
   <h2>{copy("目前還沒有命書","No books yet")}</h2>
   <Link className="btn secondary" to="/fortune">{copy("開始免費測算","Start a free reading")}</Link>
  </section>)}
 </main>;
}
function PurchasedBookReader({report}:{report:ReportDetail}){
 const root=useRef<HTMLElement>(null);
 useEffect(()=>{
  const host=root.current;if(!host)return;
  const node=(id:string)=>{const element=host.querySelector<HTMLElement>("#"+id);if(!element)throw Error("Missing book reader control "+id);return element};
  const text=(id:string,value:string)=>{node(id).textContent=value};
  const reader=createReader({node,text,reportEl:host,chooser:document.createElement("div"),ELS:["木","火","土","金","水"],COLORS:["#648676","#cb846a","#bda36b","#88949f","#60859e"],say:message=>text("meta",message)});
  const prefix=report.mode==="tarot"?"t":report.mode==="vedic"?"v":"p",offset=report.mode==="bazi"?3:1;
  const facts=report.visualFacts&&typeof report.visualFacts==="object"?{...report.visualFacts,mode:report.mode}:{mode:report.mode};
  const chapters=Object.fromEntries(report.sections.map((section,i)=>[prefix+String(i+offset).padStart(2,"0"),section.body]));
  reader.showPersonalBook({facts,chapters,titles:report.sections.map(s=>s.title),missingChartFacts:!report.visualFacts},true);
  const controller=new AbortController(),signal=controller.signal;
  const on=(id:string,event:string,fn:EventListener)=>node(id).addEventListener(event,fn,{signal});
  on("prevPage","click",()=>reader.readerStep(-1));on("nextPage","click",()=>reader.readerStep(1));on("previewPageJump","change",()=>reader.jumpExtendedPage());
  window.addEventListener("resize",reader.readerResize,{signal});
  window.addEventListener("keydown",e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable))return;
   if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();reader.readerStep(e.key==="ArrowRight"?1:-1)}
  },{signal});
  let swipeStart:{x:number;y:number}|null=null;
  const pages=node("bookPages");
  pages.addEventListener("touchstart",e=>{swipeStart=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true,signal});
  pages.addEventListener("touchend",e=>{if(!swipeStart||!e.changedTouches[0])return;const dx=e.changedTouches[0].clientX-swipeStart.x,dy=e.changedTouches[0].clientY-swipeStart.y;swipeStart=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.35)reader.readerStep(dx<0?1:-1)},{passive:true,signal});
  pages.addEventListener("touchcancel",()=>{swipeStart=null},{passive:true,signal});
  return()=>{controller.abort();pages.replaceChildren();node("previewPageJump").replaceChildren()};
 },[report]);
 return <section ref={root} id="report" className="reader-open extended-report" aria-label="專屬命書">
  <style>{bookReaderCss}</style>
  <span id="meta" className="fortune-reader-notice" role="status"/>
  <span className="fortune-reader-page-status"><span id="pageCounter" aria-live="polite">1 / 28</span><span id="pageTitle">封面</span></span>
  <div className="fortune-book-side-nav" role="group" aria-label="命書翻頁"><button id="prevPage" type="button" aria-label="上一頁" disabled><span aria-hidden="true">‹</span></button><button id="nextPage" type="button" aria-label="下一頁" disabled><span aria-hidden="true">›</span></button></div>
  <select id="previewPageJump" aria-label="跳至命書章節" hidden/>
  <div id="flipBook" hidden/>
  <div id="bookPages" className="book-grid"/>
 </section>;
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
  <div className="fortune-book-topbar">
   <Link className="text-button" to="/fortune/purchases">‹ {copy("我的命書","My books")}</Link>
   {status==="ready"&&report&&isPaidBookVersion(report.version)&&<button className="fortune-book-download" type="button" aria-label={copy("儲存 PDF","Save PDF")} title={copy("儲存 PDF","Save PDF")} onClick={async()=>{
    try{await fetch("/api/fortune/reports/"+encodeURIComponent(report.id)+"/pdf",{method:"POST",credentials:"same-origin",cache:"no-store"})}catch{}
    window.print();
   }}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg></button>}
  </div>
  {status==="loading"&&<p role="status">{copy("正在讀取報告…","Loading report…")}</p>}
  {status==="login"&&<section className="panel section fortune-purchases-message"><h1>{copy("請先登入購買時的帳號","Sign in with the purchasing account")}</h1><Link className="btn" to="/account">{copy("前往登入","Sign in")}</Link></section>}
  {(status==="unavailable"||status==="error")&&<section className="panel section fortune-purchases-message" role="alert">
   <p>{copy("暫時讀不到這份報告。","This report is temporarily unavailable.")}</p>
   <button type="button" className="btn secondary" onClick={()=>{setStatus("loading");setRevision(n=>n+1)}}>{copy("重試","Retry")}</button>
  </section>}
  {status==="missing"&&<section className="panel section fortune-purchases-message" role="alert"><h1>{copy("找不到這份報告","Report not found")}</h1><p>{copy("請確認使用購買時的帳號登入；已退款的報告無法繼續閱讀。","Check that you're signed into the purchasing account. Refunded reports are not available.")}</p></section>}
  {status==="ready"&&report&&isPaidBookVersion(report.version)&&report.sections.length===25?<PurchasedBookReader report={report}/>:status==="ready"&&report&&(()=>{
   const modeBook=report.version==="tarot-life-number-v1"||report.version==="vedic-chart-v1";
   const label=report.mode==="tarot"?copy("塔羅生命靈數","TAROT LIFE PATH"):report.mode==="vedic"?copy("印度星盤","VEDIC CHART"):copy("八字深度報告","BAZI DEEP REPORT");
   return <article className={"fortune-purchases-document"+(modeBook?" is-mode-book":"")}>
    {modeBook?<header className="fortune-book-cover">
     <div className="fortune-book-cover-top"><span>KOOLO FORTUNE</span><span>PERSONAL EDITION</span></div>
     <div className="fortune-book-cover-mark" aria-hidden="true">{report.mode==="tarot"?"◇":"✺"}</div>
     <span className="fortune-book-cover-kicker">{label}</span>
     <h1>{bookTitle(report,zh)}</h1>
     <p>{copy("為你整理的命盤觀察與人生主題","A personal reading of your chart and life themes")}</p>
     <small>{dateLabel(report.createdAt,zh)}{report.orderNo?" · "+report.orderNo:""}</small>
    </header>:<header className="hero"><span className="kicker hero-context">{label} · {dateLabel(report.createdAt,zh)}</span><h1>{bookTitle(report,zh)}</h1></header>}
    {modeBook&&<nav className="fortune-book-contents" aria-label={copy("目錄","Contents")}><h2>{copy("目錄","Contents")}</h2><ol>{report.sections.map((section,i)=><li key={i}><a href={"#book-chapter-"+i}>{section.title}</a></li>)}{modeBook&&<li><a href="#book-back-cover">{copy("封底","Back cover")}</a></li>}</ol></nav>}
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
