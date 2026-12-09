import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash,createDecipheriv,randomUUID} from "node:crypto";
import {normalizePaidModeBookFacts,paidModeParts,paidModePageTitle,validatePaidModeChapters,generateLabPart,forecastMonthAt,forecastMonths,vedicForecastMonths} from "../server/koolo-fortune-lab-core.mjs";
import {
 TAROT_BOOK_VERSION,VEDIC_BOOK_VERSION,TAROT_PAID_BOOK_SKU,VEDIC_PAID_BOOK_SKU,TAROT_ACCEPTANCE_BOOK_SKU,VEDIC_ACCEPTANCE_BOOK_SKU,
 paidBookSeed,preparePaidBook,advancePaidBook,queuePaidBook
} from "../server/koolo-paid-book.mjs";
import {safeReportContent,readFortuneReport,trackFortuneReportPdf,listFortuneReports,advanceFortuneReport} from "../server/koolo-fortune-reports.mjs";
import {createProductOrder,productOrderNo} from "../server/koolo-newebpay-orders.mjs";
import {publicBookConfig,publicBookCheckout} from "../server/koolo-fortune-book-checkout.mjs";
import {writePaidEvent} from "../server/koolo-fortune-paid-analytics.mjs";
import {newebpayConfig} from "../server/koolo-newebpay-payment.mjs";

