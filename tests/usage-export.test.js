const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const utilSource=read("web-spa/src/analytics/usageExport.ts");
const controlSource=read("web-spa/src/analytics/UsageExportControls.tsx");
const pageSource=read("web-spa/src/analytics/UsageDashboardPage.tsx");
const historySource=read("web-spa/src/analytics/UsageHistoryDiagnostics.tsx");
const css=read("web-spa/src/analytics/usage-dashboard.css");

function compilePure(){
 const source=stripTypeScriptTypes(utilSource,{mode:"strip"}).replace(/\bexport (const|function)\b/g,"$1");
 const names=["buildUsageExport","usageExportFilename","usageExportCsv","usageExportSummary","browserUsageRate"];
 return new Function(source+"\nreturn {"+names.join(",")+"};")();
}
const {buildUsageExport,usageExportFilename,usageExportCsv,usageExportSummary,browserUsageRate}=compilePure();
function fixture(){
 const secrets={authorization:"LEAK_AUTH",token:"LEAK_TOKEN",cookie:"LEAK_COOKIE",jwt:"LEAK_JWT",visitorId:"LEAK_VISITOR",sessionId:"LEAK_SESSION",email:"LEAK_EMAIL",ip:"LEAK_IP"};
 const rows=[
  {day:"2026-11-11",event:"home_entry_click",detail:"voice",count:12,users:4,...secrets},
  {day:"2026-11-11",event:"home_entry_click",detail:"friend",count:20,users:9,...secrets},
  {day:"2026-11-12",event:"app_opened",detail:"",count:70,users:32,...secrets},
  {day:"2026-11-12",event:"teacher_conversation",detail:"",count:2,users:2,...secrets},
  {day:"2026-11-12",event:"friend_conversation",detail:"",count:3,users:2,...secrets},
  {day:"2026-11-12",event:"souls_live_connected",detail:"",count:4,users:2,...secrets},
  {day:"2026-11-12",event:"souls_user_input",detail:"",count:5,users:2,...secrets},
  {day:"2026-11-12",event:"souls_ai_replied",detail:"",count:6,users:2,...secrets},
  {day:"2026-11-12",event:"souls_conversation",detail:"",count:7,users:3,...secrets},
  {day:"2026-11-12",event:"LEAK_EVENT",detail:"",count:10,users:2},
  {day:"2026-11-12",event:"home_entry_click",detail:"LEAK_TOKEN",count:10,users:2},
  {day:"LEAK_IP",event:"home_entry_click",detail:"voice",count:10,users:2}
 ];
 const data={days:7,activeUsers:30,chatUsers:12,previousActiveUsers:20,previousChatUsers:6,
  journey:{opened:50,clicked:35,started:25,engaged:30,returned:11,...secrets},
  generatedAt:"2026-11-13T04:00:00.000Z",rows,
  platformBreakdown:[{platform:"android_shell",opened:4,active:2,chat:1,returned:1,gamesCompleted:0,...secrets},{platform:"POISON",opened:2,active:2,chat:2,returned:2,gamesCompleted:2}],
  eventUsers:[{event:"app_opened",users:32,...secrets},{event:"LEAK_AUTH",users:3}],
  paidEvents:[{at:"2026-11-12T02:00:00.000Z",event:"fortune_paid_payment_success",mode:"tarot",orderNo:"KP0"+"A".repeat(25),audience:"admin_test",amountTwd:10,count:1,...secrets}],...secrets,
  headlines:secrets,entryClicks:secrets,chatFunnel:secrets};
 return {data,secrets};
}

