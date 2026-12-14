import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";

const directory=new URL("../migrations/crew-auth/",import.meta.url);
const files=readdirSync(directory).filter(name=>name.endsWith(".sql")).sort();
const load=name=>readFileSync(new URL(name,directory),"utf8");
const retirement="0103_retire_empty_legacy_tables.sql";
const retired=["koolo_memberships","koolo_ecpay_stage_query_limits","koolo_fortune_stage_orders","koolo_fortune_stage_book_orders","koolo_fortune_stage_book_lifecycle"];
function apply(db,name){
 db.exec("BEGIN");
 try{
  db.exec(load(name));
  if(name==="0092_unify_billing_orders.sql")db.exec(load("0007_fortune_report_immutable_trigger.sql"));
  db.exec("COMMIT");
 }catch(error){db.exec("ROLLBACK");throw error;}
}

test("migration prefixes are unique apart from existing historical pairs",()=>{
 const groups=new Map();
 for(const name of files){
  assert.match(name,/^\d{4}(?:_[a-z0-9_]+)?\.sql$/);
  const prefix=name.slice(0,4);
  groups.set(prefix,[...(groups.get(prefix)||[]),name]);
 }
 const historical=new Set(["0003_membership.sql,0003_video_tts.sql","0014_ecpay_stage_book_lifecycle.sql,0014_ecpay_stage_query_limits.sql"]);
 for(const names of groups.values())if(names.length>1)assert.ok(historical.has(names.join(",")),"Duplicate migration prefix: "+names.join(", "));
});

test("fresh auth D1 migrations produce all required runtime tables and valid foreign keys",()=>{
 const db=new DatabaseSync(":memory:");
 try{
  db.exec("PRAGMA foreign_keys=ON");
  for(const name of files)apply(db,name);
  const required=["crew_auth_users","crew_auth_identities","crew_auth_sessions","crew_auth_verified_emails","crew_auth_session_providers","koolo_account_link_requests","crew_character_voice_config","crew_free_quota_policy","crew_guest_text_daily","crew_guest_text_sessions","crew_guest_text_usage","crew_guest_ticket_claims","crew_guest_usage","crew_guest_voice_daily","crew_guest_voice_usage","crew_guest_voice_windows","crew_video_tts_jobs","koolo_billing_events","koolo_billing_orders","koolo_ecpay_live_test_orders","koolo_fortune_lab_reports","koolo_fortune_reports","koolo_newebpay_live_test_orders","koolo_voice_admin_adjustments","koolo_voice_credit_ledger","koolo_voice_wallets","koolo_voice_credit_batches","koolo_voice_credit_allocations"];
  const exists=db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?");
  for(const name of required)assert.ok(exists.get(name),"Missing required table: "+name);
  for(const name of [...retired,"koolo_schema_retirement_guard"])assert.equal(exists.get(name),undefined,"Unexpected retired table: "+name);
  const linkTrigger=db.prepare("SELECT sql FROM sqlite_schema WHERE name=\'koolo_account_link_apply\'").get().sql;
  for(const name of retired)assert.ok(!linkTrigger.includes(name),"Retired dependency: "+name);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='koolo_fortune_reports_lock_ready'").get());
  assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type=\x27trigger\x27 AND name=\x27koolo_account_link_apply\x27").get());
  assert.equal(db.prepare("SELECT text_cap FROM crew_free_quota_policy WHERE id=1").get().text_cap,1500);
 }finally{db.close();}
});

const retiredFixtures=[
 ["koolo_memberships","INSERT INTO koolo_memberships(user_id,plan,status,updated_at) VALUES ('u','free','inactive',1)"],
 ["koolo_ecpay_stage_query_limits","INSERT INTO koolo_ecpay_stage_query_limits VALUES ('order',1)"],
 ["koolo_fortune_stage_orders","INSERT INTO koolo_fortune_stage_orders(id,user_id,merchant_trade_no,facts_json,created_at) VALUES ('o','u','stage79','{}',1)"],
 ["koolo_fortune_stage_book_orders","INSERT INTO koolo_fortune_stage_book_orders(id,user_id,merchant_trade_no,facts_json,created_at) VALUES ('o','u','stage99','{}',1)"],
 ["koolo_fortune_stage_book_lifecycle","INSERT INTO koolo_fortune_stage_book_orders(id,user_id,merchant_trade_no,facts_json,created_at) VALUES ('o','u','stage99','{}',1); INSERT INTO koolo_fortune_stage_book_lifecycle(order_id) VALUES ('o')"]
];
for(const [name,insert] of retiredFixtures)test("legacy retirement aborts atomically when "+name+" has rows",()=>{
 const db=new DatabaseSync(":memory:");
 try{
  db.exec("PRAGMA foreign_keys=ON");
  for(const file of files){if(file===retirement)break;apply(db,file);}
  db.exec("INSERT INTO crew_auth_users VALUES ('u','User',1)");
  db.exec(insert);
  const before=db.prepare("SELECT sql FROM sqlite_schema WHERE name='koolo_account_link_apply'").get().sql;
  assert.throws(()=>apply(db,retirement),/CHECK constraint failed/);
  for(const table of retired)assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(table));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM "+name).get().n,1);
  assert.equal(db.prepare("SELECT sql FROM sqlite_schema WHERE name='koolo_account_link_apply'").get().sql,before);
  assert.equal(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='koolo_schema_retirement_guard'").get(),undefined);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{db.close();}
});
