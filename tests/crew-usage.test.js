const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");

function compile(file,fetchImpl=fetch){
 const source=fs.readFileSync(path.join(root,file),"utf8");
 const stripped=stripTypeScriptTypes(source,{mode:"strip"});
 const exports=[...source.matchAll(/export async function (\w+)/g)].map(match=>match[1]);
 const js=stripped.replace(/export async function /g,"async function ")+"\nmodule.exports={"+exports.join(",")+"};";
 const mod={exports:{}};
 const load=new Function("module","exports","require","Response","Request","fetch","crypto","atob","TextEncoder","TextDecoder",js);
 load(mod,mod.exports,require,Response,Request,fetchImpl,globalThis.crypto,atob,TextEncoder,TextDecoder);
 return mod.exports;
}
const payload={event:"friend_conversation",detail:"",visitorId:"aab11919-1a11-4c99-a011-000000000001",sessionId:"aab11919-1a11-4c99-a011-000000000002"};
function request(data=payload,extra={}){
 return new Request("https://www.3sssi.com/api/usage/event",{method:"POST",
  headers:{"content-type":"application/json","origin":"https://www.3sssi.com",...extra},
  body:JSON.stringify(data)});
}
test("Pages Functions only run on allowlisted APIs, protected admin and Fortune cutover routes",()=>{
 const routes=JSON.parse(fs.readFileSync(path.join(root,"_routes.json"),"utf8"));
 const locales=["","en","ja","es","pt-BR","id","fr","de","ko","vi","th","zh-CN","zh-TW"];
 const guides=["2027-bazi-luck","2027-personal-year","2027-goat-zodiac"];
 const prefix=locale=>locale?"/"+locale:"";
 assert.deepEqual(routes.include,[
  "/api/usage/*","/api/feedback","/api/auth/*","/api/membership/*","/api/fortune/*","/admin/payment-test","/api/voice/*","/api/books","/api/ops/pages-deployment",
  ...locales.flatMap(locale=>[prefix(locale)+"/fortune",prefix(locale)+"/fortune/*"]),
  "/",...locales.slice(1).flatMap(locale=>[prefix(locale),prefix(locale)+"/"]),
  ...["","en"].flatMap(locale=>guides.flatMap(slug=>[prefix(locale)+"/guides/"+slug,prefix(locale)+"/guides/"+slug+"/"])),
  "/robots.txt","/sitemap.xml"
 ]);
 // Cloudflare Pages rejects overlapping rules in the same list (error 8000057).
 // Include/exclude intersections are intentional: exclusions take precedence.
 for(const rules of [routes.include,routes.exclude]){
  assert.equal(new Set(rules).size,rules.length,"duplicate Pages route");
  for(const wildcard of rules.filter(rule=>rule.endsWith("*"))){
   for(const other of rules){
    if(other!==wildcard)assert.ok(!other.startsWith(wildcard.slice(0,-1)),`${other} overlaps ${wildcard}`);
   }
  }
 }
 // Guest APIs stay outside Pages Functions; static Fortune assets bypass middleware.
 assert.deepEqual(routes.exclude,["/api/guest/*","/fortune/modes/*","/fortune/identity/*","/fortune/migration.mjs"]);
 assert.ok(!routes.include.includes("/api/fortune/site-status"),"site status is covered by /api/fortune/*");
 const adapter=fs.readFileSync(path.join(root,"scripts/prepare-cloudflare.mjs"),"utf8");
 assert.ok(adapter.includes('"_routes.json"'));
});

test("private fortune report lab is reachable from /usage PWA but not public site navigation",()=>{
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 const css=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage-dashboard.css"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/KooloAdminEntry.tsx"),"utf8");
 const api=fs.readFileSync(path.join(root,"functions/api/fortune/report-lab.js"),"utf8");
 const page=fs.readFileSync(path.join(root,"functions/fortune/report-lab.js"),"utf8");
 assert.ok(dashboard.includes('<a href="/fortune/report-lab" className="usage-jump usage-report-lab-link"'));
 assert.ok(dashboard.includes("專屬命書驗收"));
 assert.ok(css.includes(".usage-toolbar .usage-report-lab-link{"));
 assert.ok(css.includes("min-height:44px"));
 assert.ok(!home.includes("/fortune/report-lab"));
 // Native <a> navigates to the protected Pages Function, not the SPA router.
 assert.ok(!dashboard.includes('<Link to="/fortune/report-lab"'));
 assert.ok(api.includes("verifyAdmin:verifyAccess"));
 assert.ok(page.includes("verifyAdmin:verifyAccess"));
});

test("event handler rejects unconfigured deployment and invalid or spoofed events",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const noBinding=await onRequestPost({request:request(),env:{}});
 assert.equal(noBinding.status,503);
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 assert.equal((await onRequestPost({request:request({...payload,event:"not_allowlisted"}),env})).status,400);
 assert.equal((await onRequestPost({request:request({...payload,visitorId:"someone@example.com"}),env})).status,400);
 assert.equal((await onRequestPost({request:request(payload,{"origin":"https://evil.invalid"}),env})).status,403);
 assert.equal((await onRequestPost({request:request(payload,{"user-agent":"curl/8"}),env})).status,204);
 assert.equal(points.length,0);
 const valid=await onRequestPost({request:request(),env});
 assert.equal(valid.status,204);
 assert.equal(points.length,1);
 assert.deepEqual(points[0].blobs,[payload.event,payload.visitorId,"",payload.sessionId,"legacy"]);
 assert.deepEqual(points[0].indexes,[payload.visitorId]);
 const bucket=await onRequestPost({request:request({...payload,event:"teacher_session_end",detail:"from_3_to_10m"}),env});
 assert.equal(bucket.status,204);
 assert.deepEqual(points[1].blobs,["teacher_session_end",payload.visitorId,"from_3_to_10m",payload.sessionId,"legacy"]);
 assert.equal((await onRequestPost({request:request({...payload,event:"teacher_session_end",detail:"private transcript"}),env})).status,400);
 assert.equal((await onRequestPost({request:request({...payload,event:"vocabulary_practice"}),env})).status,204);
});

