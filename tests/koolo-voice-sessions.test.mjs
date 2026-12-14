import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {VOICE_PACK,VOICE_STALE_GRACE_MS,reserveVoiceSession,activateVoiceSession,settleVoiceSession,recoverExpiredVoiceSession} from "../server/koolo-voice-sessions.mjs";
const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
function setup(balance=3000){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2')");
 sql.exec(load("0008_voice_credit_wallet.sql"));sql.exec(load("0096_voice_call_sessions.sql"));sql.exec(load("0104_voice_credit_expiry.sql"));
 sql.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,updated_at) VALUES ('u1',?,0,1)").run(balance);
 const db={prepare(query){let args=[];return {bind(...values){args=values;return this},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const rows=statements.map(statement=>statement.execute());sql.exec("COMMIT");return rows}catch(error){sql.exec("ROLLBACK");throw error}}};
 const wallet=()=>{const row=sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get();return [row.available_seconds,row.reserved_seconds]};
 const ledger=()=>sql.prepare("SELECT event_type,delta_available_seconds,delta_reserved_seconds FROM koolo_voice_credit_ledger ORDER BY rowid").all().map(r=>[r.event_type,r.delta_available_seconds,r.delta_reserved_seconds]);
 const reserve=(extra={})=>reserveVoiceSession({db,userId:"u1",timestamp:1000,...extra});
 const activate=(id,extra={})=>activateVoiceSession({db,userId:"u1",id,timestamp:2000,...extra});
 const settle=(id,reason,extra={})=>settleVoiceSession({db,userId:"u1",id,reason,timestamp:12500,...extra});
 return {sql,db,wallet,ledger,reserve,activate,settle};
}
test("approved pack and one-account reservation; partial close and duplicate settlement",async()=>{
 assert.equal(VOICE_PACK.amountTwd,99);assert.equal(VOICE_PACK.creditSeconds,3000);
 const f=setup();try{
  const [first,second]=await Promise.all([f.reserve(),f.reserve()]);
  assert.equal(first.status,"reserved");assert.equal(second.status,"insufficient_or_busy");
  const id=first.session.id;assert.deepEqual(f.wallet(),[2400,600]);
  assert.equal((await f.activate(id,{userId:"u2"})).status,"conflict");
  assert.equal((await f.activate(id)).status,"active");
  assert.equal((await f.activate(id,{timestamp:3000})).status,"conflict");
  assert.equal((await f.settle(id,"closed",{userId:"u2"})).status,"not_found");
  assert.equal((await f.settle(id,"connect_failed")).status,"conflict");
  assert.equal((await f.settle(id,"expired")).status,"conflict");
  const [a,b]=await Promise.all([f.settle(id,"closed"),f.settle(id,"closed")]);
  assert.equal(a.status,"settled");assert.equal(b.status,"duplicate");assert.equal(a.session.usedSeconds,10);
  assert.deepEqual(f.wallet(),[2990,0]);assert.deepEqual(f.ledger(),[["reserve",-600,600],["consume",0,-10],["release",590,-590]]);
  assert.equal((await f.reserve({timestamp:20000})).status,"reserved");
 }finally{f.sql.close()}
});
test("connection failure and unissued expiry release all; active expiry clamps to remaining allowance",async()=>{
 const f=setup(7);try{
  let r=await f.reserve();assert.equal(r.session.reservedSeconds,7);assert.deepEqual(f.wallet(),[0,7]);
  assert.equal((await f.settle(r.session.id,"connect_failed")).status,"settled");assert.deepEqual(f.wallet(),[7,0]);
  r=await f.reserve();assert.equal((await f.activate(r.session.id,{timestamp:31000})).status,"conflict");
  assert.equal((await f.settle(r.session.id,"expired",{timestamp:31000})).session.usedSeconds,0);assert.deepEqual(f.wallet(),[7,0]);
  r=await f.reserve();await f.activate(r.session.id);
  assert.equal((await f.settle(r.session.id,"expired",{timestamp:9000})).session.usedSeconds,7);
  assert.deepEqual(f.wallet(),[0,0]);assert.equal((await f.reserve()).status,"insufficient_or_busy");
 }finally{f.sql.close()}
});
test("ledger failure rolls back reservation and settlement atomically",async()=>{
 const f=setup();try{
  f.sql.exec("CREATE TRIGGER fail_ledger BEFORE INSERT ON koolo_voice_credit_ledger BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.reserve()).status,"unavailable");assert.deepEqual(f.wallet(),[3000,0]);assert.equal(f.ledger().length,0);
  f.sql.exec("DROP TRIGGER fail_ledger");
  const r=await f.reserve();await f.activate(r.session.id);
  f.sql.exec("CREATE TRIGGER fail_ledger BEFORE INSERT ON koolo_voice_credit_ledger BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.settle(r.session.id,"closed")).status,"unavailable");assert.deepEqual(f.wallet(),[2400,600]);assert.equal(f.ledger().length,1);
  f.sql.exec("DROP TRIGGER fail_ledger");assert.equal((await f.settle(r.session.id,"closed")).status,"settled");assert.deepEqual(f.wallet(),[2990,0]);
 }finally{f.sql.close()}
});
test("wallet read endpoint never mutates and public top-ups are explicitly flag-gated",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("server/koolo-voice-products.mjs"),/env\?\.KOOLO_VOICE_PUBLIC_ENABLED==="true"/);
 assert.doesNotMatch(read("functions/api/voice/credits.js"),/onRequestPost/);
});