test("export uses a strict aggregate allowlist and strips sensitive keys and poisoned values",()=>{
 const {data,secrets}=fixture();
 const payload=buildUsageExport(data,7,{id:"chat",label:"老師／朋友／Souls 聊天"},[
  {day:"2026-11-11",count:2,token:"LEAK_BARS"},{day:"2026-11-12",count:10}
 ],12,new Date("2026-11-13T05:00:00.000Z"));
 assert.deepEqual(Object.keys(payload),["exportedAt","source","days","category","generatedAt","headlines","journey","retention","platforms","chatFunnel","entryClicks","categoryBars","categoryEventTotal","eventUsers","rows","paidEvents","caveats"]);
 assert.deepEqual(Object.keys(payload.headlines),["activeUsers","previousActiveUsers","effectiveUsageRate","chatUsers","previousChatUsers","effectiveConversations","appOpened"]);
 assert.deepEqual(Object.keys(payload.rows[0]),["day","event","detail","count","users"]);
 assert.deepEqual(Object.keys(payload.categoryBars[0]),["day","count"]);
 assert.deepEqual(Object.keys(payload.eventUsers[0]),["event","users"]);
 assert.deepEqual(payload.paidEvents,[{at:"2026-11-12T02:00:00.000Z",event:"fortune_paid_payment_success",mode:"tarot",orderNo:"KP0"+"A".repeat(25),audience:"admin_test",amountTwd:10,count:1}]);
 assert.deepEqual(Object.keys(payload.paidEvents[0]),["at","event","mode","orderNo","audience","amountTwd","count"]);
 assert.equal(payload.source,"https://koolo.app/usage");
 assert.deepEqual(payload.platforms,[{platform:"android_shell",opened:4,active:2,chat:1,returned:1,gamesCompleted:0}]);
 assert.equal(payload.rows.length,9);
 assert.equal(payload.eventUsers.length,1);
 const serialized=JSON.stringify(payload);
 for(const leak of [...Object.values(secrets),"LEAK_EVENT","LEAK_BARS"]){assert.ok(!serialized.includes(leak),leak)}
 for(const key of ["authorization","visitorId","sessionId","email","cookie","jwt"]){assert.ok(!serialized.includes('"'+key+'"'),key)}
 assert.deepEqual(payload.entryClicks.home_entry_click,{friend:20,voice:12});
 assert.equal(payload.headlines.effectiveConversations,12);
 assert.equal(payload.headlines.appOpened,70);
 assert.equal(payload.headlines.effectiveUsageRate,"60.00%");
 assert.deepEqual(payload.journey,{opened:50,clicked:35,started:25,engaged:30,returned:11});
 assert.deepEqual(payload.category,{id:"chat",label:"AI 語音"});
 assert.equal(payload.categoryEventTotal,12);
 assert.deepEqual(payload.categoryBars,[{day:"2026-11-11",count:2},{day:"2026-11-12",count:10}]);
});

test("1/7/30 day selection and category are reflected, Taiwan filename rolls at 00:00",()=>{
 const {data}=fixture();
 for(const days of [1,7,30]){
  const payload=buildUsageExport({...data,days},days,{id:"shorts",label:"Shorts"},[],0);
  assert.equal(payload.days,days);
   if(days===1)assert.match(usageExportSummary(payload),/最近 24 小時/);
  assert.deepEqual(payload.category,{id:"shorts",label:"Shorts"});
 }
 assert.equal(usageExportFilename("json",new Date("2026-11-13T15:59:59.000Z")),"crew-usage-2026-11-13.json");
 assert.equal(usageExportFilename("csv",new Date("2026-11-13T16:00:00.000Z")),"crew-usage-2026-11-14.csv");
});

test("copy summary includes every requested aggregate, both entry clicks and tracking caveats",()=>{
 const {data,secrets}=fixture();
 const payload=buildUsageExport(data,7,{id:"all",label:"所有有效互動"},[{day:"2026-11-12",count:12}],12);
 const summary=usageExportSummary(payload);
 for(const text of ["最近 7 天","產生時間","有效使用瀏覽器","有效使用率：60.00%","AI 語音使用瀏覽器：12","AI 語音轉換率：24.00%","網站訪客瀏覽器：50","Journey","opened=50","returned=11","聊天漏斗","完成有效雙向對話=12","home_entry_click","voice=12","friend=20","2026-11-12:12","未分開追蹤","一般文字聊天","不含 Android","類別篩選","平台分布","android_shell"]){assert.ok(summary.includes(text),text)}
 assert.doesNotMatch(summary,/真的聊過天：|有效對話次數：|網站開啟次數：/);
 for(const leak of Object.values(secrets)){assert.ok(!summary.includes(leak),leak)}
});

test("browser usage ratio uses period-wide browser totals and handles unavailable denominators",()=>{
 assert.equal(browserUsageRate(1,194),"0.52%");
 assert.equal(browserUsageRate(0,194),"0.00%");
 assert.equal(browserUsageRate(1,0),"—");
 assert.equal(browserUsageRate(1),"—");
 assert.equal(browserUsageRate(3,2),"150.00%");
 assert.equal(browserUsageRate(-1,10),"—");
 assert.equal(browserUsageRate(NaN,10),"—");
 assert.equal(browserUsageRate(1,Infinity),"—");
});

