const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync(path.join(__dirname,"../functions/api/usage/report.ts"),"utf8");
function compile(network){
 const js=stripTypeScriptTypes(source,{mode:"strip"})
  .replace(/export async function /g,"async function ")+
  "\nreturn {onRequestGet,onRequestPost};";
 return new Function("fetch","crypto","atob","TextEncoder","TextDecoder","Request","Response",js)(
  network,globalThis.crypto,atob,TextEncoder,TextDecoder,Request,Response
 );
}
const issuer="https://private-team.cloudflareaccess.com",aud="crew-private-audience",email="owner@example.com";
const makeEnv=db=>({
 CREW_USAGE_ACCESS_ISS:issuer,CREW_USAGE_ACCESS_AUD:aud,
 CREW_USAGE_ADMIN_EMAIL:email,CREW_FEEDBACK_DB:db
});
const {DatabaseSync}=require("node:sqlite");
const migration=fs.readFileSync(path.join(__dirname,"../migrations/crew-feedback/0001_consolidate_review.sql"),"utf8");
const identityMigration=fs.readFileSync(path.join(__dirname,"../migrations/crew-feedback/0002_feedback_member_identity.sql"),"utf8");
const legacySchema="CREATE TABLE crew_feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, message TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP); CREATE TABLE crew_feedback_review (feedback_id INTEGER PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('new','working','done')), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);";
function fakeDb(){
 const sqlite=new DatabaseSync(":memory:"),log=[];
 sqlite.exec(legacySchema);
 sqlite.exec("INSERT INTO crew_feedback (id,kind,message,contact,page,created_at) VALUES (11,'bug','The browser could not send feedback.','hi@example.com','/games','2026-11-15 06:00:00'),(10,'idea','Please add better lesson summaries.','','/learn','2026-11-15 05:00:00')");
 sqlite.exec(migration);
 sqlite.exec("DROP TABLE crew_feedback_review");
 sqlite.exec(identityMigration);
 sqlite.exec("UPDATE crew_feedback SET user_id=\'member-a\' WHERE id=11");
 return {sqlite,log,prepare(sql){
  let args=[];
  return {bind(...values){args=values;return this},
   async run(){log.push({sql,args});return {success:true,meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}}},
   async first(){log.push({sql,args});return sqlite.prepare(sql).get(...args)||null},
   async all(){log.push({sql,args});return {success:true,results:sqlite.prepare(sql).all(...args)}}
  };
 }};
}
test("review consolidation preserves IDs, messages, all statuses and timestamps; new feedback defaults to new",()=>{
 const db=new DatabaseSync(":memory:");
 db.exec(legacySchema);
 db.exec("INSERT INTO crew_feedback (id,kind,message) VALUES (1,'bug','unreviewed'),(2,'idea','working'),(3,'other','done'),(4,'bug','explicit new')");
 db.exec("INSERT INTO crew_feedback_review VALUES (2,'working','2026-11-15 08:00:00'),(3,'done','2026-11-16 08:00:00'),(4,'new','2026-11-17 08:00:00')");
 db.exec(migration);
 const rows=db.prepare("SELECT id,message,status,reviewed_at FROM crew_feedback ORDER BY id").all().map(row=>({...row}));
 assert.deepEqual(rows,[
  {id:1,message:"unreviewed",status:"new",reviewed_at:null},
  {id:2,message:"working",status:"working",reviewed_at:"2026-11-15 08:00:00"},
  {id:3,message:"done",status:"done",reviewed_at:"2026-11-16 08:00:00"},
  {id:4,message:"explicit new",status:"new",reviewed_at:"2026-11-17 08:00:00"}
 ]);
 db.exec("DROP TABLE crew_feedback_review");
 db.exec("INSERT INTO crew_feedback (kind,message) VALUES ('bug','fresh')");
 assert.deepEqual({...db.prepare("SELECT id,status,reviewed_at FROM crew_feedback WHERE message='fresh'").get()},{id:5,status:"new",reviewed_at:null});
 assert.throws(()=>db.exec("UPDATE crew_feedback SET status='invalid' WHERE id=1"));
 db.close();
});
function req(method="GET",query="view=feedback",token="",data=null,origin="https://www.3sssi.com"){
 const headers={"cf-access-jwt-assertion":token};
 if(method==="POST"){headers.origin=origin;headers["content-type"]="application/json"}
 return new Request("https://www.3sssi.com/api/usage/report?"+query,{
  method,headers,body:data===null?undefined:JSON.stringify(data)
 });
}
function b64(value){return Buffer.from(JSON.stringify(value)).toString("base64url")}
async function signedAccess(overrides={}){
 const pair=await crypto.subtle.generateKey({
  name:"RSASSA-PKCS1-v1_5",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"
 },true,["sign","verify"]);
 const jwk=await crypto.subtle.exportKey("jwk",pair.publicKey);
 const header=b64({alg:"RS256",kid:"owner-key"});
 const payload=b64({iss:issuer,aud:[aud],email,exp:Math.floor(Date.now()/1000)+600,...overrides});
 const unsigned=header+"."+payload;
 const signature=await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,new TextEncoder().encode(unsigned));
 return {
  token:unsigned+"."+Buffer.from(signature).toString("base64url"),
  fetch:async url=>{
   assert.equal(url,issuer+"/cdn-cgi/access/certs");
   return new Response(JSON.stringify({keys:[{...jwk,kid:"owner-key"}]}),{status:200});
  }
 };
}
test("feedback inbox fails closed without a valid signed owner JWT, before touching D1",async()=>{
 const db=fakeDb(),api=compile(async()=>{throw Error("Unauthorized network access")});
 assert.equal((await api.onRequestGet({request:req(),env:makeEnv(db)})).status,403);
 assert.equal((await api.onRequestPost({request:req("POST","view=feedback","fake.fake.fake",{id:11,status:"done"}),env:makeEnv(db)})).status,403);
 assert.equal(db.log.length,0);
});
test("signed access validates the exact owner email and JWT audience",async()=>{
 const t=await signedAccess({email:"other@example.com"}),db=fakeDb(),api=compile(t.fetch);
 assert.equal((await api.onRequestGet({request:req("GET","view=feedback",t.token),env:makeEnv(db)})).status,403);
 const other=await signedAccess({aud:["wrong-audience"]}),wrong=compile(other.fetch);
 assert.equal((await wrong.onRequestGet({request:req("GET","view=feedback",other.token),env:makeEnv(db)})).status,403);
 assert.equal(db.log.length,0);
});
test("private listing, filtering, paging, mutations, and no-secret response",async()=>{
 const t=await signedAccess(),db=fakeDb(),api=compile(t.fetch),env=makeEnv(db);
 const noDb=await api.onRequestGet({request:req("GET","view=feedback",t.token),env:makeEnv(null)});
 assert.equal(noDb.status,503);
 const res=await api.onRequestGet({request:req("GET","view=feedback",t.token),env});
 assert.equal(res.status,200);
 assert.equal(res.headers.get("cache-control"),"no-store");
 const data=await res.json();
 assert.deepEqual(data.items.map(row=>row.id),[11,10]);
 assert.deepEqual(data.items.map(row=>row.status),["new","new"]);
 assert.equal(data.items[0].contact,"hi@example.com");
 assert.equal(data.items[0].user_id,"member-a");
 assert.equal(data.items[1].user_id,null);
 assert.equal(data.summary.new,2);
 assert.equal(data.summary.total,2);
 assert.equal((await api.onRequestGet({request:req("GET","view=feedback&before=bad",t.token),env})).status,400);
 assert.equal((await api.onRequestGet({request:req("GET","view=feedback&status=unknown",t.token),env})).status,400);
 assert.equal((await api.onRequestPost({request:req("POST","view=feedback",t.token,{id:11,status:"done"},"https://attacker.invalid"),env})).status,403);
 assert.equal((await api.onRequestPost({request:req("POST","view=feedback",t.token,{id:11,status:"hacked"}),env})).status,400);
 assert.equal((await api.onRequestPost({request:req("POST","view=feedback",t.token,{id:999,status:"done"}),env})).status,404);
 const update=await api.onRequestPost({request:req("POST","view=feedback",t.token,{id:11,status:"working"}),env});
 assert.equal(update.status,200);
 assert.deepEqual(await update.json(),{ok:true,id:11,status:"working"});
 const stored=db.sqlite.prepare("SELECT status,reviewed_at FROM crew_feedback WHERE id=11").get();
 assert.equal(stored.status,"working");
 assert.match(stored.reviewed_at,/^\d{4}-\d{2}-\d{2} /);
 const selected=await api.onRequestGet({request:req("GET","view=feedback&kind=bug&status=working",t.token),env});
 assert.deepEqual((await selected.json()).items.map(item=>item.id),[11]);
 assert.equal((await api.onRequestPost({request:req("POST","view=stats",t.token,{id:11,status:"done"}),env})).status,400);
});
test("admin endpoint stays under /usage Access route; public feedback API has no reader",()=>{
 const app=fs.readFileSync(path.join(__dirname,"../web-spa/src/App.tsx"),"utf8");
 const adapter=fs.readFileSync(path.join(__dirname,"../scripts/prepare-cloudflare.mjs"),"utf8");
 const client=fs.readFileSync(path.join(__dirname,"../web-spa/src/analytics/FeedbackInboxPage.tsx"),"utf8");
 const publicApi=fs.readFileSync(path.join(__dirname,"../functions/api/feedback.js"),"utf8");
 assert.match(app,/path="\/usage\/\*"/);
 const adminRoutes=fs.readFileSync("web-spa/src/analytics/AdminRoutes.tsx","utf8");
 assert.match(adminRoutes,/path="feedback" element=\{<FeedbackInboxPage\/>\}/);
 assert.match(adapter,/"\/usage\/feedback"/);
 assert.match(client,/\/api\/usage\/report\?/);
 assert.match(client,/credentials:"same-origin"/);
 assert.doesNotMatch(publicApi,/SELECT\s+.*FROM crew_feedback|onRequestPut|onRequestDelete/);
 assert.match(source,/verifyAccess\(request,env\)/);
 assert.match(source,/if\(view==="feedback"\)return listFeedback/);
 assert.match(source,/return updateFeedback\(request,env\)/);
});

test("additive feedback identity migration preserves legacy records and defaults to null",()=>{
 const db=new DatabaseSync(":memory:");
 try{
  db.exec(legacySchema);
  db.exec("INSERT INTO crew_feedback (kind,message,contact) VALUES ('bug','original','original@example.com')");
  db.exec(migration);
  db.exec("DROP TABLE crew_feedback_review");
  db.exec(identityMigration);
  assert.deepEqual({...db.prepare("SELECT id,message,contact,status,reviewed_at,user_id FROM crew_feedback").get()},{id:1,message:"original",contact:"original@example.com",status:"new",reviewed_at:null,user_id:null});
  db.exec("INSERT INTO crew_feedback (kind,message) VALUES ('idea','guest')");
  assert.equal(db.prepare("SELECT user_id FROM crew_feedback WHERE id=2").get().user_id,null);
 }finally{db.close()}
});