test("voice source detail is private, fixed and backward compatible",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:point=>points.push(point)}};
 for(const detail of ["","free","byok","paid"]){
  assert.equal((await onRequestPost({request:request({...payload,event:"ai_voice_exchange",detail}),env})).status,204);
  assert.deepEqual(points.at(-1).blobs,["ai_voice_exchange",payload.visitorId,detail,payload.sessionId,"legacy"]);
 }
 for(const detail of ["teacher","voice","private credential"]){
  assert.equal((await onRequestPost({request:request({...payload,event:"ai_voice_exchange",detail}),env})).status,400);
 }
 assert.equal((await onRequestPost({request:request({...payload,detail:"byok"}),env})).status,400);
 assert.equal(points.length,4);
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const lab=fs.readFileSync(path.join(root,"web-spa/src/labs/AiTalkLab.tsx"),"utf8");
 assert.ok(hook.includes('trackUsageEvent("ai_voice_exchange",grant?.source==="paid"?"paid":grant?"free":"byok")'));
 assert.ok(lab.includes('trackUsageEvent("ai_voice_exchange",grant?"free":"byok")'));
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 assert.ok(dashboard.includes('row.day===day&&row.event==="ai_voice_exchange"'));
 assert.ok(dashboard.includes('voiceRows.find(row=>row.detail===detail)?.users'));
});

test("report handler fails closed without verified Cloudflare Access JWT",async()=>{
 const {onRequestGet}=compile("functions/api/usage/report.ts");
 const blank=await onRequestGet({request:new Request("https://www.3sssi.com/api/usage/report"),env:{}});
 assert.equal(blank.status,403);
 const fake=await onRequestGet({
  request:new Request("https://www.3sssi.com/api/usage/report",{headers:{"cf-access-jwt-assertion":"fake.fake.fake"}}),
  env:{CREW_USAGE_ACCESS_ISS:"https://example.cloudflareaccess.com",CREW_USAGE_ACCESS_AUD:"audience",
   CREW_USAGE_ADMIN_EMAIL:"admin@example.com",CREW_USAGE_ACCOUNT_ID:"1".repeat(32),CREW_USAGE_SQL_TOKEN:"hidden"}
 });
 assert.equal(fake.status,403);
});

test("new privacy-safe Timeline and game events are allowlisted, private details rejected",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:point=>points.push(point)}};
 for(const [event,detail] of [["timeline_view","hana"],["timeline_conversation",""],["timeline_user_spoke",""],
  ["game_open","taboo"],["game_started","connect4"],["game_completed","mystery"]]){
  const result=await onRequestPost({request:request({...payload,event,detail}),env});
  assert.equal(result.status,204,event);
 }
 assert.equal(points.length,6);
 assert.equal((await onRequestPost({request:request({...payload,event:"game_completed",detail:"private-answer"}),env})).status,400);
 assert.equal((await onRequestPost({request:request({...payload,event:"timeline_view",detail:"private-user-id"}),env})).status,400);
});
test("report aggregates browser uniqueness over the full period rather than summing daily",()=>{
 const source=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 assert.match(source,/SELECT COUNT\(DISTINCT blob2\) AS users FROM crew_usage WHERE /);
 assert.match(source,/eventUsers\.map/);
 assert.match(source,/previousChatUsers/);
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 assert.doesNotMatch(dashboard,/\.reduce\(\(a,b\)=>a\+b\.users/);
 const overview=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageOverviewCards.tsx"),"utf8");
 assert.match(overview,/data\.chatUsers/);
});

test("frontend and Cloudflare ingest share one verified event/detail vocabulary",()=>{
 const client=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage.ts"),"utf8");
 const server=fs.readFileSync(path.join(root,"functions/api/usage/event.ts"),"utf8");
 const values=(body)=>[...body.matchAll(/"([^"]*)"/g)].map(match=>match[1]);
 const clientEvents=client.match(/export type UsageEvent=([\s\S]*?);/);
 const clientDetails=client.match(/type Detail=([\s\S]*?);/);
 const serverEvents=server.match(/const events=new Set\(\[([\s\S]*?)\]\);/);
 const serverDetails=server.match(/const details=new Set\(\[([\s\S]*?)\]\);/);
 assert.ok(clientEvents&&clientDetails&&serverEvents&&serverDetails,"analytics contract declarations present");
 assert.deepEqual([...new Set(values(clientEvents[1]))].sort(),[...new Set(values(serverEvents[1]))].sort(),"every Web event must be accepted by Pages");
 assert.deepEqual([...new Set(values(clientDetails[1]))].sort(),[...new Set(values(serverDetails[1]))].sort(),"every Web detail must be accepted by Pages");
});

test("new game and experience events survive ingestion without personal payloads",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 const cases=[
  ["ai_voice_exchange",""],["game_completed","nonsense"],["game_completed","crazy-court"],
  ["town_interaction","person"],["town_3d_fallback","render_error"],
  ["magic_spell",""],["magic_panel_choice",""],["magic_voice_failed",""],
  ["mate_handoff_completed",""],["research_article_completed",""],
  ["seo_quiz_started","ed_ending"],["seo_quiz_completed","travel_english"],["seo_quiz_cta_click","ed_ending"],
  ["circle_post_published","live"],["home_entry_click","play"]
 ];
 for(const [event,detail] of cases){
  const response=await onRequestPost({request:request({...payload,event,detail}),env});
  assert.equal(response.status,204,event+":"+detail);
 }
 assert.equal(points.length,cases.length);
 assert.equal((await onRequestPost({request:request({...payload,event:"research_article_open",detail:"private article title"}),env})).status,400);
});

