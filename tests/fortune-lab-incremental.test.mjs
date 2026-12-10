import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {labPost,labGet,advanceLabReport} from "../server/koolo-fortune-report-lab.mjs";
import {PARTS,normalizeLabFacts,generateLabPart,labPartPrompt,BOOK28_PARTS,BOOK28_VERSION,normalizeBook28Facts,paidModeParts,normalizePaidModeBookFacts} from "../server/koolo-fortune-lab-core.mjs";

const UUID="11111111-2222-4333-8444-555555555555";
const USER="22222222-2222-4333-8444-555555555555";
const YEAR=new Date(Date.now()+8*3600*1000).getUTCFullYear();
const facts={
 fourPillars:"甲子 乙丑 丙寅 丁卯",dayMaster:"丙",dayMasterElement:"火",strength:"中和",
 weighted:{木:4,火:3,土:2,金:1,水:2},
 counts:{resource:3,output:1,officer:2,directWealth:1,indirectWealth:2},
 luck:{ganZhi:"庚午"},
 annual:[0,1,2].map((n)=>({year:YEAR+n,ganZhi:["丙午","丁未","戊申"][n],themes:["學習"]})),
 relations:["子午 六沖"]
};
const env=(db,fetcher)=>({CREW_AUTH_DB:db,
 KOOLO_FORTUNE_LAB_GEMINI_KEY:"private-test-key-long-enough",
 KOOLO_PAID_GEMINI_KEY:"paid-fixture-key-long-enough",
 KOOLO_FORTUNE_LAB_MODEL:"gemini-3.5-flash",
 FORTUNE_LAB_TEST_FETCH:fetcher});
const req=(body)=>new Request("https://koolo.app/api/fortune/report-lab",{
 method:"POST",headers:{"Content-Type":"application/json","Origin":"https://koolo.app",
  "Cookie":"__Host-crew_session="+"a".repeat(43)},body:JSON.stringify(body)
});
const getReq=(id)=>new Request("https://koolo.app/api/fortune/report-lab?report="+id,{
 headers:{"Cookie":"__Host-crew_session="+"a".repeat(43)}});