const COOKIE="a".repeat(43);
const ID="12345678-1234-4234-9234-123456789012";
const NOW=1765000000;
const YEAR=new Date(Date.now()+8*3600*1000).getUTCFullYear();
const SIGNS=["Aries 牡羊","Taurus 金牛","Gemini 雙子","Cancer 巨蟹","Leo 獅子","Virgo 處女","Libra 天秤","Scorpio 天蠍","Sagittarius 射手","Capricorn 摩羯","Aquarius 水瓶","Pisces 雙魚"];
const NAK=["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha"];
const DASHA=["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];
const load=name=>readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8");
const hash=value=>createHash("sha256").update(value).digest("hex");

function tarotFacts(){
 return {lifePathNumber:7,lifePathDisplay:"7",personalityCardNumber:7,personalityCardName:"戰車",
  soulCardNumber:2,soulCardName:"女祭司",attitudeNumber:3,personalYearCalendarYear:YEAR,
  personalYear:5,personalYearCardName:"教皇",pinnacles:[7,4,11,6],
  pinnacleTiming:["0–32歲","33–41歲","42–50歲","51歲後"],challenges:[1,2,3,4]};
}
function vedicFacts(){
 const planetHouses=[5,4,6,7,8,9,10,11,12];
 const planets=DASHA.map((name,i)=>({name,sign:SIGNS[planetHouses[i]-1],house:planetHouses[i],
  nakshatra:NAK[i],pada:(i%4)+1,retrograde:i===2||i>=6}));
 const houses=SIGNS.map((sign,i)=>({house:i+1,sign,planets:planets.filter(p=>p.house===i+1).map(p=>p.name)}));
 const dasha=(lord,start,end,startAge,endAge,extra={})=>({lord,startDate:start,endDate:end,startAge,endAge,...extra});
 return {lagnaSign:SIGNS[0],lagnaNakshatra:"Ashwini",moonSign:SIGNS[3],moonNakshatra:"Pushya",sunSign:SIGNS[4],
  planets,houses,currentMahadasha:dasha("Jupiter","2024-01-01","2040-01-01",30,46,{durationYears:16}),
  currentAntardasha:dasha("Saturn","2025-01-01","2027-01-01",31,33,{mahadashaLord:"Jupiter"}),
  importantPeriods:[
   dasha("Saturn","2027-01-01","2029-01-01",33,35,{mahadashaLord:"Jupiter"}),
   dasha("Mercury","2029-01-01","2031-01-01",35,37,{mahadashaLord:"Saturn"}),
   dasha("Ketu","2031-01-01","2033-01-01",37,39,{mahadashaLord:"Mercury"}),
   dasha("Venus","2033-01-01","2035-01-01",39,41,{mahadashaLord:"Ketu"})
  ],
  mahadashaTimeline:DASHA.map((lord,i)=>dasha(lord,String(2000+i*9)+"-01-01",String(2009+i*9)+"-01-01",i*9,(i+1)*9,{durationYears:9}))
 };
}
function chapterText(mode,part,rolling=false){
 const anchors=mode==="tarot"?{
  t01:"人格牌戰車與靈魂牌女祭司",t02:"生命道路 7",t03:"Pinnacle 7，年齡區間 0–32歲",
  t04:"靈魂牌女祭司與態度數 3",t05:"生命道路 7 與 Pinnacle 4",t06:YEAR+" 年個人流年 5 教皇"
 }:{
  v01:"Lagna Aries 牡羊與 Ashwini",v02:"月亮 Cancer 巨蟹與 Pushya",
  v03:"Sun Leo 獅子位於第5宮",v04:"Aries 牡羊、Cancer 巨蟹與 Leo 獅子",
  v05:"Jupiter Mahadasha、Saturn Antardasha 與 Ketu",
  v06:"第七宮 Libra 天秤與第十宮 Capricorn 摩羯"
 };
 const base="這段命盤線索提供一個理解自身節奏的角度，並不代表結果固定不變。當你把它放回工作、關係與日常選擇之中，可以看見不同需求如何互相影響。保留現實條件與個人決定，才能讓這份觀察真正有用。";
 const index=Number(part.slice(1));
 let extra="";
 if(mode==="tarot"){
  extra=index>=13&&index<=24?YEAR+" 年 "+(index-12)+"月 流月數 "+((5+index-12-1)%9+1):"戰車、女祭司、生命道路 7、教皇、挑戰數 1";
 }else{
  extra=index>=8&&index<=19?SIGNS[index-8]:index>=21&&index<=24?((index-21)*3+1)+"月、"+((index-21)*3+2)+"月、"+((index-21)*3+3)+"月 Jupiter":"Leo 獅子、Aries 牡羊、Jupiter、Pushya";
 }
 if(rolling){
  const f=normalizePaidModeBookFacts({...((mode==="tarot"?tarotFacts:vedicFacts)()),forecastStart:forecastMonthAt(NOW*1000)},mode);
  const months=forecastMonths(f);
  if(mode==="tarot"&&part==="t06")anchors.t06=[...new Map(months.map(m=>[m.year,m])).values()].map(m=>m.year+"年個人流年數 "+m.personalYear+" "+m.personalYearCardName).join("、");
  if(mode==="tarot"&&index>=13&&index<=24){const m=months[index-13];extra=m.label+" 流月數 "+m.personalMonth}
  if(mode==="vedic"&&index>=21&&index<=24)extra=vedicForecastMonths(f,part).map(m=>m.label).join("、")+" Aries 牡羊";
 }
 return (anchors[part]||extra)+"。"+part+"。"+base+base;
}
function provider(mode,calls,{failPart="",delay=5}={}){
 let active=0,maxActive=0;
 const fetcher=async(url,req)=>{
  assert.match(String(url),/gemini-4-hydrogen:generateContent/);
  assert.equal(req.headers["x-goog-api-key"],"paid-fixture-key");
  const body=JSON.parse(req.body);
  assert.equal(body.generationConfig.thinkingConfig.thinkingLevel,"LOW");
  const prompt=body.contents[0].parts[0].text;
  const part=paidModeParts(mode).find(id=>prompt.includes("（"+id+"）"));
  assert.ok(part,"prompt must identify the exact paid book chapter");
  calls.push(part);active++;maxActive=Math.max(maxActive,active);
  await new Promise(resolve=>setTimeout(resolve,delay));
  active--;
  if(part===failPart)return new Response("chapter denied",{status:400});
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:chapterText(mode,part,true)}]}}]});
 };
 return {fetcher,get maxActive(){return maxActive}};
}
function makeD1(sql){
 return {
  prepare(query){
   let args=[];
   const statement={
    bind(...values){args=values;return statement},
    async first(){return sql.prepare(query).get(...args)||null},
    async all(){return {results:sql.prepare(query).all(...args)}},
    async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}},
    execute(){
     if(/^\s*SELECT\b/i.test(query))return {results:sql.prepare(query).all(...args)};
     return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}};
    }
   };
   return statement;
  },
  async batch(statements){
   sql.exec("BEGIN");
   try{const result=statements.map(statement=>statement.execute());sql.exec("COMMIT");return result}
   catch(error){sql.exec("ROLLBACK");throw error}
  }
 };
}
function setup({withMigration=true}={}){
 const sql=new DatabaseSync(":memory:");
 sql.exec("PRAGMA foreign_keys=ON");
 sql.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY); INSERT INTO crew_auth_users VALUES ('u1'),('u2'); CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
 sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,?)").run(hash(COOKIE),"u1",Math.floor(Date.now()/1000)+3600);
 sql.exec(load("0006_fortune_paid_reports.sql"));
 sql.exec(load("0008_voice_credit_wallet.sql"));
 sql.exec(load("0092_unify_billing_orders.sql"));
 sql.exec(load("0007_fortune_report_immutable_trigger.sql"));
 if(withMigration)sql.exec(load("0095_fortune_report_modes.sql"));
 const db=makeD1(sql);
 return {sql,db};
}
async function insertPending({sql,db,id=randomUUID(),sku,mode,facts,amount=sku.includes("admin-test")?10:99}){
 sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,currency,provider,status,created_at,updated_at) VALUES (?,'u1','fortune_report',?,?,'TWD','newebpay','pending',?,?)")
  .run(id,sku,amount,NOW,NOW);
 const statement=preparePaidBook({db,orderId:id,userId:"u1",rawFacts:facts,productId:sku,mode,timestamp:NOW,strictAcceptance:sku.includes("admin-test")});
 const result=await statement.run();
 assert.equal(result.meta.changes,1);
 sql.prepare("UPDATE koolo_billing_orders SET status='paid',paid_at=?,updated_at=? WHERE id=?").run(NOW,NOW,id);
 return id;
}
function paymentEnv(db,points=[]){
 return {CREW_AUTH_DB:db,NEWEBPAY_MERCHANT_ID:"TESTMERCHANT",NEWEBPAY_HASH_KEY:"A".repeat(32),
  NEWEBPAY_HASH_IV:"B".repeat(16),NEWEBPAY_ENV:"production",NEWEBPAY_ENABLED:"true",
  KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",ANALYTICS_ENGINE:{writeDataPoint(point){points.push(point)}}};
}

test("migration preserves existing BaZi reports, allows tarot/Vedic, and retains immutable ready snapshots",()=>{
 const {sql}=setup({withMigration:false});
 sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,currency,provider,status,created_at,updated_at,paid_at) VALUES ('bazi-order','u1','fortune_report','bazi-book-v2',99,'TWD','newebpay','paid',1,2,2)").run();
 const original='{"sections":[{"title":"existing","body":"keep this exact content"}]}';
 sql.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) VALUES ('bazi-order','bazi-order','u1','bazi','existing','ready','bazi-book28-v1',?,1,2)").run(original);
 const before=sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id='bazi-order'").get();
 sql.exec(load("0095_fortune_report_modes.sql"));
 const after=sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id='bazi-order'").get();
 assert.deepEqual(after,before);
 for(const [mode,id] of [["tarot","tarot-order"],["vedic","vedic-order"]]){
  sql.prepare("INSERT INTO koolo_billing_orders(id,user_id,product_kind,product_id,amount_twd,currency,provider,status,created_at,updated_at,paid_at) VALUES (?, 'u1','fortune_report',?,99,'TWD','newebpay','paid',1,2,2)").run(id,mode+"-life-book");
  sql.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) VALUES (?,?, 'u1', ?, ?, 'ready', ?, ?,1,2)")
   .run(id,id,mode,mode,mode+"-book-v1",'{"sections":[]}');
 }
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM koolo_fortune_reports").get().n,3);
 assert.throws(()=>sql.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,created_at,updated_at) VALUES ('bad','bazi-order','u1','unknown','bad','generating','x',1,1)").run());
 assert.throws(()=>sql.prepare("UPDATE koolo_fortune_reports SET content_json='{}' WHERE id='bazi-order'").run(),/ready_report_immutable/);
});