test("guide CTA ingestion accepts all catalog slugs and rejects arbitrary details",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 const slugs=["ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","english-phrasal-verbs","employee-english-training"];
 const catalog=fs.readFileSync(path.join(root,"web-spa/src/guides/catalog.ts"),"utf8");
 assert.deepEqual([...catalog.match(/export const guideSlugs=\[([\s\S]*?)\] as const/)[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]),slugs);
 const sources=[...slugs.filter(slug=>slug!=="english-phrasal-verbs"),"briefing"];
 for(const detail of sources){
  assert.equal((await onRequestPost({request:request({...payload,event:"guide_cta_click",detail}),env})).status,204,detail);
 }
 assert.deepEqual(points.map(point=>[point.blobs[0],point.blobs[2]]),sources.map(slug=>["guide_cta_click",slug]));
 assert.equal((await onRequestPost({request:request({...payload,event:"guide_cta_click",detail:"english-phrasal-verbs"}),env})).status,400,"the lesson guide intentionally emits no generic CTA event");
 for(const detail of ["https://koolo.app/guides/ai-reading-aloud/","private search term","unknown-guide"]){
  assert.equal((await onRequestPost({request:request({...payload,event:"guide_cta_click",detail}),env})).status,400);
 }
 assert.equal(points.length,sources.length);
});

test("GA4 keeps known product routes while redacting dynamic paths",()=>{
 const source=fs.readFileSync(path.join(root,"web-spa/src/analytics/ga4.ts"),"utf8");
 const section=source.slice(source.indexOf("const reserved"),source.indexOf("function command"));
 const js=stripTypeScriptTypes(section,{mode:"strip"}).replace("export function safeGa4Path","function safeGa4Path");
 const safe=new Function(js+"\nreturn safeGa4Path;")();
 assert.equal(safe("/town"),"/town");
 assert.equal(safe("/en/guides/english-pronunciation/"),"/en/guides/english-pronunciation");
 assert.equal(safe("/guides/travel-english-dialogues/"),"/guides/travel-english-dialogues");
 assert.equal(safe("/guides/my-personal-name"),"/guides/item");
 assert.equal(safe("/magic"),"/magic");
 assert.equal(safe("/mate"),"/mate");
 assert.equal(safe("/souls"),"/souls");
 assert.equal(safe("/souls/my-personal-name"),"/souls/item");
 assert.equal(safe("/games/crazy-court"),"/games/crazy-court");
 assert.equal(safe("/games/nonsense"),"/games/nonsense");
 assert.equal(safe("/research/2026-10-25/private-article"),"/research/item/item");
 assert.equal(safe("/story/read/private-book-id"),"/story/read/item");
});

test("guest trial funnel events and duration details are privacy-allowlisted",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:point=>points.push(point)}};
 for(const [event,detail] of [
  ["guest_trial_entry_view","teacher"],["guest_trial_unavailable","friend"],["guest_trial_start_click","teacher"],
  ["guest_trial_token_issued","friend"],["guest_trial_connected","friend"],
  ["guest_trial_ended","from_45_to_60s"],["guest_trial_ended","from_60_to_120s"],["guest_trial_ended","from_120_to_180s"],["guest_trial_ended","from_180_to_300s"],["guest_trial_ended","under_15s"],
  ["guest_trial_mic_denied","teacher"],["guest_trial_token_failed","friend"],
  ["guest_trial_connect_failed","friend"],["guest_trial_setup_failed","teacher"]
 ]){
  const r=await onRequestPost({request:request({...payload,event,detail}),env});
  assert.equal(r.status,204,event);
 }
 assert.equal(points.length,14);
 assert.equal((await onRequestPost({request:request({...payload,event:"guest_trial_token_issued",detail:"private-token"}),env})).status,400);
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const dash=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const friend=fs.readFileSync(path.join(root,"web-spa/src/friends/FriendLiveConversation.tsx"),"utf8");
 assert.match(starter,/guest_trial_entry_view/);
 assert.match(starter,/guest_trial_unavailable/);
 assert.match(starter,/guest_trial_token_issued/);
 assert.match(hook,/recordGuestConnect\(\)/);
 assert.match(hook,/recordGuestEnd\(\)/);
 assert.match(dash,/免費語音體驗/);
 assert.match(dash,/eventRatio\(/);
 assert.match(hook,/from_180_to_300s/);
 assert.match(dash,/3–5 分鐘/);
 assert.match(dash,/id="guest-trial-stats"/);
 assert.match(teacher,/role="teacher"/);
 assert.match(friend,/role="friend"/);
 assert.match(dash,/這是尊重隱私設定的瀏覽器端事件/);
});

test("guest trial completed turns count as chat without enabling memory callbacks",()=>{
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const report=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 // A connection alone, or an AI-only greeting, must not count as a conversation.
 assert.match(hook,/const guestEffectiveReportedRef=useRef\(false\)/);
 assert.match(hook,/guestEffectiveReportedRef\.current=false/);
 assert.match(hook,/guestModeRef\.current&&!guestEffectiveReportedRef\.current/);
 assert.match(hook,/turnsRef\.current\.some\(t=>Boolean\(t\.input\?\.trim\(\)&&t\.output\?\.trim\(\)\)\)/);
 assert.match(hook,/guestEffectiveReportedRef\.current=true/);
 assert.match(hook,/trackUsageEvent\(guestRole\(\)==="friend"\?"friend_conversation":"teacher_conversation"\)/);
 // Guest pages must remain excluded from side-effectful callback/history code.
 assert.match(hook,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete\?\.\(turn,turnsRef\.current\.slice\(\)\)/);
 assert.match(hook,/if\(configRef\.current\.persistHistory!==false&&!guestModeRef\.current\)saveLive/);
 // Report counts distinct browsers for chat events, never connection-only events.
 assert.match(report,/const chatEvents="'ai_voice_exchange'"/);
 assert.doesNotMatch(report,/const chatEvents=.*'guest_trial_connected'/);
});