const post=(database,fetcher,body)=>labPost({request:req(body),env:env(database,fetcher),verifyAdmin:async()=>true});
const get=(database,id)=>labGet({request:getReq(id),env:env(database),verifyAdmin:async()=>true});
function database(){
 const db={row:null,statements:[],prepare(sql){
  db.statements.push(sql);
  return {bind(...args){
   return {
    async first(){
     if(sql.includes("FROM crew_auth_sessions"))return {user_id:USER};
     if(sql.includes("FROM koolo_fortune_lab_reports WHERE user_id=? AND request_id=?"))
      return db.row&&db.row.user_id===args[0]&&db.row.request_id===args[1]?{...db.row}:null;
     if(sql.includes("FROM koolo_fortune_lab_reports WHERE id=? AND user_id=?"))
      return db.row&&db.row.id===args[0]&&db.row.user_id===args[1]?{...db.row}:null;
     return null;
    },
    async all(){return {results:db.row?[{...db.row}]:[]}},
    async run(){
     if(sql.startsWith("INSERT INTO koolo_fortune_lab_reports")){
      if(db.row)return {meta:{changes:0}};
      db.row={id:args[0],user_id:args[1],request_id:args[2],status:"generating",
       model:args[3],content_json:args[4],created_at:args[5],updated_at:args[6],
       prompt_tokens:0,output_tokens:0};
      return {meta:{changes:1}};
     }
     if(sql.includes("AND created_at<? AND updated_at<?"))return {meta:{changes:0}};
     if(!db.row)return {meta:{changes:0}};
     if(sql.includes("SET status='generating',created_at=?")){
      if(db.row.id!==args[2]||db.row.user_id!==args[3]||db.row.status!=="failed")
       return {meta:{changes:0}};
      if(args.length>4&&db.row.content_json!==args[4])return {meta:{changes:0}};
      Object.assign(db.row,{status:"generating",created_at:args[0],updated_at:args[1]});
      if(sql.includes("json_remove")){const obj=JSON.parse(db.row.content_json);delete obj.backgroundRun;db.row.content_json=JSON.stringify(obj);}
      return {meta:{changes:1}};
     }
     if(sql.includes("SET status='generating',model=?")){
      if(db.row.status!=="failed")return {meta:{changes:0}};
      db.row.status="generating";db.row.model=args[0];
      db.row.created_at=args[1];db.row.updated_at=args[2];
      if(!args[3])db.row.content_json=null;
      else db.row.content_json=db.row.content_json||args[4];
      return {meta:{changes:1}};
     }
     if(sql.includes("SET content_json=?,updated_at=?")){
      if(db.row.status!=="generating"||db.row.id!==args[2]||db.row.user_id!==args[3]||
       db.row.content_json!==args[4])return {meta:{changes:0}};
      db.row.content_json=args[0];db.row.updated_at=args[1];
      return {meta:{changes:1}};
     }
     if(sql.includes("SET status=?,model=?,content_json=?")){
      if(db.row.status!=="generating"||db.row.content_json!==args[8])
       return {meta:{changes:0}};
      Object.assign(db.row,{status:args[0],model:args[1],content_json:args[2],
       prompt_tokens:args[3],output_tokens:args[4],updated_at:args[5]});
      return {meta:{changes:1}};
     }
     if(sql.includes("SET status='failed',content_json=?")){
      if(db.row.status!=="generating"||db.row.content_json!==args[4])
       return {meta:{changes:0}};
      db.row.status="failed";db.row.content_json=args[0];db.row.updated_at=args[1];
      return {meta:{changes:1}};
     }
     throw Error("Unexpected SQL: "+sql);
    }
   };
  }};
 }};
 return db;
}
function provider({calls=[],failAt=null,alwaysFailPart=null}={}){
 return async(_url,options)=>{
  const prompt=JSON.parse(options.body).contents[0].parts[0].text;
  const part=PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));
  assert.ok(part,"each AI request must ask for exactly one chapter");
  const config=JSON.parse(options.body).generationConfig;
  assert.equal(config.maxOutputTokens,6144);
  assert.equal(config.responseMimeType,undefined,"single chapter needs no JSON wrapper");
  assert.equal(config.thinkingConfig?.thinkingLevel,"MINIMAL");
  calls.push(part);
  if(alwaysFailPart===part||(failAt&&calls.length===failAt))
   return new Response("upstream unavailable",{status:503});
  const txt=("依據丙火日主、木火互動與五行配置，這個人可能在面對選擇時同時重視效率和關係，適合透過觀察實際情況建立自己更舒服的節奏，而不是預設任何人生經歷。").repeat(4)+
   " 觀察年份 "+YEAR+" 年的節奏，重點是選擇與調整。本章專注於 "+part+" 的獨特面向。";
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:txt}]},finishReason:"STOP"}],
   usageMetadata:{promptTokenCount:87,candidatesTokenCount:210}}),{
    headers:{"Content-Type":"application/json"},status:200});
 };
}
test("a new report returns immediately; seven bounded chapters commit one at a time",async()=>{
 const db=database(),calls=[];
 const ai=provider({calls});
 let response=await post(db,ai,{requestId:UUID,facts,pipeline:"chapters"});
 assert.equal(response.status,202);
 let {report}=await response.json();
 assert.equal(report.progress.completed,0);
 assert.equal(calls.length,0,"create must not block on Gemini");
 assert.equal(db.row.status,"generating");
 const id=report.id;
 for(let i=0;i<PARTS.length;i++){
  response=await post(db,ai,{action:"advance",reportId:id});
  assert.equal(response.status,i===PARTS.length-1?201:202);
  report=(await response.json()).report;
  if(i<PARTS.length-1){
   assert.equal(report.progress.completed,i+1);
   assert.equal(JSON.parse(db.row.content_json).chapters[PARTS[i]].length>=150,true);
  }
 }
 assert.deepEqual(calls,PARTS);
 assert.equal(report.status,"ready");
 assert.equal(report.version,"bazi-private-lab-v2");
 assert.equal(Object.keys(report.chapters).length,7);
 assert.equal(report.usage.outputTokens,1470);
 assert.equal((await get(db,id)).status,200);
 assert.equal((await post(db,ai,{action:"advance",reportId:id})).status,200,
  "a repeated advance must never regenerate a ready report");
 assert.equal(calls.length,7);
 assert.ok(db.statements.every(s=>!/koolo_fortune_orders|koolo_voice_wallets/.test(s)));
});
test("a failed third chapter preserves the first two and retry never repeats them",async()=>{
 const db=database(),calls=[],ai=provider({calls,alwaysFailPart:"career"});
 const start=await post(db,ai,{requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 await post(db,ai,{action:"advance",reportId:id});
 await post(db,ai,{action:"advance",reportId:id});
 const fail=await post(db,ai,{action:"advance",reportId:id});
 assert.equal(fail.status,200,"expected provider failure is a JSON report outcome, not an edge 502");
 assert.equal(fail.headers.get("X-Koolo-Fortune-Lab-API"),"v1");
 const failure=(await fail.json()).report;
 assert.equal(failure.status,"failed");
 assert.equal(failure.progress.lastFailure,"GEMINI_UPSTREAM_503");
 assert.equal(db.row.status,"failed");
 assert.equal(JSON.parse(db.row.content_json).chapters.preface.length>150,true);
 assert.equal(JSON.parse(db.row.content_json).chapters.personality.length>150,true);
 const checkpoint=(await (await get(db,id)).json()).report.progress;
 assert.equal(checkpoint.completed,2);
 let resumed=await post(db,provider({calls}),{action:"advance",reportId:id});
 assert.equal(resumed.status,202);
 assert.equal((await resumed.json()).report.progress.completed,3);
 for(let i=3;i<7;i++)resumed=await post(db,provider({calls}),{action:"advance",reportId:id});
 assert.equal(resumed.status,201);
 assert.deepEqual(calls,["preface","personality","career","career","career","relationships","timing","letter","plan"]);
});
test("a live per-chapter D1 lease prevents concurrent Gemini charges; expired leases recover",async()=>{
 const db=database(),calls=[];
 const start=await post(db,()=>{throw Error("create must not call provider")},{
  requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 let release;
 const blocked=async(url,options)=>{
  const wait=new Promise(resolve=>{release=resolve});
  await wait;
  return provider({calls})(url,options);
 };
 const first=post(db,blocked,{action:"advance",reportId:id});
 for(let i=0;i<100&&!release;i++)await new Promise(resolve=>setTimeout(resolve,1));
 assert.equal(typeof release,"function");
 const second=await post(db,provider({calls}),{action:"advance",reportId:id});
 assert.equal(second.status,202);
 assert.equal((await second.json()).report.progress.busy,true);
 assert.equal(calls.length,0);
 release();
 assert.equal((await first).status,202);
 assert.deepEqual(calls,["preface"]);
 const snapshot=JSON.parse(db.row.content_json);
 snapshot.lease={token:"previous-aborted-invocation",until:Date.now()-1000};
 db.row.content_json=JSON.stringify(snapshot);
 const recovered=await post(db,provider({calls}),{action:"advance",reportId:id});
 assert.equal(recovered.status,202);
 assert.equal((await recovered.json()).report.progress.completed,2);
 assert.deepEqual(calls,["preface","personality"]);
});
test("ready legacy rows remain accessible, while unauthenticated or foreign resumes fail closed",async()=>{
 const db=database();
 const start=await post(db,provider(),{requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 const foreign=await labPost({request:req({action:"advance",reportId:id}),
  env:env(db,provider()),verifyAdmin:async()=>false});
 assert.equal(foreign.status,404);
 const unknown="aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
 assert.equal((await post(db,provider(),{action:"advance",reportId:unknown})).status,404);
 const noCookie=new Request("https://koolo.app/api/fortune/report-lab",{method:"POST",
  headers:{"Origin":"https://koolo.app","Content-Type":"application/json"},
  body:JSON.stringify({action:"advance",reportId:id})});
 assert.equal((await labPost({request:noCookie,env:env(db,provider()),verifyAdmin:async()=>true})).status,401);
 assert.ok(labPartPrompt(normalizeLabFacts(facts),"letter").includes("內在真正想得到"));
 await assert.rejects(generateLabPart(normalizeLabFacts(facts),"bad",{
  key:"only-test-key",model:"gemini-3.5-flash",fetcher:provider()
 }),/INVALID_PART/);
});

test("a transient upstream 503 retries once within the same chapter and checkpoints success",async()=>{
 const db=database(),calls=[],ai=provider({calls,failAt:1});
 const start=await post(db,ai,{requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 const response=await post(db,ai,{action:"advance",reportId:id});
 assert.equal(response.status,202);
 const data=(await response.json()).report;
 assert.equal(data.status,"generating");
 assert.equal(data.progress.completed,1);
 assert.deepEqual(calls,["preface","preface"]);
 assert.equal(db.row.status,"generating");
 assert.ok(JSON.parse(db.row.content_json).chapters.preface);
 assert.equal(JSON.parse(db.row.content_json).lastFailure,null);
});

test("plain-text chapter avoids invalid JSON and the first passage is checkpointed",async()=>{
 const normalized=normalizeLabFacts(facts);
 assert.doesNotMatch(labPartPrompt(normalized,"preface"),/只回傳 JSON 物件/);
 assert.match(labPartPrompt(normalized,"preface"),/只輸出本章完整的繁體中文正文/);
 const raw=("依據日主丙火與原局五行木火較旺的線索，你在面對選擇時可能偏向把實際做法、人的感受和長期節奏一起考量。").repeat(4);
 let upstreamCalls=0;
 const reply=await generateLabPart(normalized,"preface",{
  key:"only-test-key",model:"gemini-3.5-flash",
  fetcher:async(_url,opt)=>{
   upstreamCalls++;
   assert.equal(JSON.parse(opt.body).generationConfig.responseMimeType,undefined);
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:raw}]},finishReason:"STOP"}],
    usageMetadata:{promptTokenCount:100,candidatesTokenCount:200}}),{status:200});
  }
 });
 assert.equal(reply.text,raw);
 assert.equal(reply.finishReason,"STOP");
 assert.equal(upstreamCalls,1);
});

