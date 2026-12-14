import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {voiceCreditStatus} from "../server/koolo-voice-credits.mjs";
import {DatabaseSync} from "node:sqlite";
import {formatPaidVoiceTime,visibleVoiceHistory,groupVoiceHistory} from "../web-spa/src/lib/voiceHistory.mjs";

const TOKEN="a".repeat(43);
const base="https://koolo.app/api/voice/credits";
function request({host="https://koolo.app",cookie=TOKEN,method="GET"}={}){
 return new Request(host+"/api/voice/credits",{
  method,headers:cookie?{Cookie:"__Host-crew_session="+cookie}:{}
 });
}
const wallet={available_seconds:3725,reserved_seconds:120,updated_at:1770000000};
const sample={id:"ledger-1",event_type:"topup",delta_available_seconds:3900,
 delta_reserved_seconds:0,created_at:1770000000,source_id:"private-payment-ref"};
function db({sessionUser="user-1",walletUser="user-1",walletRow=wallet,events=[sample],fail=false}={}){
 return {prepare(sql){
  if(fail)throw Error("no such table");
  if(sql.includes("FROM crew_auth_sessions"))return {bind(){return {async first(){return sessionUser?{user_id:sessionUser}:null}}}};
  if(sql.includes("FROM koolo_voice_wallets")){
   assert.match(sql,/WHERE user_id=\?/);
   return {bind(_at,_again,id){return {async first(){return id===walletUser?walletRow:null}}}};
  }
  if(sql.includes("FROM koolo_voice_credit_ledger")){
   assert.match(sql,/WHERE user_id=\?/);
   assert.match(sql,/LIMIT 30/);
   return {bind(id){return {async all(){return {results:id===walletUser?events:[]}}}}};
  }
  throw Error("Unexpected wallet query: "+sql);
 }};
}
const ctx=(options={},req=request())=>({request:req,env:{CREW_AUTH_DB:db(options)}});
const getJson=async x=>x.json();

