import {labPost} from "../server/koolo-fortune-report-lab.mjs";
import {publicBookConfig,publicBookCheckout} from "../server/koolo-fortune-book-checkout.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createCipheriv,createDecipheriv,createHash} from "node:crypto";
import {bookAcceptancePage,bookAcceptancePost,bookAcceptanceNotify,bookAcceptanceReturn} from "../server/koolo-book-acceptance.mjs";
import {productOrderNo} from "../server/koolo-newebpay-orders.mjs";
import {ACCEPTANCE_BOOK_SKU,advancePaidBook} from "../server/koolo-paid-book.mjs";
import {BOOK28_PARTS} from "../server/koolo-fortune-lab-core.mjs";
import {readFortuneReport,listFortuneReports} from "../server/koolo-fortune-reports.mjs";
const HOST="https://koolo.app",PAGE=HOST+"/api/fortune/newebpay/product-checkout";
const id="12345678-1234-4234-9234-123456789012",other="12345678-1234-4234-9234-123456789013";
const cookie="a".repeat(43),otherCookie="b".repeat(43);
const env={NEWEBPAY_MERCHANT_ID:"MSTEST",NEWEBPAY_HASH_KEY:"a".repeat(32),NEWEBPAY_HASH_IV:"b".repeat(16),NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true",KOOLO_PAID_GEMINI_KEY:"paid-fixture-key-long-enough"};
const year=new Date(Date.now()+8*3600*1000).getUTCFullYear(),gan="甲乙丙丁戊己庚辛壬癸",zhi="子丑寅卯辰巳午未申酉戌亥";
const facts={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},luck:{ganZhi:"庚午"},luckPillars:[{ganZhi:"庚午",startYear:year-1,endYear:year+8}],annual:Array.from({length:5},(_,i)=>{const y=year+i,n=((y-4)%60+60)%60;return {year:y,ganZhi:gan[n%10]+zhi[n%12],themes:["學習"],stemTenGod:"食神",luckPillar:"庚午"}}),relations:["子午 六沖"],privateNote:"do not store"};
const load=n=>readFileSync(new URL("../migrations/crew-auth/"+n,import.meta.url),"utf8");
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2'); CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
 for(const [token,user] of [[cookie,"u1"],[otherCookie,"u2"]])sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?)").run(createHash("sha256").update(token).digest("hex"),user,Math.floor(Date.now()/1000)+3600);
 sql.exec(load("0006_fortune_paid_reports.sql"));sql.exec(load("0008_voice_credit_wallet.sql"));sql.exec(load("0092_unify_billing_orders.sql"));sql.exec(load("0007_fortune_report_immutable_trigger.sql"));sql.exec(load("0095_fortune_report_modes.sql"));
 const db={prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}},async run(){return this.execute()},execute(){return /^SELECT\b/.test(q)?{results:sql.prepare(q).all(...args)}:{meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}},async batch(stmts){sql.exec("BEGIN");try{const result=stmts.map(s=>s.execute());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 const ctx=(method,body,opts={})=>({request:new Request(PAGE,{method,headers:{Cookie:"__Host-crew_session="+(opts.token??cookie),Origin:opts.origin??HOST},...(body?{body:new URLSearchParams(body)}:{})}),env:{...env,CREW_AUTH_DB:db,...opts.env},verifyAdmin:async()=>opts.admin!==false});
 const post=(body,opts)=>bookAcceptancePost(ctx("POST",body,opts));
 const create=(body={},opts)=>post({action:"create",confirm:"yes",id,facts:JSON.stringify(facts),...body},opts);
 const order=(key=id)=>sql.prepare("SELECT * FROM koolo_billing_orders WHERE id=?").get(key);
 const report=()=>sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id=?").get(id);
 const count=t=>sql.prepare("SELECT COUNT(*) AS n FROM "+t).get().n;
 const shelf=()=>({request:new Request(HOST+"/api/fortune/reports/"+id,{headers:{Cookie:"__Host-crew_session="+cookie}}),params:{id},env:{CREW_AUTH_DB:db}});
 const advance=fetcher=>advancePaidBook({db,userId:"u1",reportId:id,env,fetcher});
 const notify=(fields=receipt(),extra={})=>bookAcceptanceNotify({request:new Request(HOST+"/api/fortune/newebpay/product-notify",{method:"POST",body:new URLSearchParams(fields)}),env:{...env,CREW_AUTH_DB:db,...extra}});
 return {sql,db,ctx,create,post,order,report,count,shelf,advance,notify};
}
function receipt(overrides={},merchant=env.NEWEBPAY_MERCHANT_ID){
 const payload={Status:"SUCCESS",Result:{MerchantID:merchant,MerchantOrderNo:productOrderNo(id),Amt:10,TradeNo:"TRADEBOOK123",PaymentType:"CREDIT",...overrides}};
 const c=createCipheriv("aes-256-cbc",env.NEWEBPAY_HASH_KEY,env.NEWEBPAY_HASH_IV);
 const TradeInfo=c.update(JSON.stringify(payload),"utf8","hex")+c.final("hex");
 return {Status:"SUCCESS",MerchantID:merchant,TradeInfo,TradeSha:createHash("sha256").update("HashKey="+env.NEWEBPAY_HASH_KEY+"&"+TradeInfo+"&HashIV="+env.NEWEBPAY_HASH_IV).digest("hex").toUpperCase()};
}
test("admin acceptance checkout is fail-closed and atomic, and price/owner cannot be overridden",async()=>{
 const f=setup();try{
  assert.equal((await bookAcceptancePage(f.ctx("GET",null,{admin:false}))).status,404);
  assert.equal((await f.create({}, {admin:false})).status,404);
  assert.equal((await f.create({}, {origin:"https://evil.invalid"})).status,403);
  assert.equal((await f.create({}, {origin:"null"})).status,403);
  const adminPage=await bookAcceptancePage(f.ctx("GET"));assert.equal(adminPage.status,200);
  assert.equal(adminPage.headers.get("Referrer-Policy"),"strict-origin");
  assert.equal((await f.create({}, {env:{KOOLO_PAID_GEMINI_KEY:undefined}})).status,503);
  assert.equal((await f.create({confirm:"no"})).status,400);
  assert.equal((await f.create({facts:"{}"})).status,400);
  assert.equal(f.count("koolo_billing_orders"),0);
  f.sql.exec("CREATE TRIGGER fail_snapshot BEFORE INSERT ON koolo_fortune_reports BEGIN SELECT RAISE(ABORT,'fixture failure'); END");
  assert.equal((await f.create()).status,409);
  assert.equal(f.count("koolo_billing_orders"),0);assert.equal(f.count("koolo_billing_events"),0);
  f.sql.exec("DROP TRIGGER fail_snapshot");
  const response=await f.create({amount:"1",productId:"voice",userId:"u2"});
  assert.equal(response.status,201);assert.equal(response.headers.get("Referrer-Policy"),"strict-origin");const html=await response.text();
  assert.match(html,/<h1>確認訂單<\/h1>/);assert.match(html,/<h2>八字專屬命書<\/h2>/);assert.match(html,/<strong>NT\$10<\/strong>/);assert.match(html,/<button type="submit">立即付款<\/button>/);assert.doesNotMatch(html,/藍新|<h1>[^<]*驗收|訂單已建立，尚未付款/);assert.match(html,/<details class="order-info">/);assert.match(html,/action="https:\/\/core\.newebpay\.com\/MPG\/mpg_gateway"/);assert.match(html,/管理員驗收訂單/);
  const cipher=html.match(/name="TradeInfo" value="([a-f0-9]+)"/i)?.[1];
  assert.ok(cipher);
  const d=createDecipheriv("aes-256-cbc",env.NEWEBPAY_HASH_KEY,env.NEWEBPAY_HASH_IV);
  const fields=new URLSearchParams(d.update(cipher,"hex","utf8")+d.final("utf8"));
  assert.equal(fields.get("ItemDesc"),"八字專屬命書");assert.equal(fields.get("Amt"),"10");assert.equal(fields.get("MerchantOrderNo"),productOrderNo(id));assert.match(fields.get("NotifyURL"),/product-notify$/);
  assert.equal(f.order().user_id,"u1");assert.equal(f.order().product_id,ACCEPTANCE_BOOK_SKU);assert.equal(f.order().status,"pending");
  assert.equal(f.report().order_id,id);assert.equal(f.report().user_id,"u1");assert.doesNotMatch(f.report().content_json,/privateNote/);
  assert.equal(f.count("koolo_billing_events"),1);
  assert.equal((await f.create()).status,409);assert.equal((await f.create({id:other})).status,409);
  assert.equal(f.count("koolo_billing_orders"),1);assert.equal(f.count("koolo_fortune_reports"),1);
 }finally{f.sql.close()}
});
test("verified callback alone unlocks the same report; finish, refund, and replay never grant again",async()=>{
 const f=setup();try{
  assert.equal((await f.create()).status,201);
  assert.equal((await bookAcceptanceReturn({request:new Request(HOST+"/api/fortune/newebpay/product-return",{method:"POST",body:new URLSearchParams(receipt())})})).status,303);
  assert.equal(f.order().status,"pending");
  assert.equal((await f.advance(()=>{throw Error("never call")})).status,"not_found");
  for(const invalid of [{...receipt(),TradeSha:"0".repeat(64)},receipt({Amt:11}),receipt({PaymentType:"VACC"})])assert.equal((await f.notify(invalid)).status,422);
  assert.equal((await f.notify(receipt({},"OTHER"),{NEWEBPAY_MERCHANT_ID:"OTHER"})).status,422);
  assert.equal((await f.notify()).status,200);assert.equal((await f.notify()).status,200);assert.equal(f.order().status,"paid");
  assert.equal(f.count("koolo_billing_events"),2);
  const calls=[];
  const ai=async(_url,req)=>{
   assert.equal(req.headers["x-goog-api-key"],env.KOOLO_PAID_GEMINI_KEY);
   const prompt=JSON.parse(req.body).contents[0].parts[0].text;
   const part=BOOK28_PARTS.find(k=>prompt.includes("本次僅撰寫："+k+"。"));assert.ok(part);calls.push(part);
   const n=Number(part.slice(1)),text="本頁"+part+"，依命盤摘要談個人的觀察方向。"+"在選擇與合作之間保持彈性，根據情境安排步調，保留適合自己的空間與習慣，也能在累積經驗之後重新調整方向。".repeat(4)+(n>=22&&n<=26?"年度："+(year+n-22)+"年。":"");
   return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
  };
  for(let i=0;i<BOOK28_PARTS.length;i+=3)assert.equal((await f.advance(ai)).status,i+3>=BOOK28_PARTS.length?"ready":"generating");
  assert.deepEqual(calls,BOOK28_PARTS);assert.equal((await readFortuneReport(f.shelf())).status,200);
  const raw=f.report().content_json;
  assert.equal((await f.post({action:"refund",id,confirm:"yes"},{token:otherCookie})).status,409);
  assert.equal((await f.post({action:"refund",id,confirm:"no"})).status,400);
  assert.equal((await f.post({action:"refund",id,confirm:"yes"})).status,303);
  assert.equal(f.order().status,"refunded");assert.equal((await f.notify()).status,200);
  assert.equal(f.order().status,"refunded");assert.equal((await readFortuneReport(f.shelf())).status,404);
  assert.equal((await f.advance(ai)).status,"not_found");assert.equal(f.report().content_json,raw);
  assert.equal((await f.post({action:"refund",id,confirm:"yes"})).status,409);assert.equal(f.count("koolo_billing_events"),3);
 }finally{f.sql.close()}
});
test("manual cancellation requires elapsed checkout; verified late payment settles original once",async()=>{
 const f=setup();try{
  assert.equal((await f.create()).status,201);
  assert.equal((await f.post({action:"cancel",id,confirm:"yes"})).status,409);
  f.sql.exec("UPDATE koolo_billing_orders SET created_at=1");
  assert.equal((await f.post({action:"cancel",id,confirm:"yes"})).status,303);
  assert.equal(f.order().status,"canceled");assert.equal(f.order().paid_at,null);
  const events=()=>f.sql.prepare("SELECT * FROM koolo_billing_events WHERE order_id=? ORDER BY event_type").all(id);
  const canceledEvents=events();
  assert.deepEqual(canceledEvents.map(e=>e.event_type),["checkout_created","manual_canceled"]);
  const shelf=async()=>{const response=await listFortuneReports(f.shelf());assert.equal(response.status,200);return (await response.json()).items};
  assert.deepEqual(await shelf(),[]);
  assert.equal((await f.create({id:other})).status,201);
  assert.equal(f.order(other).status,"pending");
  const originalReport=f.report();
  let dispatches=0;
  const extra={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100),FORTUNE_BACKGROUND:{fetch:async()=>{dispatches++;throw Error("service unavailable")}}};
  const notice=receipt();
  assert.equal((await f.notify({...notice,TradeSha:"0".repeat(64)},extra)).status,422);
  assert.equal(f.order().status,"canceled");assert.equal(f.order(other).status,"pending");
  assert.deepEqual(events(),canceledEvents);assert.equal(dispatches,0);
  assert.equal((await f.notify(notice,extra)).status,200);
  const paidOrder=f.order(),paidEvents=events();
  assert.equal(paidOrder.status,"paid");assert.ok(paidOrder.paid_at);
  assert.match(paidOrder.provider_payment_id_hash,/^[0-9a-f]{64}$/);
  assert.equal(f.order(other).status,"canceled");
  assert.deepEqual(paidEvents.map(e=>e.event_type),["checkout_created","manual_canceled","paid"]);
  assert.deepEqual(paidEvents.slice(0,2),canceledEvents);
  assert.deepEqual((await shelf()).map(item=>item.id),[id]);
  assert.deepEqual(f.report(),originalReport);assert.equal(f.count("koolo_fortune_reports"),2);
  assert.equal(dispatches,1);
  assert.equal((await f.notify(notice,extra)).status,200);
  assert.deepEqual(f.order(),paidOrder);assert.deepEqual(events(),paidEvents);
  assert.deepEqual(f.report(),originalReport);assert.equal(f.count("koolo_fortune_reports"),2);
  assert.deepEqual((await shelf()).map(item=>item.id),[id]);assert.equal(dispatches,1);
 }finally{f.sql.close()}
});
test("new Pages callbacks are separate, and public checkout remains closed",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("functions/api/fortune/newebpay/product-checkout.js"),/verifyAccess/);
 assert.match(read("functions/api/fortune/newebpay/product-notify.js"),/bookAcceptanceNotify as onRequestPost/);
 assert.match(read("functions/api/fortune/newebpay/product-return.js"),/bookAcceptanceReturn as onRequestPost/);
 assert.match(read("server/koolo-purchase-status.mjs"),/checkoutEnabled:false/);
});

