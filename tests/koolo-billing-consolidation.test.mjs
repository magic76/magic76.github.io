import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";

const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
function setup(){
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u')");
 db.exec(load("0006_fortune_paid_reports.sql"));
 db.exec(load("0008_voice_credit_wallet.sql"));
 db.exec(load("0007_fortune_report_immutable_trigger.sql"));
 return db;
}
function migrate(db){
 db.exec("BEGIN");
 try{
  db.exec(load("0092_unify_billing_orders.sql"));
  db.exec(load("0007_fortune_report_immutable_trigger.sql"));
  db.exec("COMMIT");
 }catch(error){db.exec("ROLLBACK");throw error;}
}
const exists=(db,name)=>Boolean(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name));
test("billing consolidation keeps one production order model and report immutability",()=>{
 const db=setup();
 try{
  migrate(db);
  for(const n of ["koolo_fortune_orders","koolo_fortune_payment_events","koolo_billing_consolidation_guard"])assert.equal(exists(db,n),false);
  db.exec("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,provider,provider_payment_id_hash,status,created_at,updated_at,paid_at) VALUES ('o','u','fortune_report','book',99,'newebpay','hash','paid',1,2,2),('e','u','fortune_report','book',99,'ecpay','hash','paid',1,2,2)");
  assert.throws(()=>db.exec("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,provider,provider_payment_id_hash,created_at,updated_at) VALUES ('dup','u','fortune_report','book',99,'newebpay','hash',1,2)"),/UNIQUE constraint failed/);
  db.exec("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,content_json,created_at,updated_at) VALUES ('r','o','u','bazi','book','ready','{}',1,2)");
  assert.throws(()=>db.exec("UPDATE koolo_fortune_reports SET content_json='changed' WHERE id='r'"),/ready_report_immutable/);
  db.exec("INSERT INTO koolo_billing_events VALUES ('event','o','newebpay','eventhash','paid',2)");
  assert.throws(()=>db.exec("INSERT INTO koolo_billing_events VALUES ('retry','o','newebpay','eventhash','paid',2)"),/UNIQUE constraint failed/);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(),[]);
 }finally{db.close();}
});
const guards=[
 ["legacy order","INSERT INTO koolo_fortune_orders(id,user_id,product_id,amount_twd,created_at,updated_at) VALUES ('o','u','bazi-deep-v1',79,1,2)"],
 ["unified order","INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,created_at,updated_at) VALUES ('o','u','fortune_report','book',99,1,2)"],
 ["billing ledger","INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,source_type,source_id,created_at) VALUES ('l','u','topup',60,'billing_order','o',1)"]
];
for(const [name,sql] of guards)test("billing consolidation aborts atomically with "+name,()=>{
 const db=setup();
 try{
  db.exec(sql);
  assert.throws(()=>migrate(db),/CHECK constraint failed/);
  for(const n of ["koolo_fortune_orders","koolo_fortune_reports","koolo_fortune_payment_events","koolo_billing_orders","koolo_billing_events"])assert.equal(exists(db,n),true);
  assert.equal(exists(db,"koolo_billing_consolidation_guard"),false);
 }finally{db.close();}
});
