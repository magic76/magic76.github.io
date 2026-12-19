import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {FREE_VOICE_STALE_GRACE_MS,freeVoiceBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice,claimFreeVoiceRelay,recoverExpiredFreeVoice} from "../server/free-voice-meter.mjs";
const guest="guest:"+"a".repeat(64),member="member:member-1",other="member:member-2";
const time=Date.parse("2026-12-07T02:00:00Z");
function setup(){
 const sql=new DatabaseSync(":memory:");
 for(const name of ["0012_free_daily_quotas.sql","0093_runtime_schema.sql","0097_free_voice_seconds.sql","0099_admin_free_voice_seconds.sql"])sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
 const db={prepare(query){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(query).get(...args)||null},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const results=statements.map(s=>s.execute());sql.exec("COMMIT");return results}catch(e){sql.exec("ROLLBACK");throw e}}};
 const balance=(identity=member,timestamp=time)=>freeVoiceBalance({db,identity,timestamp});
 const reserve=(identity=member,timestamp=time,maxSeconds=300)=>reserveFreeVoice({db,identity,timestamp,maxSeconds});
 const activate=(id,identity=member,timestamp=time+1000)=>activateFreeVoice({db,identity,id,timestamp});
 const settle=(id,reason="closed",identity=member,timestamp=time+81000)=>settleFreeVoice({db,identity,id,reason,timestamp});
 return {sql,db,balance,reserve,activate,settle};
}
test("guest 180s and member 600s in bounded relay segments; early closure retains unused seconds and can start another call",async()=>{
 const f=setup();try{
  assert.equal((await f.balance(guest)).availableSeconds,180);assert.equal((await f.balance()).availableSeconds,600);
  const g=await f.reserve(guest);assert.equal(g.session.reservedSeconds,180);
  const [a,b]=await Promise.all([f.reserve(),f.reserve()]);assert.equal(a.status,"reserved");assert.equal(b.status,"insufficient_or_busy");
  const id=a.session.id;assert.equal(a.session.reservedSeconds,300);assert.equal((await f.balance()).availableSeconds,300);
  assert.equal((await f.activate(id,other)).status,"conflict");assert.equal((await f.activate(id)).status,"active");
  assert.equal((await f.activate(id)).status,"conflict");
  assert.equal((await f.settle(id,"closed",other)).status,"not_found");
  assert.equal((await f.settle(id,"connect_failed")).status,"conflict");
  assert.equal((await f.settle(id,"expired")).status,"conflict");
  const [x,y]=await Promise.all([f.settle(id),f.settle(id)]);assert.equal(x.status,"settled");assert.equal(y.status,"duplicate");assert.equal(x.session.usedSeconds,80);
  assert.equal((await f.balance()).availableSeconds,520);
  const second=await f.reserve(member,time+82000);assert.equal(second.session.reservedSeconds,300);
  await f.activate(second.session.id,member,time+83000);
  assert.equal((await f.settle(second.session.id,"expired",member,time+383000)).session.usedSeconds,300);
  const third=await f.reserve(member,time+384000);assert.equal(third.session.reservedSeconds,220);
  await f.activate(third.session.id,member,time+385000);
  assert.equal((await f.settle(third.session.id,"expired",member,time+605000)).session.usedSeconds,220);
  assert.equal((await f.balance()).availableSeconds,0);
  assert.equal((await f.reserve()).status,"insufficient_or_busy");
  assert.equal((await f.balance(other)).availableSeconds,600);
 }finally{f.sql.close()}
});
test("midnight uses original day and does not deduct the next day; legacy counts stay intact",async()=>{
 const f=setup();try{
  const before=Date.parse("2026-12-07T15:59:55Z"),after=before+5000;
  f.sql.exec("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used) VALUES('legacy','2026-12-07',2)");
  const r=await f.reserve(member,before);assert.equal(r.session.reservedSeconds,5);
  const a=await f.activate(r.session.id,member,before+2000);assert.equal(a.session.deadlineMs,after);
  assert.equal((await f.reserve(member,after)).status,"insufficient_or_busy");
  assert.equal((await f.settle(r.session.id,"expired",member,after)).session.usedSeconds,3);
  assert.equal((await f.balance(member,before)).availableSeconds,597);
  assert.equal((await f.balance(member,after)).availableSeconds,600);
  assert.equal((await f.reserve(member,after)).session.reservedSeconds,300);
  assert.equal(f.sql.prepare("SELECT used FROM crew_guest_voice_usage WHERE visitor_hash='legacy'").get().used,2);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_daily").get().n,0);
 }finally{f.sql.close()}
});
test("failed connect releases all, expired reservation cannot activate, unverified active expiry remains locked",async()=>{
 const f=setup();try{
  let r=await f.reserve(guest);assert.equal((await f.settle(r.session.id,"connect_failed",guest,time+500)).status,"settled");assert.equal((await f.balance(guest)).availableSeconds,180);
  r=await f.reserve(guest);
  assert.equal((await f.activate(r.session.id,guest,time+30000)).status,"conflict");
  assert.equal((await f.settle(r.session.id,"expired",guest,time+30000)).status,"settled");
  r=await f.reserve(guest);await f.activate(r.session.id,guest);
  // Clock expiry alone never unlocks the next grant; the trusted transport must settle.
  assert.equal((await f.reserve(guest,time+200000)).status,"insufficient_or_busy");
  assert.equal((await f.settle(r.session.id,"expired",guest,time+200000)).session.usedSeconds,180);
  assert.equal((await f.balance(guest)).availableSeconds,0);
 }finally{f.sql.close()}
});
test("counter write failure rolls back window transition; retries do not double debit",async()=>{
 const f=setup();try{
  f.sql.exec("CREATE TRIGGER fail_counter BEFORE UPDATE ON crew_guest_voice_usage BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.reserve()).status,"unavailable");assert.equal((await f.balance()).availableSeconds,600);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_windows").get().n,0);
  f.sql.exec("DROP TRIGGER fail_counter");
  const r=await f.reserve();await f.activate(r.session.id);
  f.sql.exec("CREATE TRIGGER fail_counter BEFORE UPDATE ON crew_guest_voice_usage BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.settle(r.session.id)).status,"unavailable");assert.equal((await f.balance()).reservedSeconds,300);
  f.sql.exec("DROP TRIGGER fail_counter");
  assert.equal((await f.settle(r.session.id)).status,"settled");assert.equal((await f.balance()).availableSeconds,520);
 }finally{f.sql.close()}
});
test("invalid identity and client-controlled duration cannot create a reservation",async()=>{
 const f=setup();try{
  assert.equal((await f.reserve("guest:spoof")).status,"invalid");
  assert.equal((await f.reserve(member,time,301)).status,"invalid");
  assert.equal((await f.reserve(member,time,0)).status,"invalid");
  assert.equal((await f.balance()).availableSeconds,600);
 }finally{f.sql.close()}
});
test("crashed claimed or active free voice windows recover past deadline + grace",async()=>{
 const f=setup();try{
  // 1) Crashed after claimFreeVoiceRelay (ready=0, reissues=1) releases all seconds past deadline + grace.
  const first=await f.reserve(member,time,120);
  assert.ok(await claimFreeVoiceRelay({db:f.db,identity:member,id:first.session.id,timestamp:time}));
  const afterClaimGrace=first.session.deadlineMs+FREE_VOICE_STALE_GRACE_MS;
  assert.equal((await f.reserve(member,afterClaimGrace-1,120)).status,"insufficient_or_busy");
  const second=await f.reserve(member,afterClaimGrace,120);
  assert.equal(second.status,"reserved");
  assert.equal((await f.balance(member,afterClaimGrace)).availableSeconds,480);
  // 2) Crashed after activateFreeVoice (ready=1) settles exact reserved seconds past deadline + grace and unblocks remaining balance.
  const active=await f.activate(second.session.id,member,afterClaimGrace+1000);
  assert.equal(active.status,"active");
  const afterActiveGrace=active.session.deadlineMs+FREE_VOICE_STALE_GRACE_MS;
  assert.equal((await f.reserve(member,afterActiveGrace-1,180)).status,"insufficient_or_busy");
  const third=await f.reserve(member,afterActiveGrace,180);
  assert.equal(third.status,"reserved");
  assert.equal(third.session.reservedSeconds,180);
  // 3) Direct recoverExpiredFreeVoice validates inputs, ignores unexpired rows, and settles expired rows once.
  assert.equal((await recoverExpiredFreeVoice({db:f.db,identity:"guest:spoof",timestamp:time})).status,"invalid");
  const afterThirdGrace=third.session.deadlineMs+FREE_VOICE_STALE_GRACE_MS;
  assert.equal((await recoverExpiredFreeVoice({db:f.db,identity:member,timestamp:afterThirdGrace-1})).status,"none");
  const direct=await recoverExpiredFreeVoice({db:f.db,identity:member,timestamp:afterThirdGrace});
  assert.equal(direct.status,"settled");
  assert.equal(direct.session.usedSeconds,0);
  assert.equal((await recoverExpiredFreeVoice({db:f.db,identity:member,timestamp:afterThirdGrace})).status,"none");
  assert.equal((await f.balance(member,afterThirdGrace)).availableSeconds,480);
 }finally{f.sql.close()}
});