test("stale open paid voice sessions auto-settle after deadline + grace without double-deduction",async()=>{
 const f=setup(1000);try{
  // 1) Never-activated reservation stranded past connect deadline + grace releases all seconds.
  const first=await f.reserve({timestamp:1000,maxSeconds:300});
  assert.equal(first.status,"reserved");assert.deepEqual(f.wallet(),[700,300]);
  // Within grace window: still busy.
  assert.equal((await f.reserve({timestamp:first.session.deadlineMs+VOICE_STALE_GRACE_MS-1,maxSeconds:300})).status,"insufficient_or_busy");
  // At deadline + grace: auto-settles expired reservation (0s used) and creates fresh reservation.
  const second=await f.reserve({timestamp:first.session.deadlineMs+VOICE_STALE_GRACE_MS,maxSeconds:300});
  assert.equal(second.status,"reserved");assert.notEqual(second.session.id,first.session.id);
  assert.deepEqual(f.wallet(),[700,300]);
  // 2) Active session stranded past active deadline + grace settles exact reserved seconds and unblocks remaining balance.
  const active=await f.activate(second.session.id,{timestamp:first.session.deadlineMs+VOICE_STALE_GRACE_MS+1000});
  assert.equal(active.status,"active");
  const afterActiveExpiry=active.session.deadlineMs+VOICE_STALE_GRACE_MS;
  assert.equal((await f.reserve({timestamp:afterActiveExpiry-1,maxSeconds:300})).status,"insufficient_or_busy");
  const third=await f.reserve({timestamp:afterActiveExpiry,maxSeconds:300});
  assert.equal(third.status,"reserved");
  assert.deepEqual(f.wallet(),[400,300]);
  const settledRow=f.sql.prepare("SELECT status,used_seconds,settlement_reason FROM koolo_voice_sessions WHERE id=?").get(second.session.id);
  assert.deepEqual({...settledRow},{status:"settled",used_seconds:300,settlement_reason:"expired"});
  // Concurrent recovery calls never double-deduct.
  assert.equal((await recoverExpiredVoiceSession({db:{prepare:()=>({bind:()=>({execute:()=>({results:[]})})}),batch:async()=>[{results:[]}]},userId:"u1",timestamp:afterActiveExpiry})).status,"none");
 }finally{f.sql.close()}
});

test("independent expiring lots reserve earliest first, expire once, and never consume permanent credits early",async()=>{
 const f=setup(1000);try{
  const add=(id,amount,expires)=>{f.sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,status,created_at,updated_at,paid_at) VALUES (?,'u1','voice_pack','voice-30min-v2',?,99,'paid',1,1,1)").run(id,amount);f.sql.prepare("INSERT INTO koolo_voice_credit_batches(order_id,available_seconds,expires_at) VALUES (?,?,?)").run(id,amount,expires)};
  add("first",200,100);add("second",300,200);
  const lot=id=>f.sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_credit_batches WHERE order_id=?").get(id);
  let r=await f.reserve({timestamp:90000,maxSeconds:250});
  assert.equal(r.status,"reserved");assert.deepEqual({...lot("first")},{available_seconds:0,reserved_seconds:200});assert.deepEqual({...lot("second")},{available_seconds:250,reserved_seconds:50});
  await f.activate(r.session.id,{timestamp:91000});
  const s=await f.settle(r.session.id,"closed",{timestamp:111000});assert.equal(s.status,"settled");assert.equal(s.session.usedSeconds,20);
  assert.deepEqual(f.wallet(),[800,0]);assert.deepEqual({...lot("first")},{available_seconds:0,reserved_seconds:0});assert.deepEqual({...lot("second")},{available_seconds:300,reserved_seconds:0});
  assert.equal((await f.settle(r.session.id,"closed",{timestamp:111000})).status,"duplicate");assert.deepEqual(f.wallet(),[800,0]);
  r=await f.reserve({timestamp:200000,maxSeconds:600});assert.equal(r.status,"reserved");assert.equal(r.session.reservedSeconds,500);
  assert.equal((await f.settle(r.session.id,"connect_failed",{timestamp:201000})).status,"settled");assert.deepEqual(f.wallet(),[500,0]);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM koolo_voice_credit_ledger WHERE source_type='system'").get().n,2);
  assert.equal(f.sql.prepare("SELECT SUM(used_seconds) AS n FROM koolo_voice_credit_allocations").get().n,20);
 }finally{f.sql.close()}
});
test("expired unreserved credits cannot start a new call and do not expire twice",async()=>{
 const f=setup(60);try{
  f.sql.exec("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,credit_seconds,amount_twd,status,created_at,updated_at,paid_at) VALUES ('expired','u1','voice_pack','voice-30min-v2',60,99,'paid',1,1,1); INSERT INTO koolo_voice_credit_batches VALUES ('expired',60,0,2)");
  assert.equal((await f.reserve({timestamp:2000})).status,"insufficient_or_busy");assert.deepEqual(f.wallet(),[0,0]);
  assert.equal((await f.reserve({timestamp:3000})).status,"insufficient_or_busy");assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM koolo_voice_credit_ledger WHERE source_type='system'").get().n,1);
 }finally{f.sql.close()}
});