test("paid-mode facts reject incomplete Tarot and Vedic charts and retain only derived fields",()=>{
 const tarot=normalizePaidModeBookFacts(tarotFacts(),"tarot");
 assert.equal(tarot.mode,"tarot");assert.equal(tarot.lifePathNumber,7);
 assert.equal(normalizePaidModeBookFacts({...tarotFacts(),pinnacles:[1]},"tarot"),null);
 const vedic=normalizePaidModeBookFacts(vedicFacts(),"vedic");
 assert.equal(vedic.mode,"vedic");assert.equal(vedic.planets.length,9);assert.equal(vedic.houses.length,12);
 assert.equal(normalizePaidModeBookFacts({...vedicFacts(),importantPeriods:[]},"vedic"),null);
 assert.equal(normalizePaidModeBookFacts({...vedicFacts(),currentMahadasha:{lord:"Jupiter",startDate:"2026-02-30",endDate:"2027-01-01",startAge:30,endAge:31,durationYears:1}},"vedic"),null);
 assert.equal(normalizePaidModeBookFacts({birthDate:"1985-07-06",birthTime:"04:10",name:"private"},"tarot"),null);
 const seed=JSON.parse(paidBookSeed(tarotFacts(),"tarot"));
 assert.equal(seed.version,TAROT_BOOK_VERSION);assert.equal(seed.mode,"tarot");
 assert.equal("birthDate" in seed.facts,false);assert.equal("name" in seed.facts,false);
});

