const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync,existsSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");

const read=path=>readFileSync(path,"utf8");
function dataApi(){
 const source=stripTypeScriptTypes(read("web-spa/src/pages/startLandingData.ts")).replace(/\bexport /g,"");
 return new Function(source+"\nreturn {START_SCENES,sceneIndexFor,startCopy};")();
}

test("start scene deep links map to questionnaire scenes and ignore unknown values",()=>{
 const {sceneIndexFor}=dataApi();
 assert.equal(sceneIndexFor("restaurant"),0);
 assert.equal(sceneIndexFor("smalltalk"),1);
 assert.equal(sceneIndexFor("directions"),2);
 assert.equal(sceneIndexFor("photo"),3);
 assert.equal(sceneIndexFor("PHOTO"),3);
 for(const bad of [null,undefined,"","unknown","<script>","0"])assert.equal(sceneIndexFor(bad),null);
});

test("start landing copy is complete in both languages without invented proof",()=>{
 const {startCopy}=dataApi();
 for(const zh of [true,false]){
  const copy=startCopy(zh);
  assert.equal(copy.awkward.length,3);
  assert.equal(copy.steps.length,3);
  assert.equal(copy.faq.length,6);
  const all=JSON.stringify(copy);
  assert.ok(!all.includes("不打分數"));
  assert.ok(!/\d+\s*(位學習者|learners|users)/.test(all));
 }
 assert.ok(startCopy(true).heroTitle.includes("英文怎麼說"));
 assert.ok(startCopy(false).ctaQuiz.includes("30 seconds"));
 const zhCopy=JSON.stringify(startCopy(true)),enCopy=JSON.stringify(startCopy(false));
 assert.ok(zhCopy.includes("免費試第一句")&&zhCopy.includes("登入後每天有免費語音 10 分鐘"));
 assert.ok(enCopy.includes("10 free minutes of voice practice every day"));
 assert.ok(zhCopy.includes("每天有免費語音 10 分鐘")&&zhCopy.includes("台灣午夜重置"));
});

test("start route is a no-nav landing reusing the real questionnaire and photo flow",()=>{
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/<Route path="\/start" element=\{<StartLandingPage\/>\}\/>/);
 assert.match(app,/<Route path="\/start\/:scene" element=\{<StartLandingPage\/>\}\/>/);
 assert.ok(app.includes("!/^\\/start(?:\\/.*)?$/.test(pathname)"));
 const page=read("web-spa/src/pages/StartLandingPage.tsx");
 assert.ok(page.includes('className="crew-section-start start-landing"'));
 assert.ok(page.includes("<FirstSentenceFlow"));
 assert.ok(page.includes("embedded presetScene={presetScene}"));
 assert.ok(page.includes('import("./PhotoNoteClass")'));
 assert.ok(page.includes('trackUsageEvent("start_cta_click","quiz")'));
 assert.ok(page.includes('trackUsageEvent("start_cta_click","photo")'));
 assert.ok(page.includes('trackUsageEvent("start_view",funnelSourceDetail()||"start")'));
 assert.ok(page.includes('trackUsageEvent("quiz_start",funnelSourceDetail()||"start")'));
 assert.ok(page.includes('trackUsageEvent("quiz_complete",funnelSourceDetail()||"start")'));
 assert.ok(page.includes('trackUsageEvent("start_quiz_started")'));
 assert.ok(!page.includes("GlobalNav"));
 const flow=read("web-spa/src/pages/FirstSentencePage.tsx");
 assert.ok(flow.includes("export function FirstSentenceFlow"));
 assert.ok(flow.includes("savePrescription"));
 assert.ok(flow.includes("onComplete?.()"));
 assert.ok(flow.includes("CUSTOM_SCENARIO_PATH"));
});

test("start page is published as an indexable SSG hub with its own canonical metadata",()=>{
 const seo=JSON.parse(read("web-spa/src/pages/publicHubSeo.json"));
 const entries=seo.filter(entry=>entry.path==="/start");
 assert.deepEqual(entries.map(entry=>entry.locale).sort(),["en","zh-TW"]);
 for(const entry of entries){
  assert.ok(entry.title.includes("Koolo"));
  assert.ok(entry.description.length>40);
 }
 assert.ok(read("scripts/seo-lastmod.mjs").includes('start:"web-spa/src/pages/StartLandingPage.tsx"'));
 assert.ok(read("scripts/prepare-cloudflare.mjs").includes('"/start":["src/pages/StartLandingPage.tsx"]'));
 assert.ok(read("scripts/ssg-renderer.mjs").includes('path==="/start"'));
 const prepare=read("scripts/prepare-cloudflare.mjs");
 assert.ok(prepare.includes('"/start/:scene /start/ 200"'));
 assert.ok(prepare.includes('"/en/start/:scene /en/start/ 200"'));
});

