import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {VOICE_PACK,reserveVoiceSession,activateVoiceSession,settleVoiceSession} from "../server/koolo-voice-sessions.mjs";
const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
function setup(balance=3000){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON; CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2')");
 sql.exec(load("0008_voice_credit_wallet.sql"));sql.exec(load("0096_voice_call_sessions.sql"));
 sql.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,updated_at) VALUES ('u1',?,0,1)").run(balance);
 const db={prepare(query){let args=[];return {bind(...values){args=values;return this},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const rows=statements.map(statement=>statement.execute());sql.exec("COMMIT");return rows}catch(error){sql.exec("ROLLBACK");throw error}}};
 const wallet=()=>{const row=sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id='u1'").get();return [row.available_seconds,row.reserved_seconds]};
 const ledger=()=>sql.prepare("SELECT event_type,delta_available_seconds,delta_reserved_seconds FROM koolo_voice_credit_ledger ORDER BY rowid").all().map(r=>[r.event_type,r.delta_available_seconds,r.delta_reserved_seconds]);
 const reserve=(extra={})=>reserveVoiceSession({db,userId:"u1",timestamp:1000,...extra});
 const activate=(id,extra={})=>activateVoiceSession({db,userId:"u1",id,timestamp:2000,...extra});
 const settle=(id,reason,extra={})=>settleVoiceSession({db,userId:"u1",id,reason,timestamp:12500,...extra});
 return {sql,wallet,ledger,reserve,activate,settle};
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
