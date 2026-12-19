import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readdirSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {linkStart,linkConfirm,linkInfo,callbackHandler,start,sessionInfo,appExchange,logout} from "../server/crew-auth.mjs";
import {onRequestPost as pwaStart} from "../functions/api/auth/line/pwa.js";
import {onRequestPost as pwaFinish} from "../functions/api/auth/line/pwa-finish.js";
import {onRequestPost as lineAppExchange} from "../functions/api/auth/line/callback.js";
import {adminVoiceCredits,setAdminFreeVoice} from "../server/koolo-admin-voice-credits.mjs";
import {freeVoiceBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice} from "../server/free-voice-meter.mjs";
const dir=new URL("../migrations/crew-auth/",import.meta.url);
const load=n=>readFileSync(new URL(n,dir),"utf8");
const hash=s=>createHash("sha256").update(s).digest("hex");
const host="https://koolo.app",raw="a".repeat(43),cookie="__Host-crew_session="+raw,now=()=>Math.floor(Date.now()/1000);
function setup({includeLine=true}={}){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON");
 for(const n of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort()){
  if(!includeLine&&n==="0105_line_sign_in.sql")continue;
  sql.exec("BEGIN");try{sql.exec(load(n));if(n==="0092_unify_billing_orders.sql")sql.exec(load("0007_fortune_report_immutable_trigger.sql"));sql.exec("COMMIT")}catch(e){sql.exec("ROLLBACK");throw e}
 }
 sql.exec("INSERT INTO crew_auth_users VALUES ('keep','Keep',1),('other','Other',1); INSERT INTO crew_auth_identities VALUES ('google','g','keep',1),('github','7','other',1)");
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?,?)").run(hash(raw),"keep",now(),now()+3600);
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?,?)").run(hash("b".repeat(43)),"other",now(),now()+3600);
 const db={prepare(query){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return this.execute()},execute(){return /^SELECT\b|\bRETURNING\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const result=statements.map(s=>s.execute());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 const env={CREW_AUTH_DB:db,CREW_AUTH_GOOGLE_CLIENT_ID:"g",CREW_AUTH_GOOGLE_CLIENT_SECRET:"gs",CREW_AUTH_GITHUB_CLIENT_ID:"h",CREW_AUTH_GITHUB_CLIENT_SECRET:"hs",KOOLO_ADMIN_EMAILS:"admin@example.com"};
 const request=(path,headers={},body)=>new Request(host+path,{method:body?"POST":"GET",headers:{Cookie:cookie,...headers,...(body?{Origin:host}: {})},body:body?new URLSearchParams(body):undefined});
 const ctx=(path,headers,body)=>({request:request(path,headers,body),env});
 function pending(target="other",id="7",challenge="c".repeat(43)){
  sql.prepare("INSERT INTO koolo_account_link_requests(id,source_user_id,source_session_hash,provider,target_provider_id,target_user_id,target_name,created_at,expires_at,status) VALUES(?,?,?,?,?,?,?,?,?,'verified')").run(hash(challenge),"keep",hash(raw),"github",id,target,"Other",now(),now()+600);
  return cookie+"; __Host-crew_link="+challenge;
 }
 return {sql,db,env,ctx,pending};
}
test("verified merge preserves paid book, wallet and events, consumes combined quota and revokes old sessions",async()=>{
 const f=setup();try{
  f.sql.exec("INSERT INTO koolo_voice_wallets VALUES ('keep',80,0,1,1),('other',220,0,2,1); INSERT INTO koolo_voice_credit_ledger VALUES ('credit','other','topup',220,0,'billing_order','pack',1); INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,provider,status,created_at,updated_at,paid_at) VALUES ('book','other','fortune_report','bazi-deep-v1',79,'newebpay','paid',1,1,1); INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,content_json,created_at,updated_at) VALUES ('report','book','other','bazi','Book','ready','{}',1,1); INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_used_seconds) VALUES ('metered:member:keep','2026-12-09',0,180),('metered:member:other','2026-12-09',0,170)");
  f.sql.exec("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,provider,status,created_at,updated_at,paid_at) VALUES ('expiring','other','voice_pack','voice-30min-v2',100,99,'newebpay','paid',1,1,1); INSERT INTO koolo_voice_credit_batches VALUES ('expiring',100,0,9999999999)");
  const c=f.pending();
  const response=await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"confirm"}));
  assert.match(response.headers.get("Location"),/link=done/);
  assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='keep'").get().available_seconds,300);
  assert.equal(f.sql.prepare("SELECT o.user_id FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id WHERE b.order_id='expiring'").get().user_id,"keep");
  assert.equal(f.sql.prepare("SELECT user_id FROM koolo_voice_credit_ledger WHERE id='credit'").get().user_id,"keep");
  assert.deepEqual({...f.sql.prepare("SELECT user_id,content_json FROM koolo_fortune_reports WHERE id='report'").get()},{user_id:"keep",content_json:"{}"});
  assert.equal(f.sql.prepare("SELECT user_id FROM koolo_billing_orders WHERE id='book'").get().user_id,"keep");
  assert.equal(f.sql.prepare("SELECT free_used_seconds+free_admin_offset_seconds AS used FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:keep'").get().used,300);
  assert.equal((await freeVoiceBalance({db:f.db,identity:"member:keep",timestamp:Date.parse("2026-12-09T02:00:00Z")})).availableSeconds,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_identities WHERE user_id='keep'").get().n,2);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_sessions WHERE user_id='other'").get().n,0);
  assert.equal(f.sql.prepare("SELECT provider FROM crew_auth_session_providers WHERE token_hash=?").get(hash(raw)).provider,"google");
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
  assert.throws(()=>f.sql.exec("UPDATE koolo_fortune_reports SET content_json='[]' WHERE id='report'"),/ready_report_immutable/);
  assert.match((await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"confirm"}))).headers.get("Location"),/link=expired/);
  assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='keep'").get().available_seconds,300);
 }finally{f.sql.close()}
});
test("busy or wrong session leaves both accounts and paid projection unchanged",async()=>{
 const f=setup();try{
  f.sql.exec("INSERT INTO koolo_voice_wallets VALUES ('other',220,1,2,1)");
  const c=f.pending();
  const wrong=await linkConfirm(f.ctx("/api/auth/link",{Cookie:"__Host-crew_session="+"b".repeat(43)+"; __Host-crew_link="+"c".repeat(43)},{action:"confirm"}));
  assert.match(wrong.headers.get("Location"),/link=expired/);
  const blocked=await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"confirm"}));
  assert.match(blocked.headers.get("Location"),/link=busy/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,2);
  assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='other'").get().available_seconds,220);
  assert.equal(f.sql.prepare("SELECT status FROM koolo_account_link_requests").get().status,"verified");
  assert.equal((await linkConfirm({request:new Request(host+"/api/auth/link",{method:"POST",headers:{Origin:"https://evil.example",Cookie:c},body:new URLSearchParams({action:"confirm"})}),env:f.env})).status,403);
 }finally{f.sql.close()}
});
test("explicit OAuth link is bound to original session, requires confirmation and adds new identity without new user",async()=>{
 const f=setup(),original=globalThis.fetch;try{
  const begin=await linkStart(f.ctx("/api/auth/link/start",{}, {provider:"github"}));
  assert.equal(begin.status,302);
  const state=new URL(begin.headers.get("Location")).searchParams.get("state");
  const flow=begin.headers.get("Set-Cookie").split(";")[0];
  globalThis.fetch=async url=>String(url).includes("access_token")?Response.json({access_token:"private"}):Response.json({id:8,name:"New GitHub"});
  const result=await callbackHandler(f.ctx("/api/auth/github/callback?state="+state+"&code=abc",{Cookie:cookie+"; "+flow}),"github");
  assert.match(result.headers.get("Location"),/link=review/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_identities WHERE user_id='keep'").get().n,1);
  const reviewCookie=result.headers.getSetCookie().find(x=>x.startsWith("__Host-crew_link=")).split(";")[0];
  const c=cookie+"; "+reviewCookie;
  assert.deepEqual((await (await linkInfo(f.ctx("/api/auth/link",{Cookie:c}))).json()).pending,{provider:"github",name:"New GitHub",merge:false});
  const done=await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"confirm"}));
  assert.match(done.headers.get("Location"),/link=done/);
  assert.equal(f.sql.prepare("SELECT user_id FROM crew_auth_identities WHERE provider_id='8'").get().user_id,"keep");
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,2);
  const login=await start(f.ctx("/api/auth/github/start"),"github");
  const s=new URL(login.headers.get("Location")).searchParams.get("state");
  const cb=await callbackHandler(f.ctx("/api/auth/github/callback?state="+s+"&code=abc",{Cookie:login.headers.get("Set-Cookie").split(";")[0]}),"github");
  const sessionCookie=cb.headers.getSetCookie().find(x=>x.startsWith("__Host-crew_session=")).split(";")[0];
  const user=(await (await sessionInfo(f.ctx("/api/auth/session",{Cookie:sessionCookie}))).json()).user;
  assert.equal(user.id,"keep");assert.equal(user.provider,"github");
  f.sql.exec("INSERT INTO crew_auth_verified_emails VALUES ('google','g','admin@example.com',1)");
  assert.equal((await adminVoiceCredits(f.ctx("/api/usage/voice-credits?q=keep",{Cookie:sessionCookie}))).status,403);
  assert.equal((await adminVoiceCredits(f.ctx("/api/usage/voice-credits?q=keep"))).status,200);
 }finally{globalThis.fetch=original;f.sql.close()}
});
test("cancelled and expired challenges cannot merge even with valid session",async()=>{
 const f=setup();try{
  const c=f.pending();
  assert.match((await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"cancel"}))).headers.get("Location"),/link=cancelled/);
  assert.match((await linkConfirm(f.ctx("/api/auth/link",{Cookie:c},{action:"confirm"}))).headers.get("Location"),/link=expired/);
  const expired=f.pending("other","7","d".repeat(43));
  f.sql.prepare("UPDATE koolo_account_link_requests SET expires_at=? WHERE id=?").run(now()-1,hash("d".repeat(43)));
  assert.match((await linkConfirm(f.ctx("/api/auth/link",{Cookie:expired},{action:"confirm"}))).headers.get("Location"),/link=expired/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,2);
 }finally{f.sql.close()}
});