test("start analytics events stay in sync across client, server and dashboard",()=>{
 for(const path of ["web-spa/src/analytics/usage.ts","functions/api/usage/event.ts","web-spa/src/analytics/usageExport.ts"]){
  const source=read(path);
  assert.ok(source.includes('"start_cta_click"'),path);
  assert.ok(source.includes('"start_quiz_started"'),path);
  for(const event of ["start_view","quiz_start","quiz_complete","login_complete","first_voice_exchange","home_stranger_view","home_stranger_click"]){assert.ok(source.includes('"'+event+'"'),path)}
 }
 const dashboard=read("web-spa/src/analytics/usageDashboardDefinitions.ts");
 assert.ok(dashboard.includes('start_cta_click:"推廣頁 CTA 點擊"'));
 assert.ok(dashboard.includes('start_quiz_started:"推廣頁問卷開始"'));
 for(const event of ["start_view","quiz_start","quiz_complete","login_complete","first_voice_exchange","home_stranger_view","home_stranger_click"])assert.ok(dashboard.includes(event));
});

test("start hero uses polaroid-wall artwork, preload, OG crop and reduced-motion-safe effects",()=>{
 const page=read("web-spa/src/pages/StartLandingPage.tsx");
 const css=read("web-spa/src/pages/startLanding.css");
 const prepare=read("scripts/prepare-cloudflare.mjs");
 const seo=read("scripts/seo-publication.mjs");
 for(const asset of ["web-spa/public/brand/start-hero-bg.webp","web-spa/public/brand/start-hero-bg-mobile.webp","web-spa/public/brand/start-teacher-cafe.webp","social/og/og-start-v1.jpg"])
  assert.ok(existsSync(asset),asset);
 assert.match(page,/start-hero-bg-mobile\.webp/);
 assert.match(page,/fetchPriority="high"/);
 assert.match(prepare,/rel="preload" as="image" href="\/brand\/start-hero-bg-mobile\.webp"/);
 assert.match(seo,/og-start-v1\.jpg/);
 assert.match(css,/start-hero-push 8s/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(page,/StartDemoCard/);
 assert.match(page,/className="start-demo-words"/);
 assert.match(intro,/HomeStrangerMessage/);
 assert.match(read("web-spa/src/pages/HomeStrangerMessage.tsx"),/utm_source=home_stranger/);
 assert.match(page,/prefers-reduced-motion: reduce/);
});

test("start scene shells are published for the finite scene catalog in both locales",()=>{
 const prepare=read("scripts/prepare-cloudflare.mjs");
 assert.ok(prepare.includes('["restaurant","smalltalk","directions","photo"]'));
 assert.ok(prepare.includes('join(out,prefix+"start",scene,"index.html")'));
});

test("start install card pushes Google Play first on Android, PWA stays secondary, iOS path unchanged",()=>{
 const entry=read("web-spa/src/components/CrewInstallEntry.tsx");
 const platform=read("web-spa/src/lib/platform.ts");
 const playLink=read("web-spa/src/components/PlayStoreLink.tsx");
 // One shared listing URL, no second hardcoded copy.
 assert.ok(platform.includes('KOOLO_ANDROID_PLAY_URL="https://play.google.com/store/apps/details?id=com.crewpocket.teacher"'));
 assert.ok(playLink.includes("url:KOOLO_ANDROID_PLAY_URL"));
 assert.ok(!playLink.includes("com.crewpocket.teacher"));
 // Android card: Play primary with install referrer + tracked detail already
 // whitelisted in usage types and the Pages ingest.
 assert.ok(entry.includes("KOOLO_ANDROID_PLAY_URL+\"&referrer=\""));
 assert.ok(entry.includes('trackUsageEvent("pwa_install_click","android_app_google_play")'));
 assert.ok(entry.includes("copy.orAdd"));
 assert.ok(read("web-spa/src/analytics/usage.ts").includes('"android_app_google_play"'));
 assert.ok(read("functions/api/usage/event.ts").includes('"android_app_google_play"'));
 // Non-Android card keeps the original title/button rendering.
 assert.ok(entry.includes("<strong>{title}</strong>"));
 const copy=read("web-spa/src/components/crewInstallCopy.ts");
 assert.equal((copy.match(/play:"/g)||[]).length,12);
});

test("homepage stranger intro is first-visit-only and leaves the camera flow intact",()=>{
 const page=read("web-spa/src/pages/HomePhotoEntry.tsx");
 const activity=read("web-spa/src/lib/previousCrewActivity.ts");
 assert.match(page,/strangerIntro=false/);
 assert.match(page,/lazy\(\(\)=>import\("\.\/HomeStrangerIntro"\)/);
 const intro=read("web-spa/src/pages/HomeStrangerIntro.tsx");
 assert.match(intro,/isCrewStandalone\(\)/);
 assert.match(intro,/hasPreviousCrewActivity\(\)/);
 assert.match(intro,/fetchAccountSession\(\)/);
 assert.match(intro,/home_stranger_view/);
 assert.match(intro,/home_stranger_click/);
 assert.match(intro,/to="\/start\?utm_source=home_stranger"/);
 assert.match(activity,/crew_teacher_/);
 assert.match(activity,/koolo_prescription_v1/);
 for(const home of ["web-spa/src/pages/MobileHomePage.tsx","web-spa/src/pages/DesktopHomePage.tsx"])
  assert.match(read(home),/<HomePhotoEntry strangerIntro\/>/);
});
