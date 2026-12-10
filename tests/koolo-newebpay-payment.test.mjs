import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { newebpayConfig, buildMpgCheckout, newebpayLangType, encryptTradeInfo, tradeSha, verifyPaymentReceipt, queryCheckValue, verifyQueryResult } from "../server/koolo-newebpay-payment.mjs";
import { checkoutFields, newebpayTestPage, newebpayTestPost, newebpayTestNotify, newebpayTestReturn } from "../server/koolo-newebpay-live-test.mjs";

const env = {
  NEWEBPAY_MERCHANT_ID: "MS_TEST".replace("_", ""),
  NEWEBPAY_HASH_KEY: "a".repeat(32),
  NEWEBPAY_HASH_IV: "b".repeat(16),
  NEWEBPAY_ENV: "stage"
};
const config = newebpayConfig(env);
const expected = { orderNo: "KL123456", amount: 10, paymentTypes: ["CREDIT"] };
const payload = { Status: "SUCCESS", Result: {
  MerchantID: config.merchant, MerchantOrderNo: expected.orderNo,
  Amt: 10, TradeNo: "123456789", PaymentType: "CREDIT",
  Card6No: "123456"
} };
function independentEncrypt(text) {
  const cipher = createCipheriv("aes-256-cbc", config.key, config.iv);
  return cipher.update(text, "utf8", "hex") + cipher.final("hex");
}
function independentSha(info) {
  return createHash("sha256").update("HashKey=" + config.key + "&" + info + "&HashIV=" + config.iv).digest("hex").toUpperCase();
}
function receipt(value = payload) {
  const TradeInfo = independentEncrypt(JSON.stringify(value));
  return { MerchantID: config.merchant, Status: "SUCCESS", TradeInfo, TradeSha: independentSha(TradeInfo) };
}
test("NewebPay configuration fails closed and checkout is off by default", () => {
  assert.equal(config.ready, true);
  assert.equal(config.enabled, false);
  assert.equal(newebpayConfig({ ...env, NEWEBPAY_ENABLED: "true" }).enabled, true);
  for (const field of Object.keys(env)) assert.equal(newebpayConfig({ ...env, [field]: "" }).ready, false);
  assert.equal(newebpayConfig({ ...env, NEWEBPAY_HASH_KEY: "中".repeat(32) }).ready, false);
});
test("Web Crypto matches independent Node AES-CBC and SHA256, including UTF-8 and PKCS7", async () => {
  for (const text of ["", "x".repeat(16), "ItemDesc=命理驗證&RespondType=JSON"]) {
    const encrypted = await encryptTradeInfo(text, config);
    assert.equal(encrypted, independentEncrypt(text));
    assert.equal(await tradeSha(encrypted, config), independentSha(encrypted));
  }
});
test("valid receipt returns only the order reconciliation fields, even when checkout is disabled", async () => {
  assert.deepEqual(await verifyPaymentReceipt(receipt(), config, expected), {
    orderNo: expected.orderNo, amount: 10, tradeNo: "123456789", paymentType: "CREDIT"
  });
});
test("rejects forged or mismatched receipts and never treats unrelated status as success", async () => {
  const valid = receipt();
  for (const fields of [
    { ...valid, TradeSha: "0".repeat(64) },
    { ...valid, TradeInfo: "0".repeat(32) + valid.TradeInfo },
    { ...valid, MerchantID: "OTHER" },
    { ...valid, Status: "FAILED" },
    { ...valid, TradeInfo: "abc" },
    receipt({ ...payload, Status: "FAILED" }),
    ...[
      { Amt: 11 }, { Amt: "010" }, { MerchantOrderNo: "OTHER" },
      { MerchantID: "OTHER" }, { PaymentType: "VACC" }, { TradeNo: "" }
    ].map(fields => receipt({ ...payload, Result: { ...payload.Result, ...fields } }))
  ]) assert.equal(await verifyPaymentReceipt(fields, config, expected), null);
  assert.equal(await verifyPaymentReceipt(valid, config, { ...expected, paymentTypes: [] }), null);
  assert.equal(await verifyPaymentReceipt(valid, newebpayConfig({}), expected), null);
  const malformed = independentEncrypt("not JSON");
  assert.equal(await verifyPaymentReceipt({ ...valid, TradeInfo: malformed, TradeSha: independentSha(malformed) }, config, expected), null);
});


