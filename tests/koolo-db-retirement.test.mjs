import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";

const migration=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
const retired=["koolo_account_link_challenges","koolo_entitlement_events","koolo_purchases","koolo_subscriptions","koolo_usage_ledger","koolo_voice_sessions"];
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE crew_auth_users (id TEXT PRIMARY KEY)");
 db.exec(migration("0003_membership.sql"));
 db.exec(migration("0004_subscription_lifecycle.sql"));
 return db;
}
const exists=(db,name)=>Boolean(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name));
function retire(db){
 db.exec("BEGIN");
 try{db.exec(migration("0091_retire_unused_membership.sql"));db.exec("COMMIT");}
 catch(error){db.exec("ROLLBACK");throw error;}
}
test("retirement drops only unused placeholders and preserves membership",()=>{
 const db=setup();
 try{
  db.exec("INSERT INTO crew_auth_users VALUES ('u'); INSERT INTO koolo_memberships(user_id,plan,status,updated_at) VALUES ('u','free','inactive',1)");
  retire(db);
  for(const name of retired)assert.equal(exists(db,name),false);
  assert.equal(exists(db,"koolo_schema_retirement_guard"),false);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM koolo_memberships").get().n,1);
 }finally{db.close();}
});
const fixtures=[
 ["koolo_account_link_challenges","INSERT INTO koolo_account_link_challenges(id,source_user_id,target_user_id,challenge_hash,state,created_at,expires_at) VALUES ('a','u','v','h','pending',1,2)"],
 ["koolo_entitlement_events","INSERT INTO koolo_entitlement_events VALUES ('a','u','admin','e','grant',1)"],
 ["koolo_purchases","INSERT INTO koolo_purchases VALUES ('a','u','web','h','p','pending',1,1)"],
 ["koolo_subscriptions","INSERT INTO koolo_subscriptions(id,user_id,provider,provider_subscription_id_hash,product_id,plan,status,started_at,updated_at) VALUES ('a','u','web','h','p','plus','pending',1,1)"],
 ["koolo_usage_ledger","INSERT INTO koolo_usage_ledger VALUES ('a','u','voice_seconds',1,'p','e',1)"],
 ["koolo_voice_sessions","INSERT INTO koolo_voice_sessions(id,user_id,period_key,state,reserved_seconds,started_at,expires_at) VALUES ('a','u','p','reserved',1,1,2)"]
];
for(const [name,insert] of fixtures)test("retirement rolls back when "+name+" contains data",()=>{
 const db=setup();
 try{
  db.exec("INSERT INTO crew_auth_users VALUES ('u'),('v')");
  db.exec(insert);
  assert.throws(()=>retire(db),/CHECK constraint failed/);
  for(const table of retired)assert.equal(exists(db,table),true);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM "+name).get().n,1);
  assert.equal(exists(db,"koolo_schema_retirement_guard"),false);
 }finally{db.close();}
});