for(const {name,status,age,reserved=0,freeReserved=0,result} of [
 {name:"cancelled book",status:"canceled",age:100,result:"done"},
 {name:"expired pending book",status:"pending",age:901,result:"done"},
 {name:"paid generating book",status:"paid",age:100,result:"busy"},
 {name:"recent pending book",status:"pending",age:100,result:"busy"},
 {name:"paid voice reservation",status:"canceled",age:100,reserved:1,result:"busy"},
 {name:"free voice reservation",status:"canceled",age:100,freeReserved:1,result:"busy"}
])test("account merge: "+name,async()=>{
 const f=setup();try{
  const created=now()-age;
  f.sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,provider,status,created_at,updated_at,paid_at) VALUES ('book','other','fortune_report','bazi-deep-v1',79,'newebpay',?,?,?,?)").run(status,created,created,status==="paid"?created:null);
  f.sql.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,created_at,updated_at) VALUES ('report','book','other','bazi','Book','generating',?,?)").run(created,created);
  f.sql.exec("INSERT INTO koolo_voice_wallets VALUES ('keep',80,0,1,1)");
  f.sql.prepare("INSERT INTO koolo_voice_wallets VALUES ('other',220,?,2,1)").run(reserved);
  if(freeReserved)f.sql.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_reserved_seconds) VALUES ('metered:member:other','2026-12-09',0,?)").run(freeReserved);
  const response=await linkConfirm(f.ctx("/api/auth/link",{Cookie:f.pending()},{action:"confirm"}));
  assert.match(response.headers.get("Location"),new RegExp("link="+result+"$"));
  const merged=result==="done",owner=merged?"keep":"other";
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,merged?1:2);
  assert.deepEqual({...f.sql.prepare("SELECT user_id,status FROM koolo_billing_orders WHERE id='book'").get()},{user_id:owner,status});
  assert.deepEqual({...f.sql.prepare("SELECT user_id,status FROM koolo_fortune_reports WHERE id='report'").get()},{user_id:owner,status:"generating"});
  assert.deepEqual(f.sql.prepare("SELECT user_id,available_seconds,reserved_seconds FROM koolo_voice_wallets ORDER BY user_id").all().map(row=>({...row})),merged?[{user_id:"keep",available_seconds:300,reserved_seconds:0}]:[{user_id:"keep",available_seconds:80,reserved_seconds:0},{user_id:"other",available_seconds:220,reserved_seconds:reserved}]);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.sql.close()}
});

