import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {listFortuneReports,readFortuneReport,safeReportContent} from "../server/koolo-fortune-reports.mjs";

const ID="11111111-2222-4333-8444-555555555555";
const COOKIE="a".repeat(43);
const report={id:ID,order_id:ID,product_id:"bazi-book-v2",amount_twd:99,mode:"bazi",title:"八字深度解讀",status:"ready",version:"bazi-deep-v1",
 created_at:1763750000,updated_at:1763750100,
 content_json:JSON.stringify({sections:[{title:"性格與優勢",body:"固定內容的第一段。"},{title:"行動方向",body:"第二段文字。"}]})};
function request(path="/api/fortune/reports",cookie=COOKIE,host="https://koolo.app"){
 return new Request(host+path,{headers:cookie?{Cookie:"__Host-crew_session="+cookie}:{}})
}
function db({userId="user-1",ownerId="user-1",orderStatus="paid",reportStatus="ready",missing=false}={}){
 return {prepare(sql){
  if(missing)throw Error("no such table");
  if(sql.includes("FROM crew_auth_sessions")){
   return {bind(){return {async first(){return userId?{user_id:userId}:null}}}};
  }
  if(sql.includes("FROM koolo_fortune_reports")){
   assert.match(sql,/o\.id=r\.order_id AND o\.user_id=r\.user_id/);
   assert.match(sql,/r\.user_id=\?/);
   assert.match(sql,/o\.status='paid'/);
   assert.match(sql,/JOIN koolo_billing_orders/);
   assert.match(sql,/o\.product_kind='fortune_report'/);
   const allowed=userId===ownerId&&orderStatus==="paid";
   return {bind(...values){return {
    async all(){return {results:allowed?[{...report,status:reportStatus}]:[]}},
    async first(){return allowed&&reportStatus==="ready"&&values[0]===ID?report:null}
   }}};
  }
  throw Error("Unexpected SQL: "+sql);
 }};
}
const ctx=(opts={},path="/api/fortune/reports",id=ID)=>({request:request(path),env:{CREW_AUTH_DB:db(opts)},params:{id}});
const readJson=async r=>r.json();