test("effective usage rate in JSON and summary uses period totals, not event sums or category",()=>{
 const {data}=fixture();
 for(const [activeUsers,opened,expected] of [[30,50,"60.00%"],[0,50,"0.00%"],[60,50,"120.00%"],[30,0,"—"],[30,undefined,"—"],[NaN,50,"—"]]){
  const journey=opened===undefined?undefined:{...data.journey,opened};
  const payload=buildUsageExport({...data,activeUsers,journey},7,{id:"chat",label:"AI 語音"},[],0);
  assert.equal(payload.headlines.effectiveUsageRate,expected);
  assert.ok(usageExportSummary(payload).includes("有效使用率："+expected));
 }
});

test("CSV has only the 7/30 day period rows, fixed headers, and safe escaped values",()=>{
 const {data,secrets}=fixture();
 const csv=usageExportCsv(buildUsageExport(data,7,{id:"chat",label:"老師／朋友／Souls 聊天"},[],0));
 assert.ok(csv.startsWith("\uFEFFday,event,detail,count,users\r\n"));
 assert.equal(csv.trim().split("\r\n").length,10);
 assert.ok(csv.includes('"2026-11-11","home_entry_click","voice","12","4"'));
 assert.ok(csv.includes('"2026-11-11","home_entry_click","friend","20","9"'));
 for(const leak of Object.values(secrets)){assert.ok(!csv.includes(leak),leak)}
});