test("Gemini MAX_TOKENS does not save an incomplete first chapter; same report resumes",async()=>{
 const db=database(),calls=[],normalized=normalizeLabFacts(facts);
 const truncated=async(_url,opt)=>{
  const prompt=JSON.parse(opt.body).contents[0].parts[0].text;
  const part=PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));
  calls.push(part);
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"不完整的正文".repeat(35)}]},
   finishReason:"MAX_TOKENS"}],usageMetadata:{promptTokenCount:190,candidatesTokenCount:6144}}),{status:200});
 };
 const start=await post(db,truncated,{requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 const failed=await post(db,truncated,{action:"advance",reportId:id});
 assert.equal(failed.status,200);
 assert.equal((await failed.json()).report.progress.lastFailure,"GEMINI_TRUNCATED");
 assert.equal(db.row.status,"failed");
 assert.deepEqual(JSON.parse(db.row.content_json).chapters,{});
 assert.deepEqual(calls,["preface"],"do not retry truncated provider output automatically");
 const recovered=await post(db,provider({calls}),{action:"advance",reportId:id});
 assert.equal(recovered.status,202);
 assert.equal((await recovered.json()).report.progress.completed,1);
 assert.deepEqual(calls,["preface","preface"]);
 assert.equal(JSON.parse(db.row.content_json).lastFailure,null);
});

test("malformed legacy JSON is refused, but valid legacy JSON remains readable",async()=>{
 const normalized=normalizeLabFacts(facts);
 const request=async text=>generateLabPart(normalized,"preface",{
  key:"only-test-key",model:"gemini-3.5-flash",fetcher:async()=>new Response(
   JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason:"STOP"}]}),{status:200})
 });
 await assert.rejects(request('{"preface":"不完整'),/UPSTREAM_INVALID_FORMAT/);
 const passage=("丙火日主與木火生助的配置，呈現重視效率與關係、願意持續調整節奏的傾向。").repeat(5);
 const generated=await request(JSON.stringify({preface:passage}));
 assert.equal(generated.text,passage);
});

test("slow primary switches to Flash-Lite within one bounded chapter, preserving the report quality gate",async()=>{
 const normalized=normalizeLabFacts(facts),calls=[];
 const passage=("丙火日主與原局木火互動，讓你在面對挑戰時可能更在意穩定節奏與清晰分工。").repeat(6);
 const result=await generateLabPart(normalized,"letter",{
  key:"only-test-key",model:"gemini-3.5-flash",timeoutMs:180,
  fetcher:async(url,options)=>{
   const model=url.split("/models/")[1].split(":")[0];
   calls.push(model);
   const config=JSON.parse(options.body).generationConfig;
   assert.equal(config.thinkingConfig.thinkingLevel,"MINIMAL");
   assert.match(JSON.parse(options.body).contents[0].parts[0].text,/本次僅撰寫：letter/);
   if(model==="gemini-3.5-flash"){
    // Match a real fetch that is cancelled when the provider stalls.
    return new Promise((_,reject)=>{
     if(options.signal.aborted)reject(new DOMException("Aborted","AbortError"));
     else options.signal.addEventListener("abort",()=>reject(new DOMException("Aborted","AbortError")),{once:true});
    });
   }
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:passage}]},finishReason:"STOP"}],
    usageMetadata:{promptTokenCount:220,candidatesTokenCount:240}}),{status:200});
  }
 });
 assert.deepEqual(calls,["gemini-3.5-flash","gemini-3.5-flash-lite"]);
 assert.equal(result.model,"gemini-3.5-flash-lite");
 assert.equal(result.text,passage);
 assert.equal(result.usage.outputTokens,240);
});

test("every chapter prompt is concise, fact-grounded, and preserves the chapter direction",()=>{
 const normalized=normalizeLabFacts(facts);
 for(const part of PARTS){
  const prompt=labPartPrompt(normalized,part);
  assert.ok(prompt.length<1000,part+" request should avoid repeating full-book instructions");
  assert.ok(prompt.includes("四柱")||prompt.includes("命盤摘要"));
  assert.match(prompt,/不虛構|不要虛構/);
  assert.match(prompt,/本章 210 至 340/);
 }
 assert.match(labPartPrompt(normalized,"letter"),/內在真正想得到/);
});