test("guest usage summary counts are explicitly labeled as non-cohort ratios",()=>{
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 const css=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage-dashboard.css"),"utf8");
 const definitions=fs.readFileSync(path.join(root,"web-spa/src/analytics/usageDashboardDefinitions.ts"),"utf8");
 assert.match(definitions,/eventRatio=\(value:number,previous:number\)=>previous>0/);
 assert.match(dashboard,/不是同一批訪客的精準轉換率/);
 assert.match(dashboard,/guest_trial_unavailable/);
 assert.match(css,/usage-guest-overview/);
});

test("Souls anonymous funnel allows only fixed event/category combinations, including apex production",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:point=>points.push(point)}};
 const steps=[
  ["explore_entry_click","souls"],["souls_open",""],
  ["souls_photo_ready",""],["souls_created","object"],["souls_created","person"],
  ["souls_live_attempt",""],["souls_live_connected",""],["souls_live_failed",""],
  ["souls_user_input",""],["souls_ai_replied",""],["souls_conversation",""],["souls_mask_repaired",""]
 ];
 for(const [event,detail] of steps){
  const response=await onRequestPost({request:request({...payload,event,detail}),env});
  assert.equal(response.status,204,event+":"+detail);
 }
 assert.equal(points.length,steps.length);
 const apex=new Request("https://3sssi.com/api/usage/event",{
  method:"POST",headers:{"Content-Type":"application/json","Origin":"https://3sssi.com"},
  body:JSON.stringify({...payload,event:"souls_open",detail:""})
 });
 assert.equal((await onRequestPost({request:apex,env})).status,204);
 for(const invalid of [
  {...payload,event:"souls_created",detail:"private-person-name"},
  {...payload,event:"souls_camera_frame",detail:""},
  {...payload,event:"souls_photo_ready",detail:"data:image/png;base64,PRIVATE"}
 ]){
  const response=await onRequestPost({request:request(invalid),env});
  assert.equal(response.status,400);
 }
 assert.equal(points.length,steps.length+1);
 const usage=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage.ts"),"utf8");
 // Verify the client production gate, not an obsolete pre-Koolo hostname list.
 assert.ok(usage.includes('"koolo.app"'),"Koolo production hostname remains enabled");
 for(const host of ["www.3sssi.com","3sssi.com","koolo.app"]){
  const origin="https://"+host;
  const productionRequest=new Request(origin+"/api/usage/event",{
   method:"POST",headers:{"Content-Type":"application/json","Origin":origin},
   body:JSON.stringify({...payload,event:"souls_open",detail:""})
  });
  assert.equal((await onRequestPost({request:productionRequest,env})).status,204,host);
 }
 for(const host of ["evil.invalid","www.koolo.app"]){
  const origin="https://"+host;
  const rejected=new Request(origin+"/api/usage/event",{
   method:"POST",headers:{"Content-Type":"application/json","Origin":origin},
   body:JSON.stringify({...payload,event:"souls_open",detail:""})
  });
  assert.equal((await onRequestPost({request:rejected,env})).status,403,host);
 }
 const report=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 assert.match(report,/souls_created/);
 assert.match(report,/souls_live_connected/);
 assert.match(report,/souls_conversation/);
 assert.match(report,/const chatEvents="'ai_voice_exchange'"/);
});

test("platform labels are strictly allowlisted; legacy clients remain compatible",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 for(const platform of ["web","pwa","android_shell"]){
  const response=await onRequestPost({request:request({...payload,platform}),env});
  assert.equal(response.status,204);
  assert.equal(points.at(-1).blobs[4],platform);
 }
 for(const platform of ["private-user","android",null,5]){
  const response=await onRequestPost({request:request({...payload,platform}),env});
  assert.equal(response.status,400);
 }
 assert.equal(points.length,3);
 const usage=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage.ts"),"utf8");
 const client=fs.readFileSync(path.join(root,"web-spa/src/analytics/usagePlatform.ts"),"utf8");
 const report=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 assert.match(usage,/platform:usagePlatform\(\)/);
 assert.match(client,/isCrewAndroidShell\(\)/);
 assert.match(client,/display-mode: standalone/);
 assert.match(report,/COUNT\(DISTINCT blob2\)/);
 assert.match(report,/blob5 IN/);
 assert.match(report,/platformBreakdown:/);
});


test("Koolo production analytics keeps historical rows but retires Magic diagnostics",()=>{
 const client=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage.ts"),"utf8");
 const report=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 assert.match(client,/\["www\.3sssi\.com","3sssi\.com","koolo\.app"\]\.includes\(location\.hostname\)/);
 assert.doesNotMatch(report,/magicDiagnostics|magicSessions|magic_voice_connected/);
 assert.doesNotMatch(dashboard,/Magic 事件診斷|Crew Magic|magicDiagnostics/);
 assert.match(dashboard,/<h1>Koolo 管理後台<\/h1>/);
 assert.match(dashboard,/功能使用排行榜/);
 assert.match(dashboard,/<h2>通話診斷與驗收<\/h2>/);
 assert.match(dashboard,/<summary>進階分析/);
 const definitions=fs.readFileSync(path.join(root,"web-spa/src/analytics/usageDashboardDefinitions.ts"),"utf8");
 const current=definitions.slice(definitions.indexOf("export const categories"),definitions.indexOf("export const games"));
 assert.doesNotMatch(current,/magic_|home_live_bubble_|id:"circle"/);
 const exporter=fs.readFileSync(path.join(root,"web-spa/src/analytics/usageExport.ts"),"utf8");
 assert.match(exporter,/"magic_enter"/);
});

