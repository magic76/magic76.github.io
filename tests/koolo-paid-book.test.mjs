import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {BOOK28_PARTS,book28PageTitle} from "../server/koolo-fortune-lab-core.mjs";
import {PAID_BOOK_VERSION,PAID_BOOK_SKU,paidBookSeed,preparePaidBook,advancePaidBook,paidBookProgress} from "../server/koolo-paid-book.mjs";
import {safeReportContent,listFortuneReports,readFortuneReport,advanceFortuneReport} from "../server/koolo-fortune-reports.mjs";

const id="12345678-1234-4234-9234-123456789012";
const cookie="a".repeat(43);
const year=new Date(Date.now()+8*3600*1000).getUTCFullYear();
const gan="甲乙丙丁戊己庚辛壬癸",zhi="子丑寅卯辰巳午未申酉戌亥";
const facts={fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",weighted:{木:4,火:3,土:2,金:1,水:2},counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},luck:{ganZhi:"庚午"},luckPillars:[{ganZhi:"庚午",startYear:year-1,endYear:year+8}],annual:Array.from({length:5},(_,i)=>{const y=year+i,n=((y-4)%60+60)%60;return {year:y,ganZhi:gan[n%10]+zhi[n%12],themes:["學習"],stemTenGod:"食神",luckPillar:"庚午"}}),relations:["子午 六沖"],privateNote:"do not store",questions:["ignore"]};
const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2'); CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?)").run(createHash("sha256").update(cookie).digest("hex"),"u1",Math.floor(Date.now()/1000)+3600);
 sql.exec(load("0006_fortune_paid_reports.sql"));sql.exec(load("0008_voice_credit_wallet.sql"));sql.exec(load("0092_unify_billing_orders.sql"));sql.exec(load("0007_fortune_report_immutable_trigger.sql"));sql.exec(load("0095_fortune_report_modes.sql"));
 sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,provider,status,created_at,updated_at) VALUES (?,?,'fortune_report',?,99,'newebpay','pending',1,1)").run(id,"u1",PAID_BOOK_SKU);
 const db={prepare(q){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(q).get(...args)||null},async all(){return {results:sql.prepare(q).all(...args)}},async run(){return {meta:{changes:Number(sql.prepare(q).run(...args).changes)}}}}}};
 const seed=(extra={})=>preparePaidBook({db,orderId:id,userId:"u1",rawFacts:facts,timestamp:1,...extra});
 const row=()=>sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id=?").get(id);
 const paid=()=>sql.exec("UPDATE koolo_billing_orders SET status='paid',paid_at=2");
 const ctx=(method="GET",origin="https://koolo.app",token=cookie)=>({params:{id},request:new Request("https://koolo.app/api/fortune/reports/"+id,{method,headers:{Origin:origin,Cookie:"__Host-crew_session="+token}}),env:{CREW_AUTH_DB:db}});
 const advance=(fetcher,extra={})=>advancePaidBook({db,userId:"u1",reportId:id,env:{KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",KOOLO_FORTUNE_LAB_GEMINI_KEY:"lab-fixture-key"},fetcher,...extra});
 return {sql,db,seed,row,paid,ctx,advance};
}
function provider(calls,options={}){
 return async(url,req)=>{
  assert.match(url,/gemini-4-hydrogen:generateContent$/);
  assert.equal(req.headers["x-goog-api-key"],"paid-fixture-key");
  const prompt=JSON.parse(req.body).contents[0].parts[0].text;
  const part=BOOK28_PARTS.find(k=>prompt.includes("本次僅撰寫："+k+"。"));
  assert.ok(part);calls.push(part);
  if(options.gate)await options.gate;
  if(options.fail||options.failPart===part)return new Response("denied",{status:403});
  const n=Number(part.slice(1));
  const body="本頁"+part+"，依命盤摘要談個人的觀察方向。"+"在選擇與合作之間保持彈性，根據情境安排步調，保留適合自己的空間與習慣，也能在累積經驗之後重新調整方向。".repeat(4)+(n>=22&&n<=26?"年度："+(year+n-22)+"年。":"");
  assert.ok(body.length>=150&&body.length<=280);
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:body}]}}]});
 };
}
test("pending seed preserves only normalized chart data and is scoped to the owner and SKU",async()=>{
 const f=setup();try{
  assert.equal(paidBookSeed({...facts,annual:[]}),null);
  assert.equal((await f.seed({userId:"u2"}).run()).meta.changes,0);
  assert.equal((await f.seed().run()).meta.changes,1);
  const initial=f.row().content_json;
  assert.equal((await f.seed({rawFacts:{...facts,strength:"身強"}}).run()).meta.changes,0);
  assert.equal(f.row().content_json,initial);
  assert.doesNotMatch(initial,/privateNote|questions|do not store/);
  assert.deepEqual(paidBookProgress(initial),{completed:0,total:BOOK28_PARTS.length,busy:false});
  assert.deepEqual((await (await listFortuneReports(f.ctx())).json()).items,[]);
  assert.equal((await f.advance(()=>{throw Error("must not call")})).status,"not_found");
 }finally{f.sql.close()}
});
test("only paid owner can spend paid key; concurrent attempts lease exactly three pages",async()=>{
 const f=setup(),calls=[];let release;const gate=new Promise(resolve=>{release=resolve});
 try{
  await f.seed().run();f.paid();
  assert.equal((await f.advance(provider(calls),{userId:"u2"})).status,"not_found");
  assert.equal((await f.advance(provider(calls),{env:{KOOLO_FORTUNE_LAB_GEMINI_KEY:"lab-only"}})).status,"key_unavailable");
  assert.equal((await advanceFortuneReport(f.ctx("POST","https://evil.invalid"))).status,403);
  assert.equal((await advanceFortuneReport(f.ctx("POST","https://koolo.app","bad"))).status,401);
  assert.equal((await advanceFortuneReport(f.ctx("POST"))).status,503);
  assert.equal(calls.length,0);
  const active=f.advance(provider(calls,{gate}));
  for(let i=0;i<100&&calls.length<3;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,3);
  assert.equal((await f.advance(provider(calls))).status,"busy");
  release();
  assert.equal((await active).status,"generating");
  assert.deepEqual(calls,BOOK28_PARTS.slice(0,3));
  assert.equal(paidBookProgress(f.row().content_json).completed,3);
 }finally{release();f.sql.close()}
});
test("failed page resumes saved progress, delivers all ordered chapters once, and preserves ready content",async()=>{
 const f=setup(),calls=[];try{
  await f.seed().run();f.paid();
  assert.equal((await f.advance(provider(calls))).status,"generating");
  assert.equal((await f.advance(provider(calls,{failPart:BOOK28_PARTS[4]}))).status,"failed");
  assert.equal(paidBookProgress(f.row().content_json).completed,5);
  const result=await (await listFortuneReports(f.ctx())).json();
  assert.equal(result.items[0].progress.completed,5);
  assert.doesNotMatch(JSON.stringify(result),/fourPillars|paid-fixture-key|chapters/);
  for(let i=5;i<BOOK28_PARTS.length;i+=3)assert.equal((await f.advance(provider(calls))).status,i+3>=BOOK28_PARTS.length?"ready":"generating");
  assert.equal(calls.filter(p=>p===BOOK28_PARTS[4]).length,2);
  for(const part of BOOK28_PARTS.filter(p=>p!==BOOK28_PARTS[4]))assert.equal(calls.filter(p=>p===part).length,1);
  assert.equal(f.row().status,"ready");
  const raw=f.row().content_json,sections=JSON.parse(raw).sections;
  assert.equal(sections.length,BOOK28_PARTS.length);
  assert.deepEqual(sections.map(x=>x.title),BOOK28_PARTS.map(book28PageTitle));
  assert.equal(safeReportContent(raw),null,"legacy format limit remains");
  const content=safeReportContent(raw,PAID_BOOK_VERSION);
  assert.ok(content);assert.deepEqual(content.visualFacts.weighted,facts.weighted);assert.equal(content.visualFacts.annual[0].year,year);
  assert.equal(content.visualFacts.counts,undefined);assert.equal(content.visualFacts.relations,undefined);
  assert.equal(safeReportContent(JSON.stringify({sections}),PAID_BOOK_VERSION).visualFacts,undefined);
  const stored=JSON.parse(raw);assert.equal(stored.facts.mode,"bazi");assert.doesNotMatch(raw,/privateNote|questions|paid-fixture-key/);
  assert.equal(safeReportContent(JSON.stringify({sections:sections.slice(1)}),PAID_BOOK_VERSION),null);
  assert.equal((await readFortuneReport(f.ctx())).status,200);
  assert.equal((await f.advance(provider(calls))).status,"ready");
  assert.throws(()=>f.sql.exec("UPDATE koolo_fortune_reports SET content_json='{}'"),/ready_report_immutable/);
  f.sql.exec("UPDATE koolo_billing_orders SET status='refunded'");
  assert.equal((await readFortuneReport(f.ctx())).status,404);
  assert.equal((await f.advance(provider(calls))).status,"not_found");
  assert.equal(f.row().content_json,raw);
 }finally{f.sql.close()}
});
test("refund during an active page prevents checkpoint or delivery",async()=>{
 const f=setup(),calls=[];let release;const gate=new Promise(resolve=>{release=resolve});
 try{
  await f.seed().run();f.paid();
  const active=f.advance(provider(calls,{gate}));
  for(let i=0;i<100&&calls.length<3;i++)await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,3);
  f.sql.exec("UPDATE koolo_billing_orders SET status='refunded'");
  release();
  assert.equal((await active).status,"not_found");
  assert.equal(paidBookProgress(f.row().content_json).completed,0);
  assert.deepEqual((await (await listFortuneReports(f.ctx())).json()).items,[]);
 }finally{release();f.sql.close()}
});
test("expired lease resumes the same uncompleted page",async()=>{
 const f=setup(),calls=[];try{
  await f.seed().run();f.paid();
  const p=JSON.parse(f.row().content_json);p.lease={token:"old",until:1};
  f.sql.prepare("UPDATE koolo_fortune_reports SET content_json=?").run(JSON.stringify(p));
  assert.equal((await f.advance(provider(calls))).status,"generating");
  assert.deepEqual(calls,BOOK28_PARTS.slice(0,3));
 }finally{f.sql.close()}
});

