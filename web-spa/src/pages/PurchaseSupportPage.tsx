import {AccountListLoading} from "../components/AccountListLoading";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import "./purchaseSupport.css";
const SUPPORT="cs@koolo.app";
function useCopy(){
 const {i18n}=useTranslation();const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 return (z:string,e:string)=>zh?z:e;
}
export function PurchaseInfoPage(){
 const c=useCopy();
 return <div className="koolo-purchase-support">
  <header className="hero"><span className="kicker">KOOLO</span><h1>{c("服務與收費說明","Services and pricing")}</h1><p>{c("服務使用、付款、退款與客服資訊。","Service access, payments, refunds and support.")}</p></header>
  <section className="panel section"><h2>{c("客服聯絡資訊","Customer support")}</h2><p>{c("Koolo（酷囉）｜客服 Email：","Koolo | Support email: ")}<a href={"mailto:"+SUPPORT}>{SUPPORT}</a></p></section>
  <section className="panel section"><h2>{c("使用服務","Using Koolo")}</h2><p>{c("AI 語音服務依當日使用額度提供；英文教材、單字與網站命理解析可直接使用。自行設定 Gemini API Key 產生的 Google 費用不屬於 Koolo 收費。","AI voice is subject to daily usage limits. Learning materials, vocabulary and website chart readings are directly accessible. Google charges incurred with your own Gemini API key are not Koolo fees.")}</p></section>
  <section className="panel section"><h2>{c("語音方案使用期限","Voice plan validity")}</h2><p>{c("是否開放購買以結帳頁為準。標示 30 天效期的方案，從付款成功確認起各自計算 30 天；未使用額度到期失效，可再次購買，沒有自動續約。原有無期限額度不受影響。","Availability is shown at checkout. Plans marked with 30-day validity expire individually 30 days after verified payment; unused time expires. Buy again anytime, without automatic renewal. Existing non-expiring credits are unaffected.")}</p></section>
  <section className="panel section"><h2>{c("付款與交付","Payment and delivery")}</h2><p>{c("正式開放後，結帳將顯示商品、新台幣總金額、可用付款方式及交付條件，再前往金流付款頁。商品為線上數位內容，無實體配送；完成交付後由購買帳號進入訂單或報告頁閱讀。","Once launched, checkout will show the product, TWD total, payment methods and delivery terms before redirecting to the payment provider. Products are digital, not physically shipped; completed deliveries will be accessible through the purchasing account.")}</p><p>{c("付款成功與商品交付是兩個不同狀態。請以帳號的訂單紀錄為準，不要因畫面關閉或暫時未顯示付款結果而重複付款。","Payment confirmation and delivery are separate. Check your account order history; do not pay again solely because a page closed or confirmation is delayed.")}</p><Link to="/me/orders">{c("查看我的訂單","View my orders")}</Link></section>
  <section className="panel section"><h2>{c("付款異常與退款","Payment problems and refunds")}</h2>
   <ul><li>{c("付款結果不明：先查看訂單及銀行通知，勿重複付款；若已扣款但仍未確認，請聯絡客服對帳。","Unknown result: check your order and bank notice; do not pay again. Contact support if charged without confirmation.")}</li><li>{c("已付款但未交付：保留訂單編號，聯絡客服協助補發或退款，不必再次購買。","Paid but not delivered: keep your order number and contact support for delivery recovery or refund without repurchasing.")}</li><li>{c("重複扣款、錯誤金額或無法交付：經核對後處理應退金額，退款進度依付款機構實際結果確認。","Duplicate charges, incorrect amounts or failed delivery: we will review the amount due for refund and confirm the payment provider's actual outcome.")}</li></ul>
   <p>{c("退款由管理員核對後處理，使用者不需在網站提交退款操作，請透過客服聯繫。","Refunds are processed by authorized administrators after review. Contact support for assistance; there is no self-service refund action.")}</p><p>{c("正式交易適用的消費者權利依法保障。若有依法適用的解除權例外，將在購買前明確告知並取得必要同意。","Applicable consumer rights are protected by law. Any lawful exception to cancellation rights will be disclosed and required consent obtained before purchase.")}</p>
  </section>
  <section className="panel section"><h2>{c("聯絡客服","Contact support")}</h2><p><a href={"mailto:"+SUPPORT}>{SUPPORT}</a></p><p>{c("請提供訂單編號、付款時間、金額及遇到的問題。不要提供完整卡號、信用卡安全碼、銀行密碼、登入憑證或完整命盤個資。","Include the order reference, payment time, amount and issue. Never include full card numbers, CVV, bank passwords, login credentials or complete birth details.")}</p><Link to="/privacy">{c("隱私與資料","Privacy and data")}</Link></section>
 </div>;
}
type Order={id:string;source:"fortune"|"billing";kind:"fortune_report"|"voice_pack";legacy:boolean;amountTwd:number;status:"pending"|"paid"|"canceled"|"refunded"|"chargeback";delivery:"unavailable"|"ready"|"processing"|"failed"|"review";createdAt:number;reportId?:string};
export function PurchaseOrdersPage(){
 const c=useCopy();
 const [state,setState]=useState("loading"),[orders,setOrders]=useState<Order[]>([]),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();setState("loading");
  void fetch("/api/membership/orders",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async res=>{
   if(controller.signal.aborted)return;
   if(res.status===401){setState("login");return}
   if(!res.ok)throw Error("orders");
   const body=await res.json();
   if(!Array.isArray(body.orders)||body.checkoutEnabled!==false)throw Error("invalid orders");
   if(!controller.signal.aborted){setOrders(body.orders);setState("ready")}
  }).catch(()=>{if(!controller.signal.aborted)setState("error")});return()=>controller.abort();
 },[revision]);
 const payment=(s:Order["status"])=>({pending:c("付款尚未確認","Awaiting payment confirmation"),paid:c("付款已確認","Payment confirmed"),canceled:c("已取消","Canceled"),refunded:c("已退款","Refunded"),chargeback:c("款項有爭議","Payment disputed")})[s];
 const delivery=(s:Order["delivery"])=>({unavailable:c("尚未開通","Unavailable"),ready:c("已交付","Delivered"),processing:c("製作中","Preparing"),failed:c("製作未完成，請聯絡客服","Preparation failed; contact support"),review:c("交付待確認，請聯絡客服","Delivery needs review; contact support")})[s];
 return <div className="koolo-purchase-support">
  <header className="hero"><span className="kicker">KOOLO</span><h1>{c("我的訂單","My orders")}</h1><p>{c("付款與交付分開顯示。結果未確認前請勿再次付款。","Payment and delivery are shown separately. Do not pay again while the result is unknown.")}</p></header>
  <p><Link to="/purchase-info">{c("購買、退款與客服說明","Purchase, refund and support information")}</Link></p>
  {state==="loading"&&<AccountListLoading label={c("正在查詢訂單…","Loading orders…")}/>}
  {state==="login"&&<section className="panel section"><Link to="/account">{c("請使用購買時的帳號登入","Sign in with the purchasing account")}</Link></section>}
  {state==="error"&&<section className="panel section" role="alert"><p>{c("訂單暫時無法查詢，不代表未付款。請稍後重新查詢，不要再次付款。","Orders are temporarily unavailable. This does not mean unpaid. Refresh later and do not pay again.")}</p><button className="btn secondary" onClick={()=>setRevision(x=>x+1)}>{c("重新查詢","Refresh")}</button></section>}
  {state==="ready"&&<><button className="btn secondary" onClick={()=>setRevision(x=>x+1)}>{c("重新查詢","Refresh")}</button>
   {!orders.length&&<p>{c("目前沒有正式商品訂單。","No paid-product orders yet.")}</p>}
   {orders.map(o=><section className="panel section" key={o.source+":"+o.id}>
    <h2>{o.kind==="voice_pack"?c("語音時間","Voice time"):o.legacy?c("八字深度報告","BaZi deep report"):c("命理報告","Fortune report")}</h2>
    <p>NT$ {o.amountTwd}</p><p>{payment(o.status)} · {delivery(o.delivery)}</p>
    <small className="purchase-order-id">{c("訂單編號","Order reference")}：{o.id}</small>
    {o.status==="paid"&&o.delivery==="ready"&&o.reportId&&<p><Link to={"/fortune/purchases/"+encodeURIComponent(o.reportId)}>{c("閱讀報告","Read report")}</Link></p>}
    {o.status==="paid"&&o.delivery==="ready"&&o.kind==="voice_pack"&&<p><Link to="/me/voice-credits">{c("查看語音額度","View voice credits")}</Link></p>}
    <p><a href={"mailto:"+SUPPORT+"?subject="+encodeURIComponent("Koolo order "+o.id)}>{c("這筆訂單需要協助","Get help with this order")}</a></p>
   </section>)}
  </>}
 </div>;
}