test("report list includes chapter counts but not private chart facts",async()=>{
 const db=database(),ai=provider();
 const start=await post(db,ai,{requestId:UUID,facts,pipeline:"chapters"});
 const id=(await start.json()).report.id;
 for(let i=0;i<5;i++)await post(db,ai,{action:"advance",reportId:id});
 const request=new Request("https://koolo.app/api/fortune/report-lab?list=1",{
  headers:{"Cookie":"__Host-crew_session="+"a".repeat(43)}
 });
 const response=await labGet({request,env:env(db,ai),verifyAdmin:async()=>true});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.equal(data.items[0].progress.completed,5);
 assert.equal(data.items[0].progress.total,7);
 assert.equal(data.items[0].id,id);
 assert.equal(Object.hasOwn(data.items[0],"facts"),false);
 assert.equal(Object.hasOwn(data.items[0],"content_json"),false);
 assert.doesNotMatch(JSON.stringify(data),/fourPillars|dayMaster/);
});

test("personal 28-page pipeline checkpoints all 25 pages, resumes, and opens without regeneration",async()=>{
 const pillars=[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}];
 const real={...facts,luckPillars:pillars,annual:Array.from({length:5},(_,i)=>{
  const year=YEAR+i,cycle=((year-4)%60+60)%60;
  return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],stemTenGod:"正印",luckPillar:"庚午"};
 })};
 assert.equal(normalizeBook28Facts({...real,annual:real.annual.slice(0,4)}),null);
 assert.equal(normalizeBook28Facts({...real,luckPillars:[]}),null);
 assert.equal(normalizeBook28Facts({...real,annual:real.annual.map((v,i)=>i===4?{...v,ganZhi:"錯誤"}:v)}),null);
 const db=database(),calls=[];let fail=true,repairP09=false;
 const ai=async(url,options)=>{
  assert.match(url,/\/models\/gemini-4-hydrogen:generateContent$/);
  assert.equal(options.headers["x-goog-api-key"],"paid-fixture-key-long-enough");
  const request=JSON.parse(options.body);
  assert.equal(request.generationConfig.thinkingConfig.thinkingLevel,"LOW");
  assert.equal(Object.hasOwn(request.generationConfig,"temperature"),false);
  const prompt=request.contents[0].parts[0].text;
  const part=BOOK28_PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));assert.ok(part);calls.push(part);
  if(part==="p05"&&fail)return new Response("unavailable",{status:503,headers:{"Retry-After":"120"}});
  if(part==="p08"&&calls.filter(x=>x==="p08").length===1){
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"過長正文".repeat(100)}]},finishReason:"STOP"}]}));
  }
  if(part==="p08")assert.match(prompt,/只重寫本頁.*150–280/);
  if(part==="p09"&&!repairP09){
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"一定會發財，這是明確保證。".repeat(13)}]},finishReason:"STOP"}]}));
  }
  const page=Number(part.slice(1)),year=page>=22&&page<=26?YEAR+page-22:YEAR;
  const content=("你可能在工作與生活中重視清楚的方向，面對不同的安排會先了解背後的理由，再逐步整理自己的觀察與選擇。").repeat(4)+" "+year+" 年，第 "+part+" 頁的側寫著重於不同面向。";
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:content}]},finishReason:"STOP"}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:160}}),{headers:{"content-type":"application/json"}});
 };
 let r=await post(db,ai,{requestId:UUID,facts:real,pipeline:"book28"});
 assert.equal(r.status,202);let report=(await r.json()).report;assert.equal(report.progress.total,25);
 assert.equal(report.model,"gemini-4-hydrogen");
 const id=report.id;
 r=await post(db,ai,{action:"advance",reportId:id});report=(await r.json()).report;
 assert.equal(report.status,"failed");assert.equal(report.progress.completed,2);
 assert.deepEqual(Object.keys(JSON.parse(db.row.content_json).chapters).sort(),["p03","p04"]);
 // Simulate a pre-upgrade checkpoint; retain its original usage attribution.
 const old=JSON.parse(db.row.content_json);
 const previous=old.chapters;
 old.metrics.models["gemini-3.5-flash"]=old.metrics.models["gemini-4-hydrogen"];
 delete old.metrics.models["gemini-4-hydrogen"];
 db.row.model="gemini-3.5-flash";db.row.content_json=JSON.stringify(old);
 fail=false;
 r=await post(db,ai,{action:"advance",reportId:id});assert.equal(r.status,202);
 assert.equal((await r.json()).report.progress.completed,5);
 const savedFive=JSON.parse(db.row.content_json).chapters;
 r=await post(db,ai,{action:"advance",reportId:id});report=(await r.json()).report;
 assert.equal(report.status,"failed");assert.equal(report.progress.completed,7);
 assert.equal(report.progress.lastFailure,"QUALITY_CHECK_FAILED");
 assert.equal(calls.filter(x=>x==="p08").length,2,"one bounded repair of page six");
 assert.equal(calls.filter(x=>x==="p09").length,2,"no unlimited quality retry");
 const partial=JSON.parse(db.row.content_json).chapters;
 for(const [part,body] of Object.entries(savedFive))assert.equal(partial[part],body);
 assert.ok(partial.p08&&partial.p10);assert.equal(partial.p09,undefined);
 assert.equal(JSON.parse(db.row.content_json).lease,null);
 repairP09=true;
 for(let i=7;i<25;i+=3){r=await post(db,ai,{action:"advance",reportId:id});assert.equal(r.status,i+3>=25?201:202)}
 report=(await r.json()).report;
 assert.equal(report.version,BOOK28_VERSION);assert.equal(Object.keys(report.chapters).length,25);
 assert.equal(report.facts.annual.length,5);assert.deepEqual(report.facts.luckPillars,pillars);
 assert.equal(report.model,"gemini-4-hydrogen");
 assert.equal(report.usage.outputTokens,4000);
 assert.equal(report.metrics.models["gemini-3.5-flash"].outputTokens,320);
 assert.equal(report.metrics.models["gemini-4-hydrogen"].outputTokens,3680);
 for(const [part,body] of Object.entries(previous))assert.equal(report.chapters[part],body);
 assert.equal(calls.filter(x=>x==="p03").length,1);assert.equal(calls.filter(x=>x==="p04").length,1);
 assert.equal((await get(db,id)).status,200);const before=calls.length;
 assert.equal((await post(db,ai,{action:"advance",reportId:id})).status,200);assert.equal(calls.length,before);
 assert.ok(db.statements.every(s=>!/koolo_fortune_orders|koolo_voice_wallets/.test(s)));
});