for(const {name,otherGrant=3000,keepGrant,zeroRow,used=0,expected,offset} of [
 {name:"absorbed grant with survivor zero row",zeroRow:"keep",expected:3000,offset:-2700},
 {name:"absorbed grant without survivor row",expected:3000,offset:-2700},
 {name:"two grants capped at 3000",keepGrant:2000,expected:3000,offset:-2700},
 {name:"grant after 100 seconds used",zeroRow:"keep",used:100,expected:2900,offset:-2700},
 {name:"survivor grant with absorbed zero row",otherGrant:0,keepGrant:3000,zeroRow:"other",expected:3000,offset:-2700},
 {name:"survivor grant without absorbed row",otherGrant:0,keepGrant:3000,expected:3000,offset:-2700}
])test("account merge free allowance: "+name,async()=>{
 const f=setup();try{
  const timestamp=Date.parse("2026-12-09T02:00:00Z"),day="2026-12-09";
  const balance=userId=>freeVoiceBalance({db:f.db,identity:"member:"+userId,timestamp});
  for(const [userId,remainingSeconds] of [["other",otherGrant],["keep",keepGrant]]){
   if(!remainingSeconds)continue;
   const grant=await setAdminFreeVoice({db:f.db,actorUserId:"admin",input:{action:"set_free_voice",userId,operationId:crypto.randomUUID(),remainingSeconds,day},timestamp});
   assert.equal(grant.status,"adjusted");
   assert.equal((await balance(userId)).availableSeconds,remainingSeconds);
  }
  if(zeroRow)f.sql.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used) VALUES (?,?,0)").run("metered:member:"+zeroRow,day);
  if(used){
   const identity="member:other",r=await reserveFreeVoice({db:f.db,identity,timestamp});
   assert.equal(r.status,"reserved");
   assert.equal((await activateFreeVoice({db:f.db,identity,id:r.session.id,timestamp:timestamp+1000})).status,"active");
   assert.equal((await settleFreeVoice({db:f.db,identity,id:r.session.id,reason:"closed",timestamp:timestamp+1000+used*1000})).status,"settled");
  }
  const other=await balance("other"),keep=await balance("keep");
  assert.equal(other.status,"ready");assert.equal(keep.status,"ready");
  assert.equal(other.availableSeconds,(otherGrant||600)-used);
  assert.equal(keep.availableSeconds,keepGrant||600);
  const response=await linkConfirm(f.ctx("/api/auth/link",{Cookie:f.pending()},{action:"confirm"}));
  assert.match(response.headers.get("Location"),/link=done/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,1);
  assert.deepEqual({...f.sql.prepare("SELECT free_used_seconds,free_admin_offset_seconds FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:keep' AND day=?").get(day)},{free_used_seconds:used,free_admin_offset_seconds:offset});
  const merged=await balance("keep");
  assert.equal(merged.status,"ready");
  assert.equal(merged.availableSeconds,expected);
  // Merge cap applies to stored overrides, not to the new implicit daily balance on the other account.
  const oldBaseline=300;
  assert.equal(merged.availableSeconds,Math.min(3000,Math.max(0,(otherGrant?other.availableSeconds:oldBaseline)+(keepGrant?keep.availableSeconds:oldBaseline)-oldBaseline)));
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:other'").get().n,0);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.sql.close()}
});

