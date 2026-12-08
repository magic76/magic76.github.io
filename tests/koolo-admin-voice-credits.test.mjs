import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {adjustVoiceCredit,adminVoiceCredits,findVoiceMembers,setAdminFreeVoice} from "../server/koolo-admin-voice-credits.mjs";
import {freeVoiceBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice} from "../server/free-voice-meter.mjs";
function setup(){
 const sql=new DatabaseSync(":memory:");
 for(const name of ["0001.sql","0005_verified_admin_email.sql","0008_voice_credit_wallet.sql","0098_admin_voice_adjustments.sql","0002_guest_trials.sql","0012_free_daily_quotas.sql","0093_runtime_schema.sql","0097_free_voice_seconds.sql","0099_admin_free_voice_seconds.sql"])sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
 sql.exec("INSERT INTO crew_auth_users VALUES ('member','Member',1),('admin','Admin',1),('other','Other',1); INSERT INTO crew_auth_identities VALUES ('google','g1','member',1),('google','g2','admin',1); INSERT INTO crew_auth_verified_emails VALUES ('google','g1','member@example.com',1),('google','g2','admin@example.com',1)");
 const db={prepare(query){let args=[];return {bind(...values){args=values;return this},async first(){return sql.prepare(query).get(...args)},async all(){return {results:sql.prepare(query).all(...args)}},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const rows=statements.map(s=>s.execute());sql.exec("COMMIT");return rows}catch(e){sql.exec("ROLLBACK");throw e}}};
 const input=(over={})=>({userId:"member",operationId:crypto.randomUUID(),deltaSeconds:600,expectedVersion:0,reason:"support",...over});
 const adjust=i=>adjustVoiceCredit({db,actorUserId:"admin",input:i});
 const wallet=()=>sql.prepare("SELECT available_seconds AS available,reserved_seconds AS reserved,version FROM koolo_voice_wallets WHERE user_id='member'").get();
 const count=table=>sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n;
 return {sql,db,input,adjust,wallet,count};
}
test("exact lookup, first gift, duplicate retry, audit, no order, stale version, reserved seconds",async()=>{
 const f=setup();try{
  assert.equal((await findVoiceMembers(f.db,"MEMBER@example.com"))[0].userId,"member");
  assert.deepEqual(await findVoiceMembers(f.db,"member@"),[]);
  const i=f.input();assert.equal((await f.adjust(i)).status,"adjusted");assert.equal((await f.adjust(i)).status,"duplicate");
  assert.equal((await f.adjust({...i,reason:"different"})).status,"conflict");
  assert.equal(f.wallet().available,600);assert.equal(f.count("koolo_voice_credit_ledger"),1);assert.equal(f.count("koolo_voice_admin_adjustments"),1);assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal((await f.adjust(f.input())).status,"conflict");
  f.sql.exec("UPDATE koolo_voice_wallets SET available_seconds=300,reserved_seconds=300,version=2 WHERE user_id='member'");
  assert.equal((await f.adjust(f.input({deltaSeconds:-360,expectedVersion:2}))).status,"conflict");
  assert.equal((await f.adjust(f.input({deltaSeconds:-120,expectedVersion:2}))).status,"adjusted");
  assert.equal(f.wallet().available,180);assert.equal(f.wallet().reserved,300);assert.equal(f.wallet().version,3);
  const audit=f.sql.prepare("SELECT actor_user_id,reason,before_seconds,after_seconds FROM koolo_voice_admin_adjustments WHERE delta_seconds<0").get();
  assert.equal(audit.actor_user_id,"admin");assert.equal(audit.reason,"support");assert.equal(audit.before_seconds,300);assert.equal(audit.after_seconds,180);
 }finally{f.sql.close()}
});
test("invalid data, unknown account, atomic rollback",async()=>{
 const f=setup();try{
  for(const over of [{deltaSeconds:1},{deltaSeconds:0},{deltaSeconds:86460},{reason:" "},{expectedVersion:-1}])assert.equal((await f.adjust(f.input(over))).status,"invalid");
  assert.equal((await f.adjust(f.input({userId:"missing"}))).status,"conflict");
  f.sql.exec("CREATE TRIGGER fail_ledger BEFORE INSERT ON koolo_voice_credit_ledger BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.adjust(f.input())).status,"unavailable");
  assert.equal(f.count("koolo_voice_admin_adjustments"),0);assert.equal(f.count("koolo_voice_wallets"),0);
 }finally{f.sql.close()}
});
test("session admin only and same-origin JSON write",async()=>{
 const f=setup();try{
  const cookie="a".repeat(43),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(cookie))),x=>x.toString(16).padStart(2,"0")).join("");
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,1,?)").run(hash,"member",Math.floor(Date.now()/1000)+600);
  const ctx=(method="GET",origin="https://koolo.app",withCookie=true)=>({request:new Request("https://koolo.app/api/usage/voice-credits?q=member",{method,headers:{Origin:origin,"Content-Type":"application/json",...(withCookie?{Cookie:"__Host-crew_session="+cookie}:{})},...(method==="POST"?{body:JSON.stringify(f.input())}:{})}),env:{CREW_AUTH_DB:f.db,KOOLO_ADMIN_EMAILS:"admin@example.com"}});
  assert.equal((await adminVoiceCredits(ctx("GET","https://koolo.app",false))).status,401);
  assert.equal((await adminVoiceCredits(ctx())).status,403);
  assert.equal((await adminVoiceCredits(ctx("POST"))).status,403);
  f.sql.exec("UPDATE crew_auth_sessions SET user_id='admin'");
  assert.equal((await adminVoiceCredits(ctx("POST","https://evil.example"))).status,403);
  assert.equal((await adminVoiceCredits(ctx())).status,200);
  assert.equal((await adminVoiceCredits(ctx("POST"))).status,200);
  assert.equal(f.wallet().available,600);
 }finally{f.sql.close()}
});