test("Tarot generation runs three Hydrogen chapters concurrently, checkpoints each success, and resumes without rewriting completed chapters",async()=>{
 const {sql,db}=setup();
 const id=await insertPending({sql,db,sku:TAROT_PAID_BOOK_SKU,mode:"tarot",facts:tarotFacts()});
 const points=[],env={KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}};
 const calls=[],first=provider("tarot",calls,{failPart:"t02"});
 const failed=await advancePaidBook({db,userId:"u1",reportId:id,env,fetcher:first.fetcher});
 assert.equal(failed.status,"failed");assert.equal(failed.progress.completed,2);assert.equal(failed.progress.total,25);
 assert.equal(first.maxActive,3);
 const retryCalls=[],retry=provider("tarot",retryCalls);
 const partial=await advancePaidBook({db,userId:"u1",reportId:id,env,fetcher:retry.fetcher});
 assert.equal(partial.status,"generating");assert.equal(partial.progress.completed,5);assert.equal(partial.progress.busy,false);
 assert.equal(retry.maxActive,3);
 const finalCalls=[],final=provider("tarot",finalCalls);
 let ready;for(let i=0;i<7;i++){ready=await advancePaidBook({db,userId:"u1",reportId:id,env,fetcher:final.fetcher});if(ready.status==="ready")break}
 assert.equal(ready.status,"ready");
 assert.deepEqual(calls.sort(),["t01","t02","t03"].sort());
 assert.deepEqual(retryCalls.sort(),["t02","t04","t05"].sort());
 assert.deepEqual(finalCalls.slice().sort(),paidModeParts("tarot").slice(5).sort());
 const row=sql.prepare("SELECT mode,status,version,content_json FROM koolo_fortune_reports WHERE id=?").get(id);
 assert.equal(row.mode,"tarot");assert.equal(row.status,"ready");assert.equal(row.version,TAROT_BOOK_VERSION);
 const content=safeReportContent(row.content_json,row.version,row.mode);
 assert.equal(content.sections.length,25);assert.equal(content.sections[0].title,"核心性格");
 assert.equal(content.visualFacts.personalityCardNumber,tarotFacts().personalityCardNumber);
 assert.equal(content.visualFacts.birthDate,undefined);assert.equal(content.visualFacts.attitudeNumber,tarotFacts().attitudeNumber);assert.equal(content.visualFacts.personalYearCalendarYear,Number(forecastMonthAt(NOW*1000).slice(0,4)));
 assert.equal(content.visualFacts.forecastStart,forecastMonthAt(NOW*1000));
 assert.equal(content.visualFacts.forecastMonths.length,12);
 assert.equal(content.sections[12].title,content.visualFacts.forecastMonths[0].label+"流月解析");
 assert.equal(content.sections[23].title,content.visualFacts.forecastMonths[11].label+"流月解析");
 assert.ok(validatePaidModeChapters("tarot",Object.fromEntries(paidModeParts("tarot").map(part=>[part,chapterText("tarot",part)])),normalizePaidModeBookFacts(tarotFacts(),"tarot")));
 const names=points.map(p=>p.blobs[0]);
 assert.equal(names.filter(x=>x==="fortune_paid_generation_started").length,9);
 assert.equal(names.filter(x=>x==="fortune_paid_generation_failed").length,1);
 assert.equal(names.filter(x=>x==="fortune_paid_generation_completed").length,1);
});

test("Vedic paid book creates 25 validated chapters in nine bounded batches and supports reader/PDF events",async()=>{
 const {sql,db}=setup();
 const id=await insertPending({sql,db,sku:VEDIC_PAID_BOOK_SKU,mode:"vedic",facts:vedicFacts()});
 const points=[],env={KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}};
 const calls=[],batch=provider("vedic",calls);
 const first=await advancePaidBook({db,userId:"u1",reportId:id,env,fetcher:batch.fetcher});
 assert.equal(first.status,"generating");assert.equal(first.progress.completed,3);assert.equal(batch.maxActive,3);
 const nextCalls=[],next=provider("vedic",nextCalls);
 let second;for(let i=0;i<8;i++){second=await advancePaidBook({db,userId:"u1",reportId:id,env,fetcher:next.fetcher});if(second.status==="ready")break}
 assert.equal(second.status,"ready");assert.equal(next.maxActive,3);
 const row=sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id=?").get(id);
 const safe=safeReportContent(row.content_json,row.version,row.mode);
 assert.equal(safe.visualFacts.planets.length,9);assert.equal(safe.visualFacts.houses.length,12);assert.equal(safe.visualFacts.mahadashaTimeline.length,9);assert.equal(safe.visualFacts.mahadashaTimeline[0].startAge,undefined);
 assert.deepEqual(safe.visualFacts.planets.map(p=>[p.name,p.house,p.retrograde]),vedicFacts().planets.map(p=>[p.name,p.house,p.retrograde]));
 assert.equal(safe.visualFacts.forecastStart,forecastMonthAt(NOW*1000));
 assert.equal(safe.sections[20].title,"2025年12月～2026年2月重點");
 assert.equal(safe.sections[23].title,"2026年9月～2026年11月重點");
 assert.equal(safe.sections.length,25);assert.equal(new Set([...calls,...nextCalls]).size,25);assert.equal(calls.length+nextCalls.length,25);assert.equal(safe.sections[4].title,"大運 Dasha");
 const cookieHash=hash(COOKIE);
 const request=new Request("https://koolo.app/api/fortune/reports/"+id,{headers:{Cookie:"__Host-crew_session="+COOKIE}});
 const detail=await readFortuneReport({request,params:{id},env:{CREW_AUTH_DB:db,ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}}});
 assert.equal(detail.status,200);
 const json=await detail.json();assert.equal(json.report.mode,"vedic");assert.equal(json.report.orderNo,productOrderNo(id));
 const pdfRequest=new Request("https://koolo.app/api/fortune/reports/"+id+"/pdf",{method:"POST",headers:{Origin:"https://koolo.app",Cookie:"__Host-crew_session="+COOKIE}});
 const pdf=await trackFortuneReportPdf({request:pdfRequest,params:{id},env:{CREW_AUTH_DB:db,ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}}});
 assert.equal(pdf.status,204);
 const events=points.map(p=>p.blobs[0]);
 assert.ok(events.includes("fortune_paid_reader_opened"));assert.ok(events.includes("fortune_paid_pdf_downloaded"));
 const pdfEvent=points.find(p=>p.blobs[0]==="fortune_paid_pdf_downloaded");
 assert.equal(pdfEvent.blobs[2],"vedic");assert.equal(pdfEvent.blobs[6],productOrderNo(id));
 assert.equal(pdfEvent.blobs[7],"public");assert.equal(pdfEvent.doubles[1],99);
 assert.equal(cookieHash.length,64);
});

