import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";

const directory=new URL("../migrations/crew-auth/",import.meta.url);
const files=readdirSync(directory).filter(name=>name.endsWith(".sql")).sort();
const load=name=>readFileSync(new URL(name,directory),"utf8");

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
  for(const name of files){
   if(name==="0091_retire_unused_membership.sql"||name==="0092_unify_billing_orders.sql"){
    db.exec("BEGIN");
    try{
     db.exec(load(name));
     if(name==="0092_unify_billing_orders.sql")db.exec(load("0007_fortune_report_immutable_trigger.sql"));
     db.exec("COMMIT");
    }catch(error){db.exec("ROLLBACK");throw error;}
   }else db.exec(load(name));
  }
  const required=["crew_auth_users","crew_auth_identities","crew_auth_sessions","crew_auth_verified_emails","crew_auth_session_providers","koolo_account_link_requests","crew_character_voice_config","crew_free_quota_policy","crew_guest_text_daily","crew_guest_text_sessions","crew_guest_text_usage","crew_guest_ticket_claims","crew_guest_usage","crew_guest_voice_daily","crew_guest_voice_usage","crew_guest_voice_windows","crew_video_tts_jobs","koolo_billing_events","koolo_billing_orders","koolo_ecpay_live_test_orders","koolo_ecpay_stage_query_limits","koolo_fortune_lab_reports","koolo_fortune_reports","koolo_fortune_stage_book_lifecycle","koolo_fortune_stage_book_orders","koolo_fortune_stage_orders","koolo_memberships","koolo_newebpay_live_test_orders","koolo_voice_admin_adjustments","koolo_voice_credit_ledger","koolo_voice_wallets"];
  const exists=db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?");
  for(const name of required)assert.ok(exists.get(name),"Missing required table: "+name);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='trigger' AND name='koolo_fortune_reports_lock_ready'").get());
  assert.ok(db.prepare("SELECT 1 FROM sqlite_schema WHERE type=\x27trigger\x27 AND name=\x27koolo_account_link_apply\x27").get());
  assert.equal(db.prepare("SELECT text_cap FROM crew_free_quota_policy WHERE id=1").get().text_cap,1500);
 }finally{db.close();}
});
