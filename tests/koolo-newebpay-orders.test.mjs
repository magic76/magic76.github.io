import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createCipheriv,createDecipheriv,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {newebpayConfig} from "../server/koolo-newebpay-payment.mjs";
import {voiceAcceptancePage,voiceAcceptancePost,voiceAcceptanceNotify,voiceAcceptanceReturn} from "../server/koolo-voice-payment-acceptance.mjs";
import {bookAcceptanceNotify} from "../server/koolo-book-acceptance.mjs";
import {reserveVoiceSession,activateVoiceSession,settleVoiceSession} from "../server/koolo-voice-sessions.mjs";
import {productOrderNo,productOrderId,localizedProductName,createProductOrder,settleProductReceipt,VOICE_ACCEPTANCE_PACK,PENDING_ORDER_TTL_SECONDS} from "../server/koolo-newebpay-orders.mjs";

const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
const id="12345678-1234-4234-9234-123456789012",other="12345678-1234-4234-9234-123456789013";
const config=newebpayConfig({NEWEBPAY_MERCHANT_ID:"MSTEST",NEWEBPAY_HASH_KEY:"a".repeat(32),NEWEBPAY_HASH_IV:"b".repeat(16),NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true"});
// Fictional prices used only for offline tests. They do not constitute a product catalog.
const book={id:"test-book",kind:"fortune_report",name:"Fixture book",amountTwd:99};
const voice={id:"test-voice",kind:"voice_pack",name:"Fixture voice",amountTwd:42,creditSeconds:1800};
const hash=info=>createHash("sha256").update("HashKey="+config.key+"&"+info+"&HashIV="+config.iv).digest("hex").toUpperCase();
function receipt(orderId=id,overrides={}){
 const cipher=createCipheriv("aes-256-cbc",config.key,config.iv);
 const json=JSON.stringify({Status:"SUCCESS",Result:{MerchantID:config.merchant,MerchantOrderNo:productOrderNo(orderId),Amt:99,TradeNo:"TRADE123",PaymentType:"CREDIT",...overrides}});
 const TradeInfo=cipher.update(json,"utf8","hex")+cipher.final("hex");
 return {MerchantID:config.merchant,Status:"SUCCESS",TradeInfo,TradeSha:hash(TradeInfo)};
}
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2')");
 sql.exec(load("0006_fortune_paid_reports.sql"));sql.exec(load("0008_voice_credit_wallet.sql"));
 sql.exec(load("0092_unify_billing_orders.sql"));sql.exec(load("0007_fortune_report_immutable_trigger.sql"));sql.exec(load("0096_voice_call_sessions.sql"));sql.exec(load("0104_voice_credit_expiry.sql"));
 const db={prepare(query){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.execute());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 const create=(opts={})=>createProductOrder({db,config,userId:"u1",id,product:book,timestamp:1000,...opts});
 const settle=(fields=receipt(),opts={})=>settleProductReceipt({db,config,fields,timestamp:1100,...opts});
 const row=key=>sql.prepare("SELECT * FROM koolo_billing_orders WHERE id=?").get(key||id);
 const count=table=>sql.prepare("SELECT COUNT(*) n FROM "+table).get().n;
 return {sql,db,create,settle,row,count};
}
test("product merchant number preserves every UUID bit and rejects verification or malformed IDs",()=>{
 assert.notEqual(productOrderNo(id),productOrderNo(other));assert.equal(productOrderNo(id).length,28);
 for(const v of [id,other,...Array.from({length:100},()=>crypto.randomUUID())])assert.equal(productOrderId(productOrderNo(v)),v);
 for(const v of ["KN"+"a".repeat(28),"KP"+"Z".repeat(26),"KP"+"8"+"0".repeat(25),productOrderNo(id).toLowerCase(),"KP"+"0".repeat(26)])assert.equal(productOrderId(v),null);
 assert.throws(()=>productOrderNo("bad"),/INVALID_ORDER_ID/);
});
test("pending order binds trusted SKU, price, owner, provider and credit seconds; no duplicate checkout",async()=>{
 const f=setup();try{
  const r=await f.create();assert.equal(r.status,"created");
  const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
  const fields=new URLSearchParams(decipher.update(r.fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
  assert.equal(fields.get("MerchantOrderNo"),productOrderNo(id));assert.equal(fields.get("Amt"),"99");
  assert.equal(fields.get("NotifyURL"),"https://koolo.app/api/fortune/newebpay/product-notify");assert.notEqual(fields.get("ReturnURL"),fields.get("NotifyURL"));
  assert.equal(r.fields.TradeSha,hash(r.fields.TradeInfo));assert.equal(f.row().status,"pending");assert.equal(f.row().user_id,"u1");assert.equal(f.row().provider,"newebpay");assert.equal(f.row().credit_seconds,null);
  assert.equal((await f.create({userId:"u2"})).status,"conflict");
  assert.equal((await f.create({product:{...book,amountTwd:1}})).status,"conflict");
  assert.equal((await f.create({id:other,product:voice})).status,"created");
  assert.equal(f.row(other).credit_seconds,1800);assert.equal(f.row(other).amount_twd,42);
  assert.equal(f.count("koolo_billing_orders"),2);assert.equal(f.count("koolo_billing_events"),0);
 }finally{f.sql.close()}
});
test("disabled, invalid, legacy or unconfigured products do not create an order",async()=>{
 const f=setup();try{
  for(const opts of [{config:{...config,enabled:false}},{config:{...config,environment:"stage"}},{product:{...book,id:"bazi-deep-v1"}},{product:{...book,amountTwd:0}},{product:{...voice,creditSeconds:0}},{product:{...book,creditSeconds:100}},{id:"invalid"}])assert.equal((await f.create(opts)).status,"invalid");
  assert.equal(f.count("koolo_billing_orders"),0);
 }finally{f.sql.close()}
});
test("only signed exact product receipt settles atomically, with no duplicate event or delivery",async()=>{
 const f=setup();try{
  await f.create();
  for(const bad of [{...receipt(),TradeSha:"0".repeat(64)},receipt(id,{Amt:98}),receipt(id,{MerchantID:"OTHER"}),receipt(id,{PaymentType:"VACC"}),receipt(id,{MerchantOrderNo:"KN"+"0".repeat(28)})])assert.equal((await f.settle(bad)).status,"invalid");
  assert.equal((await f.settle(receipt(other))).status,"not_found");assert.equal(f.row().status,"pending");
  assert.equal((await f.settle(receipt(),{config:{...config,enabled:false}})).status,"paid");
  assert.equal(f.row().status,"paid");assert.equal(f.row().paid_at,1100);
  assert.match(f.row().provider_payment_id_hash,/^[0-9a-f]{64}$/);assert.equal(f.count("koolo_billing_events"),1);
  assert.equal((await f.settle()).status,"duplicate");assert.equal((await f.settle(receipt(id,{TradeNo:"OTHER123"}))).status,"conflict");
  f.sql.exec("UPDATE koolo_billing_orders SET status='refunded'");assert.equal((await f.settle()).status,"duplicate");assert.equal(f.row().status,"refunded");
  assert.equal(f.count("koolo_billing_events"),1);assert.equal(f.count("koolo_fortune_reports"),0);assert.equal(f.count("koolo_voice_credit_ledger"),0);
 }finally{f.sql.close()}
});
test("cross-order replay and event insert failure cannot leave a partial paid order",async()=>{
 const f=setup();try{
  await f.create();await f.create({id:other});
  f.sql.exec("CREATE TRIGGER fail_event BEFORE INSERT ON koolo_billing_events BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.settle()).status,"unavailable");assert.equal(f.row().status,"pending");assert.equal(f.count("koolo_billing_events"),0);
  f.sql.exec("DROP TRIGGER fail_event");assert.equal((await f.settle()).status,"paid");
  assert.equal((await f.settle(receipt(other))).status,"unavailable");assert.equal(f.row(other).status,"pending");assert.equal(f.count("koolo_billing_events"),1);
 }finally{f.sql.close()}
});
test("public checkout is disabled and the legacy verification flow cannot settle product orders",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("server/koolo-purchase-status.mjs"),/checkoutEnabled:false/);
 assert.doesNotMatch(read("functions/admin/payment-test.js"),/createProductOrder|settleProductReceipt/);
 assert.doesNotMatch(read("server/koolo-newebpay-live-test.mjs"),/createProductOrder|settleProductReceipt/);
});

test("admin voice acceptance uses fixed NT$10 / 300 seconds and only a verified explicit callback credits the owner",async()=>{
 const f=setup();try{
  const product=VOICE_ACCEPTANCE_PACK, opts={expectedProductId:product.id}, notice=receipt(id,{Amt:10});
  assert.equal(product.amountTwd,10);assert.equal(product.creditSeconds,300);
  for(const altered of [{amountTwd:1},{creditSeconds:3000},{kind:"fortune_report",creditSeconds:null}])assert.equal((await f.create({product:{...product,...altered}})).status,"invalid");
  assert.equal((await f.create({product})).status,"created");
  assert.notEqual((await f.create({id:other,product})).status,"created");
  assert.equal(f.count("koolo_billing_orders"),1);
  assert.equal(f.count("koolo_billing_events"),1);
  assert.equal((await f.settle(notice)).status,"invalid");
  assert.equal((await f.settle(notice,{expectedProductIds:["test-book"]})).status,"invalid");
  assert.equal((await f.settle(receipt(id,{Amt:9}),opts)).status,"invalid");
  assert.equal((await f.settle({...notice,TradeSha:"0".repeat(64)},opts)).status,"invalid");
  assert.equal(f.count("koolo_voice_credit_ledger"),0);
  const results=await Promise.all([f.settle(notice,opts),f.settle(notice,opts)]);
  assert.deepEqual(results.map(x=>x.status).sort(),["duplicate","paid"]);
  const wallet=()=>f.sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get();
  assert.equal(wallet().available_seconds,300);assert.equal(wallet().reserved_seconds,0);
  assert.equal(f.count("koolo_voice_wallets"),1);assert.equal(f.count("koolo_voice_credit_ledger"),1);
  const entry=f.sql.prepare("SELECT user_id,event_type,delta_available_seconds,source_type,source_id FROM koolo_voice_credit_ledger").get();
  assert.equal(entry.user_id,"u1");assert.equal(entry.event_type,"topup");assert.equal(entry.delta_available_seconds,300);assert.equal(entry.source_type,"billing_order");assert.equal(entry.source_id,id);
  assert.equal(f.count("koolo_billing_events"),2);
  assert.equal((await f.settle(receipt(id,{Amt:10,TradeNo:"OTHERTRADE"}),opts)).status,"conflict");
  assert.equal((await f.create({id:other,product})).status,"created");
  assert.equal((await f.settle(receipt(other,{Amt:10,TradeNo:"TRADE456"}),opts)).status,"paid");
  assert.equal(wallet().available_seconds,600);assert.equal(f.count("koolo_voice_credit_ledger"),2);
 }finally{f.sql.close()}
});
test("voice credit grant rolls back payment and event together on wallet failure",async()=>{
 const f=setup();try{
  const product=VOICE_ACCEPTANCE_PACK,opts={expectedProductId:product.id},notice=receipt(id,{Amt:10});
  assert.equal((await f.create({product})).status,"created");
  f.sql.exec("CREATE TRIGGER fail_wallet BEFORE INSERT ON koolo_voice_wallets BEGIN SELECT RAISE(ABORT,'forced wallet failure'); END");
  assert.equal((await f.settle(notice,opts)).status,"unavailable");
  assert.equal(f.row().status,"pending");assert.equal(f.count("koolo_voice_credit_ledger"),0);assert.equal(f.count("koolo_billing_events"),1);
  f.sql.exec("DROP TRIGGER fail_wallet");
  assert.equal((await f.settle(notice,opts)).status,"paid");
  assert.equal(f.count("koolo_voice_wallets"),1);assert.equal(f.count("koolo_voice_credit_ledger"),1);
  assert.equal((await f.settle(notice,opts)).status,"duplicate");
  assert.equal(f.count("koolo_voice_credit_ledger"),1);
 }finally{f.sql.close()}
});
test("admin voice order without the merchant checkout marker cannot grant credit",async()=>{
 const f=setup();try{
  assert.equal((await f.create({product:VOICE_ACCEPTANCE_PACK})).status,"created");
  f.sql.exec("DELETE FROM koolo_billing_events WHERE event_type='checkout_created'");
  assert.equal((await f.settle(receipt(id,{Amt:10}),{expectedProductId:VOICE_ACCEPTANCE_PACK.id})).status,"invalid");
  assert.equal(f.row().status,"pending");assert.equal(f.count("koolo_voice_credit_ledger"),0);
 }finally{f.sql.close()}
});

test("admin voice payment route validates session, origin, configuration, fixed price, signed notify and paid time settlement",async()=>{
 const f=setup();
 try{
  const cookie="c".repeat(43),otherCookie="d".repeat(43),now=Math.floor(Date.now()/1000),HOST="https://koolo.app";
  f.sql.exec("CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
  for(const [token,user] of [[cookie,"u1"],[otherCookie,"u2"]])f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?)").run(createHash("sha256").update(token).digest("hex"),user,now+3600);
  f.sql.exec(load("0096_voice_call_sessions.sql"));
  const env={CREW_AUTH_DB:f.db,NEWEBPAY_MERCHANT_ID:config.merchant,NEWEBPAY_HASH_KEY:config.key,NEWEBPAY_HASH_IV:config.iv,NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true",KOOLO_PAID_GEMINI_KEY:"offline-fixture-paid-key"};
  const ctx=(method="GET",body,opts={})=>({request:new Request(HOST+"/api/voice/checkout",{method,headers:{Cookie:"__Host-crew_session="+(opts.cookie??cookie),Origin:opts.origin??HOST},...(body?{body:new URLSearchParams(body)}:{})}),env:{...env,...opts.env},verifyAdmin:async()=>opts.admin!==false});
  const create=opts=>voiceAcceptancePost(ctx("POST",{confirm:"yes",amount:"1",creditSeconds:"99999",productId:"voice-50min-v1",userId:"u2"},opts));
  const notice=(fields,path="/api/voice/newebpay-notify")=>({request:new Request(HOST+path,{method:"POST",body:new URLSearchParams(fields)}),env});
  assert.equal((await voiceAcceptancePage(ctx("GET",undefined,{admin:false}))).status,404);
  assert.equal((await create({cookie:""})).status,401);
  assert.equal((await create({cookie:otherCookie,admin:false})).status,404);
  assert.equal((await create({origin:"https://other.invalid"})).status,403);
  assert.equal((await voiceAcceptancePost(ctx("POST",{confirm:"no"}))).status,400);
  assert.equal((await create({env:{NEWEBPAY_ENABLED:"false"}})).status,503);
  assert.equal((await create({env:{KOOLO_PAID_GEMINI_KEY:undefined}})).status,503);
  assert.equal(f.count("koolo_billing_orders"),0);
  const page=await voiceAcceptancePage(ctx());
  assert.equal(page.status,200);assert.match(await page.text(),/建立驗收訂單/);
  const response=await create();
  assert.equal(response.status,201);assert.match(response.headers.get("cache-control"),/no-store/);
  const html=await response.text();assert.match(html,/https:\/\/core\.newebpay\.com\/MPG\/mpg_gateway/);
  const encrypted=html.match(/name="TradeInfo" value="([a-f0-9]+)"/)?.[1];assert.ok(encrypted);
  const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
  const fields=new URLSearchParams(decipher.update(encrypted,"hex","utf8")+decipher.final("utf8"));
  const orderId=productOrderId(fields.get("MerchantOrderNo"));assert.ok(orderId);
  assert.equal(fields.get("Amt"),"10");assert.equal(fields.get("NotifyURL"),HOST+"/api/voice/newebpay-notify");
  assert.equal(fields.get("ReturnURL"),HOST+"/api/voice/newebpay-return");
  assert.equal(fields.get("ClientBackURL"),HOST+"/api/voice/checkout");
  assert.equal(f.row(orderId).user_id,"u1");assert.equal(f.row(orderId).credit_seconds,300);
  assert.equal(f.row(orderId).product_id,VOICE_ACCEPTANCE_PACK.id);
  assert.notEqual((await create()).status,201);
  assert.match(await (await voiceAcceptancePage(ctx())).text(),/已有待核對訂單/);
  assert.doesNotMatch(await (await voiceAcceptancePage(ctx("GET",undefined,{cookie:otherCookie}))).text(),new RegExp(productOrderNo(orderId)));
  const signed=receipt(orderId,{Amt:10});
  const returned=await voiceAcceptanceReturn(notice(signed,"/api/voice/newebpay-return"));
  assert.equal(returned.status,303);assert.equal(returned.headers.get("location"),"/api/voice/checkout");
  assert.equal(f.row(orderId).status,"pending");assert.equal(f.count("koolo_voice_wallets"),0);
  assert.equal((await bookAcceptanceNotify(notice(signed,"/api/fortune/newebpay/product-notify"))).status,422);
  assert.equal((await voiceAcceptanceNotify(notice({...signed,TradeSha:"0".repeat(64)}))).status,422);
  assert.equal((await voiceAcceptanceNotify(notice(receipt(orderId,{Amt:9})))).status,422);
  const settled=await Promise.all([voiceAcceptanceNotify(notice(signed)),voiceAcceptanceNotify(notice(signed))]);
  for(const res of settled){assert.equal(res.status,200);assert.equal(await res.text(),"OK")}
  assert.equal(f.row(orderId).status,"paid");assert.equal(f.count("koolo_voice_credit_ledger"),1);
  const wallet=()=>f.sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get();
  assert.equal(wallet().available_seconds,300);assert.equal(wallet().reserved_seconds,0);
  assert.match(await (await voiceAcceptancePage(ctx())).text(),/已入帳 300 秒/);
  const timestamp=Date.now();
  assert.equal((await reserveVoiceSession({db:f.db,userId:"u2",maxSeconds:30,timestamp})).status,"insufficient_or_busy");
  const lease=await reserveVoiceSession({db:f.db,userId:"u1",maxSeconds:30,timestamp});
  assert.equal(lease.status,"reserved");assert.equal(wallet().available_seconds,270);assert.equal(wallet().reserved_seconds,30);
  assert.equal((await activateVoiceSession({db:f.db,userId:"u1",id:lease.session.id,timestamp:timestamp+1000})).status,"active");
  assert.equal((await settleVoiceSession({db:f.db,userId:"u1",id:lease.session.id,reason:"closed",timestamp:timestamp+21000})).status,"settled");
  assert.equal(wallet().available_seconds,280);assert.equal(wallet().reserved_seconds,0);
  assert.equal((await voiceAcceptanceNotify(notice(signed))).status,200);assert.equal(wallet().available_seconds,280);
 }finally{f.sql.close()}
});

test("localized checkout labels use only server-owned products",()=>{
 assert.equal(localizedProductName(VOICE_ACCEPTANCE_PACK,"ja-JP"),"Koolo 音声通話 5分（管理者テスト）");
 assert.equal(localizedProductName(VOICE_ACCEPTANCE_PACK,"ko"),"Koolo voice credits 5 min (admin test)");
 assert.equal(localizedProductName(VOICE_ACCEPTANCE_PACK,"zh-CN"),VOICE_ACCEPTANCE_PACK.name);
});

test("public voice catalog credits exact seconds once only through the public signed callback",async()=>{
 const {PUBLIC_VOICE_PACKS}=await import("../server/koolo-voice-products.mjs");
 const {publicVoiceNotify,publicVoiceReturn}=await import("../server/koolo-public-voice-checkout.mjs");
 assert.deepEqual(PUBLIC_VOICE_PACKS.map(p=>[p.amountTwd,p.creditSeconds]),[[99,1800],[169,4200],[249,7200]]);
 const f=setup();
 try{
  const env={CREW_AUTH_DB:f.db,NEWEBPAY_MERCHANT_ID:config.merchant,NEWEBPAY_HASH_KEY:config.key,NEWEBPAY_HASH_IV:config.iv,NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true"};
  let total=0;
  for(const [index,pack] of PUBLIC_VOICE_PACKS.entries()){
   const key=crypto.randomUUID();
   assert.equal((await f.create({id:key,product:{...pack,creditSeconds:1}})).status,"invalid");
   const order=await f.create({id:key,product:pack});assert.equal(order.status,"created");
   const data=receipt(key,{Amt:pack.amountTwd,TradeNo:"PUBLIC"+index});
   assert.equal((await f.settle(data)).status,"invalid","implicit callback cannot settle public voice");
   assert.equal((await f.settle(data,{expectedProductId:VOICE_ACCEPTANCE_PACK.id})).status,"invalid");
   const notify=(fields,kind="public-newebpay-notify")=>({request:new Request("https://koolo.app/api/voice/"+kind,{method:"POST",body:new URLSearchParams(fields)}),env});
   assert.equal(publicVoiceReturn(notify(data,"public-newebpay-return")).status,303);
   assert.equal(f.row(key).status,"pending");
   assert.equal((await publicVoiceNotify(notify(receipt(key,{Amt:pack.amountTwd-1,TradeNo:"PUBLIC"+index})))).status,422);
   assert.equal((await publicVoiceNotify(notify({...data,TradeSha:"0".repeat(64)}))).status,422);
   const outcomes=await Promise.all([publicVoiceNotify(notify(data)),publicVoiceNotify(notify(data))]);
   assert.deepEqual(outcomes.map(x=>x.status),[200,200]);
   total+=pack.creditSeconds;
   assert.equal(f.row(key).status,"paid");
   assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get().available_seconds,total);
   assert.equal(f.count("koolo_voice_credit_ledger"),index+1);
   const lot=f.sql.prepare("SELECT * FROM koolo_voice_credit_batches WHERE order_id=?").get(key);assert.equal(lot.available_seconds,pack.creditSeconds);assert.equal(lot.reserved_seconds,0);assert.equal(lot.expires_at,f.row(key).paid_at+30*86400);
  }
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM koolo_voice_wallets WHERE user_id='u2'").get().n,0);
 }finally{f.sql.close()}
});
test("public checkout flag, authenticated ownership, exact SKU and confirmation govern orders",async()=>{
 const {publicVoiceCheckout}=await import("../server/koolo-public-voice-checkout.mjs");
 const f=setup();try{
  f.sql.exec("CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
  const cookie="x".repeat(43);
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?)").run(createHash("sha256").update(cookie).digest("hex"),"u1",Math.floor(Date.now()/1000)+3600);
  const env={CREW_AUTH_DB:f.db,NEWEBPAY_MERCHANT_ID:config.merchant,NEWEBPAY_HASH_KEY:config.key,NEWEBPAY_HASH_IV:config.iv,NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true",KOOLO_VOICE_PUBLIC_ENABLED:"true",CREW_GUEST_TICKET_SECRET:"offline-fixture-signing".repeat(2),KOOLO_PAID_GEMINI_KEY:"offline-fixture-paid-key"};
  const ctx=(method="POST",body={pack:"voice-70min-v2",confirm:"yes",amount:"1",creditSeconds:"1",userId:"u2"},opts={})=>({request:new Request("https://koolo.app/api/voice/public-checkout?pack=voice-70min-v2&locale=ja",{method,headers:{Origin:opts.origin??"https://koolo.app",Cookie:"__Host-crew_session="+(opts.cookie??cookie)},...(method==="POST"?{body:new URLSearchParams(body)}:{})}),env:{...env,...opts.env}});
  assert.equal((await publicVoiceCheckout(ctx("POST",undefined,{env:{KOOLO_VOICE_PUBLIC_ENABLED:"false"}}))).status,503);
  assert.equal((await publicVoiceCheckout(ctx("POST",undefined,{cookie:""}))).status,401);
  assert.equal((await publicVoiceCheckout(ctx("POST",undefined,{origin:"https://evil.example"}))).status,404);
  assert.equal((await publicVoiceCheckout(ctx("POST",{pack:"voice-5min-admin-test-v1",confirm:"yes"}))).status,400);
  assert.equal((await publicVoiceCheckout(ctx("POST",{pack:"voice-70min-v2",confirm:"no"}))).status,400);
  const checkout=await publicVoiceCheckout(ctx("GET"));assert.equal(checkout.status,200);
  const legacy=await checkout.text();assert.match(legacy,/30日間/);assert.match(legacy,/name="confirm" value="yes" required/);
  assert.doesNotMatch(legacy,/<script\b/);assert.doesNotMatch(checkout.headers.get("Content-Security-Policy"),/script-src/);
  assert.equal((await publicVoiceCheckout(ctx("POST",{pack:"voice-70min-v1",confirm:"yes"}))).status,400);
  assert.equal(f.count("koolo_billing_orders"),0);
  const handoff=await publicVoiceCheckout(ctx());assert.equal(handoff.status,201);
  const body=await handoff.text(),csp=handoff.headers.get("Content-Security-Policy");
  const script=body.match(/<script nonce="([a-f0-9-]+)">([^<]+)<\/script>/);
  assert.ok(script,"successful checkout must automatically submit the signed form");
  assert.match(csp,new RegExp("script-src 'nonce-"+script[1]+"'"));
  assert.doesNotMatch(csp,/script-src[^;]*unsafe-inline/);
  assert.match(csp,/form-action 'self' https:\/\/core\.newebpay\.com/);
  assert.match(body,/<form id="newebpay-gateway" method="post" accept-charset="UTF-8" action="https:\/\/core\.newebpay\.com\/MPG\/mpg_gateway">/);
  for(const field of ["MerchantID","TradeInfo","TradeSha","Version"])assert.ok(body.includes('name="'+field+'"'),field);
  assert.match(body,/<button type="submit">[^<]+NT\$169<\/button>/);
  let submits=0;
  const doc={getElementById:id=>{assert.equal(id,"newebpay-gateway");return {submit:()=>{submits++}}}};
  const execute=new Function("window","document",script[2]);
  execute({performance:{getEntriesByType:()=>[{type:"navigate"}]}},doc);assert.equal(submits,1);
  execute({performance:{getEntriesByType:()=>[{type:"back_forward"}]}},doc);assert.equal(submits,1,"history restoration must not auto-submit again");
  execute({},doc);assert.equal(submits,2,"older webviews can still submit on first load");
  const row=f.sql.prepare("SELECT * FROM koolo_billing_orders").get();
  assert.equal(row.user_id,"u1");assert.equal(row.amount_twd,169);assert.equal(row.credit_seconds,4200);
  const duplicate=await publicVoiceCheckout(ctx());assert.equal(duplicate.status,409);
  assert.doesNotMatch(await duplicate.text(),/<script\b|newebpay-gateway/);
  assert.doesNotMatch(duplicate.headers.get("Content-Security-Policy"),/script-src/);
  assert.equal(f.count("koolo_billing_orders"),1);
  assert.equal(f.count("koolo_billing_events"),1,"duplicate checkout must not write an orphan event");
  assert.equal(f.count("koolo_voice_credit_ledger"),0,"unpaid checkout must not grant credit");
 }finally{f.sql.close()}
});

test("duplicate pending paid book returns conflict (not FK unavailable), TTL permits retry and late payment settles original",async()=>{
 const {PUBLIC_VOICE_PACKS}=await import("../server/koolo-voice-products.mjs");
 const {PAID_BOOK_SKU,ACCEPTANCE_BOOK_SKU}=await import("../server/koolo-paid-book.mjs");
 const f=setup();
 try{
  f.sql.exec("PRAGMA foreign_keys=ON");
  f.sql.exec(load("0095_fortune_report_modes.sql"));
  const year=new Date(Date.now()+8*3600*1000).getUTCFullYear(),gan="甲乙丙丁戊己庚辛壬癸",zhi="子丑寅卯辰巳午未申酉戌亥";
  const bookFacts={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},luck:{ganZhi:"庚午"},luckPillars:[{ganZhi:"庚午",startYear:year-1,endYear:year+8}],annual:Array.from({length:5},(_,i)=>{const y=year+i,n=((y-4)%60+60)%60;return {year:y,ganZhi:gan[n%10]+zhi[n%12],themes:["學習"],stemTenGod:"食神",luckPillar:"庚午"}}),relations:["子午 六沖"]};
  const publicBook={id:PAID_BOOK_SKU,kind:"fortune_report",name:"八字專屬命書",amountTwd:99};
  const acceptBook={id:ACCEPTANCE_BOOK_SKU,kind:"fortune_report",name:"八字專屬命書",amountTwd:10};
  const id1=crypto.randomUUID(),id2=crypto.randomUUID(),id3=crypto.randomUUID(),id4=crypto.randomUUID(),id5=crypto.randomUUID();
  // 1) Duplicate pending public paid book must return conflict (409), never unavailable (503 FK error).
  assert.equal((await f.create({id:id1,product:publicBook,bookFacts,timestamp:1000})).status,"created");
  assert.equal((await f.create({id:id2,product:publicBook,bookFacts,timestamp:1000+PENDING_ORDER_TTL_SECONDS-1})).status,"conflict");
  assert.equal(f.row(id1).status,"pending");
  // 2) Duplicate pending acceptance paid book also returns conflict (409), not FK unavailable.
  assert.equal((await f.create({id:id3,product:acceptBook,bookFacts,timestamp:1000})).status,"created");
  assert.equal((await f.create({id:id4,product:acceptBook,bookFacts,timestamp:1100})).status,"conflict");
  // 3) After PENDING_ORDER_TTL_SECONDS, abandoned pending public book auto-cancels and new checkout succeeds.
  assert.equal((await f.create({id:id2,product:publicBook,bookFacts,timestamp:1000+PENDING_ORDER_TTL_SECONDS})).status,"created");
  assert.equal(f.row(id1).status,"canceled");
  assert.equal(f.row(id2).status,"pending");
  // A signed late payment settles the original, not the replacement.
  const notice=receipt(id1,{Amt:99}), opts={expectedProductId:PAID_BOOK_SKU,timestamp:2000};
  const events=()=>f.sql.prepare("SELECT event_type,provider_event_hash FROM koolo_billing_events WHERE order_id=? ORDER BY event_type").all(id1);
  const beforeEvents=events(), reports=f.count("koolo_fortune_reports");
  assert.deepEqual(beforeEvents.map(e=>e.event_type),["checkout_created"]);
  assert.equal((await f.settle(receipt(id1,{Amt:98}),opts)).status,"invalid");
  assert.equal(f.row(id1).status,"canceled");assert.equal(f.row(id1).paid_at,null);
  assert.equal(f.row(id2).status,"pending");assert.deepEqual(events(),beforeEvents);
  assert.equal((await f.settle(notice,opts)).status,"paid");
  assert.equal(f.row(id1).status,"paid");assert.equal(f.row(id1).paid_at,2000);
  assert.match(f.row(id1).provider_payment_id_hash,/^[0-9a-f]{64}$/);
  assert.equal(f.row(id2).status,"canceled");assert.equal(f.row(id2).paid_at,null);
  const paidEvents=events();assert.deepEqual(paidEvents.map(e=>e.event_type),["checkout_created","paid"]);
  assert.match(paidEvents[1].provider_event_hash,/^[0-9a-f]{64}$/);
  assert.equal((await f.settle(notice,opts)).status,"duplicate");
  assert.equal((await f.settle(receipt(id1,{TradeNo:"OTHER123"}),opts)).status,"conflict");
  f.sql.prepare("UPDATE koolo_billing_orders SET status='refunded' WHERE id=?").run(id1);
  assert.equal((await f.settle(notice,opts)).status,"duplicate");assert.equal(f.row(id1).status,"refunded");
  assert.deepEqual(events(),paidEvents);assert.equal(f.count("koolo_fortune_reports"),reports);
  // An unpaid refunded order cannot be resurrected by a first notification.
  f.sql.prepare("UPDATE koolo_billing_orders SET status='refunded' WHERE id=?").run(id2);
  assert.equal((await f.settle(receipt(id2,{TradeNo:"REFUNDED123"}),opts)).status,"conflict");
  assert.equal(f.row(id2).status,"refunded");assert.equal(f.row(id2).paid_at,null);
  // Manual cancellation is not proof of non-payment either; the marker is retained.
  f.sql.prepare("UPDATE koolo_billing_orders SET status='canceled' WHERE id=?").run(id3);
  f.sql.prepare("INSERT INTO koolo_billing_events(id,order_id,provider,provider_event_hash,event_type,created_at) VALUES (?,?,'newebpay',?,'manual_canceled',?)").run(crypto.randomUUID(),id3,"manual-fixture",1900);
  assert.equal((await f.settle(receipt(id3,{Amt:10,TradeNo:"MANUAL123"}),{expectedProductId:ACCEPTANCE_BOOK_SKU,timestamp:2000})).status,"paid");
  assert.equal(f.row(id3).status,"paid");assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM koolo_billing_events WHERE order_id=? AND event_type='manual_canceled'").get(id3).n,1);
  // 4) Abandoned pending public voice pack auto-cancels after TTL and allows re-purchase.
  const pack=PUBLIC_VOICE_PACKS[0];
  assert.equal((await f.create({id:id5,product:pack,timestamp:2000})).status,"created");
  assert.equal((await f.create({id:crypto.randomUUID(),product:pack,timestamp:2000+PENDING_ORDER_TTL_SECONDS-1})).status,"conflict");
  const freshVoiceId=crypto.randomUUID();
  assert.equal((await f.create({id:freshVoiceId,product:pack,timestamp:2000+PENDING_ORDER_TTL_SECONDS})).status,"created");
  assert.equal(f.row(id5).status,"canceled");
  assert.equal(f.row(freshVoiceId).status,"pending");
 }finally{f.sql.close()}
});


test("late public voice receipt settles original once, cancels only newer matching retries, and preserves refunds",async()=>{
 const {PUBLIC_VOICE_PACKS}=await import("../server/koolo-voice-products.mjs");
 const {publicVoiceNotify}=await import("../server/koolo-public-voice-checkout.mjs");
 const f=setup();try{
  const [pack,otherPack]=PUBLIC_VOICE_PACKS, unrelatedOwner=crypto.randomUUID(), unrelatedPack=crypto.randomUUID(), later=crypto.randomUUID();
  const opts={expectedProductId:pack.id,timestamp:2000};
  const env={CREW_AUTH_DB:f.db,NEWEBPAY_MERCHANT_ID:config.merchant,NEWEBPAY_HASH_KEY:config.key,NEWEBPAY_HASH_IV:config.iv,NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true"};
  const notify=fields=>publicVoiceNotify({request:new Request("https://koolo.app/api/voice/public-newebpay-notify",{method:"POST",body:new URLSearchParams(fields)}),env});
  assert.equal((await f.create({product:pack,timestamp:1000})).status,"created");
  const signed=receipt(id,{Amt:pack.amountTwd});
  assert.equal((await f.create({id:other,product:pack,timestamp:1900})).status,"created");
  assert.equal((await f.create({id:unrelatedOwner,userId:"u2",product:pack,timestamp:1900})).status,"created");
  assert.equal((await f.create({id:unrelatedPack,product:otherPack,timestamp:1900})).status,"created");
  assert.equal(f.row().status,"canceled");assert.equal(f.row(other).status,"pending");
  const events=()=>f.sql.prepare("SELECT event_type,provider_event_hash FROM koolo_billing_events WHERE order_id=? ORDER BY event_type").all(id);
  const wallet=()=>f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get()?.available_seconds;
  const before=events();assert.deepEqual(before.map(e=>e.event_type),["checkout_created"]);
  assert.equal((await notify(receipt(id,{Amt:pack.amountTwd-1}))).status,422);
  assert.equal((await notify({...signed,TradeSha:"0".repeat(64)})).status,422);
  assert.equal(f.row().status,"canceled");assert.equal(f.row().paid_at,null);assert.deepEqual(events(),before);
  assert.equal(f.count("koolo_voice_credit_ledger"),0);assert.equal(wallet(),undefined);
  // Missing checkout binding must not turn a canceled row into an entitlement.
  f.sql.prepare("UPDATE koolo_billing_events SET event_type='fixture_unbound' WHERE order_id=?").run(id);
  assert.equal((await notify(signed)).status,422);assert.equal(f.row().status,"canceled");
  f.sql.prepare("UPDATE koolo_billing_events SET event_type='checkout_created' WHERE order_id=?").run(id);
  // Force a batch failure: the replacement cancellation must also roll back.
  f.sql.exec("CREATE TRIGGER fail_late_wallet BEFORE INSERT ON koolo_voice_wallets BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await notify(signed)).status,503);assert.equal(f.row().status,"canceled");assert.equal(f.row(other).status,"pending");
  assert.deepEqual(events(),before);assert.equal(f.count("koolo_voice_credit_ledger"),0);
  f.sql.exec("DROP TRIGGER fail_late_wallet");
  const outcomes=await Promise.all([notify(signed),notify(signed)]);
  assert.deepEqual(outcomes.map(r=>r.status),[200,200]);
  for(const response of outcomes)assert.equal(await response.text(),"OK");
  assert.equal(f.row().status,"paid");assert.ok(f.row().paid_at);assert.equal(f.row(other).status,"canceled");
  assert.equal(f.row(other).paid_at,null);assert.equal(f.row(unrelatedOwner).status,"pending");assert.equal(f.row(unrelatedPack).status,"pending");
  const paid=events();assert.deepEqual(paid.map(e=>e.event_type),["checkout_created","paid"]);
  assert.match(paid[1].provider_event_hash,/^[0-9a-f]{64}$/);
  assert.equal(f.count("koolo_voice_credit_ledger"),1);assert.equal(wallet(),pack.creditSeconds);
  assert.equal((await f.create({id:later,product:pack,timestamp:2001})).status,"created");
  assert.equal((await f.settle(signed,opts)).status,"duplicate");assert.equal(f.row(later).status,"pending");
  assert.equal((await f.settle(receipt(id,{Amt:pack.amountTwd,TradeNo:"DIFFERENT123"}),opts)).status,"conflict");
  assert.equal((await notify(receipt(id,{Amt:pack.amountTwd,TradeNo:"DIFFERENT123"}))).status,409);
  f.sql.prepare("UPDATE koolo_billing_orders SET status='refunded' WHERE id=?").run(id);
  assert.equal((await f.settle(signed,opts)).status,"duplicate");assert.equal((await notify(signed)).status,200);
  assert.equal(f.row().status,"refunded");assert.deepEqual(events(),paid);
  assert.equal(f.count("koolo_voice_credit_ledger"),1);assert.equal(wallet(),pack.creditSeconds);
 }finally{f.sql.close()}
});

test("public paid book checkout signs the selected return origin and keeps notify on the main site",async()=>{
 const {PAID_BOOK_SKU}=await import("../server/koolo-paid-book.mjs");
  const year=new Date(Date.now()+8*3600*1000).getUTCFullYear(),gan="甲乙丙丁戊己庚辛壬癸",zhi="子丑寅卯辰巳午未申酉戌亥";
  const bookFacts={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},luck:{ganZhi:"庚午"},luckPillars:[{ganZhi:"庚午",startYear:year-1,endYear:year+8}],annual:Array.from({length:5},(_,i)=>{const y=year+i,n=((y-4)%60+60)%60;return {year:y,ganZhi:gan[n%10]+zhi[n%12],themes:["學習"],stemTenGod:"食神",luckPillar:"庚午"}}),relations:["子午 六沖"]};
  const publicBook={id:PAID_BOOK_SKU,kind:"fortune_report",name:"八字專屬命書",amountTwd:99};
 for(const checkoutOrigin of ["https://koolo.app","https://fortune.koolo.app"]){
  const f=setup();try{
   f.sql.exec("PRAGMA foreign_keys=ON");
   f.sql.exec(load("0095_fortune_report_modes.sql"));
   const r=await f.create({product:publicBook,bookFacts,checkoutOrigin});
   assert.equal(r.status,"created",checkoutOrigin);
   const decipher=createDecipheriv("aes-256-cbc",config.key,config.iv);
   const fields=new URLSearchParams(decipher.update(r.fields.TradeInfo,"hex","utf8")+decipher.final("utf8"));
   assert.equal(fields.get("NotifyURL"),"https://koolo.app/api/fortune/newebpay/product-notify");
   assert.equal(fields.get("ReturnURL"),checkoutOrigin+"/api/fortune/newebpay/product-return");
   assert.equal(fields.get("ClientBackURL"),checkoutOrigin+"/fortune/purchases");
   assert.equal(fields.get("Amt"),"99");
   assert.equal(r.fields.TradeSha,hash(r.fields.TradeInfo));
   assert.equal(f.row().status,"pending");
  }finally{f.sql.close()}
 }
});