test("public NT$99 entry is off by default and enabled checkout stores only derived facts with analytics metadata",async()=>{
 const {sql,db}=setup();
 const disabled=await publicBookConfig({request:new Request("https://koolo.app/api/fortune/book-checkout?mode=tarot"),env:{}});
 assert.equal(disabled.status,200);assert.deepEqual(await disabled.json(),{enabled:false,loggedIn:false});
 const points=[],env=paymentEnv(db,points);
 env.KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED="true";
 const configRequest=new Request("https://koolo.app/api/fortune/book-checkout?mode=tarot",{headers:{Cookie:"__Host-crew_session="+COOKIE}});
 const configResponse=await publicBookConfig({request:configRequest,env});
 assert.deepEqual(await configResponse.json(),{enabled:true,loggedIn:true});
 const id=randomUUID();
 const body=new URLSearchParams({mode:"tarot",id,facts:JSON.stringify(tarotFacts())});
 const request=new Request("https://koolo.app/api/fortune/book-checkout",{method:"POST",
  headers:{Origin:"https://koolo.app",Cookie:"__Host-crew_session="+COOKIE,"Content-Type":"application/x-www-form-urlencoded"},
  body});
 const response=await publicBookCheckout({request,env});
 assert.equal(response.status,201);
 const html=await response.text();assert.match(html,/<h1>確認訂單<\/h1>/);assert.match(html,/<h2>塔羅生命靈數命書<\/h2>/);assert.match(html,/<strong>NT\$99<\/strong>/);assert.match(html,/<button type="submit">立即付款<\/button>/);assert.doesNotMatch(html,/藍新|管理員驗收訂單/);assert.match(html,/action="https:\/\/core\.newebpay\.com\/MPG\/mpg_gateway"/);
 const order=sql.prepare("SELECT amount_twd,status,product_id FROM koolo_billing_orders WHERE id=?").get(id);
 const report=sql.prepare("SELECT mode,status,version,content_json FROM koolo_fortune_reports WHERE id=?").get(id);
 assert.equal(order.amount_twd,99);assert.equal(order.status,"pending");assert.equal(order.product_id,TAROT_PAID_BOOK_SKU);
 assert.equal(report.mode,"tarot");assert.equal(report.status,"generating");assert.equal(report.version,TAROT_BOOK_VERSION);
 assert.equal(JSON.parse(report.content_json).facts.birthDate,undefined);
 assert.equal(JSON.parse(report.content_json).facts.forecastStart,forecastMonthAt(Date.now()));
 const names=points.map(p=>p.blobs[0]);
 for(const event of ["fortune_paid_entry_view","fortune_paid_purchase_click","fortune_paid_order_created","fortune_paid_checkout_redirect"])assert.ok(names.includes(event),event);
 const purchase=points.find(p=>p.blobs[0]==="fortune_paid_purchase_click");
 assert.equal(purchase.blobs[6],"");assert.equal(purchase.blobs[7],"public");assert.equal(purchase.blobs[8],"u1");assert.equal(purchase.doubles[1],99);
 assert.equal(points.find(p=>p.blobs[0]==="fortune_paid_order_created").blobs[6],productOrderNo(id));
});