test("normal chart pages never expose admin acceptance and public sales stay flag-gated",async()=>{
 const f=setup();try{
  const get=async(mode,opts={})=>{
   const ctx=f.ctx("GET",null,opts);
   const request=new Request(HOST+"/api/fortune/book-checkout?mode="+encodeURIComponent(mode),{headers:ctx.request.headers});
   const response=await publicBookConfig({...ctx,request});
   assert.equal(response.status,200);
   assert.match(response.headers.get("Cache-Control"),/private, no-store/);
   return response.json();
  };
  for(const mode of ["bazi","tarot","vedic"]){
   assert.deepEqual(await get(mode),{enabled:false,loggedIn:false});
   assert.deepEqual(await get(mode,{admin:false}),{enabled:false,loggedIn:false});
   assert.deepEqual(await get(mode,{token:""}),{enabled:false,loggedIn:false});
  }
  assert.deepEqual(await get("invalid"),{enabled:false,loggedIn:false});
  for(const mode of ["bazi","tarot","vedic"]){
   assert.deepEqual(await get(mode,{env:{KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"}}),{enabled:true,loggedIn:true});
   assert.deepEqual(await get(mode,{admin:false,env:{KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"}}),{enabled:true,loggedIn:true});
   assert.deepEqual(await get(mode,{token:"",env:{KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"}}),{enabled:true,loggedIn:false});
  }
  assert.deepEqual(await get("bazi",{env:{KOOLO_PAID_GEMINI_KEY:undefined}}),{enabled:false,loggedIn:false});
  assert.deepEqual(await get("bazi",{env:{NEWEBPAY_ENABLED:"false"}}),{enabled:false,loggedIn:false});
  assert.deepEqual(await get("bazi",{env:{KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"}}),{enabled:true,loggedIn:true});
  assert.deepEqual(await get("bazi",{admin:false,env:{KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"}}),{enabled:true,loggedIn:true});
  assert.deepEqual(await get("bazi",{admin:false,env:{NEWEBPAY_ENABLED:"false"}}),{enabled:false,loggedIn:false});
  const adminContext=f.ctx("POST",{mode:"bazi",id,facts:JSON.stringify(facts)});
  const request=new Request(HOST+"/api/fortune/book-checkout",{method:"POST",headers:adminContext.request.headers,body:new URLSearchParams({mode:"bazi",id,facts:JSON.stringify(facts)})});
  assert.equal((await publicBookCheckout({...adminContext,request})).status,404);
  assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal((await f.create({mode:"bazi"},{admin:false})).status,404);
  assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal((await f.create({mode:"bazi",amount:"99",productId:"bazi-book-v2"})).status,201);
  assert.equal(f.order().amount_twd,10);
  assert.equal(f.order().product_id,ACCEPTANCE_BOOK_SKU);
 }finally{f.sql.close()}
});

test("free admin book uses the protected lab and never creates a billing order",async()=>{
 const f=setup();try{
  f.sql.exec(load("0010_fortune_lab.sql"));
  const payload={requestId:id,mode:"bazi",facts,pipeline:"book28"};
  const create=(admin=true,origin=HOST)=>labPost({request:new Request(HOST+"/api/fortune/report-lab",{method:"POST",headers:{Cookie:"__Host-crew_session="+cookie,Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(payload)}),env:{...env,CREW_AUTH_DB:f.db,NEWEBPAY_ENABLED:"false"},verifyAdmin:async()=>admin});
  assert.equal((await create(false)).status,404);
  assert.equal((await create(true,"https://evil.invalid")).status,403);
  assert.equal(f.count("koolo_fortune_lab_reports"),0);
  const first=await create();assert.equal(first.status,202);
  const a=await first.json();assert.equal(a.report.status,"generating");
  const again=await create();assert.equal(again.status,202);assert.equal((await again.json()).report.id,a.report.id);
  assert.equal(f.count("koolo_fortune_lab_reports"),1);
  assert.equal(f.count("koolo_billing_orders"),0);assert.equal(f.count("koolo_billing_events"),0);assert.equal(f.count("koolo_fortune_reports"),0);
  assert.equal(f.sql.prepare("SELECT user_id FROM koolo_fortune_lab_reports").get().user_id,"u1");
 }finally{f.sql.close()}
});

test("admin lab accepts a fourth daily report and resumes failed reports without a daily count cap",async()=>{
 const f=setup();try{
  f.sql.exec(load("0010_fortune_lab.sql"));
  const run=(body,extra={})=>labPost({request:new Request(HOST+"/api/fortune/report-lab",{method:"POST",headers:{Cookie:"__Host-crew_session="+cookie,Origin:HOST,"Content-Type":"application/json"},body:JSON.stringify(body)}),env:{...env,CREW_AUTH_DB:f.db,NEWEBPAY_ENABLED:"false",...extra},verifyAdmin:async()=>true});
  const create=requestId=>({requestId,mode:"bazi",facts,pipeline:"book28"});
  const ids=[];
  for(let n=0;n<4;n++){
   const requestId="12345678-1234-4234-9234-12345678901"+n;
   const response=await run(create(requestId));assert.equal(response.status,202);
   ids.push({requestId,id:(await response.json()).report.id});
  }
  assert.equal(new Set(ids.map(item=>item.id)).size,4);
  const first=ids[0];
  const markFailed=()=>f.sql.prepare("UPDATE koolo_fortune_lab_reports SET status='failed' WHERE id=?").run(first.id);
  markFailed();
  const retry=await run(create(first.requestId));assert.equal(retry.status,202);
  const resumed=await retry.json();assert.equal(resumed.report.id,first.id);assert.equal(resumed.report.status,"generating");
  markFailed();
  const advance=await run({action:"advance",reportId:first.id},{KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-60)});
  assert.equal(advance.status,202);
  const queued=await advance.json();assert.equal(queued.report.id,first.id);assert.equal(queued.report.status,"generating");assert.equal(queued.background,true);
  assert.equal(f.count("koolo_fortune_lab_reports"),4);
  assert.equal(f.count("koolo_billing_orders"),0);assert.equal(f.count("koolo_fortune_reports"),0);
 }finally{f.sql.close()}
});

test("only a newly verified payment asks the private dispatcher; failures still acknowledge the receipt",async()=>{
 const f=setup();try{
  assert.equal((await f.create()).status,201);
  let dispatches=0;
  const extra={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100),FORTUNE_BACKGROUND:{fetch:async(url,opts)=>{
   assert.equal(url,"https://fortune-background.internal/dispatch");assert.equal(opts.method,"POST");
   assert.equal(f.order().status,"paid");dispatches++;throw Error("service unavailable");
  }}};
  assert.equal((await f.notify({...receipt(),TradeSha:"0".repeat(64)},extra)).status,422);
  assert.equal(dispatches,0);
  assert.equal((await f.notify(receipt(),extra)).status,200);
  assert.equal(dispatches,1);
  assert.equal((await f.notify(receipt(),extra)).status,200);
  assert.equal(dispatches,1);assert.equal(f.order().status,"paid");
 }finally{f.sql.close()}
});