test("native OAuth starts in the browser and rotates a short-lived grant exactly once without changing browser login",async()=>{
 const f=setup(),original=globalThis.fetch;
 const verifier=Buffer.alloc(32,41).toString("base64url"),challenge=createHash("sha256").update(verifier).digest("base64url");
 const wrongVerifier=Buffer.alloc(32,42).toString("base64url");
 let lineExpectedNonce;
 const request=(provider,code,v=verifier,client="com.crewpocket.teacher",headers={})=>({env:f.env,request:new Request(host+"/api/auth/"+provider+"/callback",{method:"POST",headers:{"X-Koolo-App-Exchange":"1",...headers},body:new URLSearchParams({app_client:client,code,verifier:v})})});
 async function begin(provider,client="com.crewpocket.teacher"){
  const startResponse=await start(f.ctx("/api/auth/"+provider+"/start?"+new URLSearchParams({app_client:client,app_challenge:challenge})),provider);
  assert.equal(startResponse.status,302);
  const authorize=new URL(startResponse.headers.get("Location"));
  assert.equal(authorize.searchParams.get("code_challenge_method"),"S256");
  assert.notEqual(authorize.searchParams.get("code_challenge"),challenge);
  const flow=startResponse.headers.get("Set-Cookie").split(";")[0];
  return {state:authorize.searchParams.get("state"),nonce:authorize.searchParams.get("nonce"),flow};
 }
 async function complete(provider,client="com.crewpocket.teacher"){
  const {state,nonce,flow}=await begin(provider,client);
  if(provider==="line")lineExpectedNonce=nonce;
  const result=await callbackHandler(f.ctx("/api/auth/"+provider+"/callback?state="+state+"&code=provider-code",{Cookie:cookie+"; "+flow}),provider);
  assert.equal(result.status,200);
  assert.equal(result.headers.get("Cache-Control"),"no-store");
  assert.equal(result.headers.get("Referrer-Policy"),"no-referrer");
  assert.match(result.headers.get("Content-Security-Policy"),/default-src 'none'/);
  assert.ok(!result.headers.getSetCookie().some(c=>c.startsWith("__Host-crew_session=")));
  const html=await result.text();
  assert.doesNotMatch(html,/private-provider-token|provider-code|__Host-crew_session/);
  const href=html.match(/href="(com\.crewpocket\.teacher(?:\.dev)?:\/\/callback\?[^"]+)"/)?.[1];
  assert.ok(href,"app return link");
  const url=new URL(href.replaceAll("&amp;","&"));
  assert.equal(url.protocol,client+":");
  assert.equal(url.searchParams.get("challenge"),challenge);
  assert.equal(url.searchParams.get("provider"),provider);
  const code=url.searchParams.get("code");
  assert.match(code,/^[A-Za-z0-9_-]{43}$/);
  return code;
 }
 try{
  Object.assign(f.env,{CREW_AUTH_LINE_ENABLED:"1",CREW_AUTH_LINE_CLIENT_ID:"1234567890",CREW_AUTH_LINE_CLIENT_SECRET:"fixture-line-client-secret"});
  f.sql.exec("INSERT INTO crew_auth_identities VALUES ('line','U0123456789abcdef0123456789abcdef','keep',1)");
  globalThis.fetch=async (url,request)=>{
   if(url==="https://api.line.me/oauth2/v2.1/token"){
    assert.equal(request.body.get("redirect_uri"),host+"/api/auth/line/callback");
    assert.equal(request.redirect,"manual");
    return Response.json({id_token:"line-private-provider-token"});
   }
   if(url==="https://api.line.me/oauth2/v2.1/verify"){
    assert.ok(lineExpectedNonce);
    assert.equal(request.body.get("nonce"),lineExpectedNonce);
    return Response.json({iss:"https://access.line.me",aud:"1234567890",nonce:lineExpectedNonce,sub:"U0123456789abcdef0123456789abcdef",exp:now()+60,name:"LINE student"});
   }
   return String(url).includes("token")?Response.json({access_token:"private-provider-token"}):String(url).includes("googleapis")?Response.json({sub:"g",name:"Keep"}):Response.json({id:7,name:"Other"});
  };
  for(const [provider,client,uid] of [["google","com.crewpocket.teacher","keep"],["github","com.crewpocket.teacher.dev","other"],["line","com.crewpocket.teacher","keep"],["line","com.crewpocket.teacher.dev","keep"]]){
   const code=await complete(provider,client);
   const temp=f.sql.prepare("SELECT token_hash,expires_at FROM crew_auth_sessions WHERE expires_at<=?").all(now()+120);
   assert.equal(temp.length,1);
   assert.notEqual(temp[0].token_hash,hash(code),"grant itself is never a usable session token");
   assert.equal((await appExchange(request(provider,code,wrongVerifier,client),provider)).status,401);
   assert.equal((await appExchange(request(provider,code,verifier,client,{"X-Koolo-App-Exchange":""}),provider)).status,403);
   assert.equal((await appExchange(request(provider,code,verifier,client,{Origin:"https://evil.example"}),provider)).status,403);
   assert.equal((await appExchange(request(provider,code,verifier,client,{Origin:host}),provider)).status,403);
   assert.equal((await appExchange(request(provider,code,verifier,client==="com.crewpocket.teacher"?"com.crewpocket.teacher.dev":"com.crewpocket.teacher"),provider)).status,401);
   assert.equal((await appExchange(request(provider==="google"?"github":"google",code,verifier,client),provider==="google"?"github":"google")).status,401);
   const redeem=()=>provider==="line"?lineAppExchange(request(provider,code,verifier,client)):appExchange(request(provider,code,verifier,client),provider);
   const responses=await Promise.all([redeem(),redeem()]);
   assert.deepEqual(responses.map(r=>r.status).sort(),[200,401]);
   const sessionCookie=responses.find(r=>r.ok).headers.get("Set-Cookie");
   assert.match(sessionCookie,/^__Host-crew_session=[A-Za-z0-9_-]{43}; Max-Age=2592000; Path=\/; Secure; HttpOnly; SameSite=Lax$/);
   const token=sessionCookie.split(";")[0].split("=")[1];
   const marker=f.sql.prepare("SELECT provider FROM crew_auth_session_providers WHERE token_hash=?").get(hash(token));
   assert.equal(marker.provider,provider);
   assert.equal(f.sql.prepare("SELECT user_id FROM crew_auth_sessions WHERE token_hash=?").get(hash(token)).user_id,uid);
   assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_sessions WHERE token_hash=?").get(temp[0].token_hash).n,0);
   const browser=await sessionInfo(f.ctx("/api/auth/session"));
   assert.equal((await browser.json()).user.id,"keep");
   const app=await sessionInfo(f.ctx("/api/auth/session",{Cookie:sessionCookie.split(";")[0]}));
   const member=(await app.json()).user;
   assert.equal(member.id,uid);
   assert.equal(member.provider,provider);
   if(provider==="line")assert.equal((await adminVoiceCredits(f.ctx("/api/usage/voice-credits?q=keep",{Cookie:sessionCookie.split(";")[0]}))).status,403);
   assert.equal((await logout(f.ctx("/api/auth/logout",{Cookie:sessionCookie.split(";")[0]},{action:"logout"}))).status,200);
   assert.equal((await appExchange(request(provider,code,verifier,client),provider)).status,401,"logout must not resurrect a consumed grant");
  }
  const expired=await complete("google");
  f.sql.prepare("UPDATE crew_auth_sessions SET expires_at=? WHERE expires_at<=?").run(now()-1,now()+120);
  assert.equal((await appExchange(request("google",expired),"google")).status,401);
  const {state,flow}=await begin("google");
  const cancelled=await callbackHandler(f.ctx("/api/auth/google/callback?state="+state+"&error=access_denied",{Cookie:flow}),"google");
  assert.match(await cancelled.text(),/status=cancelled/);
  assert.ok(!cancelled.headers.getSetCookie().some(c=>c.startsWith("__Host-crew_session=")));
  const invalid=await callbackHandler(f.ctx("/api/auth/google/callback?state=wrong&code=invalid",{Cookie:flow}),"google");
  assert.equal(invalid.status,302);
  assert.match(invalid.headers.get("Location"),/auth_error=failed/);
  assert.equal((await start(f.ctx("/api/auth/google/start?app_client=evil&app_challenge="+challenge),"google")).status,400);
  assert.equal((await start({env:f.env,request:new Request("https://fortune.koolo.app/api/auth/google/start?app_client=com.crewpocket.teacher&app_challenge="+challenge)},"google")).status,400);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{globalThis.fetch=original;f.sql.close()}
});

