import {SCROLLBAR_POLICY_CSS} from "./koolo-scrollbar-css.mjs";
// Public purchases use the same verified session, order core and paid wallet as acceptance.
import {authenticatedVoiceOwner} from "./koolo-voice-credits.mjs";
import {paymentTestFormFields,paymentTestEscape as esc} from "./koolo-ecpay-live-test.mjs";
import {newebpayLangType} from "./koolo-newebpay-payment.mjs";
import {ALL_PUBLIC_VOICE_PACKS,publicVoiceSalePack,publicVoiceConfig,publicVoiceTopupsEnabled} from "./koolo-voice-products.mjs";
import {createProductOrder,settleProductReceipt} from "./koolo-newebpay-orders.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";
const HOST="https://koolo.app",PAGE="/api/voice/public-checkout",WALLET="/me/voice-credits";
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://core.newebpay.com; frame-ancestors 'none'; base-uri 'none'"};
const plain=(body,status)=>new Response(body,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const words=locale=>{const lang=newebpayLangType(locale);return (zh,en,ja)=>lang==="zh-tw"?zh:lang==="jp"?ja:en};
function page(body,locale,status=200,nonce){
 const t=words(locale),lang=newebpayLangType(locale);
 return new Response('<!doctype html><html lang="'+(lang==="jp"?"ja":lang==="zh-tw"?"zh-Hant":"en")+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+t("購買語音時間","Buy voice time","音声通話時間を購入")+' | Koolo</title><style>*{box-sizing:border-box}body{font:16px/1.6 system-ui,sans-serif;background:#f5f7f5;color:#182c26;margin:0}main{max-width:560px;margin:auto;padding:24px 20px}section{background:white;border:1px solid #dbe2dd;border-radius:16px;padding:20px;margin:16px 0;overflow-wrap:anywhere}a{color:#255b4b}h1{font-size:25px}button{display:block;width:100%;min-height:48px;margin-top:16px;padding:12px;border:0;border-radius:12px;background:#194b3e;color:white;font:inherit;font-weight:700;cursor:pointer}label{display:block}a:focus-visible,button:focus-visible{outline:3px solid #368b73;outline-offset:3px}'+SCROLLBAR_POLICY_CSS+'</style><main><a href="'+WALLET+'">‹ '+t("返回語音額度","Back to voice credits","音声通話残高に戻る")+'</a><h1>'+t("購買語音時間","Buy voice time","音声通話時間を購入")+'</h1>'+body+'</main></html>',{status,headers:{...headers,...(nonce?{"Content-Security-Policy":headers["Content-Security-Policy"]+"; script-src 'nonce-"+nonce+"'"}:{}),"Content-Type":"text/html; charset=utf-8"}});
}
function description(pack,t){
 return '<h2>'+pack.creditSeconds/60+' '+t("分鐘","minutes","分")+' · NT$'+pack.amountTwd+'</h2><p>'+t("一次購買，沒有自動續費。成功付款通知確認後生效，每筆購買各有 30 天效期；未使用時間到期失效，可再次購買。","One-time purchase, no automatic renewal. Each purchase is valid for 30 days from verified payment; unused time expires. You can buy again.","一回限りの購入、自動更新なし。決済確認後から購入ごとに30日間有効です。未使用分は失効し、再購入できます。")+'</p>';
}
export async function publicVoiceCheckout({request,env}){
 const url=new URL(request.url);
 if(url.origin!==HOST||!["GET","POST"].includes(request.method)||request.method==="POST"&&request.headers.get("Origin")!==HOST)return plain("Not found",404);
 if(!publicVoiceTopupsEnabled(env))return plain("Voice purchases are unavailable",503);
 const a=await authenticatedVoiceOwner({request,env});if(a.error)return a.error;
 if(request.method==="GET"){
  const locale=url.searchParams.get("locale"),t=words(locale),pack=publicVoiceSalePack(url.searchParams.get("pack"));
  if(!pack)return plain("Unknown voice pack",400);
  return page('<section>'+description(pack,t)+'<p><a href="/purchase-info">'+t("購買及退款說明","Purchase and refund information","購入・返金について")+'</a></p><form method="post" action="'+PAGE+'"><input type="hidden" name="pack" value="'+pack.id+'"><input type="hidden" name="locale" value="'+esc(locale||"zh-TW")+'"><label><input type="checkbox" name="confirm" value="yes" required> '+t("我確認此方案、付款金額及 30 天效期。","I confirm this pack, price and 30-day validity.","購入内容、金額と30日間の有効期限を確認しました。")+'</label><button type="submit">'+t("建立付款訂單","Create payment order","注文を作成")+' · NT$'+pack.amountTwd+'</button></form></section>',locale);
 }
 const f=await paymentTestFormFields(request,2000);
 const pack=publicVoiceSalePack(f?.pack);
 if(!pack||f.confirm!=="yes")return plain("Invalid or unconfirmed request",400);
 const locale=f.locale,t=words(locale);
 // An abandoned pending order cannot silently cause another charge for the same SKU.
 const id=crypto.randomUUID();
 writePaidEvent(env,"voice_paid_purchase_click",{mode:"voice",amountTwd:pack.amountTwd,userId:a.userId});
 const order=await createProductOrder({db:a.db,config:publicVoiceConfig(env),userId:a.userId,id,product:pack,env,locale});
 if(order.status!=="created")return page('<p>'+t("未建立新訂單，請先核對原訂單及付款狀態，勿重複付款。","No new order was created. Check previous orders and payment status before retrying.","新規注文は作成されませんでした。既存注文と決済状況をご確認ください。")+'</p><a href="/me/orders">'+t("查看訂單","View orders","注文を確認")+'</a>',locale,order.status==="conflict"?409:503);
 const fields=Object.entries(order.fields).map(([k,v])=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">').join("");
 // Auto-submit only the server-created, signed form. Keep a manual fallback.
 const nonce=crypto.randomUUID();
 return page('<section><p role="status">'+t("正在前往藍新付款…","Opening NewebPay…","決済ページに移動しています…")+'</p><p>'+t("訂單編號","Order number","注文番号")+'：'+esc(order.orderNo)+'</p><p>'+t("若未自動跳轉，請點下方按鈕繼續同一筆訂單。","If you are not redirected, continue the same order below.","自動で移動しない場合は、下のボタンで同じ注文の決済に進んでください。")+'</p><form id="newebpay-gateway" method="post" accept-charset="UTF-8" action="https://core.newebpay.com/MPG/mpg_gateway">'+fields+'<button type="submit">'+t("前往付款","Pay now","決済に進む")+' · NT
}
export async function publicVoiceNotify({request,env}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 // Sales flags affect new orders only; valid outstanding orders must still settle.
 const fields=await paymentTestFormFields(request,40000);
 const r=await settleProductReceipt({db:env?.CREW_AUTH_DB,config:publicVoiceConfig(env),fields,expectedProductIds:ALL_PUBLIC_VOICE_PACKS.map(p=>p.id),env});
 if(["paid","duplicate"].includes(r.status))return plain("OK",200);
 return plain("Receipt not accepted",({invalid:422,not_found:404,conflict:409,unavailable:503})[r.status]||503);
}
export function publicVoiceReturn({request}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 return new Response(null,{status:303,headers:{...headers,Location:WALLET}});
}
+pack.amountTwd+'</button></form><p><a href="/me/orders">'+t("查看訂單","View orders","注文を確認")+'</a></p></section><script nonce="'+nonce+'">var nav=window.performance&&window.performance.getEntriesByType&&window.performance.getEntriesByType("navigation")[0];if(!nav||nav.type!=="back_forward")document.getElementById("newebpay-gateway").submit();</script>',locale,201,nonce);
}
export async function publicVoiceNotify({request,env}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 // Sales flags affect new orders only; valid outstanding orders must still settle.
 const fields=await paymentTestFormFields(request,40000);
 const r=await settleProductReceipt({db:env?.CREW_AUTH_DB,config:publicVoiceConfig(env),fields,expectedProductIds:ALL_PUBLIC_VOICE_PACKS.map(p=>p.id),env});
 if(["paid","duplicate"].includes(r.status))return plain("OK",200);
 return plain("Receipt not accepted",({invalid:422,not_found:404,conflict:409,unavailable:503})[r.status]||503);
}
export function publicVoiceReturn({request}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST)return plain("Not found",404);
 return new Response(null,{status:303,headers:{...headers,Location:WALLET}});
}