const host = "https://koolo.app", page = host + "/admin/payment-test?provider=newebpay";
const id = "12345678-1234-1234-1234-123456789012";
const orderNo = "KN" + id.replaceAll("-", "").slice(0,28);
const liveConfig = newebpayConfig({...env, NEWEBPAY_ENV:"production", NEWEBPAY_ENABLED:"true"});
const cookie = "__Host-crew_session=" + "a".repeat(43);
function fakeDB() {
  const row = { id, merchant_order_no:orderNo, merchant_id:liveConfig.merchant, user_id:"u1", paid_at:null, trade_no:null, payment_type:null, manual_status:null, manual_status_at:null };
  let inserts = 0, writes = 0;
  return { row, counts:()=>({inserts,writes}), prepare(sql) {
    let args;
    return { bind(...v){args=v;return this}, async first(){
      if(sql.includes("crew_auth_sessions")) return {user_id:"u1"};
      if(sql.includes("merchant_order_no=?") && args[0]!==orderNo) return null;
      return {...row};
    }, async all(){return {results:row.paid_at?[{...row}]:[]}}, async run(){
      if(sql.includes("SET manual_status=")){
        const [status,at,orderId,user,merchant]=args;
        if(!row.paid_at||row.id!==orderId||row.user_id!==user||row.merchant_id!==merchant)return {meta:{changes:0}};
        row.manual_status=status;row.manual_status_at=at;return {meta:{changes:1}};
      }
      if(sql.startsWith("INSERT")) return {meta:{changes:inserts++===0?1:0}};
      if(sql.startsWith("UPDATE") && sql.includes("SET paid_at=") && !row.paid_at){
        [row.paid_at,row.trade_no,row.payment_type]=args;writes++;return {meta:{changes:1}};
      }
      return {meta:{changes:0}};
    }};
  }};
}
test("live checkout binds fixed price and separate return/notify, and enables approved wallet methods only", async()=>{
  const fields = await checkoutFields(liveConfig,orderNo,1234567890);
  const decipher = createDecipheriv("aes-256-cbc",config.key,config.iv);
  const data = new URLSearchParams(decipher.update(fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(data.get("Amt"),"10");
  assert.equal(data.get("MerchantOrderNo"),orderNo);
  assert.equal(data.get("NotifyURL"),host+"/api/fortune/newebpay/live-test-notify");
  assert.equal(data.get("ReturnURL"),host+"/api/fortune/newebpay/live-test-return");
  for(const name of ["CREDIT","APPLEPAY","ANDROIDPAY","SAMSUNGPAY"]) assert.equal(data.get(name),"1");
  for(const name of ["LINEPAY","WEBATM","VACC","CVS","BARCODE","CVSCOM","InstFlag"]) assert.equal(data.get(name),"0");
  assert.equal(fields.TradeSha,independentSha(fields.TradeInfo));
  assert.equal(data.get("Version"),fields.Version);
  await assert.rejects(checkoutFields(config,orderNo),/INVALID_LIVE_ORDER/);
});
test("admin-only live page never renders secrets; origin and enable gate protect checkout",async()=>{
  const db = fakeDB(), live = {...env, NEWEBPAY_ENV:"production",CREW_AUTH_DB:db};
  const ctx = {request:new Request(page,{headers:{Cookie:cookie}}),env:live,verifyAdmin:async()=>true};
  assert.equal((await newebpayTestPage({...ctx,verifyAdmin:async()=>false})).status,404);
  const res = await newebpayTestPage(ctx);
  const body = await res.text();
  assert.match(body,/已關閉/);
  for(const v of [config.merchant,config.key,config.iv]) assert.ok(!body.includes(v));
  const post = (origin,enabled) => newebpayTestPost({...ctx,env:{...live,NEWEBPAY_ENABLED:enabled},request:new Request(page,{method:"POST",headers:{Cookie:cookie,Origin:origin},body:new URLSearchParams({action:"create",id,confirm:"yes",amount:"1000"})})});
  assert.equal((await post("https://evil.invalid","true")).status,403);
  assert.equal((await post(host,"false")).status,403);
  assert.deepEqual(db.counts(),{inserts:0,writes:0});
  const checkout = await post(host,"true");
  assert.equal(checkout.status,201);
  assert.match(await checkout.text(),/https:\/\/core\.newebpay\.com\/MPG\/mpg_gateway/);
  assert.equal((await post(host,"true")).status,409);
});
test("notify validates receipt, is idempotent with switch off, and return never changes DB",async()=>{
  const db=fakeDB(), live={...env,NEWEBPAY_ENV:"production",CREW_AUTH_DB:db};
  const value={...payload,Result:{...payload.Result,MerchantOrderNo:orderNo}};
  const send=async(v=value, forged=false)=>{
    const fields=receipt(v);
    if(forged) fields.TradeSha="0".repeat(64);
    return newebpayTestNotify({request:new Request(host+"/api/fortune/newebpay/live-test-notify",{method:"POST",body:new URLSearchParams(fields)}),env:live});
  };
  assert.equal((await send(value,true)).status,422);
  assert.equal((await send({...value,Result:{...value.Result,Amt:11}})).status,422);
  assert.equal((await send({...value,Result:{...value.Result,PaymentType:"VACC"}})).status,422);
  assert.equal((await send({...value,Result:{...value.Result,MerchantOrderNo:"KN"+"0".repeat(28)}})).status,404);
  assert.equal(newebpayTestReturn({request:new Request(host+"/api/fortune/newebpay/live-test-return",{method:"POST",body:new URLSearchParams(receipt(value))}),env:live}).status,303);
  assert.equal(db.counts().writes,0);
  assert.equal((await send()).status,200);
  assert.equal((await send()).status,200);
  assert.equal((await send({...value,Result:{...value.Result,TradeNo:"987654321"}})).status,409);
  assert.equal(db.counts().writes,1);
});
test("notify accepts signed Samsung Pay and previously issued LINE Pay receipts",async()=>{
  for (const PaymentType of ["SAMSUNGPAY","LINEPAY"]) {
    const db=fakeDB(), live={...env,NEWEBPAY_ENV:"production",CREW_AUTH_DB:db};
    const value={...payload,Result:{...payload.Result,MerchantOrderNo:orderNo,PaymentType}};
    const request=new Request(host+"/api/fortune/newebpay/live-test-notify",{method:"POST",body:new URLSearchParams(receipt(value))});
    assert.equal((await newebpayTestNotify({request,env:live})).status,200);
    assert.equal(db.row.payment_type,PaymentType);
    assert.equal(db.counts().writes,1);
  }
});
test("manual resolution is admin-only, confirmed, scoped to paid orders and preserves provider receipt",async()=>{
  const db=fakeDB(), live={...env,NEWEBPAY_ENV:"production",CREW_AUTH_DB:db};
  const post=(status,options={})=>newebpayTestPost({request:new Request(page,{method:"POST",headers:{Cookie:cookie,Origin:options.origin??host},body:new URLSearchParams({action:"manual-status",id:options.id??id,status,confirm:options.confirm??"yes"})}),env:live,verifyAdmin:async()=>options.admin??true});
  assert.equal((await post("refunded")).status,404);
  Object.assign(db.row,{paid_at:123,trade_no:"123456789",payment_type:"CREDIT",query_result:"原始對帳"});
  assert.equal((await post("refunded",{admin:false})).status,404);
  assert.equal((await post("refunded",{origin:"https://evil.invalid"})).status,403);
  assert.equal((await post("refunded",{confirm:"no"})).status,400);
  assert.equal((await post("paid")).status,400);
  assert.equal((await post("refunded",{id:"00000000-0000-0000-0000-000000000000"})).status,404);
  db.row.user_id="other";
  assert.equal((await post("refunded")).status,404);
  db.row.user_id="u1";db.row.merchant_id="OTHER";
  assert.equal((await post("refunded")).status,404);
  db.row.merchant_id=liveConfig.merchant;
  for(const status of ["cancelled","refunded"]){
    assert.equal((await post(status)).status,303);
    assert.equal(db.row.manual_status,status);
    assert.ok(db.row.manual_status_at>0);
  }
  const body=await (await newebpayTestPage({request:new Request(page,{headers:{Cookie:cookie}}),env:live,verifyAdmin:async()=>true})).text();
  assert.match(body,/人工登記：已全額退款/);
  assert.match(body,/原始付款通知驗章成功/);
  assert.match(body,/原始對帳/);
  const fields=receipt({...payload,Result:{...payload.Result,MerchantOrderNo:orderNo}});
  assert.equal((await newebpayTestNotify({request:new Request(host+"/api/fortune/newebpay/live-test-notify",{method:"POST",body:new URLSearchParams(fields)}),env:live})).status,200);
  assert.equal(db.row.manual_status,"refunded");
  assert.equal((await post("clear")).status,303);
  assert.equal(db.row.manual_status,null);
  assert.equal(db.row.manual_status_at,null);
  assert.equal(db.row.paid_at,123);
  assert.equal(db.row.trade_no,"123456789");
  assert.equal(db.row.payment_type,"CREDIT");
  assert.equal(db.row.query_result,"原始對帳");
});
test("manual status migration preserves existing receipts and constrains resolution values",()=>{
  const db=new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users(id) VALUES ('u');");
    db.exec(readFileSync(new URL("../migrations/crew-auth/0090_newebpay_live_test.sql",import.meta.url),"utf8"));
    db.exec("INSERT INTO koolo_newebpay_live_test_orders(id,user_id,merchant_order_no,merchant_id,created_at,paid_at,trade_no,payment_type) VALUES ('o','u','KN1','MS1',1,2,'T1','CREDIT')");
    db.exec(readFileSync(new URL("../migrations/crew-auth/0094_newebpay_manual_status.sql",import.meta.url),"utf8"));
    const row=()=>db.prepare("SELECT paid_at,trade_no,manual_status,manual_status_at FROM koolo_newebpay_live_test_orders").get();
    assert.deepEqual({...row()},{paid_at:2,trade_no:"T1",manual_status:null,manual_status_at:null});
    assert.throws(()=>db.exec("UPDATE koolo_newebpay_live_test_orders SET manual_status='paid',manual_status_at=3"));
    assert.throws(()=>db.exec("UPDATE koolo_newebpay_live_test_orders SET manual_status='refunded'"));
    db.exec("UPDATE koolo_newebpay_live_test_orders SET manual_status='refunded',manual_status_at=3");
    assert.deepEqual({...row()},{paid_at:2,trade_no:"T1",manual_status:"refunded",manual_status_at:3});
  } finally { db.close(); }
});
test("query checks independent request and response signature; status is diagnostic only",async()=>{
  const sha=s=>createHash("sha256").update(s).digest("hex").toUpperCase();
  const fields="Amt=10&MerchantID="+config.merchant+"&MerchantOrderNo="+orderNo;
  assert.equal(await queryCheckValue(liveConfig,orderNo,10),sha("IV="+config.iv+"&"+fields+"&Key="+config.key));
  const v={MerchantID:config.merchant,MerchantOrderNo:orderNo,Amt:10,TradeNo:"123456789",TradeStatus:"1",PaymentType:"CREDIT",CheckCode:sha("HashIV="+config.iv+"&"+fields+"&TradeNo=123456789&HashKey="+config.key)};
  const exp={orderNo,amount:10};
  assert.deepEqual(await verifyQueryResult({Status:"SUCCESS",Result:v},liveConfig,exp),{tradeNo:"123456789",status:"1",paymentType:"CREDIT"});
  assert.equal(await verifyQueryResult({Status:"SUCCESS",Result:{...v,CheckCode:"0".repeat(64)}},liveConfig,exp),null);
  assert.equal(await verifyQueryResult({Status:"SUCCESS",Result:{...v,Amt:11}},liveConfig,exp),null);
});

test("MPG checkout signs only supported languages and preserves amount, order and payment options",async()=>{
 const opts={orderNo:"KL123456",amount:99,itemDesc:"Koolo book",timestamp:1234567890,
  notifyURL:host+"/notify",returnURL:host+"/return",clientBackURL:host+"/me/orders"};
 for(const [locale,lang] of [[undefined,"zh-tw"],["zh-TW","zh-tw"],["zh-CN","zh-tw"],["zh-Hant","zh-tw"],["ja-JP","jp"],["jp","jp"],["en-US","en"],["ko-KR","en"],["vi","en"],["fr","en"],["en&Amount=1","zh-tw"]]){
  assert.equal(newebpayLangType(locale),lang);
  const fields=await buildMpgCheckout(config,{...opts,locale});
  const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
  const data=new URLSearchParams(decipher.update(fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(data.get("LangType"),lang);assert.equal(data.get("Amt"),"99");
  assert.equal(data.get("MerchantOrderNo"),opts.orderNo);assert.equal(data.get("ItemDesc"),opts.itemDesc);
  assert.equal(data.get("NotifyURL"),opts.notifyURL);assert.equal(data.get("ReturnURL"),opts.returnURL);
  assert.equal(data.get("CREDIT"),"1");assert.equal(data.get("VACC"),"0");
  assert.equal(fields.TradeSha,independentSha(fields.TradeInfo));
 }
});

test("MPG checkout accepts only main and fortune origins for all signed URLs",async()=>{
 const opts={orderNo:"KL123456",amount:99,itemDesc:"Koolo book",timestamp:1234567890,
  notifyURL:host+"/notify",returnURL:"https://fortune.koolo.app/return",clientBackURL:"https://fortune.koolo.app/fortune/purchases"};
 for(const notifyURL of [opts.notifyURL,"https://fortune.koolo.app/notify"]){
  const fields=await buildMpgCheckout(config,{...opts,notifyURL});
  const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
  const data=new URLSearchParams(decipher.update(fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(data.get("NotifyURL"),notifyURL);
  assert.equal(data.get("ReturnURL"),opts.returnURL);
  assert.equal(data.get("ClientBackURL"),opts.clientBackURL);
  assert.equal(fields.TradeSha,independentSha(fields.TradeInfo));
 }
 for(const key of ["notifyURL","returnURL","clientBackURL"]){
  for(const url of ["https://evil.example/path","https://fortune.koolo.app.evil.example/path","https://other.koolo.app/path","http://fortune.koolo.app/path","https://fortune.koolo.app:8443/path","https://user@fortune.koolo.app/path","https://:pass@fortune.koolo.app/path","https://fortune.koolo.app/path#fragment"]){
   await assert.rejects(buildMpgCheckout(config,{...opts,[key]:url}),/INVALID_MPG_URL/,key+": "+url);
  }
 }
 await assert.rejects(buildMpgCheckout(config,{...opts,notifyURL:opts.returnURL}),/INVALID_MPG_URL/);
});