test("home chat analytics accept only fixed opener and stage codes",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[];
 const env={ANALYTICS_ENGINE:{writeDataPoint:point=>points.push(point)}};
 for(const opener of ["funny","casual","resume","fresh"]){
  for(const stage of ["pick","verify","reply","second"]){
   const detail=opener+"_"+stage;
   const response=await onRequestPost({request:request({...payload,event:"home_friend_chat",detail}),env});
   assert.equal(response.status,204);
   assert.equal(points.at(-1).blobs[2],detail);
  }
 }
 for(const detail of ["", "friend", "personal message"]){
  const response=await onRequestPost({request:request({...payload,event:"home_friend_chat",detail}),env});
  assert.equal(response.status,400);
 }
 assert.equal(points.length,16);
});

test("route asset error context accepts only bounded page categories",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const env={ANALYTICS_ENGINE:{writeDataPoint(){}}};
 for(const detail of ["home","friend","teacher","learn","play","fortune","explore","other"]){
  assert.equal((await onRequestPost({request:request({...payload,event:"route_asset_error_context",detail}),env})).status,204,detail);
 }
 for(const detail of ["/friend/live?id=zoe","private message","asset","runtime",""]){
  assert.equal((await onRequestPost({request:request({...payload,event:"route_asset_error_context",detail}),env})).status,400,detail);
 }
});

test("home friend journey accepts only the six fixed stages",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 for(const kind of ["fresh","resume"])for(const stage of ["pick","verify","reply"]){
  const detail=kind+"_"+stage;
  assert.equal((await onRequestPost({request:request({...payload,event:"home_friend_journey",detail}),env})).status,204);
  assert.equal(points.at(-1).blobs[2],detail);
 }
 for(const detail of ["","fresh_second","zoe","private topic","funny_pick"]){
  assert.equal((await onRequestPost({request:request({...payload,event:"home_friend_journey",detail}),env})).status,400);
 }
 assert.equal(points.length,6);
});


test("guest startup diagnostics accept only bounded codes and remain distinct from legacy totals",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 for(const detail of ["guest_config_unavailable","guest_login_required","guest_quota_exhausted","guest_capacity_limited","guest_verification_error","guest_verification_script_error","guest_verification_render_error","guest_verification_challenge_error","guest_verification_timeout","guest_verification_expired","guest_ticket_rejected","guest_ticket_request_failed","guest_token_rejected","guest_token_request_failed","guest_runtime_failed","guest_mic_failed","guest_session_failed","guest_voice_start","guest_text_start"])assert.equal((await onRequestPost({request:request({...payload,event:"guest_trial_diagnostic",detail}),env})).status,204,detail);
 for(const detail of ["teacher","private-token","https://example.test/private"])assert.equal((await onRequestPost({request:request({...payload,event:"guest_trial_diagnostic",detail}),env})).status,400);
 assert.equal((await onRequestPost({request:request({...payload,event:"app_opened",detail:"guest_voice_start"}),env})).status,400);
 assert.equal(points.length,19);
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 assert.ok(starter.includes('else if(stage!=="session")trackUsageEvent'));
 assert.ok(starter.includes('invalidateGuestTrialConfig();setChallenge("")'));
});

test("WAL uses one distinct-browser count over seven complete Taipei dates and explicit learning events",async()=>{
 const queries=[];
 const {weeklyActiveLearners}=compile("functions/api/usage/report.ts",async(_url,options)=>{
  queries.push(options.body);
  return Response.json({data:[{users:"12"}]});
 });
 const wal=await weeklyActiveLearners({},"2026-12-02");
 assert.deepEqual(wal,{start:"2026-11-25",end:"2026-12-01",users:12});
 assert.equal(queries.length,1);
 assert.match(queries[0],/COUNT\(DISTINCT blob2\)/);
 assert.ok(queries[0].includes("formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Taipei') >= '2026-11-25'"));
 assert.ok(queries[0].includes("formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Taipei') < '2026-12-02'"));
 assert.ok(queries[0].includes("blob1 IN ('teacher_conversation','vocabulary_practice')"));
 assert.ok(queries[0].includes("blob1 = 'seo_quiz_completed' AND blob3 IN ('ed_ending','travel_english')"));
 assert.doesNotMatch(queries[0],/friend_conversation|textbook_study|guest_trial_connected|app_opened|guide_cta_click|GROUP BY/);
});
test("WAL distinguishes a measured zero from missing or failed data",async()=>{
 for(const [rows,expected] of [[[{users:0}],{start:"2026-11-25",end:"2026-12-01",users:0}],[[],null],[[{users:""}],null],[[{users:-1}],null],[[{users:"1.5"}],null]]){
  const {weeklyActiveLearners}=compile("functions/api/usage/report.ts",async()=>Response.json({data:rows}));
  assert.deepEqual(await weeklyActiveLearners({},"2026-12-02"),expected);
 }
 const {weeklyActiveLearners}=compile("functions/api/usage/report.ts",async()=>new Response(null,{status:503}));
 assert.equal(await weeklyActiveLearners({},"2026-12-02"),null);
});

 test("usage P0 supports rolling 24h and shows deduplicated voice usage instead of conversation totals",()=>{
  const source=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
  const overview=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageOverviewCards.tsx"),"utf8");
  const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
  const definitions=fs.readFileSync(path.join(root,"web-spa/src/analytics/usageDashboardDefinitions.ts"),"utf8");
  assert.match(source,/period==="1"\?1:period==="30"\?30:7/);
  assert.match(dashboard,/setDays\(1\)\}>最近 24 小時/);
  assert.match(dashboard,/length:days\+1/);
  assert.match(overview,/data\.journey\.opened/);
  assert.equal((overview.match(/<article className="panel">/g)||[]).length,4);
  assert.match(overview,/AI 語音使用瀏覽器/);
  assert.match(overview,/browserUsageRate\(data\.chatUsers,data\.journey\?\.opened\)/);
  assert.match(overview,/有效使用率：<b>\{browserUsageRate\(data\.activeUsers,data\.journey\?\.opened\)\}<\/b>（同期間比例）/);
  assert.doesNotMatch(overview,/有效對話次數|真的聊過天|網站開啟次數|totalMany/);
  const voiceEvents=source.match(/const chatEvents="([^"]+)"/)[1].split(",").map(event=>event.slice(1,-1));
  assert.deepEqual(voiceEvents,["ai_voice_exchange"]);
  assert.match(fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageHistoryDiagnostics.tsx"),"utf8"),/<summary>歷史資料與聊天診斷<\/summary>/);
  assert.match(source,/const activeEvents=.*'ai_voice_exchange'/);
  assert.equal((source.match(/\+chatEvents\+/g)||[]).length,3);
  for(const event of ["pronunciation_exchange","guest_trial_voice_exchange","shorts_conversation"]){
   assert.ok(!source.match(/const chatEvents="([^"]+)"/)[1].includes("'"+event+"'"));
   assert.ok(source.match(/const activeEvents="([^"]+)"/)[1].includes("'"+event+"'"));
   assert.ok(!definitions.match(/export const chatAllEffective=\[([^\]]+)\]/)[1].includes('"'+event+'"'));
  }
  assert.ok(!source.match(/const chatEvents="([^"]+)"/)[1].includes("ai_talk_exchange"));
  for(const key of ["chatEvents","activeEvents"]){
   assert.ok(!source.match(new RegExp('const '+key+'="([^"]+)"'))[1].includes("home_live_bubble_conversation"));
  }
 });

