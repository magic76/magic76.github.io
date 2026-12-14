// Product order core. Only server-approved catalog items can create orders.
import {buildMpgCheckout,readPaymentReceipt,newebpayLangType} from "./koolo-newebpay-payment.mjs";
import {
 preparePaidBook,PAID_BOOK_SKU,PAID_BOOK_SKUS,isPaidBookSku,isAcceptanceBookSku,
 isPublicBookSku,paidBookModeForSku
} from "./koolo-paid-book.mjs";
import {publicVoicePack} from "./koolo-voice-products.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ALPHABET="0123456789ABCDEFGHIJKLMNOPQRSTUV";
const ORDER=/^KP[0-7][0-9A-V]{25}$/;
const PAYMENT_TYPES=new Set(["CREDIT","APPLEPAY","ANDROIDPAY","SAMSUNGPAY"]);
const HOST="https://koolo.app";
// NewebPay MPG TradeLimit is 600s; auto-cancel abandoned pending orders after 900s (TradeLimit + 300s buffer).
export const PENDING_ORDER_TTL_SECONDS=900;
// Internal administrator acceptance SKU only. Only the dedicated admin voice checkout and signed callback allow it.
export const VOICE_ACCEPTANCE_PACK=Object.freeze({id:"voice-5min-admin-test-v1",kind:"voice_pack",name:"Koolo 語音額度驗收 5 分鐘",amountTwd:10,creditSeconds:300});
const isVoiceAcceptance=id=>id===VOICE_ACCEPTANCE_PACK.id;
const matchesVoicePack=(p,pack)=>p.kind===pack.kind&&p.amountTwd===pack.amountTwd&&p.creditSeconds===pack.creditSeconds;
const now=()=>Math.floor(Date.now()/1000);
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");

// All 128 UUID bits fit in 26 base32 digits; no truncation, lookup index or extra table.
export function productOrderNo(id){
 if(typeof id!=="string"||!UUID.test(id))throw Error("INVALID_ORDER_ID");
 let n=BigInt("0x"+id.replaceAll("-","")),out="";
 for(let i=0;i<26;i++){out=ALPHABET[Number(n&31n)]+out;n>>=5n}
 return "KP"+out;
}
export function productOrderId(orderNo){
 if(typeof orderNo!=="string"||!ORDER.test(orderNo))return null;
 let n=0n;
 for(const digit of orderNo.slice(2))n=(n<<5n)|BigInt(ALPHABET.indexOf(digit));
 const h=n.toString(16).padStart(32,"0");
 const id=h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
 return UUID.test(id)&&productOrderNo(id)===orderNo?id:null;
}
function validProduct(p){
 return p&&typeof p.id==="string"&&/^[a-z0-9][a-z0-9_-]{0,99}$/.test(p.id)&&p.id!=="bazi-deep-v1"&&
  typeof p.name==="string"&&p.name.length>0&&p.name.length<=50&&Number.isSafeInteger(p.amountTwd)&&p.amountTwd>0&&p.amountTwd<=999999999&&
  ((p.kind==="fortune_report"&&p.creditSeconds==null)||(p.kind==="voice_pack"&&Number.isSafeInteger(p.creditSeconds)&&p.creditSeconds>0));
}

// Names come from the server-owned SKU/mode, never from submitted display text.
export function localizedProductName(product,locale){
 const lang=newebpayLangType(locale);
 if(lang==="zh-tw")return product.name;
 const mode=paidBookModeForSku(product.id);
 const names={
  bazi:["BaZi life book","四柱推命鑑定書"],
  tarot:["Tarot life-path book","タロット数秘術鑑定書"],
  vedic:["Vedic chart book","インド占星術鑑定書"]
 };
 if(isPaidBookSku(product.id)&&Object.hasOwn(names,mode))return names[mode][lang==="jp"?1:0];
 if(isVoiceAcceptance(product.id))return lang==="jp"?"Koolo 音声通話 5分（管理者テスト）":"Koolo voice credits 5 min (admin test)";
 const pack=publicVoicePack(product.id);
 if(pack)return lang==="jp"?`Koolo 音声通話 ${pack.creditSeconds/60}分${pack.validityDays?"（30日間）":""}`:`Koolo voice time ${pack.creditSeconds/60} min${pack.validityDays?" / 30 days":""}`;
 return product.name;
}