test("book28 quality repair is opt-in and never accepts an invalid answer or retries a paid/default caller",async()=>{
 const normalized=normalizeBook28Facts({...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})});
 const valid=("你在安排工作時可能會優先理解目標與分工，遇到新的選擇則傾向先整理手上的資源，再與其他人協調做法。").repeat(4);
 const reply=text=>new Response(JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason:"STOP"}]}));
 let calls=0;
 await assert.rejects(generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-3.5-flash",fetcher:async()=>{calls++;return reply("過短")}}),/QUALITY_CHECK_FAILED/);
 assert.equal(calls,1);
 const prompts=[];
 const result=await generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-3.5-flash",repairCompletedChapters:{p03:valid},fetcher:async(_url,opt)=>{
  const prompt=JSON.parse(opt.body).contents[0].parts[0].text;prompts.push(prompt);
  return reply(prompts.length===1?valid:valid+" 這一頁聚焦於長處過度使用的情境。");
 }});
 assert.equal(prompts.length,2);assert.match(prompts[1],/與其他已完成頁完全相同/);
 assert.notEqual(result.text,valid);
 assert.ok(result.text.length>=150&&result.text.length<=280);
});

test("book28 runs exactly three provider calls in parallel, saves early chapters under the same lease, and rejects concurrent duplicates",async()=>{
 const real={...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})};
 const db=database(),calls=[],releases=new Map();
 const valid=part=>("你在安排工作時可能會優先理解目標與分工，遇到新的選擇則傾向先整理手上的資源，再與其他人協調做法。").repeat(4)+part;
 const ai=async(_url,opt)=>{
  const prompt=JSON.parse(opt.body).contents[0].parts[0].text;
  const part=BOOK28_PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));assert.ok(part);calls.push(part);
  await new Promise(resolve=>releases.set(part,resolve));
  const text=valid(part==="p05"?"p04":part);
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason:"STOP"}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:160}}));
 };
 const start=await post(db,ai,{requestId:UUID,facts:real,pipeline:"book28"});
 const id=(await start.json()).report.id;
 const active=post(db,ai,{action:"advance",reportId:id});
 const until=async(predicate)=>{for(let i=0;i<200&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,2));assert.ok(predicate(),"expected concurrent checkpoint")};
 try{
  await until(()=>releases.size===3);
  assert.deepEqual(calls,["p03","p04","p05"]);
  const lease=JSON.parse(db.row.content_json).lease;
  assert.ok(lease.until-Date.now()>85000&&lease.until-Date.now()<=90000,"book28 lease covers the 60s provider budget");
  releases.get("p04")();
  await until(()=>Boolean(JSON.parse(db.row.content_json).chapters.p04));
  const intermediate=JSON.parse(db.row.content_json);
  assert.deepEqual(intermediate.lease,lease);
  assert.deepEqual(Object.keys(intermediate.chapters),["p04"]);
  const concurrent=await post(db,()=>{throw Error("busy report must not spend another request")},{action:"advance",reportId:id});
  assert.equal(concurrent.status,202);assert.equal((await concurrent.json()).report.progress.busy,true);
  assert.equal(calls.length,3);
 }finally{
  for(const release of releases.values())release();
 }
 const response=await active;assert.equal(response.status,200);
 const failed=(await response.json()).report;
 assert.equal(failed.status,"failed");assert.equal(failed.progress.completed,2);
 assert.equal(failed.progress.lastFailure,"QUALITY_CHECK_FAILED");
 const saved=JSON.parse(db.row.content_json);
 assert.deepEqual(Object.keys(saved.chapters).sort(),["p03","p04"]);
 assert.equal(saved.lease,null);
 assert.equal(failed.usage.outputTokens,320);
 const resumed=[];
 const next=await post(db,async(_url,opt)=>{
  const prompt=JSON.parse(opt.body).contents[0].parts[0].text;
  const part=BOOK28_PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));resumed.push(part);
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text:valid(part)}]},finishReason:"STOP"}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:160}}));
 },{action:"advance",reportId:id});
 assert.equal(next.status,202);assert.deepEqual(resumed,["p05","p06","p07"]);
 const restored=JSON.parse(db.row.content_json);
 assert.equal(restored.chapters.p04,saved.chapters.p04);assert.equal(restored.chapters.p03,saved.chapters.p03);
 assert.equal((await next.json()).report.progress.completed,5);
});

test("internal Hydrogen can finish after the old deadline but still aborts at 60 seconds; other callers retain 28 seconds",async t=>{
 const normalized=normalizeBook28Facts({...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})});
 const valid=("你在安排工作時可能會優先理解目標與分工，遇到新的選擇則傾向先整理手上的資源，再與其他人協調做法。").repeat(4);
 const body={candidates:[{content:{parts:[{text:valid}]},finishReason:"STOP"}]};
 t.mock.timers.enable({apis:["setTimeout","Date"]});
 try{
  let signal;
  const slow=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},
   fetcher:async(_url,opt)=>{
    signal=opt.signal;
    return new Promise((resolve,reject)=>{
     signal.addEventListener("abort",()=>reject(Error("aborted")),{once:true});
     setTimeout(()=>resolve(new Response(JSON.stringify(body))),35000);
    });
   }});
  t.mock.timers.tick(35000);
  assert.equal((await slow).text,valid);assert.equal(signal.aborted,false);
  const stalled=async(_url,opt)=>new Promise((_,reject)=>opt.signal.addEventListener("abort",()=>reject(Error("aborted")),{once:true}));
  const extended=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},fetcher:stalled});
  const rejected=assert.rejects(extended,/UPSTREAM_TIMEOUT/);
  t.mock.timers.tick(60000);await rejected;
  const ordinary=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",fetcher:stalled});
  const ordinaryRejected=assert.rejects(ordinary,/UPSTREAM_TIMEOUT/);
  t.mock.timers.tick(28000);await ordinaryRejected;
 }finally{t.mock.timers.reset()}
});

test("Hydrogen deadline also aborts stalled response body reading",async t=>{
 const normalized=normalizeBook28Facts({...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})});
 t.mock.timers.enable({apis:["setTimeout","Date"]});
 try{
  let reading=false;
  const result=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},
   fetcher:async(_url,opt)=>({ok:true,status:200,headers:new Headers(),json:()=>{reading=true;return new Promise((_,reject)=>opt.signal.addEventListener("abort",()=>reject(Error("aborted")),{once:true}))}})});
  const rejected=assert.rejects(result,/UPSTREAM_TIMEOUT/);
  await Promise.resolve();assert.equal(reading,true);
  t.mock.timers.tick(60000);await rejected;
 }finally{t.mock.timers.reset()}
});