test("retired Timeline and Town are excluded from current usage metrics, while legacy events remain exportable",()=>{
 const read=p=>fs.readFileSync(path.join(root,p),"utf8");
 const report=read("functions/api/usage/report.ts");
 const dashboard=read("web-spa/src/analytics/UsageDashboardPage.tsx");
 const defs=read("web-spa/src/analytics/usageDashboardDefinitions.ts");
 const exporter=read("web-spa/src/analytics/usageExport.ts");
 for(const key of ["activeEvents","chatEvents","journeyStartEvents"]){
  assert.doesNotMatch(report.match(new RegExp(`const ${key}="([^"]+)"`))[1],/timeline_|town_interaction/);
 }
 assert.doesNotMatch(dashboard,/timeline_conversation|"Timeline"|"timeline"/);
 assert.doesNotMatch(defs.split("export const categories")[1],/timeline_|town_interaction|werewolf/);
 for(const line of exporter.split("\n").filter(line=>line.startsWith("const CHAT_")))assert.doesNotMatch(line,/timeline_/);
 assert.match(exporter,/const SAFE_EVENTS=.*"timeline_conversation"/);
 assert.match(exporter,/const SAFE_DETAILS=.*"werewolf"/);
});

test("voice frequency groups the canonical event by browser across the selected period without returning identifiers",async()=>{
 const queries=[];
 const counts=[1,1,2,3,5,6,10,11,25];
 const {voiceFrequency}=compile("functions/api/usage/report.ts",async(_url,options)=>{
  queries.push(options.body);
  return Response.json({data:counts.map((count,i)=>({count:String(count),index1:"private-"+i}))});
 });
 assert.deepEqual(await voiceFrequency({},"timestamp >= NOW() - INTERVAL '7' DAY","'ai_voice_exchange'"),[2,1,2,2,2]);
 assert.equal(queries.length,1);
 assert.match(queries[0],/SELECT SUM\(_sample_interval\) AS count FROM crew_usage/);
 assert.ok(queries[0].includes("INTERVAL '7' DAY AND blob1 IN ('ai_voice_exchange') GROUP BY index1 LIMIT 10000"));
 const source=fs.readFileSync(path.join(root,"functions/api/usage/report.ts"),"utf8");
 assert.ok(source.includes("voiceFrequency(env,bound,chatEvents)"));
 assert.ok(source.includes("frequency.reduce((sum,count)=>sum+count,0)===Number(chat[0]?.users||0)?frequency:null"));
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageDashboardPage.tsx"),"utf8");
 assert.ok(dashboard.includes("語音使用深度"));
 const distribution=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageHistoryDiagnostics.tsx"),"utf8");
 assert.ok(distribution.includes("重複通話比例"));
 assert.ok(distribution.includes("暫無完整的通話次數分布"));
});
test("voice frequency distinguishes empty data from failed, malformed or truncated queries",async()=>{
 for(const [rows,expected] of [[[],[0,0,0,0,0]],[[{count:0}],null],[[{count:""}],null],[[{count:1.5}],null],[Array.from({length:10000},()=>({count:1})),null]]){
  const {voiceFrequency}=compile("functions/api/usage/report.ts",async()=>Response.json({data:rows}));
  assert.deepEqual(await voiceFrequency({},"timestamp >= NOW() - INTERVAL '1' DAY","'ai_voice_exchange'"),expected);
 }
 const {voiceFrequency}=compile("functions/api/usage/report.ts",async()=>new Response(null,{status:503}));
 assert.equal(await voiceFrequency({},"timestamp >= NOW() - INTERVAL '30' DAY","'ai_voice_exchange'"),null);
});