// Caller resolves owner from a verified session and product from a server catalog.
// For paid books, order, immutable report seed and checkout marker commit atomically.
export async function createProductOrder({db,config,userId,id,product,bookFacts,timestamp=now(),env,locale,checkoutOrigin=HOST}){
 if(!db||!config?.ready||!config.enabled||config.environment!=="production"||typeof userId!=="string"||!userId||!UUID.test(id||"")||!validProduct(product))
  return {status:"invalid"};
 try{
  const orderNo=productOrderNo(id);
  const acceptance=isAcceptanceBookSku(product.id);
  const publicBook=isPublicBookSku(product.id);
  const paidBook=isPaidBookSku(product.id);
  const voiceAcceptance=isVoiceAcceptance(product.id);
  const publicVoice=publicVoicePack(product.id);
  const voicePack=voiceAcceptance?VOICE_ACCEPTANCE_PACK:publicVoice;
  if(voicePack&&!matchesVoicePack(product,voicePack))return {status:"invalid"};
  if(paidBook&&(product.kind!=="fortune_report"||product.amountTwd!==(acceptance?10:99)||(!acceptance&&!publicBook)))
   return {status:"invalid"};
  const returnOrigin=publicBook&&checkoutOrigin==="https://fortune.koolo.app"?checkoutOrigin:HOST;
  const fields=await buildMpgCheckout(config,{orderNo,amount:product.amountTwd,itemDesc:localizedProductName(product,locale),timestamp,locale,
   notifyURL:HOST+(voiceAcceptance?"/api/voice/newebpay-notify":publicVoice?"/api/voice/public-newebpay-notify":"/api/fortune/newebpay/product-notify"),returnURL:returnOrigin+(voiceAcceptance?"/api/voice/newebpay-return":publicVoice?"/api/voice/public-newebpay-return":"/api/fortune/newebpay/product-return"),
   clientBackURL:returnOrigin+(voiceAcceptance?"/api/voice/checkout":publicVoice?"/me/voice-credits":acceptance?"/api/fortune/newebpay/product-checkout":paidBook?"/fortune/purchases":"/me/orders")});
  if(paidBook){
   const book=preparePaidBook({db,orderId:id,userId,rawFacts:bookFacts,productId:product.id,timestamp,strictAcceptance:acceptance});
   if(!book)return {status:"invalid"};
   const marker=await sha("checkout:"+config.merchant+":"+id);
   const rows=await db.batch([
    db.prepare("UPDATE koolo_billing_orders SET status='canceled',updated_at=? WHERE user_id=? AND product_id=? AND provider='newebpay' AND status='pending' AND created_at<=?").bind(timestamp,userId,product.id,timestamp-PENDING_ORDER_TTL_SECONDS),
    db.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,currency,provider,status,created_at,updated_at) SELECT ?,?,'fortune_report',?,NULL,?,'TWD','newebpay','pending',?,? WHERE NOT EXISTS (SELECT 1 FROM koolo_billing_orders WHERE user_id=? AND product_id=? AND status='pending')").bind(id,userId,product.id,product.amountTwd,timestamp,timestamp,userId,product.id),
    book,
    db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) SELECT ?,id,'newebpay',?,'checkout_created',? FROM koolo_billing_orders WHERE id=? AND NOT EXISTS (SELECT 1 FROM koolo_billing_events WHERE order_id=? AND event_type='checkout_created')").bind(crypto.randomUUID(),marker,timestamp,id,id)
   ]);
   if(!rows.slice(1).every(r=>r.meta?.changes===1))return {status:"conflict"};
   const analytics={mode:paidBookModeForSku(product.id),amountTwd:product.amountTwd,orderId:id,adminTest:acceptance};
   writePaidEvent(env,"fortune_paid_order_created",analytics);
   writePaidEvent(env,"fortune_paid_checkout_redirect",analytics);
   return {status:"created",id,orderNo,fields};
  }
  if(voicePack){
   if(voicePack.validityDays)await db.prepare("SELECT order_id FROM koolo_voice_credit_batches LIMIT 0").first();
   const marker=await sha("checkout:"+config.merchant+":"+id);
   const rows=await db.batch([
    db.prepare("UPDATE koolo_billing_orders SET status='canceled',updated_at=? WHERE user_id=? AND product_id=? AND provider='newebpay' AND status='pending' AND created_at<=?").bind(timestamp,userId,product.id,timestamp-PENDING_ORDER_TTL_SECONDS),
    db.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,currency,provider,status,created_at,updated_at) SELECT ?,?,'voice_pack',?,?,?,'TWD','newebpay','pending',?,? WHERE NOT EXISTS (SELECT 1 FROM koolo_billing_orders WHERE user_id=? AND product_id=? AND status='pending')").bind(id,userId,product.id,product.creditSeconds,product.amountTwd,timestamp,timestamp,userId,product.id),
    db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) SELECT ?,id,'newebpay',?,'checkout_created',? FROM koolo_billing_orders WHERE id=? AND NOT EXISTS (SELECT 1 FROM koolo_billing_events WHERE order_id=? AND event_type='checkout_created')").bind(crypto.randomUUID(),marker,timestamp,id,id)
   ]);
   if(!rows.slice(1).every(r=>r.meta?.changes===1))return {status:"conflict"};
   const analytics={mode:"voice",amountTwd:product.amountTwd,orderId:id,adminTest:voiceAcceptance};
   writePaidEvent(env,"voice_paid_order_created",analytics);
   writePaidEvent(env,"voice_paid_checkout_ready",analytics);
   return {status:"created",id,orderNo,fields};
  }
  const result=await db.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,currency,provider,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'TWD','newebpay','pending',?,?) ON CONFLICT(id) DO NOTHING")
   .bind(id,userId,product.kind,product.id,product.creditSeconds??null,product.amountTwd,timestamp,timestamp).run();
  return result.meta?.changes===1?{status:"created",id,orderNo,fields}:{status:"conflict"};
 }catch{return {status:"unavailable"}}
}