test("wallet rejects invalid host, logged-out, expired and malformed sessions",async()=>{
 {const res=await voiceCreditStatus(ctx({},request({host:"https://evil.example"})));assert.equal(res.status,404);assert.equal(await res.text(),'{"error":"NOT_FOUND"}');}
 {const res=await voiceCreditStatus(ctx({},request({cookie:""})));assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await voiceCreditStatus(ctx({},request({cookie:"short"})));assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await voiceCreditStatus(ctx({sessionUser:null}));assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await voiceCreditStatus(ctx({},request({method:"POST"})));assert.equal(res.status,405);assert.equal(await res.text(),'{"error":"METHOD_NOT_ALLOWED"}');}
});
test("wallet rejects the fortune subdomain",async()=>{
 const res=await voiceCreditStatus(ctx({},request({host:"https://fortune.koolo.app"})));
 assert.equal(res.status,404);assert.equal(await res.text(),'{"error":"NOT_FOUND"}');
});
test("wallet fails closed on missing bindings or missing schema",async()=>{
 {const res=await voiceCreditStatus({request:request(),env:{}});assert.equal(res.status,503);assert.equal(await res.text(),'{"error":"WALLET_UNAVAILABLE"}');}
 {const res=await voiceCreditStatus(ctx({fail:true}));assert.equal(res.status,503);assert.equal(await res.text(),'{"error":"WALLET_UNAVAILABLE"}');}
});
test("authenticated wallet shows server-owned seconds and no private payment references",async()=>{
 const res=await voiceCreditStatus(ctx());
 assert.equal(res.status,200);
 assert.equal(await res.clone().text(),'{"unit":"seconds","availableSeconds":3725,"reservedSeconds":120,"totalSeconds":3845,"topupsEnabled":false,"paidVoiceEnabled":false,"history":[{"id":"ledger-1","type":"topup","deltaAvailableSeconds":3900,"deltaReservedSeconds":0,"createdAt":1770000000}]}');
 assert.match(res.headers.get("cache-control"),/no-store/);
 const payload=await getJson(res);
 assert.deepEqual({available:payload.availableSeconds,reserved:payload.reservedSeconds,total:payload.totalSeconds},
  {available:3725,reserved:120,total:3845});
 assert.equal(payload.unit,"seconds");
 assert.equal(payload.topupsEnabled,false);
 assert.equal(payload.paidVoiceEnabled,false);
 assert.deepEqual(payload.history,[{
  id:"ledger-1",type:"topup",deltaAvailableSeconds:3900,deltaReservedSeconds:0,createdAt:1770000000
 }]);
 assert.ok(!JSON.stringify(payload).includes("private-payment-ref"));
});
test("a new account with no wallet row has a real zero balance when schema exists",async()=>{
 const result=await voiceCreditStatus(ctx({walletRow:null,events:[]}));
 assert.equal(result.status,200);
 assert.deepEqual((await getJson(result)).history,[]);
 const payload=await getJson(await voiceCreditStatus(ctx({walletRow:null,events:[]})));
 assert.equal(payload.availableSeconds,0);
 assert.equal(payload.reservedSeconds,0);
});
test("wallet and history are both scoped to the session's user",async()=>{
 const payload=await getJson(await voiceCreditStatus(ctx({sessionUser:"user-2"})));
 assert.equal(payload.availableSeconds,0);
 assert.deepEqual(payload.history,[]);
});
test("corrupt negative balances and malformed ledger rows do not look spendable",async()=>{
 assert.equal((await voiceCreditStatus(ctx({walletRow:{...wallet,available_seconds:-1}}))).status,503);
 assert.equal((await voiceCreditStatus(ctx({events:[{...sample,delta_available_seconds:1.5}]}))).status,503);
});
test("read-only wallet foundation includes shared orders and an idempotent signed ledger",()=>{
 const root=new URL("../",import.meta.url);
 const read=path=>readFileSync(new URL(path,root),"utf8");
 const sql=read("migrations/crew-auth/0008_voice_credit_wallet.sql");
 assert.equal((sql.match(/^CREATE TABLE IF NOT EXISTS /gm)||[]).length,4);
 assert.match(sql,/koolo_voice_wallets/);
 assert.match(sql,/koolo_voice_credit_ledger/);
 assert.match(sql,/koolo_billing_orders/);
 assert.match(sql,/koolo_billing_events/);
 assert.match(sql,/UNIQUE\(user_id,source_type,source_id,event_type\)/);
 assert.match(sql,/CHECK\(available_seconds >= 0\)/);
 assert.match(sql,/CHECK\(reserved_seconds >= 0\)/);
 assert.match(sql,/provider_event_hash TEXT NOT NULL/);
 assert.doesNotMatch(sql,/^CREATE TRIGGER /m,"D1 Console schema must not contain a compound trigger");
 const routes=JSON.parse(read("_routes.json"));
 assert.ok(routes.include.includes("/api/voice/*"));
 const handler=read("functions/api/voice/credits.js");
 assert.match(handler,/onRequestGet=voiceCreditStatus/);
 assert.doesNotMatch(handler,/onRequestPost|onRequestPut|onRequestDelete/);
 const page=read("web-spa/src/pages/VoiceCreditsPage.tsx");
 assert.match(page,/topupsEnabled|尚未開放/);
 assert.doesNotMatch(page,/onClick=.*topup/);
 assert.equal((page.match(/href=\{checkoutHref\}/g)||[]).length,1);
 assert.match(read("web-spa/src/App.tsx"),/path="\/me\/voice-credits"/);
 assert.match(read("web-spa/src/pages/MyAccountGroups.tsx"),/to="\/me\/voice-credits"/);
 assert.doesNotMatch(page,/useGuestTrialQuota|quota\.remaining/);
});