test("internal Hydrogen backs off on 503, honors Retry-After and stays on the selected model",async t=>{
 const normalized=normalizeBook28Facts({...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})});
 const valid=("你在安排工作時可能會優先理解目標與分工，遇到新的選擇則傾向先整理手上的資源，再與其他人協調做法。").repeat(4);
 const good=()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:valid}]},finishReason:"STOP"}]}));
 t.mock.timers.enable({apis:["setTimeout","Date"]});
 t.mock.method(Math,"random",()=>0);
 try{
  const times=[],start=Date.now();
  const generated=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},
   fetcher:async(url,opt)=>{
    assert.match(url,/\/models\/gemini-4-hydrogen:generateContent$/);
    assert.equal(opt.headers["x-goog-api-key"],"only-test-key");
    times.push(Date.now()-start);
    if(times.length===1)return new Response("unavailable",{status:503,headers:{"Retry-After":"3"}});
    if(times.length===2)return new Response("unavailable",{status:503});
    return good();
   }});
  await Promise.resolve();
  t.mock.timers.tick(2999);await Promise.resolve();assert.deepEqual(times,[0]);
  t.mock.timers.tick(1);await Promise.resolve();await Promise.resolve();assert.deepEqual(times,[0,3000]);
  t.mock.timers.tick(3999);await Promise.resolve();assert.deepEqual(times,[0,3000]);
  t.mock.timers.tick(1);
  assert.equal((await generated).text,valid);
  assert.deepEqual(times,[0,3000,7000]);
  let attempts=0;
  const stalled=generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},
   fetcher:async()=>{attempts++;return new Response("unavailable",{status:503})}});
  const rejected=assert.rejects(stalled,/UPSTREAM_503/);
  await Promise.resolve();t.mock.timers.tick(2000);await Promise.resolve();await Promise.resolve();
  t.mock.timers.tick(4000);await rejected;assert.equal(attempts,3);
  for(const status of [503,403]){
   let calls=0;
   await assert.rejects(generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},
    fetcher:async()=>{calls++;return new Response("unavailable",{status,headers:{"Retry-After":"120"}})}}),new RegExp("UPSTREAM_"+status));
   assert.equal(calls,1,"never retry a permanent error or beyond the chapter budget");
  }
 }finally{t.mock.timers.reset()}
});

test("book28 uses only the paid credential; missing paid key fails closed and legacy keeps its own key",async()=>{
 const db=database();
 const fullFacts={...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})};
 const create={requestId:UUID,facts:fullFacts,pipeline:"book28"};
 let calls=0;
 const ai=async(_url,opt)=>{
  calls++;assert.equal(opt.headers["x-goog-api-key"],"paid-fixture-key-long-enough");
  const prompt=JSON.parse(opt.body).contents[0].parts[0].text;
  const part=BOOK28_PARTS.find(p=>prompt.includes("本次僅撰寫："+p+"。"));
  const text=("你在安排工作時可能會優先理解目標與分工，遇到新的選擇則傾向先整理手上的資源，再與其他人協調做法。").repeat(4)+part;
  return new Response(JSON.stringify({candidates:[{content:{parts:[{text}]},finishReason:"STOP"}]}));
 };
 const run=(body,extra={},admin=true,d=db,fetcher=ai)=>labPost({request:req(body),env:{...env(d,fetcher),...extra},verifyAdmin:async()=>admin});
 const missing=await run(create,{KOOLO_PAID_GEMINI_KEY:""});
 assert.equal(missing.status,503);assert.equal((await missing.json()).error,"AI_NOT_CONFIGURED");assert.equal(db.row,null);
 assert.equal((await run(create,{},false)).status,404);assert.equal(calls,0);
 const started=await run(create,{KOOLO_FORTUNE_LAB_GEMINI_KEY:""});
 assert.equal(started.status,202);
 const id=(await started.json()).report.id,advance={action:"advance",reportId:id,pipeline:"chapters"};
 const before=db.row.content_json;
 assert.equal((await run(advance,{KOOLO_PAID_GEMINI_KEY:undefined})).status,503);
 assert.equal(db.row.content_json,before);assert.equal(calls,0);
 const resumed=await run(advance,{KOOLO_FORTUNE_LAB_GEMINI_KEY:""});
 assert.equal(resumed.status,202);assert.equal((await resumed.json()).report.progress.completed,3);assert.equal(calls,3);
 const legacy=database(),legacyCalls=[];
 const legacyAI=async(url,opt)=>{
  assert.equal(opt.headers["x-goog-api-key"],"private-test-key-long-enough");
  legacyCalls.push(url);return provider()(url,opt);
 };
 const old=await run({requestId:UUID,facts,pipeline:"chapters"},{KOOLO_PAID_GEMINI_KEY:""},true,legacy,legacyAI);
 assert.equal(old.status,202);
 const oldId=(await old.json()).report.id;
 assert.equal((await run({action:"advance",reportId:oldId,pipeline:"book28"},{KOOLO_PAID_GEMINI_KEY:""},true,legacy,legacyAI)).status,202);
 assert.equal(legacyCalls.length,1);
});

