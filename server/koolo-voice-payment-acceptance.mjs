import {SCROLLBAR_POLICY_CSS} from "./koolo-scrollbar-css.mjs";
// Private real-payment acceptance. No public product, refund or payment initiation without admin consent.
import {paymentTestOwner,paymentTestFormFields,paymentTestEscape as esc} from "./koolo-ecpay-live-test.mjs";
import {newebpayConfig,newebpayLangType} from "./koolo-newebpay-payment.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";
import {createProductOrder,settleProductReceipt,productOrderNo,VOICE_ACCEPTANCE_PACK} from "./koolo-newebpay-orders.mjs";
const HOST="https://koolo.app",PAGE="/api/voice/checkout",WALLET="/me/voice-credits";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://core.newebpay.com; frame-ancestors 'none'; base-uri 'none'"};
const plain=(body,status)=>new Response(body,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const html=(body,status=200)=>new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>語音額度付款驗收｜Koolo</title><style>*{box-sizing:border-box}body{font:16px/1.6 system-ui,sans-serif;background:#f5f7f5;color:#182c26;margin:0}main{max-width:560px;margin:auto;padding:24px 20px}section,article{background:white;border:1px solid #dbe2dd;border-radius:16px;padding:18px;margin:16px 0;overflow-wrap:anywhere}a{color:#255b4b}h1{font-size:26px}h2{font-size:20px}button{display:block;width:100%;min-height:48px;margin-top:16px;padding:12px;border:0;border-radius:12px;background:#194b3e;color:white;font:inherit;font-weight:700;cursor:pointer}button:disabled{opacity:.55}label{display:block}small{color:#52665d}a:focus-visible,button:focus-visible{outline:3px solid #368b73;outline-offset:3px}'+SCROLLBAR_POLICY_CSS+'</style><main><a href="'+WALLET+'">‹ 返回語音額度</a><h1>管理員付款驗收</h1>'+body+'</main></html>',{status,headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
const config=env=>{const c=newebpayConfig(env);return {...c,ready:c.ready&&c.environment==="production"&&/^[A-Za-z0-9]{3,15}$/.test(c.merchant)}};
const keyReady=env=>typeof env?.KOOLO_PAID_GEMINI_KEY==="string"&&env.KOOLO_PAID_GEMINI_KEY.trim().length>=15;
const statusLabels={pending:"等待付款通知",paid:"已付款",canceled:"已取消",refunded:"已退款",chargeback:"拒付"};
export async function voiceAcceptancePage(ctx){
 if(ctx.request.method!=="GET")return plain("Method not allowed",405);
 const a=await paymentTestOwner(ctx);if(a.error)return a.error;
 try{
  const locale=newebpayLangType(new URL(ctx.request.url).searchParams.get("locale"));
  const c=config(ctx.env);
  const result=await a.db.prepare("SELECT o.id,o.status,o.created_at,l.delta_available_seconds AS granted_seconds FROM koolo_billing_orders o LEFT JOIN koolo_voice_credit_ledger l ON l.user_id=o.user_id AND l.source_type='billing_order' AND l.source_id=o.id AND l.event_type='topup' WHERE o.user_id=? AND o.product_id=? AND o.provider='newebpay' ORDER BY o.created_at DESC LIMIT 30").bind(a.uid,VOICE_ACCEPTANCE_PACK.id).all();
  const pending=await a.db.prepare("SELECT id FROM koolo_billing_orders WHERE user_id=? AND product_id=? AND status='pending' LIMIT 1").bind(a.uid,VOICE_ACCEPTANCE_PACK.id).first();
  const ready=c.ready&&c.enabled&&keyReady(ctx.env)&&!pending;
  const rows=result.results.map(row=>'<article><strong>'+esc(statusLabels[row.status]||"需核對")+'</strong><p>訂單：'+esc(productOrderNo(row.id))+'</p><p>NT$10 · '+(row.status==="paid"&&row.granted_seconds===300?"已入帳 300 秒":row.status==="pending"?"等待正式付款通知":"請核對額度紀錄")+'</p></article>').join("");
  return html('<section><h2>5 分鐘 · NT$10</h2><p>此為管理員限定的真實付款。成功通知驗證後，300 秒會入帳至目前登入帳號。</p>'+(pending?'<p role="status">已有待核對訂單。若已扣款請勿重複付款；如未完成付款，須先核對付款平台紀錄。</p>':!ready?'<p role="status">正式付款或付費 AI 設定尚未就緒，禁止建立訂單。</p>':'<form method="post" action="'+PAGE+'"><input type="hidden" name="locale" value="'+locale+'"><label><input type="checkbox" name="confirm" value="yes" required> 我確認建立 NT$10 真實付款驗收訂單。</label><button type="submit">建立驗收訂單</button></form>')+'<p><a href="'+PAGE+'">重新整理付款狀態</a> · <a href="'+WALLET+'">查看語音額度及通話驗收</a></p></section><h2>驗收訂單</h2>'+(rows||'<p>尚無驗收訂單。</p>'));
 }catch{return plain("驗收訂單暫時無法讀取",503)}
}
export async function voiceAcceptancePost(ctx){
 const a=await paymentTestOwner(ctx);if(a.error)return a.error;
 if(ctx.request.method!=="POST"||ctx.request.headers.get("Origin")!==HOST)return plain("Bad origin",403);
 const f=await paymentTestFormFields(ctx.request,2000);
 if(!f||f.confirm!=="yes")return plain("Invalid or unconfirmed request",400);
 const c=config(ctx.env);
 if(!c.ready||!c.enabled||!keyReady(ctx.env))return plain("付款或付費 AI 設定未完成，尚未建立訂單",503);
 const id=crypto.randomUUID();
 writePaidEvent(ctx.env,"voice_paid_purchase_click",{mode:"voice",amountTwd:VOICE_ACCEPTANCE_PACK.amountTwd,userId:a.uid,adminTest:true});
 const order=await createProductOrder({db:a.db,config:c,userId:a.uid,id,product:VOICE_ACCEPTANCE_PACK,env:ctx.env,locale:f.locale});
 if(order.status!=="created")return html('<p>未建立新付款表單。請先核對原訂單，勿重複付款。</p><a href="'+PAGE+'">查看驗收訂單</a>',order.status==="conflict"?409:503);
 const fields=Object.entries(order.fields).map(([k,v])=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">').join("");
 return html('<section><h2>確認訂單 · NT$10</h2><p>購買 5 分鐘（300 秒），額度綁定目前帳號。</p><p>訂單編號：'+esc(order.orderNo)+'</p><form method="post" accept-charset="UTF-8" action="https://core.newebpay.com/MPG/mpg_gateway">'+fields+'<button type="submit">前往付款 NT$10</button></form><p><a href="'+PAGE+'">暫不付款／查看訂單</a></p></section>',201);
}
export async function voiceAcceptanceNotify({request,env}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 const fields=await paymentTestFormFields(request,40000);
 const r=await settleProductReceipt({db:env?.CREW_AUTH_DB,config:config(env),fields,expectedProductId:VOICE_ACCEPTANCE_PACK.id,env});
 if(["paid","duplicate"].includes(r.status))return plain("OK",200);
 return plain("Receipt not accepted",({invalid:422,not_found:404,conflict:409,unavailable:503})[r.status]||503);
}
// The browser return is never proof of payment and never mutates a wallet.
export function voiceAcceptanceReturn({request}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 return new Response(null,{status:303,headers:{...headers,Location:PAGE}});
}
