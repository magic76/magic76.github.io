import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readdirSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {linkStart,linkConfirm,linkInfo,callbackHandler,start,sessionInfo} from "../server/crew-auth.mjs";
import {adminVoiceCredits,setAdminFreeVoice} from "../server/koolo-admin-voice-credits.mjs";
import {freeVoiceBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice} from "../server/free-voice-meter.mjs";
const dir=new URL("../migrations/crew-auth/",import.meta.url);
const load=n=>readFileSync(new URL(n,dir),"utf8");
const hash=s=>createHash("sha256").update(s).digest("hex");
const host="https://koolo.app",raw="a".repeat(43),cookie="__Host-crew_session="+raw,now=()=>Math.floor(Date.now()/1000);
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON");
 for(const n of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort()){
  sql.exec("BEGIN");try{sql.exec(load(n));if(n==="0092_unify_billing_orders.sql")sql.exec(load("0007_fortune_report_immutable_trigger.sql"));sql.exec("COMMIT")}catch(e){sql.exec("ROLLBACK");throw e}
 }
 sql.exec("INSERT INTO crew_auth_users VALUES ('keep','Keep',1),('other','Other',1); INSERT INTO crew_auth_identities VALUES ('google','g','keep',1),('github','7','other',1)");
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?,?)").run(hash(raw),"keep",now(),now()+3600);
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?,?)").run(hash("b".repeat(43)),"other",now(),now()+3600);
 const db={prepare(query){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return this.execute()},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const result=statements.map(s=>s.execute());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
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
  assert.equal(other.availableSeconds,(otherGrant||300)-used);
  assert.equal(keep.availableSeconds,keepGrant||300);
  const response=await linkConfirm(f.ctx("/api/auth/link",{Cookie:f.pending()},{action:"confirm"}));
  assert.match(response.headers.get("Location"),/link=done/);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_auth_users").get().n,1);
  assert.deepEqual({...f.sql.prepare("SELECT free_used_seconds,free_admin_offset_seconds FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:keep' AND day=?").get(day)},{free_used_seconds:used,free_admin_offset_seconds:offset});
  const merged=await balance("keep");
  assert.equal(merged.status,"ready");
  assert.equal(merged.availableSeconds,expected);
  assert.equal(merged.availableSeconds,Math.min(3000,Math.max(0,other.availableSeconds+keep.availableSeconds-300)));
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:other'").get().n,0);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{f.sql.close()}
});