// A verified signed provider notice can also settle an unpaid canceled checkout.
export async function settleProductReceipt({db,config,fields,expectedProductId,expectedProductIds,timestamp=now(),env}){
 if(!db||!config?.ready||config.environment!=="production"||!Number.isSafeInteger(timestamp)||timestamp<=0)return {status:"unavailable"};
 const receipt=await readPaymentReceipt(fields,config);
 const id=receipt&&productOrderId(receipt.orderNo);
 if(!id||!PAYMENT_TYPES.has(receipt.paymentType))return {status:"invalid"};
 try{
  const row=await db.prepare("SELECT id,provider,product_id,product_kind,credit_seconds,amount_twd,currency,status,paid_at,provider_payment_id_hash FROM koolo_billing_orders WHERE id=?").bind(id).first();
  if(!row)return {status:"not_found"};
  if(row.provider!=="newebpay"||row.currency!=="TWD"||row.amount_twd!==receipt.amount)return {status:"invalid"};
  if(expectedProductId&&row.product_id!==expectedProductId)return {status:"invalid"};
  if(Array.isArray(expectedProductIds)&&!expectedProductIds.includes(row.product_id))return {status:"invalid"};
  const voiceAcceptance=isVoiceAcceptance(row.product_id);
  // An explicit voice SKU allowlist is required. Existing book callbacks cannot settle it.
  const voicePack=voiceAcceptance?VOICE_ACCEPTANCE_PACK:publicVoicePack(row.product_id);
  if(voicePack&&(!matchesVoicePack({kind:row.product_kind,amountTwd:row.amount_twd,creditSeconds:row.credit_seconds},voicePack)||!(expectedProductId===voicePack.id||expectedProductIds?.includes(voicePack.id))))return {status:"invalid"};
  const settleCanceled=Boolean(isPaidBookSku(row.product_id)||voicePack);
  if(settleCanceled){
   const marker=await sha("checkout:"+config.merchant+":"+id);
   const bound=await db.prepare("SELECT 1 AS ok FROM koolo_billing_events WHERE order_id=? AND provider='newebpay' AND provider_event_hash=? AND event_type='checkout_created'").bind(id,marker).first();
   if(!bound)return {status:"invalid"};
  }
  const tradeHash=await sha("trade:"+config.merchant+":"+receipt.tradeNo);
  const eventHash=await sha("paid:"+config.merchant+":"+receipt.tradeNo);
  const unpaidCanceled=settleCanceled&&row.status==="canceled"&&row.paid_at===null&&row.provider_payment_id_hash===null;
  if(row.status!=="pending"&&!unpaidCanceled&&!(row.paid_at&&row.provider_payment_id_hash===tradeHash&&["paid","refunded","chargeback"].includes(row.status)))return {status:"conflict"};
  const grantId=crypto.randomUUID();
  const grantStatements=voicePack?[
   db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT ?,user_id,'topup',credit_seconds,0,'billing_order',id,? FROM koolo_billing_orders WHERE id=? AND status='paid' AND provider='newebpay' AND provider_payment_id_hash=? AND product_kind='voice_pack' AND product_id=? AND amount_twd=? AND credit_seconds=? AND NOT EXISTS (SELECT 1 FROM koolo_voice_credit_ledger WHERE source_type='billing_order' AND source_id=? AND event_type='topup')").bind(grantId,timestamp,id,tradeHash,voicePack.id,voicePack.amountTwd,voicePack.creditSeconds,id),
   db.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,version,updated_at) SELECT user_id,delta_available_seconds,0,1,? FROM koolo_voice_credit_ledger WHERE id=? ON CONFLICT(user_id) DO UPDATE SET available_seconds=available_seconds+excluded.available_seconds,version=version+1,updated_at=excluded.updated_at").bind(timestamp,grantId),
   ...(voicePack.validityDays?[db.prepare("INSERT INTO koolo_voice_credit_batches(order_id,available_seconds,reserved_seconds,expires_at) SELECT o.id,l.delta_available_seconds,0,o.paid_at+? FROM koolo_voice_credit_ledger l JOIN koolo_billing_orders o ON o.id=l.source_id AND o.user_id=l.user_id WHERE l.id=? AND o.id=?").bind(voicePack.validityDays*86400,grantId,id)]:[])
  ]:[];
  // Cancel newer unpaid retries only if the original is still canceled and eligible
  // at transaction time. A duplicate must never cancel a later independent checkout.
  const [, ...result]=await db.batch([
   db.prepare("UPDATE koolo_billing_orders SET status='canceled',updated_at=? WHERE provider='newebpay' AND status='pending' AND paid_at IS NULL AND provider_payment_id_hash IS NULL AND EXISTS (SELECT 1 FROM koolo_billing_orders original WHERE original.id=? AND original.provider='newebpay' AND original.currency='TWD' AND original.amount_twd=? AND original.status='canceled' AND original.paid_at IS NULL AND original.provider_payment_id_hash IS NULL AND ?=1 AND original.user_id=koolo_billing_orders.user_id AND original.product_kind=koolo_billing_orders.product_kind AND original.product_id=koolo_billing_orders.product_id AND original.created_at<koolo_billing_orders.created_at)").bind(timestamp,id,receipt.amount,Number(settleCanceled)),
   db.prepare("UPDATE koolo_billing_orders SET status='paid',paid_at=?,updated_at=?,provider_payment_id_hash=? WHERE id=? AND provider='newebpay' AND currency='TWD' AND amount_twd=? AND (status='pending' OR (status='canceled' AND ?=1)) AND paid_at IS NULL AND provider_payment_id_hash IS NULL").bind(timestamp,timestamp,tradeHash,id,receipt.amount,Number(settleCanceled)),
   db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) SELECT ?,id,'newebpay',?,'paid',? FROM koolo_billing_orders WHERE id=? AND status='paid' AND provider='newebpay' AND provider_payment_id_hash=? AND NOT EXISTS (SELECT 1 FROM koolo_billing_events WHERE order_id=? AND provider='newebpay' AND provider_event_hash=? AND event_type='paid')").bind(crypto.randomUUID(),eventHash,timestamp,id,tradeHash,id,eventHash),
   ...grantStatements,
   db.prepare("SELECT o.status,o.paid_at,o.provider_payment_id_hash,e.id AS event_id FROM koolo_billing_orders o LEFT JOIN koolo_billing_events e ON e.order_id=o.id AND e.provider='newebpay' AND e.provider_event_hash=? AND e.event_type='paid' WHERE o.id=?").bind(eventHash,id)
  ]);
  const current=result[result.length-1]?.results?.[0];
  if(!current?.paid_at||current.provider_payment_id_hash!==tradeHash||!current.event_id||!["paid","refunded","chargeback"].includes(current.status))return {status:"conflict"};
  if(voicePack&&(result[2]?.meta?.changes!==result[3]?.meta?.changes||voicePack.validityDays&&result[2]?.meta?.changes!==result[4]?.meta?.changes))return {status:"unavailable"};
  if(result[0]?.meta?.changes===1&&isPaidBookSku(row.product_id)){
   writePaidEvent(env,"fortune_paid_payment_success",{mode:paidBookModeForSku(row.product_id),amountTwd:row.amount_twd,orderId:id,adminTest:isAcceptanceBookSku(row.product_id)});
  }
  if(voicePack){
   const analytics={mode:"voice",amountTwd:row.amount_twd,orderId:id,adminTest:voiceAcceptance};
   if(result[0]?.meta?.changes===1)writePaidEvent(env,"voice_paid_payment_success",analytics);
   if(result[2]?.meta?.changes===1&&result[3]?.meta?.changes===1)writePaidEvent(env,"voice_paid_credit_granted",analytics);
  }
  return {status:result[0]?.meta?.changes===1?"paid":"duplicate",id};
 }catch{return {status:"unavailable"}}
}