test("free pack grant is self-only, server-priced, audited, idempotent and independent of payments",async()=>{
 const f=setup();try{
  const cookie="c".repeat(43),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(cookie))),x=>x.toString(16).padStart(2,"0")).join("");
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,1,?)").run(hash,"member",Math.floor(Date.now()/1000)+600);
  const input={action:"self_grant",packId:"voice-30min-v1",operationId:crypto.randomUUID()};
  const ctx=(body=input,origin="https://koolo.app")=>({request:new Request("https://koolo.app/api/usage/voice-credits",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",Cookie:"__Host-crew_session="+cookie},body:JSON.stringify(body)}),env:{CREW_AUTH_DB:f.db,KOOLO_ADMIN_EMAILS:"admin@example.com"}});
  assert.equal((await adminVoiceCredits(ctx())).status,403);
  f.sql.exec("UPDATE crew_auth_sessions SET user_id='admin'");
  assert.equal((await adminVoiceCredits(ctx(input,"https://evil.example"))).status,403);
  for(const extra of [{userId:"member"},{deltaSeconds:99999},{packId:"invalid"}])assert.equal((await adminVoiceCredits(ctx({...input,...extra}))).status,400);
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"adjusted");
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"duplicate");
  assert.equal((await adminVoiceCredits(ctx({...input,packId:"voice-70min-v1"}))).status,409);
  const another={...input,packId:"voice-120min-v1",operationId:crypto.randomUUID()};
  assert.equal((await (await adminVoiceCredits(ctx(another))).json()).status,"adjusted");
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"duplicate");
  assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='admin'").get().available_seconds,9000);
  assert.equal(f.wallet(),undefined);
  assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal(f.count("koolo_voice_admin_adjustments"),2);
  assert.ok(f.sql.prepare("SELECT event_type,source_type FROM koolo_voice_credit_ledger").all().every(row=>row.event_type==="adjustment"&&row.source_type==="admin"));
 }finally{f.sql.close()}
});

test("admin sets exact remaining free seconds; real usage, paid wallet, isolation, retries and midnight",async()=>{
 const f=setup();try{
  const timestamp=Date.parse("2026-12-09T02:00:00Z"),day="2026-12-09",identity="member:member";
  const balance=(id=identity,t=timestamp)=>freeVoiceBalance({db:f.db,identity:id,timestamp:t});
  const input={action:"set_free_voice",userId:"member",operationId:crypto.randomUUID(),remainingSeconds:15,day};
  const set=(i=input,t=timestamp)=>setAdminFreeVoice({db:f.db,actorUserId:"admin",input:i,timestamp:t});
  assert.equal((await set()).status,"adjusted");
  assert.equal((await balance()).availableSeconds,15);
  const r=await reserveFreeVoice({db:f.db,identity,timestamp});
  assert.equal(r.status,"reserved");assert.equal(r.session.reservedSeconds,15);
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:60})).status,"conflict");
  assert.equal((await activateFreeVoice({db:f.db,identity,id:r.session.id,timestamp:timestamp+1000})).status,"active");
  assert.equal((await settleFreeVoice({db:f.db,identity,id:r.session.id,reason:"closed",timestamp:timestamp+16000})).status,"settled");
  assert.equal((await balance()).availableSeconds,0);
  assert.equal((await set()).status,"duplicate");assert.equal((await balance()).availableSeconds,0);
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:15})).status,"adjusted");
  assert.equal((await balance()).availableSeconds,15);
  assert.equal(f.sql.prepare("SELECT free_used_seconds FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:member'").get().free_used_seconds,15);
  assert.equal((await balance("member:other")).availableSeconds,300);
  assert.equal((await balance(identity,timestamp+86400000)).availableSeconds,300);
  assert.equal((await set(input,timestamp+86400000)).status,"conflict");
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:301})).status,"invalid");
  assert.equal((await set({...input,operationId:crypto.randomUUID(),userId:"missing"})).status,"conflict");
  assert.equal(f.count("koolo_free_voice_admin_adjustments"),2);assert.equal(f.count("koolo_voice_wallets"),0);assert.equal(f.count("koolo_billing_orders"),0);
 }finally{f.sql.close()}
});
