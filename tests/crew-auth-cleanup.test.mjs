import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {cleanupExpiredAuthData,isAuthCleanupTime} from "../workers/guest-trial/auth-cleanup.mjs";

const at=Date.parse("2026-12-02T17:00:00Z"),now=at/1000;
test("cleanup uses one existing five-minute tick per Taipei day",()=>{
 assert.equal(isAuthCleanupTime(at),true);
 assert.equal(isAuthCleanupTime(at+300000),false);
 assert.equal(isAuthCleanupTime(at-300000),false);
 assert.equal(isAuthCleanupTime(undefined),false);
 assert.equal(isAuthCleanupTime(at+86400000),true);
});
test("cleanup preserves active sessions, recent anti-replay claims, current quotas and account/aggregate data",async()=>{
 const sql=new DatabaseSync(":memory:");
 try{
  for(const name of ["0001.sql","0002_guest_trials.sql","0012_free_daily_quotas.sql","0093_runtime_schema.sql"]){
   // 0093 is applied independently in production; fixture creates its two needed tables.
   if(name==="0093_runtime_schema.sql"){
    sql.exec("CREATE TABLE crew_guest_text_sessions(token_hash TEXT PRIMARY KEY,visitor_hash TEXT NOT NULL,expires_at INTEGER NOT NULL); CREATE TABLE crew_guest_voice_windows(identity TEXT PRIMARY KEY,window_id TEXT NOT NULL,deadline INTEGER NOT NULL,ready INTEGER NOT NULL DEFAULT 0,reissues INTEGER NOT NULL DEFAULT 0)");
   }else sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
  }
  sql.exec("INSERT INTO crew_auth_users VALUES ('u','test',1); INSERT INTO crew_guest_usage VALUES ('u',3,1); INSERT INTO crew_guest_voice_daily VALUES ('2026-01-01',5); INSERT INTO crew_guest_text_daily VALUES ('2026-01-01',5)");
  const add=(q,...args)=>sql.prepare(q).run(...args);
  for(const [id,expiry] of [["expired",now],["active",now+1]])add("INSERT INTO crew_auth_sessions VALUES (?,'u',1,?)",id,expiry);
  for(const [id,expiry] of [["expired",at],["active",at+1]])add("INSERT INTO crew_guest_text_sessions VALUES (?,'v',?)",id,expiry);
  for(const [id,deadline] of [["expired",at-3600000],["grace",at-3599999],["active",at+1]])add("INSERT INTO crew_guest_voice_windows(identity,window_id,deadline) VALUES (?,'w',?)",id,deadline);
  for(const [id,claimed] of [["old",now-7*86400],["recent",now-7*86400+1]])add("INSERT INTO crew_guest_ticket_claims VALUES (?,'u',?)",id,claimed);
  for(const day of ["2026-01-01","2026-09-04","2026-12-03"]){
   add("INSERT INTO crew_guest_text_usage(visitor_hash,day,used) VALUES ('v',?,2)",day);
   add("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used) VALUES ('v',?,2)",day);
  }
  const db={prepare(query){return {bind(value){return ()=>sql.prepare(query).run(value)}}},async batch(tasks){sql.exec("BEGIN");try{for(const task of tasks)task();sql.exec("COMMIT");}catch(error){sql.exec("ROLLBACK");throw error;}}};
  await cleanupExpiredAuthData(db,at);
  await cleanupExpiredAuthData(db,at);
  const values=(query,key)=>sql.prepare(query).all().map(row=>row[key]);
  assert.deepEqual(values("SELECT token_hash FROM crew_auth_sessions","token_hash"),["active"]);
  assert.deepEqual(values("SELECT token_hash FROM crew_guest_text_sessions","token_hash"),["active"]);
  assert.deepEqual(values("SELECT identity FROM crew_guest_voice_windows ORDER BY identity","identity"),["active","grace"]);
  assert.deepEqual(values("SELECT nonce FROM crew_guest_ticket_claims","nonce"),["recent"]);
  for(const table of ["crew_guest_text_usage","crew_guest_voice_usage"])assert.deepEqual(values("SELECT day FROM "+table+" ORDER BY day","day"),["2026-09-04","2026-12-03"]);
  for(const table of ["crew_auth_users","crew_guest_usage","crew_guest_voice_daily","crew_guest_text_daily","crew_free_quota_policy"])assert.equal(sql.prepare("SELECT COUNT(*) n FROM "+table).get().n,1);
  assert.deepEqual(sql.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{sql.close();}
});