test("Hydrogen 429 diagnostics use fixed quota categories and numeric retry delay, not provider text",async t=>{
 const normalized=normalizeBook28Facts({...facts,luckPillars:[{ganZhi:"庚午",startYear:YEAR-2,endYear:YEAR+7}],
  annual:Array.from({length:5},(_,i)=>{const year=YEAR+i,cycle=((year-4)%60+60)%60;return {year,ganZhi:"甲乙丙丁戊己庚辛壬癸"[cycle%10]+"子丑寅卯辰巳午未申酉戌亥"[cycle%12],themes:["學習"],luckPillar:"庚午",stemTenGod:"正印"}})});
 const logs=[];
 t.mock.method(console,"warn",(...args)=>logs.push(args));
 const payload={error:{message:"private-project-id private-prompt",details:[
  {"@type":"type.googleapis.com/google.rpc.QuotaFailure",violations:[
   {quotaId:"GenerateRequestsPerMinutePerProjectPerModel",quotaDimensions:{project:"private-project-id"}},
   {quotaMetric:"generativelanguage.googleapis.com/generate_content_paid_tier_input_token_count",quotaId:"GenerateContentPaidTierInputTokensPerMinutePerModel"},
   {quotaId:"GenerateRequestsPerDayPerProjectPerModel"}
  ]},
  {"@type":"type.googleapis.com/google.rpc.RetryInfo",retryDelay:"12.5s"}
 ]}};
 await assert.rejects(generateLabPart(normalized,"p08",{key:"only-test-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},fetcher:async()=>new Response(JSON.stringify(payload),{status:429,headers:{"Retry-After":"10"}})}),/UPSTREAM_429/);
 assert.equal(logs.length,1);
 assert.deepEqual(JSON.parse(logs[0][1]),{part:"p08",model:"gemini-4-hydrogen",status:429,categories:["RPD","RPM","TPM"],retrySeconds:13});
 assert.doesNotMatch(JSON.stringify(logs),/private-project-id|private-prompt|only-test-key|GenerateRequests/);
});

 test("admin Tarot book28 generates and checkpoints real chapters with the existing paid key; no checkout",async()=>{
 const db=database(),raw={lifePathNumber:7,lifePathDisplay:"7",personalityCardNumber:7,personalityCardName:"戰車",soulCardNumber:2,soulCardName:"女祭司",attitudeNumber:3,personalYearCalendarYear:YEAR,personalYear:5,personalYearCardName:"教皇",pinnacles:[7,4,11,6],pinnacleTiming:["0–32歲","33–41歲","42–50歲","51歲後"],challenges:[1,2,3,4],birthDate:"PRIVATE_BIRTH"};
 const normalized=normalizePaidModeBookFacts(raw,"tarot");assert.ok(normalized);
 const calls=[];let active=0,maxActive=0;
 const ai=async(url,options)=>{
  assert.match(url,/gemini-4-hydrogen/);assert.equal(options.headers["x-goog-api-key"],"paid-fixture-key-long-enough");
  const prompt=JSON.parse(options.body).contents[0].parts[0].text;
  const part=paidModeParts("tarot").find(p=>prompt.includes("（"+p+"）"));assert.ok(part);assert.doesNotMatch(prompt,/PRIVATE_BIRTH/);calls.push(part);
  active++;maxActive=Math.max(maxActive,active);await new Promise(resolve=>setTimeout(resolve,2));active--;
  const i=Number(part.slice(1)),month=i-12;
  const extra=i>=13&&i<=24?YEAR+" 年 "+month+"月 流月數 "+((5+month-1)%9+1):YEAR+" 年 戰車 女祭司 生命道路 7 教皇 0–32歲 挑戰數 1";
  const body=part+"。"+extra+"。"+("命盤象徵提供一個理解自身節奏的角度，而不是固定結果。從生活和工作中的選擇辨認需要，並依據實際條件安排時間和資源，才能讓觀察轉為真正有用的參考。").repeat(3);
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:body}]}}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:200}});
 };
 const start=await post(db,ai,{requestId:UUID,pipeline:"book28",mode:"tarot",facts:raw});assert.equal(start.status,202);
 const created=(await start.json()).report;assert.equal(created.mode,"tarot");assert.equal(created.progress.total,25);assert.equal(calls.length,0);
 const id=created.id;let result;
 for(let i=0;i<9;i++){const res=await post(db,ai,{action:"advance",reportId:id});result=(await res.json()).report;assert.ok(result);}
 assert.equal(result.status,"ready");assert.equal(result.mode,"tarot");assert.equal(result.version,"tarot-private-lab-book28-v1");assert.equal(calls.length,25);assert.equal(new Set(calls).size,25);assert.equal(maxActive,3);assert.equal(Object.keys(result.chapters).length,25);assert.equal(result.usage.promptTokens,2500);assert.equal(result.facts.birthDate,undefined);
 const reopened=await get(db,id);assert.equal((await reopened.json()).report.mode,"tarot");assert.ok(db.statements.every(sql=>!/koolo_billing_orders|koolo_fortune_reports|koolo_voice_wallets/.test(sql)));
});