test("toolbar controls appear only for current successful data; no API calls or new tracking",()=>{
 assert.match(pageSource,/<UsageExportControls data=\{data\} days=\{days\} category=\{selected\} bars=\{bars\}/);
 assert.match(pageSource,/disabled=\{loading\|\|!!error\|\|!data\|\|data\.days!==days\}/);
 assert.match(controlSource,/disabled=\{unavailable\}/);
 assert.match(controlSource,/const unavailable=disabled\|\|!data\|\|data\.days!==days/);
 for(const label of ["匯出 JSON","匯出 CSV","複製"]){assert.ok(controlSource.includes(label))}
 assert.match(controlSource,/navigator\.clipboard\?\.writeText/);
 assert.match(controlSource,/document\.execCommand\("copy"\)/);
 assert.doesNotMatch(controlSource+utilSource,/\bfetch\s*\(|trackUsageEvent\s*\(/);
 assert.match(pageSource,/fetch\("\/api\/usage\/report\?days="\+days,\{credentials:"same-origin",cache:"no-store"\}\)/);
});

test("new controls meet 44px and 12px requirements; dashboard does not grow",()=>{
 assert.match(css,/\.usage-toolbar \.usage-export\{[^}]*min-height:44px;min-width:44px;[^}]*font-size:(?:1[2-9]|[2-9]\d)px/);
 assert.match(css,/\.usage-toolbar \.usage-export:focus-visible\{[^}]*outline:/);
 assert.ok(Buffer.byteLength(pageSource,"utf8")<=26457,`page grew: ${Buffer.byteLength(pageSource,"utf8")}`);
 assert.ok(Buffer.byteLength(controlSource,"utf8")<26000);
});

test("export event/detail vocabulary equals existing event tracker",()=>{
 const usage=read("web-spa/src/analytics/usage.ts");
 const existingEvents=(usage.split("export type UsageEvent=")[1]||"").split(";")[0].match(/"[^"]+"/g)||[];
 const safeEvents=(utilSource.split("const SAFE_EVENTS=new Set<string>(")[1]||"").split(");")[0].match(/"[^"]+"/g)||[];
 assert.deepEqual([...new Set(safeEvents)].sort(),[...new Set(existingEvents)].sort());
 assert.doesNotMatch(controlSource+utilSource,/trackUsageEvent\(/);
 assert.match(usage,/export type UsageEvent=/);
});

test("guide CTA export preserves catalog slugs and drops arbitrary details",()=>{
 const {data}=fixture();
 const slugs=["ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","employee-english-training"];
 for(const detail of [...slugs,"briefing","/guides/private","private search term"]){
  data.rows.push({day:"2026-11-12",event:"guide_cta_click",detail,count:1,users:1});
 }
 data.eventUsers.push({event:"guide_cta_click",users:9});
 const payload=buildUsageExport(data,7,{id:"learning",label:"學習"},[],0);
 assert.deepEqual(payload.rows.filter(row=>row.event==="guide_cta_click").map(row=>row.detail),[...slugs,"briefing"]);
 assert.ok(payload.eventUsers.some(row=>row.event==="guide_cta_click"&&row.users===9));
 const csv=usageExportCsv(payload);
 for(const slug of [...slugs,"briefing"])assert.ok(csv.includes('"guide_cta_click","'+slug+'"'),slug);
 assert.doesNotMatch(csv,/private/);
});

test("fortune has a dedicated paid view, uses the existing aggregate report, and fits small screens",()=>{
 const panel=read("web-spa/src/analytics/FortuneUsagePanel.tsx");
 const source=read("web-spa/src/analytics/UsageDashboardPage.tsx");
 assert.match(source,/\{view==="paid"&&<FortuneUsagePanel rows=\{rows\} eventUsers=\{data.eventUsers\} paidEvents=\{data.paidEvents\} purchaseIntents=\{data.purchaseIntents\} commerceOrders=\{data.commerceOrders\}\/>\}/);
 assert.match(source,/\["paid","訂單與回饋"\]/);
 assert.match(source,/if\(id==="fortune-usage"\)return "paid"/);
 assert.match(panel,/metrics\.slice\(4\)\.map/);
 assert.match(panel,/<summary>免費命理與歷史體驗意願<\/summary>[\s\S]*metrics\.slice\(0,4\)\.map/);
 assert.match(panel,/<summary>訂單後續事件明細/);
 assert.match(panel,/<h3>購買意願（非訂單）<\/h3>[\s\S]*?purchaseIntents\.map[\s\S]*?<h3>正式訂單（D1 帳務）<\/h3>[\s\S]*?commerceOrders\.map/);
 assert.match(panel,/paidEvents\?\.filter\(item=>!item\.event\.endsWith\("_purchase_click"\)&&item\.event!=="fortune_paid_entry_view"\)/);
 assert.match(panel,/purchaseIntents==null\?[\s\S]*?purchaseIntents\.length\?<div className="usage-fortune-paid-scroll">/);
 assert.match(panel,/commerceOrders==null\?[\s\S]*?commerceOrders\.length\?<div className="usage-fortune-paid-scroll">/);
 assert.match(css,/\.usage-fortune-paid-scroll\{[^}]*max-width:100%;overflow:auto/);
 assert.ok(panel.includes('id="fortune-usage"'));
 for(const event of ["fortune_calculated","fortune_ai_interpreted","fortune_price_view","fortune_price_interest","fortune_paid_order_created","fortune_paid_payment_success","fortune_paid_generation_completed","fortune_paid_pdf_downloaded"]){
  assert.ok(panel.includes('event:"'+event+'"'),event);
 }
 assert.ok(panel.includes('total(rows,"fortune_price_view","bazi")'));
 assert.ok(panel.includes('total(rows,"fortune_price_interest","bazi")'));
 assert.ok(panel.includes("views>0?"));
 assert.ok(panel.includes("orderNo"));
 assert.ok(panel.includes("paidEvents==null?"));
 assert.ok(panel.includes("付費事件明細暫時無法讀取"));
 assert.ok(panel.includes("目前期間尚無付費命書事件"));
 assert.ok(panel.includes("admin_test"));
 assert.ok(panel.includes("fortune_paid_entry_view"));
 assert.ok(panel.includes("不是同一批訪客的轉換漏斗"));
 assert.doesNotMatch(panel,/trackUsageEvent|\bfetch\s*\(/);
 assert.match(css,/\.usage-fortune-grid\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:700px\)\{\.usage-fortune-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("route asset diagnostics export bounded categories but reject raw paths and unrelated details",()=>{
 const {data}=fixture();
 const details=["home","friend","teacher","learn","play","fortune","explore","other"];
 for(const detail of [...details,"/friend/live?id=private","runtime",""]){
  data.rows.push({day:"2026-11-12",event:"route_asset_error_context",detail,count:1,users:1});
 }
 const payload=buildUsageExport(data,7,{id:"all",label:"所有有效互動"},[],0);
 assert.deepEqual(payload.rows.filter(row=>row.event==="route_asset_error_context").map(row=>row.detail),details);
 const csv=usageExportCsv(payload);
 assert.match(csv,/"route_asset_error_context","friend"/);
 assert.doesNotMatch(csv,/private|"route_asset_error_context","runtime"/);
});

test("homepage journey export accepts only ordered stage enums, never a conversation topic",()=>{
 const {data}=fixture();
 const details=["fresh_pick","fresh_verify","fresh_reply","resume_pick","resume_verify","resume_reply"];
 for(const detail of [...details,"resume_second","private topic","zoe",""]){
  data.rows.push({day:"2026-11-12",event:"home_friend_journey",detail,count:1,users:1});
 }
 const payload=buildUsageExport(data,7,{id:"all",label:"所有有效互動"},[],0);
 assert.deepEqual(payload.rows.filter(row=>row.event==="home_friend_journey").map(row=>row.detail),details);
 assert.doesNotMatch(usageExportCsv(payload),/private topic|resume_second/);
});

 test("mature retention is projected without exposing source objects or fabricating a zero rate",()=>{
 const {data,secrets}=fixture();
 data.retention={d1:{eligible:100,returned:12,...secrets},d7:{eligible:0,returned:0,...secrets}};
 const payload=buildUsageExport(data,7,{id:"all",label:"所有有效互動"},[],0);
 assert.deepEqual(payload.retention,{d1:{eligible:100,returned:12,rate:12},d7:null});
 assert.match(usageExportSummary(payload),/D1 12\/100 \(12%\)/);
 for(const leak of Object.values(secrets))assert.ok(!JSON.stringify(payload.retention).includes(leak));
 });
 test("new voice stages accept only role enums",()=>{
 const {data}=fixture();
 for(const event of ["guest_trial_voice_ready","guest_trial_voice_audio","guest_trial_voice_spoke","guest_trial_voice_exchange"])for(const detail of ["teacher","friend","private topic",""])data.rows.push({day:"2026-11-12",event,detail,count:1,users:1});
 const payload=buildUsageExport(data,7,{id:"guest",label:"免費試用"},[],0);
 assert.equal(payload.rows.filter(row=>row.event.startsWith("guest_trial_voice_")).length,8);
 });

 test("text exchange is counted in chat total without inflating the voice funnel",()=>{
 const {data}=fixture();
 data.rows.push({day:"2026-11-12",event:"text_chat_exchange",detail:"",count:4,users:3});
 const payload=buildUsageExport(data,7,{id:"chat",label:"語音／文字聊天"},[],0);
 assert.equal(payload.headlines.effectiveConversations,16);
 assert.equal(payload.chatFunnel.find(stage=>stage.label==="完成有效雙向對話").count,12);
 assert.ok(payload.rows.some(row=>row.event==="text_chat_exchange"));
});

test("retired Timeline events stay in raw export without inflating current chat metrics",()=>{
 const {data}=fixture();
 data.rows.push({day:"2026-11-12",event:"timeline_conversation",detail:"",count:40,users:5});
 data.rows.push({day:"2026-11-12",event:"timeline_conversation_start",detail:"",count:50,users:6});
 const payload=buildUsageExport(data,7,{id:"chat",label:"語音／文字聊天"},[],0);
 assert.equal(payload.headlines.effectiveConversations,12);
 assert.equal(payload.chatFunnel.find(stage=>stage.label==="完成有效雙向對話").count,12);
 assert.ok(payload.rows.some(row=>row.event==="timeline_conversation"&&row.count===40));
});


test("export distinguishes unavailable paid details from a successful empty result",()=>{
 const {data}=fixture();
 for(const paidEvents of [null,[]]){
  const payload=buildUsageExport({...data,paidEvents},7,{id:"all",label:"所有有效互動"},[],0);
  assert.deepEqual(payload.paidEvents,paidEvents);
  assert.match(usageExportSummary(payload),paidEvents===null?/付費命書事件明細：暫無可用資料/:/付費命書事件：0 筆/);
  assert.equal(payload.headlines.appOpened,70);
 }
});

test("admin view navigation preserves legacy anchors, period and export state, and mounts only the selected sections",()=>{
 const start=pageSource.indexOf("const views=[");
 const end=pageSource.indexOf("export default function UsageDashboardPage",start);
 assert.ok(start>=0&&end>start);
 const {views,usageView}=new Function(stripTypeScriptTypes(pageSource.slice(start,end),{mode:"strip"})+"\nreturn {views,usageView};")();
 assert.deepEqual(views.map(([id])=>id),["overview","voice-credits","paid","tools"]);
 assert.equal(usageView("#voice-credits"),"voice-credits");
 for(const [id] of views)assert.equal(usageView("#"+id),id);
 for(const [anchor,view] of Object.entries({"":"overview","unknown":"overview","usage-retention":"overview","legacy-voice-depth":"tools","usage-chat":"tools","free-quota":"voice-credits","manage":"voice-credits","voice":"voice","features":"features","usage-learning":"features","usage-ranking":"features","usage-journey":"features","souls-usage":"features","fortune-usage":"paid","guest-trial-stats":"voice"}))assert.equal(usageView("#"+anchor),view,anchor);
 assert.match(pageSource,/<nav className="usage-admin-nav" aria-label="後台分頁">\{views\.map/);
 assert.match(pageSource,/aria-current=\{area===key\?"page":undefined\}/);
 assert.match(pageSource,/const \{hash\}=useLocation\(\),view=usageView\(hash\)/);
 assert.match(pageSource,/\},\[days\]\);/);
 assert.match(pageSource,/target\?\.closest\("details"\)/);
 assert.match(pageSource,/target\?\.scrollIntoView/);
 assert.match(pageSource,/\{view==="overview"&&<>\s*<UsageOverviewCards data=\{data\}\/>/);
 assert.match(pageSource,/\{view==="voice"&&<>\s*<LiveTokenPanel[^>]*\/>[\s\S]*?<section[^>]*aria-label="語音使用深度"/);
 assert.match(pageSource,/\{view==="features"&&<>\s*<section[^>]*id="usage-ranking"/);
 assert.match(pageSource,/\{view==="voice-credits"&&<>\s*<VoiceCreditAdminPanel\/>\s*<details[^>]*><summary>全站免費語音設定<\/summary><FreeQuotaPanel\/>/);
 assert.match(pageSource,/\{view==="paid"&&<section[^\n]*href="\/usage\/feedback"/);
 assert.match(pageSource,/\{view==="tools"&&data&&<>[\s\S]*?href="\/usage\/prompts"[\s\S]*?href="\/fortune\/report-lab"[\s\S]*?href="https:\/\/koolo\.app\/admin\/payment-test"[\s\S]*?<h2>全站角色音色<\/h2>[^\n]*href="\/usage\/voices"/);
 assert.equal((pageSource.match(/<VoiceCreditAdminPanel\b/g)||[]).length,1);
 assert.match(pageSource,/\{view==="tools"&&<UsageHistoryDiagnostics/);
 assert.match(historySource,/<details id="legacy-voice-depth"/);
 assert.match(pageSource,/<details className="usage-export-menu"><summary>匯出<\/summary><UsageExportControls/);
 const rank=pageSource.slice(pageSource.indexOf('id="usage-ranking"'),pageSource.indexOf('aria-label="每週有效學習瀏覽器"'));
 assert.doesNotMatch(rank,/"文字聊天"/);
 assert.match(historySource,/text_chat_exchange/);
 assert.match(css,new RegExp("\\.usage-dashboard \\.usage-admin-nav\\{[^}]*grid-template-columns:repeat\\("+views.length+",minmax\\(0,1fr\\)\\)"));
 assert.match(css,/@media\(max-width:600px\)\{\.usage-dashboard \.usage-admin-nav\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.usage-admin-nav a\[aria-current="page"\]\{[^}]*background:/);
 assert.match(css,/\.usage-admin-nav a\{[^}]*min-height:44px/);
 assert.match(css,/\.usage-admin-nav a:focus-visible/);
 assert.match(css,/\.usage-dashboard \.usage-admin-grid\{grid-template-columns:1fr/);
});


test("purchase intent never exports a provisional order number or member identity",()=>{
 const {data}=fixture();
 data.paidEvents=[{at:"2026-12-07T00:00:00Z",event:"fortune_paid_purchase_click",mode:"bazi",audience:"public",amountTwd:99,count:1,orderNo:"KP0"+"A".repeat(25),member:{id:"PRIVATE_MEMBER",name:"PRIVATE_NAME"}}];
 const result=buildUsageExport(data,7,{id:"all",label:"All"},[],0);
 assert.equal(result.paidEvents[0].orderNo,"");
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE_MEMBER|PRIVATE_NAME/);
});

test("verification diagnostic subtypes survive export without raw errors",()=>{
 const {data}=fixture();const details=["guest_verification_script_error","guest_verification_render_error","guest_verification_challenge_error","guest_verification_timeout"];
 for(const detail of [...details,"private-error-message"])data.rows.push({day:"2026-11-12",event:"guest_trial_diagnostic",detail,count:1,users:1});
 const result=buildUsageExport(data,7,{id:"guest",label:"免費試用"},[],0);
 assert.deepEqual(result.rows.filter(row=>row.event==="guest_trial_diagnostic").map(row=>row.detail).sort(),details.sort());
});