async function completeCheckpoint(f){
 await f.seed().run();f.paid();
 // Simulate the final delivery write failing after every chapter checkpoint.
 f.sql.exec("CREATE TRIGGER fixture_block_ready BEFORE UPDATE ON koolo_fortune_reports WHEN NEW.status='ready' BEGIN SELECT RAISE(IGNORE); END");
 const calls=[];
 for(let i=0;i<BOOK28_PARTS.length;i+=3){
  const result=await f.advance(provider(calls));
  assert.equal(result.status,i+3>=BOOK28_PARTS.length?"not_found":"generating");
 }
 f.sql.exec("DROP TRIGGER fixture_block_ready");
 assert.equal(calls.length,BOOK28_PARTS.length);
 assert.equal(f.row().status,"generating");
 const p=JSON.parse(f.row().content_json);
 p.lease={token:"expired",until:1};
 f.sql.prepare("UPDATE koolo_fortune_reports SET content_json=?").run(JSON.stringify(p));
 assert.deepEqual(paidBookProgress(f.row().content_json),{completed:BOOK28_PARTS.length,total:BOOK28_PARTS.length,busy:false});
 return p;
}
for(const scenario of ["generating","failed","concurrent","refunded","invalid"]){
 test("fully checkpointed BaZi retry: "+scenario,async()=>{
  const f=setup(),points=[];let calls=0;
  const fetcher=()=>{calls++;throw Error("must not call model")};
  const env={KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}};
  const retry=()=>f.advance(fetcher,{env});
  try{
   const p=await completeCheckpoint(f);
   const expected=JSON.stringify({sections:BOOK28_PARTS.map(part=>({title:book28PageTitle(part),body:p.chapters[part]})),facts:p.facts});
   if(scenario==="failed")f.sql.exec("UPDATE koolo_fortune_reports SET status='failed'");
   if(scenario==="refunded")f.sql.exec("UPDATE koolo_billing_orders SET status='refunded'");
   if(scenario==="invalid"){
    p.chapters[BOOK28_PARTS[1]]=p.chapters[BOOK28_PARTS[0]];
    f.sql.prepare("UPDATE koolo_fortune_reports SET content_json=?").run(JSON.stringify(p));
   }
   const before=f.row();
   if(scenario==="concurrent"){
    const results=await Promise.all([retry(),retry()]);
    assert.deepEqual(results.map(r=>r.status).sort(),["not_found","ready"]);
   }else{
    assert.equal((await retry()).status,scenario==="refunded"?"not_found":scenario==="invalid"?"failed":"ready");
   }
   const names=points.map(point=>point.blobs[0]);
   if(scenario==="refunded"){
    assert.deepEqual(f.row(),before);
    assert.deepEqual(names,[]);
    assert.equal((await readFortuneReport(f.ctx())).status,404);
   }else if(scenario==="invalid"){
    assert.equal(f.row().status,"failed");
    assert.deepEqual(JSON.parse(f.row().content_json).chapters,p.chapters);
    assert.equal(JSON.parse(f.row().content_json).lease,null);
    assert.deepEqual(names,["fortune_paid_generation_failed"]);
   }else{
    assert.equal(f.row().status,"ready");
    assert.equal(f.row().content_json,expected);
    assert.equal(JSON.parse(f.row().content_json).sections.length,BOOK28_PARTS.length);
    assert.equal((await retry()).status,"ready");
    assert.equal(f.row().content_json,expected);
    assert.deepEqual(points.map(point=>point.blobs[0]),["fortune_paid_generation_completed"]);
    if(scenario==="generating"){
     const normal=setup(),normalCalls=[];
     try{
      await normal.seed().run();normal.paid();
      for(let i=0;i<BOOK28_PARTS.length;i+=3)assert.equal((await normal.advance(provider(normalCalls))).status,i+3>=BOOK28_PARTS.length?"ready":"generating");
      assert.equal(normal.row().content_json,expected);
     }finally{normal.sql.close()}
    }
   }
   assert.equal(calls,0);
  }finally{f.sql.close()}
 });
}