test("admin Tarot and Vedic acceptance SKUs create NT$10 orders and return to the admin acceptance page",async()=>{
 const {sql,db}=setup();
 const points=[],env=paymentEnv(db,points),config=newebpayConfig(env);
 for(const [mode,sku,facts,name] of [
  ["tarot",TAROT_ACCEPTANCE_BOOK_SKU,tarotFacts(),"塔羅驗收命書"],
  ["vedic",VEDIC_ACCEPTANCE_BOOK_SKU,vedicFacts(),"印度星盤驗收命書"]
 ]){
  const id=randomUUID();
  const result=await createProductOrder({db,config,userId:"u1",id,
   product:{id:sku,kind:"fortune_report",name,amountTwd:10},bookFacts:facts,timestamp:NOW,env});
  assert.equal(result.status,"created");
  const order=sql.prepare("SELECT amount_twd,status,product_id FROM koolo_billing_orders WHERE id=?").get(id);
  const report=sql.prepare("SELECT mode,status,content_json FROM koolo_fortune_reports WHERE id=?").get(id);
  assert.equal(JSON.parse(report.content_json).facts.forecastStart,forecastMonthAt(NOW*1000));
  assert.equal(order.amount_twd,10);assert.equal(order.status,"pending");assert.equal(order.product_id,sku);
  assert.equal(report.mode,mode);assert.equal(report.status,"generating");
  const decipher=createDecipheriv("aes-256-cbc",Buffer.from(config.key),Buffer.from(config.iv));
  const trade=decipher.update(result.fields.TradeInfo,"hex","utf8")+decipher.final("utf8");
  assert.equal(new URLSearchParams(trade).get("ClientBackURL"),"https://koolo.app/api/fortune/newebpay/product-checkout");
 }
 const adminEvents=points.filter(p=>["fortune_paid_order_created","fortune_paid_checkout_redirect"].includes(p.blobs[0]));
 assert.equal(adminEvents.length,4);assert.ok(adminEvents.every(p=>p.blobs[7]==="admin_test"&&p.doubles[1]===10));
});

test("paid event records use the existing Analytics Engine dataset and keep order metadata out of chart/profile fields",()=>{
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint(p){points.push(p)}}};
 assert.equal(writePaidEvent(env,"fortune_paid_payment_success",{mode:"tarot",amountTwd:99,orderId:ID}),true);
 assert.equal(writePaidEvent(env,"fortune_paid_payment_success",{mode:"invalid",amountTwd:99,orderId:ID}),false);
 const point=points[0];
 assert.deepEqual(point.indexes,[ID]);assert.equal(point.blobs[0],"fortune_paid_payment_success");
 assert.equal(point.blobs[1],ID);assert.equal(point.blobs[2],"tarot");
 assert.equal(point.blobs[4],"web");assert.equal(point.blobs[5],"tarot");
 assert.equal(point.blobs[6],productOrderNo(ID));assert.equal(point.blobs[7],"public");
 assert.deepEqual(point.doubles,[1,99]);
 assert.equal(point.blobs.some(value=>String(value).includes("1985-07-06")),false);
});

 test("expanded and legacy completed mode books stay readable, but truncated expanded reports are rejected",()=>{
 for(const [mode,version] of [["tarot",TAROT_BOOK_VERSION],["vedic",VEDIC_BOOK_VERSION]]){
  const parts=paidModeParts(mode);
  assert.equal(parts.length+3,28);
  const sections=parts.map(part=>({title:paidModePageTitle(mode,part),body:chapterText(mode,part)}));
  assert.ok(safeReportContent(JSON.stringify({sections}),version,mode));
  assert.equal(safeReportContent(JSON.stringify({sections}),version,mode).visualFacts,undefined);
  assert.ok(safeReportContent(JSON.stringify({sections:sections.slice(0,6)}),version,mode));
  assert.equal(safeReportContent(JSON.stringify({sections:sections.slice(0,-1)}),version,mode),null);
 }
});

test("paid background retry preserves checkpoints and requires a verified paid order",async()=>{
 const {sql,db}=setup();
 const id=await insertPending({sql,db,sku:TAROT_PAID_BOOK_SKU,mode:"tarot",facts:tarotFacts()});
 const e={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100),KOOLO_PAID_GEMINI_KEY:"paid-fixture-key"};
 const old=sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json;
 assert.equal((await queuePaidBook({db,userId:"u2",reportId:id,env:e})).status,"not_found");
 const result=await queuePaidBook({db,userId:"u1",reportId:id,env:e});
 assert.equal(result.background,true);assert.equal(result.progress.completed,0);
 assert.equal(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json,old);
 sql.prepare("UPDATE koolo_billing_orders SET status='refunded' WHERE id=?").run(id);
 assert.equal((await queuePaidBook({db,userId:"u1",reportId:id,env:e})).status,"not_found");
 sql.close();
});