test("real Vedic calculator birth-overlapping Dasha is accepted by the lab and completes 25 chapters",async()=>{
 // Deterministic ephemeris stub; exercise the actual calculator and browser facts projection.
 const window={Astronomy:{SiderealTime:()=>3,SunPosition:()=>({elon:110}),EclipticGeoMoon:()=>({lon:80}),
  GeoVector:name=>({name}),Ecliptic:x=>({elon:({Mercury:135,Venus:156,Mars:210,Jupiter:250,Saturn:310})[x.name]})}};
 runInNewContext(readFileSync(new URL("../features/fortune/vedic/calculator.js",import.meta.url),"utf8"),{window});
 const client=readFileSync(new URL("../assets/js/fortune-report-lab.js",import.meta.url),"utf8");
 const project=runInNewContext(client.slice(client.indexOf("function pickBookFacts"),client.indexOf("function updateChartActions"))+";pickBookFacts");
 const profile={birthDate:"1990-01-01",birthTime:"12:00",latitude:"25",longitude:"121",utcOffset:"+08:00"};
 const calculate=now=>JSON.parse(JSON.stringify(project({mode:"vedic",result:window.CrewFortuneVedic.calculate(profile,new Date(now))})));
 const raw=calculate("2026-12-06T04:00:00Z");
 assert.ok(raw.mahadashaTimeline[0].startAge<0);
 const normalized=normalizePaidModeBookFacts(raw,"vedic");
 assert.ok(normalized);
 assert.deepEqual(normalized.mahadashaTimeline[0],raw.mahadashaTimeline[0]);
 assert.equal(normalized.birthDate,undefined);
 const infant=calculate("1990-01-02T04:00:00Z");
 assert.ok(infant.currentMahadasha.startAge<0&&infant.currentAntardasha.startAge<0);
 const infantFacts=normalizePaidModeBookFacts(infant,"vedic");
 assert.ok(infantFacts);
 assert.deepEqual(infantFacts.currentAntardasha,infant.currentAntardasha);
 const invalid=(mutate)=>{
  const changed=structuredClone(raw);mutate(changed);assert.equal(normalizePaidModeBookFacts(changed,"vedic"),null);
 };
 invalid(x=>{x.mahadashaTimeline[0].startAge=-21});
 invalid(x=>{x.mahadashaTimeline[0].startAge=-8});
 invalid(x=>{x.mahadashaTimeline[0].endAge=-0.01});
 invalid(x=>{x.mahadashaTimeline[1].startAge=-0.01});
 invalid(x=>{x.mahadashaTimeline[0].startDate="1988-02-30"});
 invalid(x=>{x.importantPeriods[0].startAge=-4});
 invalid(x=>{x.importantPeriods[1].startAge=-0.01});
 const db=database(),calls=[];
 const ai=async(url,options)=>{
  assert.match(String(url),/gemini-4-hydrogen/);
  assert.equal(options.headers["x-goog-api-key"],"paid-fixture-key-long-enough");
  const prompt=JSON.parse(options.body).contents[0].parts[0].text;
  const part=paidModeParts("vedic").find(p=>prompt.includes("（"+p+"）"));assert.ok(part);
  assert.match(prompt,/負起始年齡表示週期在出生前已開始/);
  assert.doesNotMatch(prompt,/1990-01-01|birthDate|birthTime|latitude|longitude/);
  calls.push(part);
  const i=Number(part.slice(1));
  const anchors={v01:raw.lagnaSign,v02:raw.moonSign,v03:raw.planets[0].name,v04:raw.sunSign,
   v05:raw.currentMahadasha.lord,v06:raw.houses[6].sign,v07:raw.sunSign,v20:raw.importantPeriods[0].lord,v25:raw.lagnaSign};
  const extra=i>=8&&i<=19?raw.houses[i-8].sign:i>=21&&i<=24?((i-21)*3+1)+"月、"+((i-21)*3+2)+"月、"+((i-21)*3+3)+"月 "+raw.lagnaSign:anchors[part];
  const body=part+"。"+extra+"。"+("命盤象徵提供一個理解自身節奏的角度，而不是固定結果。從生活和工作中的選擇辨認需要，並依據實際條件安排時間和資源，才能讓觀察轉為真正有用的參考。").repeat(3);
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:body}]}}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:200}});
 };
 const start=await post(db,ai,{requestId:UUID,pipeline:"book28",mode:"vedic",facts:raw});
 assert.equal(start.status,202);
 const created=(await start.json()).report;assert.equal(created.progress.total,25);assert.equal(calls.length,0);
 let result;
 for(let i=0;i<9;i++){const res=await post(db,ai,{action:"advance",reportId:created.id});assert.ok(res.ok);result=(await res.json()).report;assert.ok(result);}
 assert.equal(result.status,"ready");assert.equal(result.mode,"vedic");assert.equal(result.version,"vedic-private-lab-book28-v1");
 assert.equal(new Set(calls).size,25);assert.equal(calls.length,25);
 assert.deepEqual(result.facts.mahadashaTimeline[0],raw.mahadashaTimeline[0]);
 const reopened=await get(db,created.id);assert.equal((await reopened.json()).report.status,"ready");
});

test("background-enabled admin book28 submission and resume return immediately without Gemini",async()=>{
 const db=database();let calls=0;
 const raw={lifePathNumber:7,lifePathDisplay:"7",personalityCardNumber:7,personalityCardName:"戰車",soulCardNumber:2,soulCardName:"女祭司",attitudeNumber:3,personalYearCalendarYear:YEAR,personalYear:5,personalYearCardName:"教皇",pinnacles:[7,4,11,6],pinnacleTiming:["0–32歲","33–41歲","42–50歲","51歲後"],challenges:[1,2,3,4]};
 const e={...env(db,async()=>{calls++;throw Error("must not call Gemini")}),KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100)};
 const submit=body=>labPost({request:req(body),env:e,verifyAdmin:async()=>true});
 const request={requestId:UUID,pipeline:"book28",mode:"tarot",facts:raw};
 const created=await submit(request);assert.equal(created.status,202);const first=await created.json();assert.equal(first.background,true);assert.equal(first.report.progress.completed,0);
 const duplicate=await submit(request);assert.equal((await duplicate.json()).background,true);
 const resume=await submit({action:"advance",reportId:first.report.id});assert.equal((await resume.json()).background,true);assert.equal(calls,0);
 const forbidden=await labPost({request:req({action:"advance",reportId:first.report.id}),env:e,verifyAdmin:async()=>false});
 assert.equal(forbidden.status,404);assert.equal(calls,0);
});

test("explicit background resume clears a failed run claim, keeps checkpoints, and fences obsolete workers",async()=>{
 const db=database(),raw={lifePathNumber:7,lifePathDisplay:"7",personalityCardNumber:7,personalityCardName:"戰車",soulCardNumber:2,soulCardName:"女祭司",attitudeNumber:3,personalYearCalendarYear:YEAR,personalYear:5,personalYearCardName:"教皇",pinnacles:[7,4,11,6],pinnacleTiming:["0–32歲","33–41歲","42–50歲","51歲後"],challenges:[1,2,3,4]};
 let calls=0;
 const e={...env(db,async()=>{calls++;throw Error("obsolete run must not call Gemini")}),KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100)};
 const submit=body=>labPost({request:req(body),env:e,verifyAdmin:async()=>true});
 const request={requestId:UUID,pipeline:"book28",mode:"tarot",facts:raw};
 const initial=await submit(request),id=(await initial.json()).report.id;
 const seed=JSON.parse(db.row.content_json);seed.backgroundRun="old-slot";seed.chapters.t01="saved checkpoint";seed.lease=null;db.row.status="failed";db.row.content_json=JSON.stringify(seed);
 const response=await submit({action:"advance",reportId:id});assert.equal(response.status,202);const next=await response.json();assert.equal(next.background,true);assert.equal(next.report.progress.completed,1);
 const saved=JSON.parse(db.row.content_json);assert.equal(saved.backgroundRun,undefined);assert.equal(saved.chapters.t01,"saved checkpoint");
 const stale=await advanceLabReport({db,userId:USER},{env:e},id,false,"old-slot");assert.equal(stale.status,404);assert.equal(calls,0);
 db.row.status="failed";db.row.content_json=JSON.stringify({...saved,backgroundRun:"other-old-slot"});
 const duplicate=await submit(request);assert.equal(duplicate.status,202);assert.equal((await duplicate.json()).background,true);assert.equal(JSON.parse(db.row.content_json).backgroundRun,undefined);
 assert.equal(JSON.parse(db.row.content_json).chapters.t01,"saved checkpoint");assert.equal(calls,0);
});