test("legacy voice distribution uses a fixed cutoff and keeps mixed-mode and guest voice counts separate",async()=>{
 const queries=[];
 const {legacyVoiceFrequency}=compile("functions/api/usage/report.ts",async(_url,options)=>{
  queries.push(options.body);
  return Response.json({data:options.body.includes("guest_trial_voice_exchange")?[{count:2}]:[{count:1},{count:5}]});
 });
 const bound="timestamp >= NOW() - INTERVAL '30' DAY";
 assert.deepEqual(await legacyVoiceFrequency({},bound),{teacherFriend:[1,0,1,0,0],guestVoice:[0,1,0,0,0]});
 assert.equal(queries.length,2);
 for(const query of queries){
  assert.ok(query.includes(bound+" AND timestamp < toDateTime('2026-12-05 04:31:07')"));
  assert.doesNotMatch(query,/ai_voice_exchange/);
 }
 assert.ok(queries[0].includes("blob1 IN ('teacher_conversation','friend_conversation') GROUP BY index1"));
 assert.ok(queries[1].includes("blob1 IN ('guest_trial_voice_exchange') GROUP BY index1"));
 const dashboard=fs.readFileSync(path.join(root,"web-spa/src/analytics/UsageHistoryDiagnostics.tsx"),"utf8");
 assert.ok(dashboard.includes('id="legacy-voice-depth"'));
 assert.ok(dashboard.includes("舊資料：通話次數分布"));
 assert.ok(dashboard.includes("兩組不可相加"));
 assert.ok(dashboard.includes("buckets={legacyVoiceFrequency?.teacherFriend}"));
 assert.ok(dashboard.includes("buckets={legacyVoiceFrequency?.guestVoice}"));
});
test("legacy distribution errors are isolated from the other historical series",async()=>{
 const {legacyVoiceFrequency}=compile("functions/api/usage/report.ts",async(_url,options)=>options.body.includes("guest_trial_voice_exchange")?Response.json({data:[]}):new Response(null,{status:503}));
 assert.deepEqual(await legacyVoiceFrequency({},"timestamp >= NOW() - INTERVAL '7' DAY"),{teacherFriend:null,guestVoice:[0,0,0,0,0]});
});


test("paid commerce SQL groups and orders by its selected time alias and isolates upstream failure",async()=>{
 const env={CREW_USAGE_ACCOUNT_ID:"1".repeat(32),CREW_USAGE_SQL_TOKEN:"test",KOOLO_ADMIN_EMAILS:"admin@example.com",CREW_AUTH_DB:{prepare:()=>({bind:()=>({first:async()=>({email:"admin@example.com"})})})}};
 for(const paidStatus of [200,422]){
  let paidQueries=0;
  const {onRequestGet}=compile("functions/api/usage/report.ts",async(_url,options)=>{
   const query=options.body;
   if(query.includes("blob7 AS orderNo")){
    paidQueries++;
    assert.match(query,/GROUP BY at, event, mode, orderNo, audience, amountTwd ORDER BY at DESC LIMIT 500$/);
    if(paidStatus!==200)return new Response(null,{status:paidStatus});
    return Response.json({data:[{at:"2026-12-06T00:00:00Z",event:"fortune_paid_payment_success",mode:"tarot",orderNo:"KP0"+"A".repeat(25),audience:"admin_test",amountTwd:10,count:1}]});
   }
   return Response.json({data:query.startsWith("SELECT formatDateTime")&&query.includes("AS detail")?[{day:"2026-12-06",event:"app_opened",detail:"",count:3,users:2}]:[]});
  });
  const response=await onRequestGet({request:new Request("https://koolo.app/api/usage/report?days=30",{headers:{Cookie:"__Host-crew_session="+"A".repeat(43)}}),env});
  assert.equal(response.status,200);
  const report=await response.json();
  assert.equal(paidQueries,1);
  assert.equal(report.rows[0].count,3);
  if(paidStatus===200)assert.deepEqual(report.paidEvents,[{at:"2026-12-06T00:00:00Z",event:"fortune_paid_payment_success",mode:"tarot",orderNo:"KP0"+"A".repeat(25),audience:"admin_test",amountTwd:10,count:1}]);
  else assert.equal(report.paidEvents,null);
 }
});

test("commerce billing aggregates separate public and admin, count repeat buyers and settled seconds without exposing IDs",async()=>{
 const {DatabaseSync}=require("node:sqlite");
 const sql=new DatabaseSync(":memory:");
 try{
  sql.exec("CREATE TABLE koolo_billing_orders(user_id TEXT,product_id TEXT,provider TEXT,status TEXT,provider_payment_id_hash TEXT,paid_at INTEGER,amount_twd INTEGER); CREATE TABLE koolo_voice_credit_ledger(user_id TEXT,event_type TEXT,delta_available_seconds INTEGER,delta_reserved_seconds INTEGER,created_at INTEGER)");
  const now=2000000,start=now-86400;
  const order=sql.prepare("INSERT INTO koolo_billing_orders VALUES (?,?,?,?,?,?,?)");
  for(const [user,sku,status,hash,at,amount] of [
   ["u1","voice-50min-v1","paid","hash1",start-10,99],
   ["u1","voice-50min-v1","paid","hash2",start+1,99],
   ["u2","voice-50min-v1","paid","hash3",start+2,99],
   ["u3","voice-5min-admin-test-v1","paid","hash4",start+3,10],
   ["u4","voice-50min-v1","refunded","hash5",start+4,99],
   ["u5","voice-50min-v1","paid",null,start+5,99],
   ["u6","unknown-sku","paid","hash6",start+6,99]
  ])order.run(user,sku,"newebpay",status,hash,at,amount);
  const ledger=sql.prepare("INSERT INTO koolo_voice_credit_ledger VALUES (?,?,?,?,?)");
  for(const row of [["u1","topup",3000,0,start-10],["u1","consume",0,-120,start-1],["u1","consume",0,-60,start+1],["u2","topup",3000,0,start+2],["u2","consume",0,-30,start+3],["u3","topup",300,0,start+4]])ledger.run(...row);
  const db={prepare(query){return {bind(...args){return {all:async()=>({success:true,results:sql.prepare(query).all(...args)}),first:async()=>sql.prepare(query).get(...args)}}}}};
  const {commerceBillingStats}=compile("functions/api/usage/report.ts");
  const stats=await commerceBillingStats({CREW_AUTH_DB:db},1,now);
  const pub=stats.products.find(x=>x.mode==="voice"&&x.audience==="public");
  assert.deepEqual(pub,{mode:"voice",audience:"public",buyers:2,repeatBuyers:1,paidOrders:2,amountTwd:198});
  const admin=stats.products.find(x=>x.mode==="voice"&&x.audience==="admin_test");
  assert.deepEqual(admin,{mode:"voice",audience:"admin_test",buyers:1,repeatBuyers:0,paidOrders:1,amountTwd:10});
  assert.deepEqual(stats.voiceWallet,{grantedSeconds:3300,consumedSeconds:90,usingAccounts:2,firstUsingAccounts:1,lifetimeGrantedSeconds:6300,lifetimeConsumedSeconds:210,hasAdjustments:false});
  assert.doesNotMatch(JSON.stringify(stats),/u1|hash1|user_id/);
  assert.deepEqual(await commerceBillingStats({},1,now),{products:null,voiceWallet:null});
 }finally{sql.close()}
});