test("paid report endpoints reject unknown origins and unauthenticated sessions",async()=>{
 {const res=await listFortuneReports({request:request("/api/fortune/reports",COOKIE,"https://evil.example"),env:{CREW_AUTH_DB:db()}});assert.equal(res.status,404);assert.equal(await res.text(),'{"error":"NOT_FOUND"}');}
 {const res=await listFortuneReports({request:request("/api/fortune/reports",""),env:{CREW_AUTH_DB:db()}});assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await listFortuneReports(ctx({userId:null}));assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await readFortuneReport({request:request("/api/fortune/reports/"+ID,""),env:{CREW_AUTH_DB:db()},params:{id:ID}});assert.equal(res.status,401);assert.equal(await res.text(),'{"error":"LOGIN_REQUIRED"}');}
 {const res=await listFortuneReports({request:request(),env:{}});assert.equal(res.status,503);assert.equal(await res.text(),'{"error":"REPORTS_UNAVAILABLE"}');}
});
test("fortune subdomain accepts a valid session and returns the empty shelf verbatim",async()=>{
 const res=await listFortuneReports({request:request("/api/fortune/reports",COOKIE,"https://fortune.koolo.app"),env:{CREW_AUTH_DB:db({userId:"other-user"})}});
 assert.equal(res.status,200);assert.equal(await res.text(),'{"items":[]}');
});
test("paid report library lists only paid current-account reports and no content",async()=>{
 const ok=await listFortuneReports(ctx());
 assert.equal(ok.status,200);
 assert.match(ok.headers.get("Cache-Control"),/no-store/);
 const data=await readJson(ok);
 assert.equal(data.items.length,1);
 assert.deepEqual(Object.keys(data.items[0]).sort(),["amountTwd","createdAt","id","mode","orderNo","status","title","updatedAt","version"].sort());
 assert.ok(!JSON.stringify(data).includes("固定內容"));
 for(const opts of [{userId:"other-user"},{orderStatus:"pending"},{orderStatus:"refunded"}]){
  const resp=await listFortuneReports(ctx(opts));
  assert.deepEqual((await readJson(resp)).items,[]);
 }
});
test("reader serves saved snapshot only to the owning account with paid, ready order",async()=>{
 const ok=await readFortuneReport(ctx({},"/api/fortune/reports/"+ID));
 assert.equal(ok.status,200);
 assert.deepEqual((await readJson(ok)).report.sections,[{title:"性格與優勢",body:"固定內容的第一段。"},{title:"行動方向",body:"第二段文字。"}]);
 for(const opts of [{userId:"other-user"},{orderStatus:"pending"},{orderStatus:"refunded"},{orderStatus:"chargeback"},{reportStatus:"generating"},{reportStatus:"revoked"}]){
  assert.equal((await readFortuneReport(ctx(opts,"/api/fortune/reports/"+ID))).status,404,JSON.stringify(opts));
 }
 {const res=await readFortuneReport(ctx({},"/api/fortune/reports/not-uuid","not-uuid"));assert.equal(res.status,404);assert.equal(await res.text(),'{"error":"REPORT_NOT_FOUND"}');}
});
test("malformed completed report never leaks raw database JSON",()=>{
 assert.equal(safeReportContent("{invalid"),null);
 assert.equal(safeReportContent(JSON.stringify({sections:[]})),null);
 assert.equal(safeReportContent(JSON.stringify({sections:[{title:"",body:"hi"}]})),null);
 assert.deepEqual(safeReportContent(JSON.stringify({sections:[{title:"A",body:"B",email:"secret@example.com"}],paymentToken:"secret"})),{sections:[{title:"A",body:"B"}]});
});
test("missing report schema fails closed instead of pretending the shelf is empty",async()=>{
 {const res=await listFortuneReports(ctx({missing:true}));assert.equal(res.status,503);assert.equal(await res.text(),'{"error":"REPORTS_UNAVAILABLE"}');}
 {const res=await readFortuneReport(ctx({missing:true},"/api/fortune/reports/"+ID));assert.equal(res.status,503);assert.equal(await res.text(),'{"error":"REPORTS_UNAVAILABLE"}');}
});
test("future checkout remains disabled; source routes and migration do not grant purchases",()=>{
 const root=new URL("../",import.meta.url);
 const read=p=>readFileSync(new URL(p,root),"utf8");
 const schema=read("migrations/crew-auth/0006_fortune_paid_reports.sql");
 const routes=JSON.parse(read("_routes.json"));
 const app=read("web-spa/src/App.tsx");
 const me=read("web-spa/src/pages/MeSectionPage.tsx");
 const groups=read("web-spa/src/pages/MyAccountGroups.tsx");
 const layout=read("web-spa/src/fortune/FortuneLayout.tsx");
 const library=read("web-spa/src/fortune/PurchasedReportsPage.tsx");
 const checkout=read("server/koolo-fortune-book-checkout.mjs");
 assert.ok(routes.include.includes("/api/fortune/*"));
 assert.match(schema,/CHECK\(status<>'paid' OR paid_at IS NOT NULL\)/);
 assert.match(schema,/provider_event_hash TEXT NOT NULL UNIQUE/);
 const trigger=read("migrations/crew-auth/0007_fortune_report_immutable_trigger.sql");
 assert.doesNotMatch(schema,/^CREATE TRIGGER /m,"console migration must not include a multiline trigger");
 assert.match(trigger,/CREATE TRIGGER IF NOT EXISTS koolo_fortune_reports_lock_ready/);
 assert.match(trigger,/RAISE\(ABORT,'ready_report_immutable'\)/);
 assert.match(schema,/CHECK\(status<>'ready' OR content_json IS NOT NULL\)/);
 assert.ok(app.includes('path="purchases"'));
 assert.ok(app.includes('path="purchases/:reportId"'));
 assert.doesNotMatch(me+groups,/\/fortune\/purchases/);
 assert.ok(layout.includes('to="/fortune/purchases"'));
 assert.doesNotMatch(me+layout,/book-checkout|product-checkout|paymentIntent|\/fortune\/history/);
 assert.match(groups,/const PAID_ACCOUNT_FEATURES_PUBLIC=false/);
 assert.match(groups,/<KooloAdminEntry>\{!PAID_ACCOUNT_FEATURES_PUBLIC&&<AccountRow to="\/me\/orders"[^>]*\/>\}<\/KooloAdminEntry>/);
 assert.match(library,/fetch\("\/api\/fortune\/reports",\{credentials:"same-origin",cache:"no-store"/);
 assert.match(library,/res\.status===401/);
 assert.doesNotMatch(library,/book-checkout|product-checkout|paymentIntent/);
 assert.match(checkout,/const enabled=env=>env\?\.KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED==="true"/);
 assert.match(checkout,/if\(!enabled\(env\)\)return plain\("Not found",404\)/);
 assert.doesNotMatch(checkout,/paymentTestOwner|adminFree|adminTest/);
 const entry=read("web-spa/src/fortune/PaidBookEntry.tsx");
 assert.doesNotMatch(entry,/adminFree|adminTest|createFree|report-lab|product-checkout|NT\$10/);
 assert.match(entry,/form\.action="\/api\/fortune\/book-checkout"/);
 assert.match(entry,/if\(!config\?\.enabled\)return null/);
 assert.match(read("functions/api/fortune/report-lab.js"),/verifyAdmin:verifyAccess/);
 assert.match(read("functions/api/fortune/newebpay/product-checkout.js"),/verifyAdmin:verifyAccess/);
 assert.match(read("assets/js/fortune-report-lab.js"),/generateBook\(true\)/);
 assert.match(read("assets/js/fortune-report-lab.js"),/\/api\/fortune\/newebpay\/product-checkout/);
 assert.match(checkout,/return json\(\{enabled:false,loggedIn:false\}\)/);
 const price=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx")+read("web-spa/src/fortune/BaziReadingTopicContent.tsx")+read("web-spa/src/fortune/baziWebsiteReading.ts");
 assert.doesNotMatch(price,/NT\$\d+|stageReady|ecpay|fetch\(/);
 assert.doesNotMatch(price,/paymentIntent|\/api\/fortune\/checkout/);
});

test("book shelf prioritizes real product title, progress state and reading over order details",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("web-spa/src/fortune/PurchasedReportsPage.tsx"),list=page.slice(0,page.indexOf("function PaidChapterVisuals"));
 const css=read("web-spa/src/fortune/purchasedReports.css");
 assert.match(list,/<h1>\{copy\("我的命書","My books"\)\}<\/h1>/);
 assert.match(list,/title=bookTitle\(item,zh\)/);assert.match(list,/fortune-shelf-cover/);
 assert.doesNotMatch(list,/item\.amountTwd|item\.orderNo|管理員驗收命書|用購買時的帳號登入，就能/);
 assert.match(list,/progressPercent\(progress\)/);assert.match(list,/等待製作/);assert.match(list,/製作暫停/);
 assert.match(list,/progress\?\.completed===0&&!progress\.busy/);
 assert.match(list,/aria-valuetext=\{percent\+"%"\}/);
 assert.match(list,/item\.status==="ready"&&<div className="fortune-shelf-actions"/);
 assert.match(list,/!item\.background\|\|item\.status==="failed"/);
 assert.match(list,/setInterval\(\(\)=>setRevision\(n=>n\+1\),15000\)/);
 assert.match(page,/window\.print\(\)/);assert.match(css,/grid-template-columns:72px minmax\(0,1fr\)/);
});

test("purchased reader has fixed side navigation sharing the canonical controls and excluded from PDF",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("web-spa/src/fortune/PurchasedReportsPage.tsx"),css=read("web-spa/src/fortune/purchasedReports.css");
 const reader=page.slice(page.indexOf("function PurchasedBookReader"),page.indexOf("function PaidChapterVisuals"));
 assert.equal((reader.match(/id="prevPage"/g)||[]).length,1);assert.equal((reader.match(/id="nextPage"/g)||[]).length,1);
 assert.match(reader,/className="fortune-book-side-nav"[^>]*><button id="prevPage"/);
 assert.doesNotMatch(reader,/className="reader-nav"|sidePrevPage|sideNextPage|MutationObserver/);
 assert.match(reader,/on\("prevPage","click",\(\)=>reader\.readerStep\(-1\)\);on\("nextPage","click",\(\)=>reader\.readerStep\(1\)\)/);
 assert.match(reader,/id="pageCounter" aria-live="polite"/);
 const shared=read("assets/js/fortune-report-lab-reader.js");
 assert.match(shared,/node\("prevPage"\)\.disabled=next===0/);assert.match(shared,/node\("nextPage"\)\.disabled=next\+size>=count/);
 assert.match(page,/reader\.jumpExtendedPage\(\)/);assert.match(page,/touchend/);assert.match(page,/ArrowRight/);
 const motion=read("web-spa/src/motion.css");
 assert.match(motion,/\.page\.page-enter\{animation:crew-route-in[^}]*both\}/);
 assert.match(motion,/@keyframes crew-route-in\{[^\n]*transform:translateY\(0\)/);
 assert.match(css,/\.page\.page-enter:has\(\.fortune-book-side-nav\)\{animation:none;transform:none\}/,"route animation must not create a containing block for fixed reader navigation");
 assert.match(css,/@media screen and \(prefers-reduced-motion:no-preference\)\{/);
 assert.match(css,/\.sheet\.is-active\.page-turn-next\{animation:fortune-page-next 260ms ease-out\}/);
 assert.match(css,/\.sheet\.is-active\.page-turn-prev\{animation:fortune-page-prev 260ms ease-out\}/);
 assert.match(css,/@keyframes fortune-page-next\{from\{opacity:\.45;transform:translateX\(24px\)\}/);
 assert.match(css,/@keyframes fortune-page-prev\{from\{opacity:\.45;transform:translateX\(-24px\)\}/);
 assert.match(css,/\.fortune-book-side-nav\{position:fixed/);assert.match(css,/\.fortune-book-side-nav button\{[^}]*width:44px/);assert.match(css,/@media print\{#report \.fortune-book-side-nav\{display:none!important\}\}/);
});

test("reader simplifies its toolbar and offers one accessible PDF download action for paid versions",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("web-spa/src/fortune/PurchasedReportsPage.tsx"),css=read("web-spa/src/fortune/purchasedReports.css");
 assert.equal((page.match(/window\.print\(\)/g)||[]).length,1);
 assert.match(page,/className="fortune-book-topbar"[\s\S]*?to="\/fortune\/purchases"[\s\S]*?className="fortune-book-download"/);
 assert.match(page,/status==="ready"&&report&&isPaidBookVersion\(report\.version\)&&<button className="fortune-book-download"/);
 assert.match(page,/aria-label=\{copy\("儲存 PDF","Save PDF"\)\}/);assert.match(page,/<svg aria-hidden="true"/);
 assert.match(page,/fetch\("\/api\/fortune\/reports\/"\+encodeURIComponent\(report\.id\)\+"\/pdf",\{method:"POST",credentials:"same-origin",cache:"no-store"\}\)/);
 assert.match(css,/height:clamp\(192px,30dvh,256px\)/);assert.match(css,/\.fortune-book-topbar\{display:flex;align-items:center;justify-content:space-between/);
 assert.match(css,/@media print\{\.fortune-book-topbar,\.fortune-reader-notice,\.fortune-reader-page-status\{display:none!important\}\}/);
});
