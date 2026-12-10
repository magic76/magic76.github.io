import {SCROLLBAR_POLICY_CSS} from "./koolo-scrollbar-css.mjs";
// Private admin acceptance only. Never use browser-supplied price, user or SKU.
import {paymentTestOwner,paymentTestFormFields,paymentTestEscape as esc} from "./koolo-ecpay-live-test.mjs";
import {bookCheckoutConfirmation} from "./koolo-fortune-checkout-view.mjs";
import {newebpayConfig} from "./koolo-newebpay-payment.mjs";
import {createProductOrder,settleProductReceipt,productOrderNo,productOrderId} from "./koolo-newebpay-orders.mjs";
import {
 ACCEPTANCE_BOOK_SKU,ACCEPTANCE_BOOK_SKUS,PUBLIC_BOOK_SKUS,
 TAROT_ACCEPTANCE_BOOK_SKU,VEDIC_ACCEPTANCE_BOOK_SKU,paidBookModeForSku,isAcceptanceBookSku,isPaidBookSku
} from "./koolo-paid-book.mjs";
import {requestFortuneDispatch} from "./koolo-fortune-background-config.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";
const HOST="https://koolo.app",PAGE="/api/fortune/newebpay/product-checkout",LAB="/fortune/report-lab";
const PRODUCTS={
 bazi:{id:ACCEPTANCE_BOOK_SKU,kind:"fortune_report",name:"八字專屬命書",amountTwd:10},
 tarot:{id:TAROT_ACCEPTANCE_BOOK_SKU,kind:"fortune_report",name:"塔羅生命靈數命書",amountTwd:10},
 vedic:{id:VEDIC_ACCEPTANCE_BOOK_SKU,kind:"fortune_report",name:"印度星盤專屬命書",amountTwd:10}
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
const plain=(text,status=200)=>new Response(text,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const html=(body,status=200)=>new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>命書付款驗收</title><style>body{font:16px/1.6 system-ui;background:#f6f7f8;color:#18242b;margin:0}main{max-width:720px;margin:auto;padding:20px;overflow-wrap:anywhere}section,article{background:#fff;border:1px solid #d9dfe2;border-radius:12px;padding:16px;margin:12px 0}button{font:inherit;padding:10px;cursor:pointer}label{display:block;margin:8px 0}a{color:#155b50}'+SCROLLBAR_POLICY_CSS+'</style><main><a href="'+LAB+'">返回命書驗收台</a><h1>命書訂單管理</h1>'+body+'</main></html>',{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8","Referrer-Policy":"strict-origin","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://core.newebpay.com; frame-ancestors 'none'; base-uri 'none'"}});
const redirect=()=>new Response(null,{status:303,headers:{...headers,Location:PAGE}});
const redirectShelf=()=>new Response(null,{status:303,headers:{...headers,Location:"/fortune/purchases"}});
const now=()=>Math.floor(Date.now()/1000);
const keyReady=env=>typeof env?.KOOLO_PAID_GEMINI_KEY==="string"&&env.KOOLO_PAID_GEMINI_KEY.trim().length>=15;
const config=env=>{const c=newebpayConfig(env);return {...c,ready:c.ready&&c.environment==="production"&&/^[A-Za-z0-9]{3,15}$/.test(c.merchant)}};
const productIds=ACCEPTANCE_BOOK_SKUS.map(()=>"?").join(",");
export async function bookAcceptancePage(ctx){
 const a=await paymentTestOwner(ctx);if(a.error)return a.error;
 try{
  const c=config(ctx.env);
  for(const mode of ["bazi","tarot","vedic"])writePaidEvent(ctx.env,"fortune_paid_entry_view",{mode,amountTwd:10,adminTest:true});
  const result=await a.db.prepare("SELECT o.id,o.status,o.created_at,o.amount_twd,o.product_id,r.mode,r.title,r.status AS report_status FROM koolo_billing_orders o LEFT JOIN koolo_fortune_reports r ON r.order_id=o.id AND r.user_id=o.user_id WHERE o.user_id=? AND o.product_id IN ("+productIds+") AND o.provider='newebpay' ORDER BY o.created_at DESC LIMIT 30").bind(a.uid,...ACCEPTANCE_BOOK_SKUS).all();
  const rows=(result.results||[]).map(r=>{
   const form=(action,label)=>'<form method="post" action="'+PAGE+'"><input type="hidden" name="id" value="'+esc(r.id)+'"><input type="hidden" name="action" value="'+action+'"><label><input type="checkbox" name="confirm" value="yes" required> 我已在付款平台後台核對此筆交易及'+label+'結果。</label><button>'+label+'登記（不會執行退款）</button></form>';
   const mode=paidBookModeForSku(r.product_id),label=({bazi:"八字",tarot:"塔羅生命靈數",vedic:"印度星盤"})[mode]||"命書";
   return '<article><strong>'+esc(label)+' · '+esc(productOrderNo(r.id))+'</strong><p>NT$'+esc(r.amount_twd)+' · '+esc(({pending:"等待付款通知",paid:"已付款",canceled:"已取消",refunded:"已退款",chargeback:"拒付"})[r.status]||"需核對")+'</p><p>命書：'+esc(r.report_status||"尚未建立")+'</p>'+(r.status==="paid"?'<p><a href="/fortune/purchases">前往書架製作或閱讀</a></p>'+form("refund","退款"):r.status==="pending"&&now()-r.created_at>=600?form("cancel","取消未付款訂單"):"")+'</article>';
  }).join("");
  return html('<section><p>僅管理員使用。NT$10 為真實付款，三種命書各自獨立驗收，不代表正式售價。</p><p>付款設定：'+(c.ready&&c.enabled?"可用":"尚未設定／關閉")+'；付費 AI Key：'+(keyReady(ctx.env)?"已設定":"尚未設定，禁止建立付款訂單")+'</p><p><a href="'+LAB+'">選命盤並建立訂單</a> · <a href="/fortune/purchases">命書書架</a> · <a href="'+PAGE+'">重新整理</a></p><p>如已扣款但仍等待通知，請先至付款平台核對，切勿重複付款。退款先在付款平台完成，再登記。</p></section>'+(rows||"<p>尚無驗收訂單。</p>"));
 }catch{return plain("驗收訂單暫時無法讀取",503)}
}
export async function bookAcceptancePost(ctx){
 const a=await paymentTestOwner(ctx);if(a.error)return a.error;
 if(ctx.request.method!=="POST"||ctx.request.headers.get("Origin")!==HOST)return plain("Bad origin",403);
 const f=await paymentTestFormFields(ctx.request,16000);
 if(!f||!UUID.test(f.id||"")||f.confirm!=="yes")return plain("Invalid or unconfirmed request",400);
 const c=config(ctx.env);
 if(f.action==="create"){
  const mode=["bazi","tarot","vedic"].includes(f.mode)?f.mode:"bazi";
  const product=PRODUCTS[mode];
  if(!keyReady(ctx.env)||!c.ready||!c.enabled)return plain("付費 Key 或付款設定未完成，尚未建立訂單",503);
  let facts;try{facts=JSON.parse(f.facts||"")}catch{return plain("Invalid chart",400)}
  writePaidEvent(ctx.env,"fortune_paid_purchase_click",{mode,amountTwd:10,userId:a.uid,adminTest:true});
  const r=await createProductOrder({db:a.db,config:c,userId:a.uid,id:f.id,product,bookFacts:facts,timestamp:now(),env:ctx.env,locale:f.locale});
  if(r.status==="invalid")return plain("命盤或訂單無效，請返回命書台",400);
  if(r.status!=="created")return html('<p>未建立新付款表單。可能已有待核對訂單或暫時無法處理，請先查看原訂單，勿重複付款。</p><a href="'+PAGE+'">查看驗收訂單</a>',409);
  return bookCheckoutConfirmation({mode,amountTwd:product.amountTwd,order:r,adminTest:true,headers,locale:f.locale});
 }
 if(!["refund","cancel"].includes(f.action))return plain("Bad action",400);
 const next=f.action==="refund"?"refunded":"canceled",prev=f.action==="refund"?"paid":"pending",t=now();
 try{
  const eventId=crypto.randomUUID();
  const eventHash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("admin-"+next+":"+f.id))),b=>b.toString(16).padStart(2,"0")).join("");
  const result=await a.db.batch([
   a.db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) SELECT ?,id,'newebpay',?,?,? FROM koolo_billing_orders WHERE id=? AND user_id=? AND product_id IN ("+productIds+") AND provider='newebpay' AND status=? AND (?='refunded' OR created_at<=?)").bind(eventId,eventHash,"manual_"+next,t,f.id,a.uid,...ACCEPTANCE_BOOK_SKUS,prev,next,t-600),
   a.db.prepare("UPDATE koolo_billing_orders SET status=?,updated_at=? WHERE id=? AND user_id=? AND product_id IN ("+productIds+") AND provider='newebpay' AND status=? AND EXISTS (SELECT 1 FROM koolo_billing_events e WHERE e.id=? AND e.order_id=koolo_billing_orders.id)").bind(next,t,f.id,a.uid,...ACCEPTANCE_BOOK_SKUS,prev,eventId)
  ]);
  return result[0]?.meta?.changes===1&&result[1]?.meta?.changes===1?redirect():plain("未變更，請確認訂單、狀態與交易紀錄",409);
 }catch{return plain("登記失敗，請核對訂單",503)}
}
export async function bookAcceptanceNotify(context){
 const {request,env}=context;
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 const fields=await paymentTestFormFields(request,40000);
 const result=await settleProductReceipt({db:env?.CREW_AUTH_DB,config:config(env),fields,
  expectedProductIds:[...ACCEPTANCE_BOOK_SKUS,...PUBLIC_BOOK_SKUS],env});
 if(result.status==="paid"){
  const dispatch=requestFortuneDispatch(env);
  if(typeof context.waitUntil==="function")context.waitUntil(dispatch);
  else await dispatch;
 }
 if(["paid","duplicate"].includes(result.status))return plain("OK");
 return plain("Receipt not accepted",({invalid:422,not_found:404,conflict:409,unavailable:503})[result.status]||503);
}
export async function bookAcceptanceReturn({request,env}){
 const origin=new URL(request.url).origin;
 if(request.method!=="POST"||(origin!==HOST&&origin!=="https://fortune.koolo.app"))return plain("Not found",404);
 const fields=await paymentTestFormFields(request,40000);
 const id=productOrderId(fields?.MerchantOrderNo);
 const status=String(fields?.Status||"").toUpperCase();
 if(id&&status&&status!=="SUCCESS"){
  try{
   const row=await env?.CREW_AUTH_DB?.prepare("SELECT product_id,amount_twd FROM koolo_billing_orders WHERE id=? AND provider='newebpay'").bind(id).first();
   if(row&&isPaidBookSku(row.product_id)){
    const event=status.includes("CANCEL")?"fortune_paid_payment_canceled":"fortune_paid_payment_failed";
    writePaidEvent(env,event,{mode:paidBookModeForSku(row.product_id),amountTwd:row.amount_twd,orderId:id,adminTest:isAcceptanceBookSku(row.product_id)});
   }
  }catch{/* Browser return is telemetry only; it never changes payment state. */}
 }
 return redirectShelf();
}