test("LINE schema upgrade on nonempty auth data preserves identities, verified email, session markers and requests",()=>{
 const f=setup({includeLine:false});try{
  f.sql.exec("INSERT INTO crew_auth_verified_emails VALUES ('google','g','admin@example.com',9)");
  f.sql.prepare("INSERT INTO crew_auth_session_providers VALUES (?,?)").run(hash(raw),"google");
  f.pending();
  const tables=["crew_auth_users","crew_auth_identities","crew_auth_verified_emails","crew_auth_session_providers","crew_auth_sessions","koolo_account_link_requests"];
  const rows=()=>tables.map(table=>f.sql.prepare("SELECT * FROM "+table+" ORDER BY 1,2").all());
  const before=rows();
  f.sql.exec("BEGIN;"+load("0105_line_sign_in.sql")+"COMMIT;");
  assert.deepEqual(rows(),before);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
  f.sql.exec("INSERT INTO crew_auth_identities VALUES ('line','U0123456789abcdef0123456789abcdef','keep',1)");
  assert.throws(()=>f.sql.exec("INSERT INTO crew_auth_verified_emails VALUES ('line','U0123456789abcdef0123456789abcdef','admin@example.com',1)"),/CHECK constraint/);
 }finally{f.sql.close()}
});

test("LINE web OAuth validates nonce, links explicitly, and cannot inherit Google admin privileges",async()=>{
 const f=setup(),original=globalThis.fetch;
 try{
  const callback="/api/auth/line/callback";
  const begin=await start(f.ctx("/api/auth/line/start"),"line");
  assert.match(begin.headers.get("Location"),/auth_error=unavailable/);
  Object.assign(f.env,{CREW_AUTH_LINE_ENABLED:"1",CREW_AUTH_LINE_CLIENT_ID:"1234567890",CREW_AUTH_LINE_CLIENT_SECRET:"fixture-line-client-secret"});
  assert.equal((await start(f.ctx("/api/auth/line/start?app_client=unrecognized&app_challenge="+"a".repeat(43)),"line")).status,400);
  const fortune="https://fortune.koolo.app",legacy="https://www.3sssi.com";
  for(const route of ["start","callback"]){
   const context={request:new Request(legacy+"/api/auth/line/"+route),env:f.env};
   assert.equal((await (route==="start"?start:callbackHandler)(context,"line")).status,404);
  }
  const pwaStart=await start(f.ctx("/api/auth/line/start?pwa=1"),"line");
  const plainStart=await start(f.ctx("/api/auth/line/start"),"line");
  const pwaParams=new URL(pwaStart.headers.get("Location")).searchParams;
  assert.equal(pwaParams.get("disable_auto_login"),"true");
  assert.equal(pwaParams.get("redirect_uri"),"https://koolo.app/api/auth/line/callback");
  assert.equal(pwaParams.get("code_challenge_method"),"S256");
  assert.ok(pwaParams.get("state")&&pwaParams.get("nonce"));
  assert.ok(!new URL(plainStart.headers.get("Location")).searchParams.has("disable_auto_login"));
  const fortuneStart=await start({request:new Request(fortune+"/api/auth/line/start"),env:f.env},"line");
  assert.equal(new URL(fortuneStart.headers.get("Location")).searchParams.get("redirect_uri"),fortune+callback);
  f.sql.exec("INSERT INTO crew_auth_identities VALUES ('github','9','keep',1); INSERT INTO crew_auth_verified_emails VALUES ('google','g','admin@example.com',1)");
  f.sql.prepare("INSERT INTO crew_auth_session_providers VALUES (?,?)").run(hash(raw),"google");
  const subject="U0123456789abcdef0123456789abcdef";
  const opts=new URL((await linkStart(f.ctx("/api/auth/link/start",{}, {provider:"line"}))).headers.get("Location"));
  assert.equal(opts.origin,"https://access.line.me");
  assert.equal(opts.searchParams.get("scope"),"openid profile");
  assert.equal(opts.searchParams.get("redirect_uri"),host+callback);
  assert.equal(opts.searchParams.get("code_challenge_method"),"S256");
  let expectedNonce="",expectedOrigin=host,wrongNonce=false;
  globalThis.fetch=async(url,request)=>{
   const u=String(url);
   assert.equal(request.method,"POST"); assert.equal(request.redirect,"manual");
   if(u.endsWith("/token")){
    assert.equal(request.body.get("grant_type"),"authorization_code");
    assert.match(request.body.get("code_verifier"),/^[\w-]{43}$/);
    assert.equal(request.body.get("redirect_uri"),expectedOrigin+callback);
    return Response.json({id_token:"fixture-line-id-token"});
   }
   assert.equal(u,"https://api.line.me/oauth2/v2.1/verify");
   assert.equal(request.body.get("client_id"),"1234567890");
   assert.equal(request.body.get("nonce"),expectedNonce);
   return Response.json({iss:"https://access.line.me",aud:"1234567890",nonce:wrongNonce?"wrong":expectedNonce,sub:subject,exp:now()+60,name:"LINE student",email:"admin@example.com"});
  };
  const flow=async(link=false)=>{
   const res=link?await linkStart(f.ctx("/api/auth/link/start",{}, {provider:"line"})):await start(f.ctx("/api/auth/line/start"),"line");
   const u=new URL(res.headers.get("Location"));expectedNonce=u.searchParams.get("nonce");
   const oauth=res.headers.getSetCookie().find(c=>c.startsWith("__Host-crew_oauth=")).split(";")[0];
   return callbackHandler(f.ctx(callback+"?state="+u.searchParams.get("state")+"&code=sample",{Cookie:cookie+"; "+oauth}),"line");
  };
  wrongNonce=true;
  assert.match((await flow()).headers.get("Location"),/auth_error=failed/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_identities WHERE provider='line'").get().n,0);
  wrongNonce=false;
  const review=await flow(true);
  assert.match(review.headers.get("Location"),/link=review/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_identities WHERE provider='line'").get().n,0);
  const challenge=review.headers.getSetCookie().find(c=>c.startsWith("__Host-crew_link=")).split(";")[0];
  const done=await linkConfirm(f.ctx("/api/auth/link",{Cookie:cookie+"; "+challenge},{action:"confirm"}));
  assert.match(done.headers.get("Location"),/link=done/);
  assert.equal(f.sql.prepare("SELECT user_id FROM crew_auth_identities WHERE provider='line'").get().user_id,"keep");
  const login=await flow();
  const sessionCookie=login.headers.getSetCookie().find(c=>c.startsWith("__Host-crew_session=")).split(";")[0];
  const me=await(await sessionInfo(f.ctx("/api/auth/session",{Cookie:sessionCookie}))).json();
  assert.equal(me.user.id,"keep");assert.equal(me.user.provider,"line");assert.equal(me.providers.line,true);
  const fortuneArgs=new URL(fortuneStart.headers.get("Location"));
  const fortuneCookie=fortuneStart.headers.getSetCookie()[0].split(";")[0];
  expectedNonce=fortuneArgs.searchParams.get("nonce");expectedOrigin=fortune;
  const fortuneLogin=await callbackHandler({request:new Request(fortune+callback+"?state="+fortuneArgs.searchParams.get("state")+"&code=sample",{headers:{Cookie:fortuneCookie}}),env:f.env},"line");
  assert.equal(fortuneLogin.headers.get("Location"),fortune+"/account");
  const fortuneSession=fortuneLogin.headers.getSetCookie().find(c=>c.startsWith("__Host-crew_session="));
  assert.doesNotMatch(fortuneSession,/Domain=/i);
  const fortuneMe=await(await sessionInfo({request:new Request(fortune+"/api/auth/session",{headers:{Cookie:fortuneSession.split(";")[0]}}),env:f.env})).json();
  assert.deepEqual(fortuneMe.user,me.user);
  assert.equal(fortuneMe.providers.line,true);
  assert.equal((await adminVoiceCredits(f.ctx("/api/usage/voice-credits?q=keep",{Cookie:sessionCookie}))).status,403);
  assert.equal((await adminVoiceCredits(f.ctx("/api/usage/voice-credits?q=keep"))).status,200);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_verified_emails").get().n,1);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{globalThis.fetch=original;f.sql.close()}
});

test("LINE PWA completes in the originating browser or via an explicit one-time code after a cookie-less return",async()=>{
 const f=setup(),original=globalThis.fetch;
 try{
  const callback="/api/auth/line/callback",subject="U0123456789abcdef0123456789abcdef";
  const secret="fixture-line-client-secret";
  Object.assign(f.env,{CREW_AUTH_LINE_ENABLED:"1",CREW_AUTH_LINE_CLIENT_ID:"1234567890",CREW_AUTH_LINE_CLIENT_SECRET:secret});
  let nonce="",challenge="",tokenCalls=0,wrongNonce=false;
  globalThis.fetch=async(url,{body})=>{
   if(String(url).endsWith("/token")){
    tokenCalls++;
    assert.equal(body.get("redirect_uri"),host+callback);
    assert.equal(createHash("sha256").update(body.get("code_verifier")).digest("base64url"),challenge);
    return Response.json({id_token:"fixture-pwa-id-token"});
   }
   assert.equal(String(url),"https://api.line.me/oauth2/v2.1/verify");
   assert.equal(body.get("nonce"),nonce);
   return Response.json({iss:"https://access.line.me",aud:"1234567890",nonce:wrongNonce?"wrong":nonce,sub:subject,exp:now()+60,name:"PWA learner"});
  };
  const begin=async()=>{
   const response=await pwaStart(f.ctx("/api/auth/line/pwa",{Cookie:""},{}));
   assert.equal(response.status,303);
   const opt=new URL(response.headers.get("Location")).searchParams;
   assert.equal(opt.get("disable_auto_login"),null);
   assert.equal(opt.get("code_challenge_method"),"S256");
   const proof=response.headers.getSetCookie()[0].split(";")[0];
   assert.match(response.headers.get("Set-Cookie"),/Secure; HttpOnly; SameSite=Lax/);
   assert.doesNotMatch(String(opt),new RegExp(proof.split("=")[1]));
   challenge=opt.get("code_challenge"); nonce=opt.get("nonce");
   return {proof,path:callback+"?"+new URLSearchParams({code:"fixture-provider-code",state:opt.get("state")})};
  };
  const counts=()=>f.sql.prepare("SELECT count(*) AS n FROM crew_auth_sessions").get().n;
  const finish=(proof,code)=>pwaFinish(f.ctx("/api/auth/line/pwa-finish",{Cookie:proof,"X-Koolo-PWA-Exchange":"1"},{code}));
  const split=async(attempt)=>{
   const r=await callbackHandler(f.ctx(attempt.path,{Cookie:""}),"line");
   assert.equal(r.headers.get("Location"),host+callback+"?handoff=1");
   assert.doesNotMatch(r.headers.get("Set-Cookie"),/__Host-crew_session=/);
   const delivery=r.headers.getSetCookie()[0].split(";")[0];
   const screen=await callbackHandler(f.ctx(callback+"?handoff=1",{Cookie:delivery}),"line");
   assert.equal(screen.headers.get("Cache-Control"),"no-store");
   const html=await screen.text();
   assert.match(html,/輸入 LINE 驗證碼/);
   assert.match(html,/Enter LINE verification code/);
   assert.match(html,/不要分享給別人/);
   assert.doesNotMatch(html,/fixture-provider-code|fixture-pwa-id-token/);
   return html.match(/<code>([A-Z2-9]{10})<\/code>/)[1];
  };
  const crossOrigin=new Request(host+"/api/auth/line/pwa",{method:"POST",headers:{Origin:"https://other.example"}});
  assert.equal((await pwaStart({request:crossOrigin,env:f.env})).status,403);
  const attempt=await begin(),base=counts();
  const returnCode=await split(attempt);
  assert.equal(counts(),base);
  assert.equal((await finish("",returnCode)).status,401);
  assert.equal((await finish("__Host-koolo_line_pwa="+"Z".repeat(43),returnCode)).status,401);
  assert.equal((await finish(attempt.proof,returnCode==="AAAAAAAAAA"?"BBBBBBBBBB":"AAAAAAAAAA")).status,401);
  const finishes=await Promise.all([finish(attempt.proof,returnCode),finish(attempt.proof,returnCode)]);
  assert.deepEqual(finishes.map(s=>s.status).sort(),[200,401]);
  const session=finishes.find(s=>s.ok).headers.getSetCookie().find(c=>c.startsWith("__Host-crew_session=")).split(";")[0];
  const auth=await (await sessionInfo(f.ctx("/api/auth/session",{Cookie:session}))).json();
  assert.equal(auth.user.provider,"line");assert.equal(auth.user.name,"PWA learner");
  assert.equal(counts(),base+1);
  const before=tokenCalls;
  assert.match((await callbackHandler(f.ctx(attempt.path,{Cookie:""}),"line")).headers.get("Location"),/auth_diag=L12/);
  assert.equal(tokenCalls,before);
  const same=await begin();
  const signed=await callbackHandler(f.ctx(same.path,{Cookie:same.proof}),"line");
  assert.equal(signed.headers.get("Location"),host+"/account");
  assert.match(signed.headers.get("Set-Cookie"),/__Host-crew_session=/);
  const expired=await begin(),expiredCode=await split(expired);
  f.sql.exec("UPDATE koolo_line_pwa_handoffs SET expires_at=0");
  assert.equal((await finish(expired.proof,expiredCode)).status,401);
  const locked=await begin(),lockedCode=await split(locked);
  for(let i=0;i<5;i++)assert.equal((await finish(locked.proof,lockedCode==="AAAAAAAAAA"?"BBBBBBBBBB":"AAAAAAAAAA")).status,401);
  assert.equal((await finish(locked.proof,lockedCode)).status,401);
  const invalid=await begin();wrongNonce=true;
  assert.match((await callbackHandler(f.ctx(invalid.path,{Cookie:""}),"line")).headers.get("Location"),/auth_diag=L30/);
  assert.equal(counts(),base+2);
 }finally{globalThis.fetch=original;f.sql.close()}
});
