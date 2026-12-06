import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {LANE_LIMITS,taipeiDay,nextBook,runFortuneLane,ensureDailyLanes} from "../workers/fortune-background/runner.mjs";
import {fortuneBackgroundStart,retryableGenerationError,retryableLabFailure} from "../server/koolo-fortune-background-config.mjs";
const start=Math.floor(Date.now()/1000)-100;
const env={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(start),KOOLO_PAID_GEMINI_KEY:"mock-paid-secret"};
const now=Date.now(),day=taipeiDay(now);
const step={do:async(_name,_opts,callback)=>callback(),sleep:async()=>{}};
const uuid=n=>"11111111-2222-4333-8444-"+n.toString(16).padStart(12,"0");
test("disabled rollout is inert; repeated cron creates only three deterministic daily lanes",async()=>{
 const ids=new Set();let creates=0;
 const binding={create:async({id})=>{creates++;if(ids.has(id))throw Error("duplicate");ids.add(id)},get:async id=>({status:async()=>{assert.ok(ids.has(id));return {status:"running"}}})};
 await ensureDailyLanes({...env,KOOLO_FORTUNE_BACKGROUND_START_SEC:"0",FORTUNE_WORKFLOW:binding},now);
 assert.equal(creates,0);
 await ensureDailyLanes({...env,FORTUNE_WORKFLOW:binding},now);
 await ensureDailyLanes({...env,FORTUNE_WORKFLOW:binding},now);
 assert.equal(ids.size,3);assert.equal(creates,6);
 assert.equal(fortuneBackgroundStart({}),0);assert.equal(LANE_LIMITS.reduce((a,b)=>a+b),50);
});
test("D1 selection excludes unpaid, refunded, old, failed, legacy and other-lane reports",async()=>{
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE koolo_fortune_reports(id TEXT,order_id TEXT,user_id TEXT,status TEXT,version TEXT,updated_at INTEGER); CREATE TABLE koolo_billing_orders(id TEXT,user_id TEXT,status TEXT,provider TEXT,product_kind TEXT,product_id TEXT,paid_at INTEGER); CREATE TABLE koolo_fortune_lab_reports(id TEXT,user_id TEXT,status TEXT,content_json TEXT,created_at INTEGER,updated_at INTEGER)");
 const insert=(n,status="paid",updated=start)=>{const id=uuid(n);sql.prepare("INSERT INTO koolo_billing_orders VALUES (?,'u1',?,'newebpay','fortune_report','bazi-book-v2',?)").run(id,status,updated);sql.prepare("INSERT INTO koolo_fortune_reports VALUES (?,?,'u1','generating','bazi-book28-v1',?)").run(id,id,updated)};
 insert(0,"pending");insert(3,"paid",start-1);insert(6,"refunded");insert(9);insert(1);
 const lab=(n,version,status="generating")=>sql.prepare("INSERT INTO koolo_fortune_lab_reports VALUES (?,'admin',?,?,?,?)").run(uuid(n),status,JSON.stringify({version}),start,start);
 lab(12,"bazi-private-lab-book28-progress-v1");lab(15,"bazi-private-lab-progress-v1");lab(2,"vedic-private-lab-book28-v1-progress","failed");
 const db={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args)||null})})};
 assert.deepEqual(await nextBook(db,start,0,[]),{kind:"paid",id:uuid(9),userId:"u1"});
 assert.deepEqual(await nextBook(db,start,0,["paid:"+uuid(9)]),{kind:"lab",id:uuid(12),userId:"admin"});
 assert.equal(await nextBook(db,start,0,["paid:"+uuid(9),"lab:"+uuid(12)]),null);
 assert.equal((await nextBook(db,start,1,[])).id,uuid(1));
 sql.close();
});
test("daily lanes admit at most 50 books with bounded retries and no browser",async()=>{
 let count=0;const advanced=new Map(),select=async(_db,_start,lane,seen)=>({kind:"paid",id:uuid(lane*100+seen.length),userId:"u1"});
 for(let lane=0;lane<3;lane++){
  const result=await runFortuneLane({env,day,lane,step,clock:()=>now,select,advance:async(_env,job)=>{
   const n=(advanced.get(job.id)||0)+1;advanced.set(job.id,n);
   return n===1?{status:"failed",retryable:true}:n===2?{status:"generating"}:{status:"ready"};
  }});
  assert.equal(result.admitted,LANE_LIMITS[lane]);count+=result.admitted;
 }
 assert.equal(count,50);assert.equal(advanced.size,50);assert.ok([...advanced.values()].every(n=>n===3));
 const closed=await runFortuneLane({env,day,lane:0,step,clock:()=>now+86400000,select,advance:async()=>{throw Error("must not run")}});
 assert.equal(closed.admitted,0);
});
test("two automatic retries maximum per book, permanent failures stop immediately",async()=>{
 for(const retryable of [true,false]){
  let calls=0;
  const result=await runFortuneLane({env,day,lane:0,step,clock:()=>now,select:async(_db,_start,_lane,seen)=>seen.length===0?{kind:"lab",id:uuid(0),userId:"admin"}:null,advance:async()=>{calls++;return {status:"failed",retryable}}});
  assert.equal(result.admitted,1);assert.equal(calls,retryable?3:1);
 }
});

test("background quality failures get the same bounded retry budget, not a weaker validator",()=>{
 assert.equal(retryableGenerationError(Error("QUALITY_CHECK_FAILED")),true);
 assert.equal(retryableLabFailure("QUALITY_CHECK_FAILED"),true);
 assert.equal(retryableGenerationError(Error("UPSTREAM_400")),false);
 assert.equal(retryableLabFailure("GEMINI_BLOCKED"),false);
});
