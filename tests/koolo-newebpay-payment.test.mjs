import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, createHash } from "node:crypto";
import { newebpayConfig, encryptTradeInfo, tradeSha, verifyPaymentReceipt, queryCheckValue, verifyQueryResult } from "../server/koolo-newebpay-payment.mjs";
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
  const row = { id, paid_at:null, trade_no:null, payment_type:null };
  let inserts = 0, writes = 0;
  return { row, counts:()=>({inserts,writes}), prepare(sql) {
    let args;
    return { bind(...v){args=v;return this}, async first(){
      if(sql.includes("crew_auth_sessions")) return {user_id:"u1"};
      if(sql.includes("merchant_order_no=?") && args[0]!==orderNo) return null;
      return {...row};
    }, async all(){return {results:[]}}, async run(){
      if(sql.startsWith("INSERT")) return {meta:{changes:inserts++===0?1:0}};
      if(sql.startsWith("UPDATE") && sql.includes("SET paid_at=") && !row.paid_at){
        [row.paid_at,row.trade_no,row.payment_type]=args;writes++;return {meta:{changes:1}};
      }
      return {meta:{changes:0}};
    }};
  }};
}
test("live checkout binds fixed price and separate return/notify, and opts into wallet methods", async()=>{
  const fields = await checkoutFields(liveConfig,orderNo,1234567890);
  const decipher = createDecipheriv("aes-256-cbc",config.key,config.iv);
  const data = new URLSearchParams(decipher.update(fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(data.get("Amt"),"10");
  assert.equal(data.get("MerchantOrderNo"),orderNo);
  assert.equal(data.get("NotifyURL"),host+"/api/fortune/newebpay/live-test-notify");
  assert.equal(data.get("ReturnURL"),host+"/api/fortune/newebpay/live-test-return");
  for(const name of ["CREDIT","APPLEPAY","ANDROIDPAY","LINEPAY"]) assert.equal(data.get(name),"1");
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

test("sandbox uses distinct order prefix, callback paths and credit only",async()=>{
  const stageNo=orderNo.replace(/^KN/,"KS");
  const fields=await checkoutFields(config,stageNo,1234567890,true);
  const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
  const data=new URLSearchParams(decipher.update(fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(data.get("NotifyURL"),host+"/api/fortune/newebpay/stage-test-notify");
  assert.equal(data.get("ReturnURL"),host+"/api/fortune/newebpay/stage-test-return");
  assert.equal(data.get("CREDIT"),"1");
  for(const name of ["APPLEPAY","ANDROIDPAY","LINEPAY"]) assert.equal(data.get(name),"0");
  await assert.rejects(checkoutFields(liveConfig,stageNo,1234567890,true));
  await assert.rejects(checkoutFields(config,orderNo,1234567890,true));
});
test("sandbox never falls back to production credentials and uses isolated table and gateway",async()=>{
  const db=fakeDB(), sql=[];
  const prepare=db.prepare;
  db.prepare=q=>{sql.push(q);return prepare(q)};
  const stageEnv={...env,NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true",CREW_AUTH_DB:db};
  const stageUrl=page+"&environment=stage";
  const post=e=>newebpayTestPost({request:new Request(stageUrl,{method:"POST",headers:{Cookie:cookie,Origin:host},body:new URLSearchParams({action:"create",id,confirm:"yes"})}),env:e,verifyAdmin:async()=>true},true);
  assert.equal((await post(stageEnv)).status,503);
  const configured={...stageEnv,NEWEBPAY_STAGE_MERCHANT_ID:"ST123",NEWEBPAY_STAGE_HASH_KEY:"c".repeat(32),NEWEBPAY_STAGE_HASH_IV:"d".repeat(16),NEWEBPAY_STAGE_ENABLED:"true"};
  const res=await post(configured);
  assert.equal(res.status,201);
  assert.match(await res.text(),/https:\/\/ccore\.newebpay\.com\/MPG\/mpg_gateway/);
  assert.ok(sql.some(q=>q.includes("INSERT INTO koolo_newebpay_stage_test_orders")));
  assert.ok(!sql.some(q=>q.includes("koolo_newebpay_live_test_orders")));
  const callback=await newebpayTestNotify({request:new Request(host+"/api/fortune/newebpay/stage-test-notify",{method:"POST",body:new URLSearchParams(receipt())}),env:configured},true);
  assert.equal(callback.status,422);
  assert.equal(db.counts().writes,0);
});