test("admin acceptance checkout stays gated and public packs require the server flag",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const page=read("web-spa/src/pages/VoiceCreditsPage.tsx");
 assert.match(page,/useState\(false\),\[showLab/);
 assert.match(page,/fetchAdminDisplayAccess\(\)\.then\(allowed=>\{if\(active\)setAdmin\(allowed\)\}\)/);
 const ready=page.indexOf('{state==="ready"&&wallet&&<>');
 const start=page.indexOf('{admin&&<section className="panel section koolo-credits-summary koolo-credits-purchase"');
 const end=page.indexOf("</section>}",start);
 assert.ok(ready>=0&&start>ready&&end>start&&end<page.indexOf("</>}",ready));
 const preview=page.slice(start,end);
 assert.match(preview,/5 分鐘/);assert.match(preview,/NT\$10/);
 assert.match(preview,/與正式商品分開統計/);
 assert.match(page,/wallet\.topupsEnabled&&wallet\.packs\?\.length===3/);
 assert.match(page,/method="post" action="\/api\/voice\/public-checkout"/);
 const publicPacks=page.slice(page.indexOf('wallet.packs.map('),page.indexOf('{admin&&<section'));
 assert.match(publicPacks,/className="panel koolo-credits-pack"/);
 assert.match(publicPacks,/pack\.creditSeconds\/60/);
 assert.match(publicPacks,/NT\$\{pack\.amountTwd\}/);
 assert.match(publicPacks,/onSubmit=\{event=>\{/);
 assert.match(publicPacks,/if\(checkoutLock.current\)\{event.preventDefault\(\);return\}/);
 assert.match(publicPacks,/checkoutLock.current=true;setCheckoutBusy\(pack.id\);trackUsageEvent\("commerce_buy_click","voice"\)/);
 assert.match(publicPacks,/name="pack" value=\{pack.id\}/);
 assert.match(publicPacks,/name="locale" value=\{locale\}/);
 assert.match(publicPacks,/name="confirm" value="yes"/);
 assert.match(publicPacks,/type="submit" className="btn" disabled=\{checkoutBusy!==null\}/);
 assert.match(publicPacks,/aria-describedby="voice-checkout-terms"/);
 assert.match(page,/id="voice-checkout-terms"/);
 assert.match(page,/點選購買即確認所選方案、金額及效期/);
 assert.match(page,/event.persisted\)\{checkoutLock.current=false;setCheckoutBusy\(null\)/);
 assert.doesNotMatch(publicPacks,/輕量|標準|超值|推薦|每分鐘|優惠比例|Recommended|Per min|is-recommended|unitPrice|basePrice|saving/i);
 assert.match(preview,/<a className="btn" href=\{checkoutHref\}>/);
 assert.match(page,/const checkoutHref="\/api\/voice\/checkout\?locale="\+encodeURIComponent\(i18n\.resolvedLanguage\|\|i18n\.language\|\|"zh-TW"\)/);
 assert.match(page,/useCommerceOffer\(admin&&state==="ready"&&wallet!==null,"voice_admin",checkoutHref\)/);
 assert.match(preview,/真實付款/);
 // The real payment control remains a plain link; only the separate free
 // grant button may run a click handler in this admin acceptance section.
 const paidControl=preview.match(/<a\b[^>]*href=\{checkoutHref\}[^>]*>[\s\S]*?<\/a>/g)||[];
 assert.equal(paidControl.length,1);
 assert.doesNotMatch(paidControl[0],/onClick|<form|fetch\(|grantFree|self_grant/);
 const freeFallback=preview.match(/\{!wallet\.topupsEnabled&&<button\b[^>]*onClick=\{\(\)=>void grantFree\(\{id:"voice-30min-v1",amountTwd:99,creditSeconds:1800\}\)\}[^>]*>[\s\S]*?<\/button>\}/g)||[];
 assert.equal(freeFallback.length,1);
 assert.match(freeFallback[0],/type="button"/);
 assert.match(freeFallback[0],/disabled=\{grantBusy\}/);
 assert.doesNotMatch(freeFallback[0],/href=|checkoutHref|<form|fetch\(/);
 assert.doesNotMatch(preview.replace(freeFallback[0],""),/onClick|<form|fetch\(/);
 const publicFree=publicPacks.match(/\{admin&&<button\b[^>]*onClick=\{\(\)=>void grantFree\(pack\)\}[^>]*>[\s\S]*?<\/button>\}/g)||[];
 assert.equal(publicFree.length,1);
 assert.match(publicFree[0],/type="button"/);
 assert.match(publicFree[0],/disabled=\{grantBusy\}/);
 assert.doesNotMatch(publicFree[0],/href=|checkoutHref|<form|fetch\(|commerce_buy_click/);
 const publicPayment=publicPacks.match(/<form\b[^>]*method="post" action="\/api\/voice\/public-checkout"[\s\S]*?<\/form>/g)||[];
 assert.equal(publicPayment.length,1);
 assert.doesNotMatch(publicPayment[0],/grantFree|self_grant|fetch\(|newebpay\.com/);
 const grant=page.slice(page.indexOf("const grantFree=async"),page.indexOf("const checkoutHref="));
 assert.match(grant,/if\(!admin\|\|grantLock\.current\)return/);
 assert.match(grant,/fetch\("\/api\/usage\/voice-credits",\{method:"POST",credentials:"same-origin"/);
 assert.match(grant,/body:JSON\.stringify\(\{action:"self_grant",\.\.\.grantAttempt\.current\}\)/);
 assert.equal((grant.match(/\bfetch\(/g)||[]).length,1);
 assert.doesNotMatch(grant,/checkout|newebpay|commerce_buy_click|trackUsageEvent|\.submit\(|location\./i);
 assert.equal(page.indexOf('href={checkoutHref}'),start+preview.indexOf('href={checkoutHref}'));
 const route=read("functions/api/voice/checkout.js");
 assert.match(route,/onRequestGet=ctx=>voiceAcceptancePage\(\{\.\.\.ctx,verifyAdmin:verifyAccess\}\)/);
 assert.match(route,/onRequestPost=ctx=>voiceAcceptancePost\(\{\.\.\.ctx,verifyAdmin:verifyAccess\}\)/);
 assert.match(read("functions/api/voice/newebpay-notify.js"),/voiceAcceptanceNotify as onRequestPost/);
 assert.match(read("functions/api/voice/newebpay-return.js"),/voiceAcceptanceReturn as onRequestPost/);
 assert.match(read("server/koolo-newebpay-orders.mjs"),/id:"voice-5min-admin-test-v1"[^\n]*amountTwd:10,creditSeconds:300/);
 assert.match(read("server/koolo-voice-credits.mjs"),/const topupsEnabled=publicVoiceTopupsEnabled\(context\.env\)/);
});

test("wallet selects 30 actual transactions before limiting and keeps ledger unchanged",async()=>{
 const sqlite=new DatabaseSync(":memory:");
 try{
  sqlite.exec("CREATE TABLE koolo_voice_credit_ledger(id TEXT,user_id TEXT,event_type TEXT,delta_available_seconds INTEGER,delta_reserved_seconds INTEGER,created_at INTEGER,source_type TEXT DEFAULT 'system',source_id TEXT DEFAULT 'fixture')");
  const add=sqlite.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,created_at) VALUES (?,?,?,?,?,?)");
  add.run("topup","user-1","topup",3600,0,1);
  add.run("refund","user-1","refund",-60,0,2);
  add.run("adjust","user-1","adjustment",10,0,3);
  for(let i=0;i<40;i++){
   add.run("reserve-"+i,"user-1","reserve",-180,180,10+i*3);
   add.run("consume-"+i,"user-1","consume",0,-6,11+i*3);
   add.run("release-"+i,"user-1","release",174,-174,12+i*3);
  }
  add.run("other","user-2","consume",0,-999,1000);
  const fixture=db();
  const context={request:request(),env:{CREW_AUTH_DB:{prepare(query){
   if(!query.includes("FROM koolo_voice_credit_ledger"))return fixture.prepare(query);
   return {bind(...args){return {async all(){return {results:sqlite.prepare(query).all(...args)}}}}};
  }}}};
  const result=await voiceCreditStatus(context);
  assert.equal(result.status,200);
  const payload=await result.json();
  assert.equal(payload.history.length,30);
  assert.equal(payload.history[0].id,"consume-39");
  assert.equal(payload.history.at(-1).id,"consume-10");
  assert.ok(payload.history.every(row=>row.type==="consume"&&row.deltaReservedSeconds===-6));
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM koolo_voice_credit_ledger").get().n,124);
 }finally{sqlite.close()}
});
test("history displays settled debit once, hides reservations and releases even with older API, and preserves real adjustments",()=>{
 const row=(id,type,a,b,createdAt=1770000000)=>({id,type,deltaAvailableSeconds:a,deltaReservedSeconds:b,createdAt});
 const history=[row("release","release",174,-174),row("use","consume",0,-6),row("reserve","reserve",-180,180),row("refund","refund",-60,0),row("adjust","adjustment",10,0),row("topup","topup",3600,0,1769800000)];
 assert.deepEqual(visibleVoiceHistory(history).map(x=>[x.id,x.deltaSeconds]),[["use",-6],["refund",-60],["adjust",10],["topup",3600]]);
 assert.deepEqual(groupVoiceHistory(history,"zh-TW").map(g=>g.rows.length),[3,1]);
 assert.equal(visibleVoiceHistory([row("reserve","reserve",-180,180),row("release","release",180,-180)]).length,0);
 assert.equal(formatPaidVoiceTime(0,"en"),"0 sec");
 assert.equal(formatPaidVoiceTime(6,"en"),"6 sec");
 assert.equal(formatPaidVoiceTime(5400,"en"),"1 hr 30 min");
 assert.match(formatPaidVoiceTime(3606,"zh-TW"),/1.*小時.*6.*秒/);
});

test("wallet exposes server-calculated expiring balance without exposing order identifiers",async()=>{
 const at=Math.floor(Date.now()/1000)+86400;
 const result=await voiceCreditStatus(ctx({walletRow:{...wallet,expiring_batches:JSON.stringify([{expiresAt:at,availableSeconds:1800}])}}));
 assert.equal(result.status,200);assert.deepEqual((await result.json()).expiringBatches,[{expiresAt:at,availableSeconds:1800}]);
});
