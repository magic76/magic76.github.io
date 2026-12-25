import {AccountListLoading} from "../components/AccountListLoading";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
const MeteredVoiceAcceptance=lazy(()=>import("./MeteredVoiceAcceptance").then(m=>({default:m.MeteredVoiceAcceptance})));
const VoiceContinuationLab=lazy(()=>import("./VoiceContinuationLab").then(m=>({default:m.VoiceContinuationLab})));
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./voiceCredits.css";
import {formatPaidVoiceTime,groupVoiceHistory,type VoiceHistoryEvent} from "../lib/voiceHistory.mjs";
import {useCommerceOffer} from "../analytics/useCommerceOffer";
import {trackUsageEvent} from "../analytics/usage";
import {SuccessCheck} from "../components/SuccessCheck";

type CreditEvent=VoiceHistoryEvent;
type VoicePack={id:string;amountTwd:number;creditSeconds:number;validityDays?:number};
type ExpiringBatch={expiresAt:number;availableSeconds:number};
type CreditWallet={unit:"seconds";availableSeconds:number;reservedSeconds:number;totalSeconds:number;topupsEnabled:boolean;paidVoiceEnabled:boolean;packs?:VoicePack[];expiringBatches?:ExpiringBatch[];history:CreditEvent[]};
type PageState="loading"|"login"|"unavailable"|"error"|"ready";
const sign=(seconds:number)=>seconds>0?"+":seconds<0?"−":"";
const eventNames:Record<CreditEvent["type"],[string,string]>={
 topup:["語音額度儲值","Voice time top-up"],reserve:["",""],
 consume:["語音通話","Voice call"],release:["",""],
 refund:["退款扣回額度","Refund adjustment"],adjustment:["額度調整","Credit adjustment"]
};
export function VoiceCreditsPage(){
 const {i18n}=useTranslation();const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const locale=i18n.resolvedLanguage||i18n.language||"en";
 const duration=(seconds:number)=>formatPaidVoiceTime(seconds,locale);
 const[state,setState]=useState<PageState>("loading");
 const [admin,setAdmin]=useState(false),[showLab,setShowLab]=useState(false);
 useEffect(()=>{let active=true;void fetchAdminDisplayAccess().then(allowed=>{if(active)setAdmin(allowed)});return()=>{active=false}},[]);
 const [revision,setRevision]=useState(0);
 const [showMeter,setShowMeter]=useState(false);
 const refreshWallet=()=>setRevision(n=>n+1);
 const[wallet,setWallet]=useState<CreditWallet|null>(null);
 const [grantBusy,setGrantBusy]=useState(false),[grantMessage,setGrantMessage]=useState(""),[grantOk,setGrantOk]=useState(false);
 const grantLock=useRef(false),grantAttempt=useRef<{packId:string;operationId:string}|null>(null);
 const grantFree=async(pack:VoicePack)=>{
  if(!admin||grantLock.current)return;
  grantLock.current=true;setGrantBusy(true);setGrantMessage("");setGrantOk(false);
  if(grantAttempt.current?.packId!==pack.id)grantAttempt.current={packId:pack.id,operationId:crypto.randomUUID()};
  try{
   const response=await fetch("/api/usage/voice-credits",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"self_grant",...grantAttempt.current})});
   const data=await response.json();
   if(!response.ok||!["adjusted","duplicate"].includes(data.status)){
    if(response.status===400||response.status===401||response.status===403||response.status===409)grantAttempt.current=null;
    throw Error(copy("免費領取未完成，請重試或查看餘額。","Grant not completed. Retry or check your balance."));
   }
   grantAttempt.current=null;setGrantOk(true);setGrantMessage(copy("已增加語音額度。","Voice credits added."));refreshWallet();
  }catch(e){setGrantMessage(e instanceof Error?e.message:copy("請重試。","Please retry."))}
  finally{grantLock.current=false;setGrantBusy(false)}
 };
 const checkoutHref="/api/voice/checkout?locale="+encodeURIComponent(i18n.resolvedLanguage||i18n.language||"zh-TW");
 const [checkoutBusy,setCheckoutBusy]=useState<string|null>(null);
 const checkoutLock=useRef(false);
 useEffect(()=>{
  const reset=(event:PageTransitionEvent)=>{if(event.persisted){checkoutLock.current=false;setCheckoutBusy(null)}};
  window.addEventListener("pageshow",reset);return()=>window.removeEventListener("pageshow",reset);
 },[]);
 const offerRef=useCommerceOffer(admin&&state==="ready"&&wallet!==null,"voice_admin",checkoutHref);
 const publicOfferRef=useCommerceOffer(state==="ready"&&wallet?.topupsEnabled===true,"voice");
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/voice/credits",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async res=>{
    if(controller.signal.aborted)return;
    if(res.status===401){setState("login");return}
    if(res.status===503){setState("unavailable");return}
    if(!res.ok)throw Error("Wallet request failed");
    const data=await res.json() as CreditWallet;
    if(!data||data.unit!=="seconds"||!Number.isSafeInteger(data.availableSeconds)||
       !Number.isSafeInteger(data.reservedSeconds)||!Array.isArray(data.history))throw Error("Invalid wallet response");
    if(controller.signal.aborted)return;
    setWallet(data);setState("ready");
   }).catch(()=>{if(!controller.signal.aborted)setState("error")});
  return()=>controller.abort();
 },[revision]);
 const history=groupVoiceHistory(wallet?.history??[],locale);
 const batches=wallet?.expiringBatches??[];
 const permanent=(wallet?.availableSeconds??0)-batches.reduce((sum,b)=>sum+b.availableSeconds,0);
 const expiryFormat=new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Taipei"});
 const timeFormat=new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit",second:"2-digit"});
 return <main className="koolo-credits-page">
  <Link className="text-button" to="/me">‹ {copy("返回我的 Koolo","Back to My Koolo")}</Link>
  <header className="hero">
   <h1>{copy("語音額度","Voice credits")}</h1>
   <p>{copy("語音餘額與帳號綁定，可跨裝置使用。","Use your voice balance across devices.")}</p>
  </header>
  {state==="loading"&&<AccountListLoading label={copy("正在讀取語音額度…","Loading voice credits…")}/>}
  {state==="login"&&<section className="panel section koolo-credits-message">
   <h2>{copy("登入後才能查看額度","Sign in to view credits")}</h2>
   <p>{copy("語音額度與帳號綁定。","Voice credits belong to your account.")}</p>
   <Link className="btn" to="/account">{copy("前往登入","Sign in")}</Link>
  </section>}
  {(state==="unavailable"||state==="error")&&<section className="panel section koolo-credits-message" role="alert">
   <p>{copy("暫時讀不到語音餘額。","Your voice balance is temporarily unavailable.")}</p>
   <button type="button" className="btn secondary" onClick={()=>{setState("loading");setRevision(n=>n+1)}}>{copy("重試","Retry")}</button>
  </section>}
  {state==="ready"&&wallet&&<>
   <section className="panel section koolo-credits-summary" aria-label={copy("語音額度摘要","Voice credit summary")}>
    <div className="koolo-credits-balance"><span>{copy("剩餘語音時間","Remaining voice time")}</span>
     <strong>{duration(wallet.availableSeconds)}</strong>
    </div>
    {batches.length>0&&<div className="koolo-credits-history"><h2>{copy("額度效期","Credit validity")}</h2>{batches.map(batch=>{const days=Math.ceil((batch.expiresAt*1000-Date.now())/86400000);return <p key={batch.expiresAt}>{duration(batch.availableSeconds)} · {copy("到期","Expires")} {expiryFormat.format(new Date(batch.expiresAt*1000))} (UTC+8){days<=7&&<strong> · {days<=1?copy("24 小時內到期","Expires within 24 hours"):copy("7 天內到期","Expires within 7 days")}</strong>}</p>})}{permanent>0&&<p>{duration(permanent)} · {copy("無使用期限","No expiry")}</p>}</div>}
    {wallet.reservedSeconds>0&&<p className="koolo-credits-reserved" role="status">{copy("有通話尚未結算，餘額將在結算後更新。","A call is pending settlement. Your balance will update after settlement.")}</p>}
    {!wallet.topupsEnabled&&<p className="koolo-credits-disabled" role="status">{copy("語音時間購買暫未開放。","Voice time purchases are not available yet.")}</p>}
   </section>
   {wallet.topupsEnabled&&wallet.packs?.length===3&&<section className="section koolo-credits-purchase" ref={publicOfferRef}>
    <h2>{copy("購買語音時間","Buy voice time")}</h2>
    <p>{copy("一次購買，不自動續費。付款確認後，每筆購買各有 30 天效期，未使用額度到期失效，可再次購買。","One-time purchase, no automatic renewal. Each purchase is valid for 30 days from verified payment; unused time expires. Buy again anytime.")}</p>
    <p id="voice-checkout-terms">{copy("點選購買即確認所選方案、金額及效期，並前往藍新付款。","Select Buy to confirm the displayed pack, price and validity and continue to NewebPay.")} <Link to="/purchase-info">{copy("購買及退款說明","Purchase and refund information")}</Link></p>
    <div className="koolo-credits-packs">{wallet.packs.map(pack=>{
     return <article key={pack.id} className="panel koolo-credits-pack">
      <strong className="koolo-credits-pack-time">{pack.creditSeconds/60} <small>{copy("分鐘","min")}</small></strong>
      <strong>NT${pack.amountTwd}</strong>
      {pack.validityDays&&<small>{copy("30 天效期","30-day validity")}</small>}
      <form className="koolo-credits-checkout" method="post" action="/api/voice/public-checkout" onSubmit={event=>{
       if(checkoutLock.current){event.preventDefault();return}
       checkoutLock.current=true;setCheckoutBusy(pack.id);trackUsageEvent("commerce_buy_click","voice");
      }}>
       <input type="hidden" name="pack" value={pack.id}/>
       <input type="hidden" name="locale" value={locale}/>
       <input type="hidden" name="confirm" value="yes"/>
       <button type="submit" className="btn" disabled={checkoutBusy!==null} aria-describedby="voice-checkout-terms">{checkoutBusy===pack.id?copy("前往付款中…","Opening payment…"):copy("立即購買","Buy now")}</button>
      </form>
      {admin&&<button type="button" className="btn secondary" disabled={grantBusy} onClick={()=>void grantFree(pack)}>{copy("管理員免費取得","Admin · Get free")}</button>}
     </article>;
    })}</div>
    {checkoutBusy!==null&&<p role="status">{copy("正在建立訂單並前往藍新，請勿重複操作。","Creating your order and opening NewebPay. Please do not submit again.")}</p>}
    <p><Link to="/me/orders">{copy("查看訂單","View orders")}</Link></p>
   </section>}
   {admin&&<section className="panel section koolo-credits-summary koolo-credits-purchase" ref={offerRef} aria-label={copy("語音購買驗收（管理員）","Voice purchase acceptance (admin)")}>
    <div className="koolo-credits-purchase-heading">
     <div><span className="kicker">{copy("管理員限定","Admin only")}</span><h2>{copy("購買語音時間","Buy voice time")}</h2></div>
     <span className="koolo-credits-purchase-status">{copy("驗收開放","Acceptance available")}</span>
    </div>
    <div className="koolo-credits-purchase-offer"><strong>{copy("5 分鐘","5 minutes")}</strong><strong>NT$10</strong></div>
    <p>{copy("管理員驗收商品，付款成功通知確認後增加 300 秒語音額度，綁定目前帳號。與正式商品分開統計。","Administrator test pack: 300 seconds to this account after payment. Separate from public purchases.")}</p>
    {!wallet.topupsEnabled&&<button type="button" className="btn secondary" disabled={grantBusy} onClick={()=>void grantFree({id:"voice-30min-v1",amountTwd:99,creditSeconds:1800})}>{copy("管理員免費取得 30 分鐘","Admin · Get 30 min free")}</button>}
    {grantMessage&&<p role="status" style={{display:"flex",alignItems:"center",gap:10}}>{grantOk&&<SuccessCheck/>}{grantMessage}</p>}
    <a className="btn" href={checkoutHref}>{copy("驗收購買 NT$10","Test purchase NT$10")}</a>
    <p className="koolo-credits-disabled">{copy("真實付款，請先核對付款狀態再重試。入帳後可直接使用老師或朋友通話；每日免費時間優先，耗盡後接續購買時間。","Real payment. Check the payment status before retrying. After crediting, start a Teacher or Friend call; free time is used first, then purchased time.")}</p>
   </section>}
   <section className="section koolo-credits-history">
    <h2>{copy("額度紀錄","Credit history")}</h2>
    {history.length===0?<div className="panel koolo-credits-empty">{copy("目前沒有儲值或扣除紀錄。","No top-up or usage records yet.")}</div>:
     <div className="panel koolo-credits-list">
      {history.map((group,index)=><section className="koolo-credits-day" key={group.date+index}>
       <h3>{group.date}</h3>
       {group.rows.map(row=><article className="koolo-credits-record" key={row.id}>
        <div><strong>{row.expired?copy("額度到期","Credits expired"):eventNames[row.type][zh?0:1]}</strong><small>{timeFormat.format(new Date(row.createdAt*1000))}</small></div>
        <span className="koolo-credits-deltas" data-positive={row.deltaSeconds>0}>{sign(row.deltaSeconds)}{duration(Math.abs(row.deltaSeconds))}</span>
       </article>)}
      </section>)}
     </div>}
    <p className="koolo-credits-history-note">{copy("顯示最近 30 筆已入帳或已扣除的紀錄。","Showing the last 30 posted credit transactions.")}</p>
   </section>
  </>}
  {admin&&state==="ready"&&<section className="section"><button type="button" className="btn secondary" aria-expanded={showMeter} onClick={()=>setShowMeter(v=>!v)}>{showMeter?copy("關閉正式秒數驗收","Close real metering acceptance"):copy("正式語音秒數驗收（管理員）","Real voice metering acceptance (admin)")}</button>{showMeter&&<Suspense fallback={<AccountListLoading label={copy("載入正式驗收…","Loading acceptance…")}/>}><MeteredVoiceAcceptance onSettlement={refreshWallet}/></Suspense>}</section>}
  {admin&&<section className="section"><button type="button" className="btn secondary" onClick={()=>setShowLab(v=>!v)} aria-expanded={showLab}>{showLab?copy("關閉語音續接驗收","Close voice rehearsal"):copy("語音續接驗收（管理員）","Voice continuation rehearsal (admin)")}</button>{showLab&&<Suspense fallback={<AccountListLoading label={copy("載入驗收工具…","Loading rehearsal…")}/>}><VoiceContinuationLab/></Suspense>}</section>}
 </main>;
}