test("mode quality repair retains strict validation, corrects explicit anchors and is bounded",async()=>{
 for(const [mode,raw,part] of [["tarot",tarotFacts(),"t13"],["vedic",vedicFacts(),"v01"]]){
  const f=normalizePaidModeBookFacts(raw,mode);assert.ok(f);
  const valid=chapterText(mode,part),invalid="沒有必要的命盤線索。"+("以日常選擇理解自己的節奏，保留現實條件並觀察需求的變化。").repeat(7);
  const reply=text=>Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
  let calls=0;
  const result=await generateLabPart(f,part,{key:"fixture-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},fetcher:async(_url,req)=>{
   calls++;
   const prompt=JSON.parse(req.body).contents[0].parts[0].text;
   if(calls===1)return reply(invalid);
   assert.match(prompt,/本頁上次未通過品質檢查/);assert.match(prompt,/逐字包含/);
   return reply(valid);
  }});
  assert.equal(result.text,valid);assert.equal(calls,2);
  calls=0;await assert.rejects(generateLabPart(f,part,{key:"fixture-key",model:"gemini-4-hydrogen",repairCompletedChapters:{},fetcher:async()=>{calls++;return reply("過短")}}),/QUALITY_CHECK_FAILED/);assert.equal(calls,2);
  calls=0;await assert.rejects(generateLabPart(f,part,{key:"fixture-key",model:"gemini-4-hydrogen",fetcher:async()=>{calls++;return reply("過短")}}),/QUALITY_CHECK_FAILED/);assert.equal(calls,1);
 }
});
test("background paid Tarot repairs only a rejected chapter, preserves accepted checkpoints",async()=>{
 const {sql,db}=setup();
 const id=await insertPending({sql,db,sku:TAROT_PAID_BOOK_SKU,mode:"tarot",facts:tarotFacts()});
 const calls=[];
 const fetcher=async(_url,req)=>{
  const prompt=JSON.parse(req.body).contents[0].parts[0].text;
  const part=paidModeParts("tarot").find(p=>prompt.includes("（"+p+"）"));
  calls.push(part);
  const text=part==="t03"&&calls.filter(p=>p==="t03").length===1?"過短":chapterText("tarot",part);
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text}]}}]});
 };
 const result=await advancePaidBook({db,userId:"u1",reportId:id,env:{KOOLO_PAID_GEMINI_KEY:"fixture-key"},fetcher,background:true});
 assert.equal(result.status,"generating");assert.equal(result.progress.completed,3);
 assert.equal(calls.filter(p=>p==="t01").length,1);assert.equal(calls.filter(p=>p==="t02").length,1);assert.equal(calls.filter(p=>p==="t03").length,2);
 const stored=JSON.parse(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json);
 assert.equal(stored.chapters.t01,chapterText("tarot","t01"));assert.equal(stored.chapters.t02,chapterText("tarot","t02"));assert.equal(stored.chapters.t03,chapterText("tarot","t03"));sql.close();
});

test("paid resume removes a failed workflow claim but fences the obsolete instance without Gemini",async()=>{
 const {sql,db}=setup(),id=await insertPending({sql,db,sku:TAROT_PAID_BOOK_SKU,mode:"tarot",facts:tarotFacts()});
 const e={KOOLO_FORTUNE_BACKGROUND_START_SEC:String(Math.floor(Date.now()/1000)-100),KOOLO_PAID_GEMINI_KEY:"paid-fixture-key"};
 const original=JSON.parse(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json);
 const saved={...original,chapters:{t01:chapterText("tarot","t01")},backgroundRun:"old-slot"};
 sql.prepare("UPDATE koolo_fortune_reports SET status='failed',content_json=? WHERE id=?").run(JSON.stringify(saved),id);
 const queued=await queuePaidBook({db,userId:"u1",reportId:id,env:e});assert.equal(queued.background,true);assert.equal(queued.progress.completed,1);
 const after=JSON.parse(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json);
 assert.equal(after.backgroundRun,undefined);assert.deepEqual(after.chapters,saved.chapters);
 let calls=0;const stale=await advancePaidBook({db,userId:"u1",reportId:id,env:e,background:true,backgroundRunId:"old-slot",fetcher:async()=>{calls++;throw Error("must not call Gemini")}});
 assert.equal(stale.status,"not_found");assert.equal(calls,0);sql.close();
});

