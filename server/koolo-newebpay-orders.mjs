// Product order core. Only server-approved catalog items can create orders.
import {buildMpgCheckout,readPaymentReceipt} from "./koolo-newebpay-payment.mjs";
import {
 preparePaidBook,PAID_BOOK_SKU,PAID_BOOK_SKUS,isPaidBookSku,isAcceptanceBookSku,
 isPublicBookSku,paidBookModeForSku
} from "./koolo-paid-book.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ALPHABET="0123456789ABCDEFGHIJKLMNOPQRSTUV";
const ORDER=/^KP[0-7][0-9A-V]{25}$/;
const PAYMENT_TYPES=new Set(["CREDIT","APPLEPAY","ANDROIDPAY","SAMSUNGPAY"]);
const HOST="https://koolo.app";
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

// Caller resolves owner from a verified session and product from a server catalog.
// For paid books, order, immutable report seed and checkout marker commit atomically.
export async function createProductOrder({db,config,userId,id,product,bookFacts,timestamp=now(),env}){
 if(!db||!config?.ready||!config.enabled||config.environment!=="production"||typeof userId!=="string"||!userId||!UUID.test(id||"")||!validProduct(product))
  return {status:"invalid"};
 try{
  const orderNo=productOrderNo(id);
  const acceptance=isAcceptanceBookSku(product.id);
  const publicBook=isPublicBookSku(product.id);
  const paidBook=isPaidBookSku(product.id);
  if(paidBook&&(product.kind!=="fortune_report"||product.amountTwd!==(acceptance?10:99)||(!acceptance&&!publicBook)))
   return {status:"invalid"};
  const fields=await buildMpgCheckout(config,{orderNo,amount:product.amountTwd,itemDesc:product.name,timestamp,
   notifyURL:HOST+"/api/fortune/newebpay/product-notify",returnURL:HOST+"/api/fortune/newebpay/product-return",
   clientBackURL:HOST+(acceptance&&product.id=== "bazi-book-admin-test-v1"?"/api/fortune/newebpay/product-checkout":paidBook?"/fortune/purchases":"/me/orders")});
  if(paidBook){
   const book=preparePaidBook({db,orderId:id,userId,rawFacts:bookFacts,productId:product.id,timestamp,strictAcceptance:acceptance});
   if(!book)return {status:"invalid"};
   const marker=await sha("checkout:"+config.merchant+":"+id);
   const rows=await db.batch([
    db.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,currency,provider,status,created_at,updated_at) SELECT ?,?,'fortune_report',?,NULL,?,'TWD','newebpay','pending',?,? WHERE NOT EXISTS (SELECT 1 FROM koolo_billing_orders WHERE user_id=? AND product_id=? AND status='pending')").bind(id,userId,product.id,product.amountTwd,timestamp,timestamp,userId,product.id),
    book,
    db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) VALUES (?,?,'newebpay',?,'checkout_created',?)").bind(crypto.randomUUID(),id,marker,timestamp)
   ]);
   if(!rows.every(r=>r.meta?.changes===1))return {status:"conflict"};
   const analytics={mode:paidBookModeForSku(product.id),amountTwd:product.amountTwd,orderId:id,adminTest:acceptance};
   writePaidEvent(env,"fortune_paid_order_created",analytics);
   writePaidEvent(env,"fortune_paid_checkout_redirect",analytics);
   return {status:"created",id,orderNo,fields};
  }
  const result=await db.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,currency,provider,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'TWD','newebpay','pending',?,?) ON CONFLICT(id) DO NOTHING")
   .bind(id,userId,product.kind,product.id,product.creditSeconds??null,product.amountTwd,timestamp,timestamp).run();
  return result.meta?.changes===1?{status:"created",id,orderNo,fields}:{status:"conflict"};
 }catch{return {status:"unavailable"}}
}

// Only a verified signed provider notice can transition an existing pending order.
export async function settleProductReceipt({db,config,fields,expectedProductId,expectedProductIds,timestamp=now(),env}){
 if(!db||!config?.ready||config.environment!=="production"||!Number.isSafeInteger(timestamp)||timestamp<=0)return {status:"unavailable"};
 const receipt=await readPaymentReceipt(fields,config);
 const id=receipt&&productOrderId(receipt.orderNo);
 if(!id||!PAYMENT_TYPES.has(receipt.paymentType))return {status:"invalid"};
 try{
  const row=await db.prepare("SELECT id,provider,product_id,amount_twd,currency,status,paid_at,provider_payment_id_hash FROM koolo_billing_orders WHERE id=?").bind(id).first();
  if(!row)return {status:"not_found"};
  if(row.provider!=="newebpay"||row.currency!=="TWD"||row.amount_twd!==receipt.amount)return {status:"invalid"};
  if(expectedProductId&&row.product_id!==expectedProductId)return {status:"invalid"};
  if(Array.isArray(expectedProductIds)&&!expectedProductIds.includes(row.product_id))return {status:"invalid"};
  if(isPaidBookSku(row.product_id)){
   const marker=await sha("checkout:"+config.merchant+":"+id);
   const bound=await db.prepare("SELECT 1 AS ok FROM koolo_billing_events WHERE order_id=? AND provider='newebpay' AND provider_event_hash=? AND event_type='checkout_created'").bind(id,marker).first();
   if(!bound)return {status:"invalid"};
  }
  const tradeHash=await sha("trade:"+config.merchant+":"+receipt.tradeNo);
  const eventHash=await sha("paid:"+config.merchant+":"+receipt.tradeNo);
  if(row.status!=="pending"&&!(row.paid_at&&row.provider_payment_id_hash===tradeHash&&["paid","refunded","chargeback"].includes(row.status)))return {status:"conflict"};
  const result=await db.batch([
   db.prepare("UPDATE koolo_billing_orders SET status='paid',paid_at=?,updated_at=?,provider_payment_id_hash=? WHERE id=? AND provider='newebpay' AND currency='TWD' AND amount_twd=? AND status='pending' AND paid_at IS NULL AND provider_payment_id_hash IS NULL").bind(timestamp,timestamp,tradeHash,id,receipt.amount),
   db.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) SELECT ?,id,'newebpay',?,'paid',? FROM koolo_billing_orders WHERE id=? AND status='paid' AND provider='newebpay' AND provider_payment_id_hash=? AND NOT EXISTS (SELECT 1 FROM koolo_billing_events WHERE order_id=? AND provider='newebpay' AND provider_event_hash=? AND event_type='paid')").bind(crypto.randomUUID(),eventHash,timestamp,id,tradeHash,id,eventHash),
   db.prepare("SELECT o.status,o.paid_at,o.provider_payment_id_hash,e.id AS event_id FROM koolo_billing_orders o LEFT JOIN koolo_billing_events e ON e.order_id=o.id AND e.provider='newebpay' AND e.provider_event_hash=? AND e.event_type='paid' WHERE o.id=?").bind(eventHash,id)
  ]);
  const current=result[2]?.results?.[0];
  if(!current?.paid_at||current.provider_payment_id_hash!==tradeHash||!current.event_id||!["paid","refunded","chargeback"].includes(current.status))return {status:"conflict"};
  if(result[0]?.meta?.changes===1&&isPaidBookSku(row.product_id)){
   writePaidEvent(env,"fortune_paid_payment_success",{mode:paidBookModeForSku(row.product_id),amountTwd:row.amount_twd,orderId:id,adminTest:isAcceptanceBookSku(row.product_id)});
  }
  return {status:result[0]?.meta?.changes===1?"paid":"duplicate",id};
 }catch{return {status:"unavailable"}}
}
