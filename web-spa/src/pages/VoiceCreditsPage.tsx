import {AccountListLoading} from "../components/AccountListLoading";
import {lazy,Suspense,useEffect,useState} from "react";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
const MeteredVoiceAcceptance=lazy(()=>import("./MeteredVoiceAcceptance").then(m=>({default:m.MeteredVoiceAcceptance})));
const VoiceContinuationLab=lazy(()=>import("./VoiceContinuationLab").then(m=>({default:m.VoiceContinuationLab})));
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./voiceCredits.css";
import {useCommerceOffer} from "../analytics/useCommerceOffer";
import {trackUsageEvent} from "../analytics/usage";

type CreditEvent={id:string;type:"topup"|"reserve"|"consume"|"release"|"refund"|"adjustment";deltaAvailableSeconds:number;deltaReservedSeconds:number;createdAt:number};
type VoicePack={id:string;amountTwd:number;creditSeconds:number};
type CreditWallet={unit:"seconds";availableSeconds:number;reservedSeconds:number;totalSeconds:number;topupsEnabled:boolean;paidVoiceEnabled:boolean;packs?:VoicePack[];history:CreditEvent[]};
type PageState="loading"|"login"|"unavailable"|"error"|"ready";
const minutes=(seconds:number)=>String(Math.floor(seconds/60));
const clock=(seconds:number)=>Math.floor(seconds/60)+"m "+String(seconds%60).padStart(2,"0")+"s";
const sign=(seconds:number)=>seconds>0?"+":seconds<0?"−":"";
const eventNames:Record<CreditEvent["type"],[string,string]>={
 topup:["儲值入帳","Top-up"],reserve:["通話預留","Call reservation"],
 consume:["通話結算","Call settlement"],release:["未用額度退回","Unused time released"],
 refund:["退款調整","Refund"],adjustment:["額度調整","Credit adjustment"]
};
export function VoiceCreditsPage(){
 const {i18n}=useTranslation();const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const[state,setState]=useState<PageState>("loading");
 const [admin,setAdmin]=useState(false),[showLab,setShowLab]=useState(false);
 useEffect(()=>{let active=true;void fetchAdminDisplayAccess().then(allowed=>{if(active)setAdmin(allowed)});return()=>{active=false}},[]);
 const [revision,setRevision]=useState(0);
 const [showMeter,setShowMeter]=useState(false);
 const refreshWallet=()=>setRevision(n=>n+1);
 const[wallet,setWallet]=useState<CreditWallet|null>(null);
 const checkoutHref="/api/voice/checkout?locale="+encodeURIComponent(i18n.resolvedLanguage||i18n.language||"zh-TW");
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
 return <main className="koolo-credits-page">
  <Link className="text-button" to="/me">‹ {copy("返回我的 Koolo","Back to My Koolo")}</Link>
  <header className="hero"><span className="kicker">KOOLO VOICE</span>
   <h1>{copy("語音額度","Voice credits")}</h1>
   <p>{copy("購買的語音時間會綁定你的 Koolo 帳號，可以在不同裝置接續使用。","Purchased voice time belongs to your Koolo account and follow you across devices.")}</p>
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
    <div className="koolo-credits-balance"><span>{copy("可用預付語音額度","Available prepaid voice time")}</span>
     <strong><span>{minutes(wallet.availableSeconds)}</span> <small>{copy("分","min")}</small> <span>{String(wallet.availableSeconds%60).padStart(2,"0")}</span> <small>{copy("秒","sec")}</small></strong>
    </div>
    <div className="koolo-credits-reserved">{copy("通話中預留","Reserved for calls")}：{clock(wallet.reservedSeconds)}</div>
    {!wallet.topupsEnabled&&<p className="koolo-credits-disabled" role="status">{copy("語音時間購買暫未開放。","Voice time purchases are not available yet.")}</p>}
   </section>
   {wallet.topupsEnabled&&wallet.packs?.length===3&&<section className="section koolo-credits-purchase" ref={publicOfferRef}>
    <h2>{copy("購買語音時間","Buy voice time")}</h2>
    <p>{copy("一次購買，不自動續費。所有方案共用相同語音功能。","One-time purchase, no automatic renewal. All packs share the same voice features.")}</p>
    <div className="koolo-credits-packs">{wallet.packs.map((pack,index)=>{
     const names=[copy("輕量","Light"),copy("標準","Standard"),copy("超值","Value")];
     const unitPrice=pack.amountTwd/(pack.creditSeconds/60);
     const basePrice=wallet.packs![0].amountTwd/(wallet.packs![0].creditSeconds/60);
     const saving=Math.round((1-unitPrice/basePrice)*100);
     const href="/api/voice/public-checkout?pack="+encodeURIComponent(pack.id)+"&locale="+encodeURIComponent(i18n.resolvedLanguage||i18n.language||"zh-TW");
     return <article key={pack.id} className={"panel koolo-credits-pack"+(index===1?" is-recommended":"")}>
      <div className="koolo-credits-pack-heading"><strong>{names[index]}</strong>{index===1&&<small>{copy("推薦","Recommended")}</small>}</div>
      <strong className="koolo-credits-pack-time">{pack.creditSeconds/60} <small>{copy("分鐘","min")}</small></strong>
      <strong>NT${pack.amountTwd}</strong>
      <small>{copy("每分鐘","Per min")} NT${unitPrice.toFixed(2)}{saving>0?" · "+copy("省","Save")+" "+saving+"%":""}</small>
      <a className="btn" href={href} onClick={()=>trackUsageEvent("commerce_buy_click","voice")}>{copy("購買","Buy")}</a>
     </article>;
    })}</div>
    <p className="koolo-credits-pack-note">{copy("優惠比例以輕量方案的每分鐘單價為基準。","Savings compared with the light pack's price per minute.")}</p>
    <p><Link to="/me/orders">{copy("查看訂單","View orders")}</Link> · <Link to="/purchase-info">{copy("購買及退款說明","Purchase and refund information")}</Link></p>
   </section>}
   {admin&&<section className="panel section koolo-credits-summary koolo-credits-purchase" ref={offerRef} aria-label={copy("語音購買驗收（管理員）","Voice purchase acceptance (admin)")}>
    <div className="koolo-credits-purchase-heading">
     <div><span className="kicker">{copy("管理員限定","Admin only")}</span><h2>{copy("購買語音時間","Buy voice time")}</h2></div>
     <span className="koolo-credits-purchase-status">{copy("驗收開放","Acceptance available")}</span>
    </div>
    <div className="koolo-credits-purchase-offer"><strong>{copy("5 分鐘","5 minutes")}</strong><strong>NT$10</strong></div>
    <p>{copy("管理員驗收商品，付款成功通知確認後增加 300 秒語音額度，綁定目前帳號。與正式商品分開統計。","Administrator test pack: 300 seconds to this account after payment. Separate from public purchases.")}</p>
    <a className="btn" href={checkoutHref}>{copy("驗收購買 NT$10","Test purchase NT$10")}</a>
    <p className="koolo-credits-disabled">{copy("真實付款，請先核對付款狀態再重試。入帳後可直接使用老師或朋友通話；每日免費時間優先，耗盡後接續購買時間。","Real payment. Check the payment status before retrying. After crediting, start a Teacher or Friend call; free time is used first, then purchased time.")}</p>
   </section>}
   <section className="section koolo-credits-history">
    <h2>{copy("額度紀錄","Credit history")}</h2>
    {wallet.history.length===0?<div className="panel koolo-credits-empty">{copy("目前沒有儲值或扣除紀錄。","No top-up or usage records yet.")}</div>:
     <div className="koolo-credits-list">
      {wallet.history.map(row=><article className="panel koolo-credits-record" key={row.id}>
       <div><strong>{eventNames[row.type][zh?0:1]}</strong><small>{new Date(row.createdAt*1000).toLocaleString(zh?"zh-TW":"en-US")}</small></div>
       <div className="koolo-credits-deltas"><span>{copy("可用","Available")} {sign(row.deltaAvailableSeconds)}{clock(Math.abs(row.deltaAvailableSeconds))}</span>
        {row.deltaReservedSeconds!==0&&<small>{copy("預留","Reserved")} {sign(row.deltaReservedSeconds)}{clock(Math.abs(row.deltaReservedSeconds))}</small>}</div>
      </article>)}
     </div>}
   </section>
  </>}
  {admin&&state==="ready"&&<section className="section"><button type="button" className="btn secondary" aria-expanded={showMeter} onClick={()=>setShowMeter(v=>!v)}>{showMeter?copy("關閉正式秒數驗收","Close real metering acceptance"):copy("正式語音秒數驗收（管理員）","Real voice metering acceptance (admin)")}</button>{showMeter&&<Suspense fallback={<AccountListLoading label={copy("載入正式驗收…","Loading acceptance…")}/>}><MeteredVoiceAcceptance onSettlement={refreshWallet}/></Suspense>}</section>}
  {admin&&<section className="section"><button type="button" className="btn secondary" onClick={()=>setShowLab(v=>!v)} aria-expanded={showLab}>{showLab?copy("關閉語音續接驗收","Close voice rehearsal"):copy("語音續接驗收（管理員）","Voice continuation rehearsal (admin)")}</button>{showLab&&<Suspense fallback={<AccountListLoading label={copy("載入驗收工具…","Loading rehearsal…")}/>}><VoiceContinuationLab/></Suspense>}</section>}
 </main>;
}
