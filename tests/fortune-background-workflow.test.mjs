import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {DAILY_BOOK_LIMIT,taipeiDay,slotId,pendingBooks,claimBook,runFortuneBook,dispatchBooks} from "../workers/fortune-background/runner.mjs";
import {fortuneBackgroundStart,retryableGenerationError,retryableLabFailure,requestFortuneDispatch} from "../server/koolo-fortune-background-config.mjs";
const start=Math.floor(Date.now()/1000)-100;
const env={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(start),KOOLO_PAID_GEMINI_KEY:"mock-paid-secret"};
const now=Date.now(),day=taipeiDay(now);
const step={do:async(_name,_opts,callback)=>callback(),sleep:async()=>{}};
const uuid=n=>"11111111-2222-4333-8444-"+n.toString(16).padStart(12,"0");
function fixture(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE koolo_fortune_reports(id TEXT,order_id TEXT,user_id TEXT,status TEXT,version TEXT,updated_at INTEGER,content_json TEXT); CREATE TABLE koolo_billing_orders(id TEXT,user_id TEXT,status TEXT,provider TEXT,product_kind TEXT,product_id TEXT,paid_at INTEGER); CREATE TABLE koolo_fortune_lab_reports(id TEXT,user_id TEXT,status TEXT,content_json TEXT,created_at INTEGER,updated_at INTEGER)");
 const paid=(n,status="paid",updated=start)=>{const id=uuid(n);sql.prepare("INSERT INTO koolo_billing_orders VALUES (?,'u1',?,'newebpay','fortune_report','bazi-book-v2',?)").run(id,status,updated);sql.prepare("INSERT INTO koolo_fortune_reports VALUES (?,?,'u1','generating','bazi-book28-v1',?,?)").run(id,id,updated,JSON.stringify({chapters:{p03:"checkpoint"},lease:null}))};
 const lab=(n,version="bazi-private-lab-book28-progress-v1",status="generating",extra={})=>sql.prepare("INSERT INTO koolo_fortune_lab_reports VALUES (?,'admin',?,?,?,?)").run(uuid(n),status,JSON.stringify({version,chapters:{p03:"checkpoint"},...extra}),start,start);
 const db={prepare:q=>({bind:(...args)=>({all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}})})})};
 return {sql,db,paid,lab};
}
test("D1 selection excludes unpaid, refunded, old, failed, legacy and active claims",async()=>{
 const {sql,db,paid,lab}=fixture();
 paid(0,"pending");paid(3,"paid",start-1);paid(6,"refunded");paid(9);paid(1);
 lab(12);lab(15,"bazi-private-lab-progress-v1");lab(2,"vedic-private-lab-book28-v1-progress","failed");
 lab(4,undefined,"generating",{backgroundRun:"active"});lab(5,undefined,"generating",{lease:{until:now+60000}});
 const eligible=await pendingBooks(db,start,now,20);
 assert.deepEqual(eligible.map(x=>x.id),[uuid(1),uuid(9),uuid(12)]);
 sql.close();
});
test("concurrent slots claim distinct books; retry of a claim recovers same book; old checkpoint stays",async()=>{
 const {sql,db,paid,lab}=fixture();paid(1);lab(2);
 const [a,b]=await Promise.all([claimBook(db,start,now,slotId(day,0)),claimBook(db,start,now,slotId(day,1))]);
 assert.ok(a&&b);assert.notEqual(a.id,b.id);
 assert.deepEqual(await claimBook(db,start,now,slotId(day,0)),a);
 assert.equal(await claimBook(db,start,now,slotId(day,2)),null);
 const table=a.kind==="paid"?"koolo_fortune_reports":"koolo_fortune_lab_reports";
 const saved=JSON.parse(sql.prepare("SELECT content_json FROM "+table+" WHERE id=?").get(a.id).content_json);
 assert.equal(saved.chapters.p03,"checkpoint");assert.equal(saved.backgroundRun,slotId(day,0));
 sql.close();
});
test("a stale claim is recoverable and a user requeued failed book gets a new slot the same day",async()=>{
 const {sql,db,lab}=fixture();lab(1,undefined,"generating",{backgroundRun:"old-run"});
 sql.prepare("UPDATE koolo_fortune_lab_reports SET updated_at=?").run(Math.floor(now/1000)-601);
 const laterStart=Math.floor(now/1000)-1000;
 const a=await claimBook(db,laterStart,now,slotId(day,0));assert.equal(a.id,uuid(1));
 sql.prepare("UPDATE koolo_fortune_lab_reports SET status='failed'").run();
 assert.equal(await claimBook(db,laterStart,now,slotId(day,1)),null);
 sql.prepare("UPDATE koolo_fortune_lab_reports SET status='generating',content_json=json_remove(content_json,'$.backgroundRun')").run();
 assert.equal((await claimBook(db,laterStart,now,slotId(day,1))).id,a.id);
 sql.close();
});
test("disabled rollout is inert, and deterministic independent slots enforce 50 daily admissions",async()=>{
 const ids=new Set();let created=0;
 const binding={get:async id=>{if(!ids.has(id))throw Error("missing");return {id}},createBatch:async batch=>batch.filter(x=>{if(ids.has(x.id))return false;ids.add(x.id);created++;return true})};
 const e={...env,FORTUNE_WORKFLOW:binding},pending=async()=>[1,2,3];
 assert.equal(await dispatchBooks({...e,KOOLO_FORTUNE_BACKGROUND_START_SEC:"0"},now,pending),0);
 assert.equal(await dispatchBooks(e,now,async()=>[]),0);
 for(let i=0;i<20;i++)await dispatchBooks(e,now,pending);
 assert.equal(created,DAILY_BOOK_LIMIT);assert.equal(ids.size,50);
 assert.equal(await dispatchBooks(e,now,pending),0);
 assert.equal(fortuneBackgroundStart({}),0);
});
test("each durable instance claims one book only; bounded retries and no browser",async()=>{
 for(const retryable of [true,false]){
  let claims=0,calls=0;const id=slotId(day,0);
  const result=await runFortuneBook({env,day,slot:0,instanceId:id,step,clock:()=>now,claim:async()=>{claims++;return {kind:"lab",id:uuid(0),userId:"admin"}},advance:async(_env,_job,runId)=>{assert.equal(runId,id);calls++;return {status:"failed",retryable}}});
  assert.equal(claims,1);assert.equal(calls,retryable?3:1);assert.equal(result.status,"failed");
 }
 let calls=0;
 const result=await runFortuneBook({env,day,slot:1,instanceId:slotId(day,1),step,clock:()=>now,claim:async()=>({kind:"paid",id:uuid(1),userId:"u1"}),advance:async()=>({status:++calls===25?"ready":"generating"})});
 assert.equal(result.status,"ready");assert.equal(calls,25);
 const closed=await runFortuneBook({env,day,slot:2,instanceId:slotId(day,2),step,clock:()=>now+86400000,claim:async()=>{throw Error("must not claim")}});
 assert.equal(closed.status,"empty");
});
test("background quality failures get the same bounded retry budget, not a weaker validator",()=>{
 assert.equal(retryableGenerationError(Error("QUALITY_CHECK_FAILED")),true);
 assert.equal(retryableLabFailure("QUALITY_CHECK_FAILED"),true);
 assert.equal(retryableGenerationError(Error("UPSTREAM_400")),false);
 assert.equal(retryableLabFailure("GEMINI_BLOCKED"),false);
});

test("optional private dispatcher fails safely and is disabled outside rollout",async()=>{
 let calls=0;
 const e={...env,FORTUNE_BACKGROUND:{fetch:async(url,opts)=>{
  calls++;assert.equal(url,"https://fortune-background.internal/dispatch");assert.equal(opts.method,"POST");return new Response(null,{status:204});
 }}};
 assert.equal(await requestFortuneDispatch(env),false);
 assert.equal(await requestFortuneDispatch({...e,KOOLO_FORTUNE_BACKGROUND_START_SEC:"0"}),false);
 assert.equal(calls,0);assert.equal(await requestFortuneDispatch(e),true);assert.equal(calls,1);
 assert.equal(await requestFortuneDispatch({...e,FORTUNE_BACKGROUND:{fetch:async()=>new Response(null,{status:503})}}),false);
 assert.equal(await requestFortuneDispatch({...e,FORTUNE_BACKGROUND:{fetch:async()=>{throw Error("unavailable")}}}),false);
});