test("owner can recheck stalled paid books, without taking an active lease or spending duplicate slots",async()=>{
 const {sql,db}=setup(),id=await insertPending({sql,db,sku:TAROT_PAID_BOOK_SKU,mode:"tarot",facts:tarotFacts()});
 try{
  const now=Math.floor(Date.now()/1000);
  let dispatches=0;
  const env={CREW_AUTH_DB:db,KOOLO_FORTUNE_BACKGROUND_START_SEC:String(now-3600),KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",FORTUNE_BACKGROUND:{fetch:async(url,opts)=>{
   assert.equal(url,"https://fortune-background.internal/dispatch");assert.equal(opts.method,"POST");dispatches++;return new Response(null,{status:204});
  }}};
  const seed=JSON.parse(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json);
  const saved={...seed,chapters:{t01:chapterText("tarot","t01")},backgroundRun:"old-slot"};
  const set=(content,age)=>sql.prepare("UPDATE koolo_fortune_reports SET content_json=?,updated_at=? WHERE id=?").run(JSON.stringify(content),now-age,id);
  sql.prepare("UPDATE koolo_billing_orders SET paid_at=? WHERE id=?").run(now-700,id);
  const context=(method="GET",origin="https://koolo.app")=>({request:new Request("https://koolo.app/api/fortune/reports/"+id,{method,headers:{Cookie:"__Host-crew_session="+COOKIE,Origin:origin}}),params:{id},env});
  const shelf=async()=> (await (await listFortuneReports(context())).json()).items[0];
  const recheck=()=>queuePaidBook({db,userId:"u1",reportId:id,env});
  set({...saved,lease:{until:Date.now()+60000}},700);
  assert.equal((await shelf()).retryAvailable,false);
  assert.equal((await recheck()).status,"busy");assert.equal(dispatches,0);
  set(saved,130);
  assert.equal((await shelf()).retryAvailable,true);
  assert.equal((await recheck()).status,"busy");assert.equal(dispatches,0);
  set(saved,700);
  assert.equal((await queuePaidBook({db,userId:"u2",reportId:id,env})).status,"not_found");
  assert.equal((await advanceFortuneReport(context("POST","https://evil.invalid"))).status,403);
  assert.equal(dispatches,0);
  const results=await Promise.all([recheck(),recheck()]);
  assert.ok(results.some(x=>x.status==="generating"));
  assert.equal(dispatches,1);
  const stored=JSON.parse(sql.prepare("SELECT content_json FROM koolo_fortune_reports WHERE id=?").get(id).content_json);
  assert.deepEqual(stored.chapters,saved.chapters);assert.equal(stored.backgroundRun,undefined);
  assert.equal((await shelf()).retryAvailable,false);
  await recheck();assert.equal(dispatches,1);
  set({...saved,backgroundRun:undefined},130);
  const retry=await advanceFortuneReport(context("POST"));assert.equal(retry.status,202);
  assert.equal(dispatches,2);
  sql.prepare("UPDATE koolo_billing_orders SET status='refunded' WHERE id=?").run(id);
  assert.equal((await recheck()).status,"not_found");assert.equal(dispatches,2);
 }finally{sql.close()}
});

test("new Tarot and Vedic orders reject a stale client month and fix missing months at the Taipei boundary",()=>{
 const db={prepare(){return {bind(...args){return args}}}};
 const timestamp=Date.parse("2026-12-31T16:00:00Z")/1000;
 for(const [mode,sku,facts] of [["tarot",TAROT_PAID_BOOK_SKU,tarotFacts()],["vedic",VEDIC_PAID_BOOK_SKU,vedicFacts()]]){
  const input={db,orderId:ID,userId:"u1",productId:sku,mode,timestamp};
  assert.equal(preparePaidBook({...input,rawFacts:{...facts,forecastStart:"2026-12"}}),null);
  const args=preparePaidBook({...input,rawFacts:facts});
  assert.equal(JSON.parse(args[3]).facts.forecastStart,"2027-01");
  const exact=preparePaidBook({...input,rawFacts:{...facts,forecastStart:"2027-01"}});
  assert.equal(JSON.parse(exact[3]).facts.forecastStart,"2027-01");
  assert.equal(JSON.parse(paidBookSeed(facts,mode)).facts.forecastStart,undefined);
 }
});

for(const [mode,sku,makeFacts] of [["tarot",TAROT_PAID_BOOK_SKU,tarotFacts],["vedic",VEDIC_PAID_BOOK_SKU,vedicFacts]]){
 test("fully checkpointed "+mode+" book completes without model calls",async()=>{
  const {sql,db}=setup();
  try{
   const id=await insertPending({sql,db,sku,mode,facts:makeFacts()});
   const row=()=>sql.prepare("SELECT * FROM koolo_fortune_reports WHERE id=?").get(id);
   const p=JSON.parse(row().content_json),parts=paidModeParts(mode);
   p.chapters=Object.fromEntries(parts.map(part=>[part,chapterText(mode,part,true)]));
   assert.ok(validatePaidModeChapters(mode,p.chapters,p.facts));
   p.lease={token:"expired",until:1};
   sql.prepare("UPDATE koolo_fortune_reports SET content_json=? WHERE id=?").run(JSON.stringify(p),id);
   const points=[];let calls=0;
   const retry=()=>advancePaidBook({db,userId:"u1",reportId:id,env:{KOOLO_PAID_GEMINI_KEY:"paid-fixture-key",ANALYTICS_ENGINE:{writeDataPoint(point){points.push(point)}}},fetcher:()=>{calls++;throw Error("must not call model")}});
   assert.equal((await retry()).status,"ready");
   assert.equal(row().status,"ready");
   const raw=row().content_json;
   assert.deepEqual(JSON.parse(raw),{sections:parts.map(part=>({title:paidModePageTitle(mode,part,p.facts),body:p.chapters[part]})),facts:p.facts});
   assert.equal((await retry()).status,"ready");
   assert.equal(row().content_json,raw);
   assert.equal(calls,0);
   assert.deepEqual(points.map(point=>point.blobs[0]),["fortune_paid_generation_completed"]);
  }finally{sql.close()}
 });
}