test("purchase identity is session-verified and never supplied by the browser",async()=>{
 const {onRequestPost}=compile("functions/api/usage/event.ts");
 const points=[],member="aab11919-1a11-4c99-a011-000000000003";
 let lookup=0;
 const env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)},CREW_AUTH_DB:{prepare:q=>{assert.match(q,/token_hash=\? AND expires_at>\?/);return {bind:(hash,expiry)=>{assert.match(hash,/^[a-f0-9]{64}$/);assert.ok(expiry>0);lookup++;return {first:async()=>({user_id:member})}}}}}};
 const body={...payload,event:"commerce_buy_click",detail:"bazi",userId:"forged-member"};
 assert.equal((await onRequestPost({request:request(body),env})).status,204);
 assert.equal(points[0].blobs.length,5);
 assert.equal((await onRequestPost({request:request(body,{Cookie:"__Host-crew_session="+"A".repeat(43)}),env})).status,204);
 assert.equal(points[1].blobs[8],member);
 assert.equal(points[1].blobs[6],"");
 assert.ok(!JSON.stringify(points).includes("forged-member"));
 assert.equal((await onRequestPost({request:request(payload,{Cookie:"__Host-crew_session="+"A".repeat(43)}),env})).status,204);
 assert.equal(points[2].blobs.length,5);
 assert.equal(lookup,1);
});
test("purchase intent and actual D1 orders are separate; historical identity is not invented",async()=>{
 const member="aab11919-1a11-4c99-a011-000000000003",order="aab11919-1a11-4c99-a011-000000000004";
 const {commercePurchaseIntents,commerceRecentOrders}=compile("functions/api/usage/report.ts",async(_url,options)=>{
  assert.match(options.body,/blob9 AS memberId/);
  return Response.json({data:[
   {at:"2026-12-07T00:00:00Z",event:"commerce_buy_click",mode:"bazi",memberId:member,count:1},
   {at:"2026-12-07T00:00:01Z",event:"fortune_paid_purchase_click",mode:"bazi",audience:"public",orderNo:"KP0"+"A".repeat(25),count:1}
  ]});
 });
 const env={CREW_AUTH_DB:{prepare:q=>({bind:()=>({all:async()=>({success:true,results:q.includes("FROM koolo_billing_orders")?[{id:order,memberId:member,name:"Member",sku:"bazi-book-v2",amountTwd:99,status:"pending",createdAt:2000000}]:[{id:member,name:"Member"}]})})})}};
 const intents=await commercePurchaseIntents(env,"timestamp >= NOW() - INTERVAL '1' DAY");
 assert.equal(intents[0].member.id,member);
 assert.equal(intents[1].member,null);
 assert.ok(intents.every(item=>!("orderNo" in item)));
 const orders=await commerceRecentOrders(env,1,2000000);
 assert.equal(orders.length,1);
 assert.match(orders[0].orderNo,/^KP[0-7][0-9A-V]{25}$/);
 assert.equal(orders[0].status,"pending");
 assert.equal(orders[0].member.id,member);
});

// Run the actual verification effect with deterministic widget/script/timer callbacks.
test("Turnstile diagnostics distinguish the first failure per effect and ignore stale callbacks",()=>{
 const source=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const start=source.indexOf('useEffect(()=>{\n  if(!siteKey||phase!=="ready"||paidStart)return;');
 const end=source.indexOf(',[siteKey,phase,verificationAttempt,paidStart]);',start);
 assert.ok(start>=0&&end>start);
 const js=stripTypeScriptTypes(source.slice(start+"useEffect(".length,end),{mode:"strip"});
 function setup(kind){
  let options,timer,cleanup,loaded=kind!=="script";const errors=[],listeners={};
  const script={addEventListener:(name,fn)=>{listeners[name]=fn},removeEventListener:()=>{},remove:()=>{}};
  const widget={current:null};
  const api={render:(_host,opts)=>{options=opts;if(kind==="render")throw Error("render");return "widget"},remove:()=>{}};
  const env={siteKey:"public-site-key",phase:"ready",paidStart:false,active:{current:true},host:{current:{}},widget,turnstile:()=>loaded?api:undefined,document:{getElementById:()=>script,documentElement:{lang:"zh-TW"}},window:{setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{}},trackUsageEvent:(name,detail)=>errors.push([name,detail]),setVerificationFailed:()=>{},setChallenge:()=>{},ensureLive:async()=>{}};
  cleanup=new Function(...Object.keys(env),"return ("+js+")()")(...Object.values(env));
  return {errors,challenge:()=>options["error-callback"](),success:()=>options.callback("opaque-token"),scriptError:()=>listeners.error(),timeout:()=>timer(),cleanup};
 }
 for(const [kind,fire,code] of [["script","scriptError","guest_verification_script_error"],["render",null,"guest_verification_render_error"],["challenge","challenge","guest_verification_challenge_error"],["timeout","timeout","guest_verification_timeout"]]){
  const app=setup(kind);if(fire)app[fire]();if(fire)app[fire]();
  assert.deepEqual(app.errors,[["guest_trial_diagnostic",code]],kind);
  app.cleanup();if(fire)app[fire]();assert.equal(app.errors.length,1);
 }
 const retry=setup("challenge");retry.challenge();retry.challenge();assert.equal(retry.errors.length,1);
 const successful=setup("challenge");successful.success();successful.cleanup();successful.challenge();assert.deepEqual(successful.errors,[]);
});
