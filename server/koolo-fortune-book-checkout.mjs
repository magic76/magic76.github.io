// Public paid-book checkout. It is fail-closed until the production feature flag is enabled.
import {bookCheckoutConfirmation} from "./koolo-fortune-checkout-view.mjs";
import {paymentTestOwner,paymentTestFormFields} from "./koolo-ecpay-live-test.mjs";
import {newebpayConfig} from "./koolo-newebpay-payment.mjs";
import {createProductOrder} from "./koolo-newebpay-orders.mjs";
import {fortuneReportOwner} from "./koolo-fortune-reports.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";
import {PAID_BOOK_SKU,TAROT_PAID_BOOK_SKU,VEDIC_PAID_BOOK_SKU} from "./koolo-paid-book.mjs";

const HOST="https://koolo.app";
const PRODUCTS={
 bazi:{id:PAID_BOOK_SKU,kind:"fortune_report",name:"八字專屬一生命書",amountTwd:99},
 tarot:{id:TAROT_PAID_BOOK_SKU,kind:"fortune_report",name:"塔羅生命靈數命書",amountTwd:99},
 vedic:{id:VEDIC_PAID_BOOK_SKU,kind:"fortune_report",name:"印度星盤命書",amountTwd:99}
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const headers={"Cache-Control":"private, no-store","Vary":"Cookie","X-Robots-Tag":"noindex, nofollow, noarchive","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json; charset=utf-8"}});
const plain=(body,status=200)=>new Response(body,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const enabled=env=>env?.KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED==="true";
const config=env=>{const c=newebpayConfig(env);return {...c,ready:c.ready&&c.environment==="production"&&/^[A-Za-z0-9]{3,15}$/.test(c.merchant)}};
const keyReady=env=>typeof env?.KOOLO_PAID_GEMINI_KEY==="string"&&env.KOOLO_PAID_GEMINI_KEY.trim().length>=15;
export async function publicBookConfig({request,env,verifyAdmin}){
 const c=config(env),ready=c.ready&&c.enabled&&keyReady(env),active=enabled(env)&&ready;
 const mode=new URL(request.url).searchParams.get("mode")||"";
 if(active&&["bazi","tarot","vedic"].includes(mode))writePaidEvent(env,"fortune_paid_entry_view",{mode,amountTwd:99});
 if(active){
  const auth=await fortuneReportOwner({request,env});
  if(!auth.error&&Object.hasOwn(PRODUCTS,mode)){
   const admin=await paymentTestOwner({request,env,verifyAdmin});
   if(!admin.error&&admin.uid===auth.userId)return json({enabled:true,loggedIn:true,adminFree:true});
  }
  return json({enabled:true,loggedIn:!auth.error});
 }
 // Private acceptance entry uses the same authenticated owner guard as the
 // existing NT$10 checkout. The public POST remains strictly flag-gated.
 if(!enabled(env)&&ready&&Object.hasOwn(PRODUCTS,mode)){
  const admin=await paymentTestOwner({request,env,verifyAdmin});
  if(!admin.error){
   writePaidEvent(env,"fortune_paid_entry_view",{mode,amountTwd:10,adminTest:true});
   return json({enabled:true,loggedIn:true,adminTest:true,adminFree:true});
  }
 }
 // Free administrator generation uses the existing protected lab, not a payment.
 if(keyReady(env)&&Object.hasOwn(PRODUCTS,mode)){
  const owner=await paymentTestOwner({request,env,verifyAdmin});
  if(!owner.error)return json({enabled:false,loggedIn:true,adminFree:true});
 }
 return json({enabled:false,loggedIn:false});
}
export async function publicBookCheckout({request,env}){
 if(request.method!=="POST"||new URL(request.url).origin!==HOST||request.headers.get("Origin")!==HOST)return plain("Not found",404);
 if(!enabled(env))return plain("Not found",404);
 if(!(request.headers.get("Content-Type")||"").toLowerCase().startsWith("application/x-www-form-urlencoded"))return plain("Bad content type",415);
 if(!keyReady(env))return plain("付費命書服務尚未設定，請稍後再試。",503);
 const c=config(env);if(!c.ready||!c.enabled)return plain("付款服務暫時不可用。",503);
 const fields=await paymentTestFormFields(request,16000);
 if(!fields||!UUID.test(fields.id||"")||!["bazi","tarot","vedic"].includes(fields.mode||""))return plain("Invalid order",400);
 const auth=await fortuneReportOwner({request,env});if(auth.error)return auth.error;
 const product=PRODUCTS[fields.mode];
 let facts;try{facts=JSON.parse(fields.facts||"")}catch{return plain("Invalid chart facts",400)}
 writePaidEvent(env,"fortune_paid_purchase_click",{mode:fields.mode,amountTwd:99,userId:auth.userId});
 const order=await createProductOrder({db:auth.db,config:c,userId:auth.userId,id:fields.id,product,bookFacts:facts,env,locale:fields.locale});
 if(order.status==="invalid")return plain("命盤資料或訂單無效，請重新計算後再試。",400);
 if(order.status==="conflict")return plain("已有待付款訂單，請先到命書書架或訂單頁確認，避免重複付款。",409);
 if(order.status!=="created")return plain("付款訂單暫時無法建立，請稍後再試。",503);
 return bookCheckoutConfirmation({mode:fields.mode,amountTwd:product.amountTwd,order,headers,locale:fields.locale});
}
