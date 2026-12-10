/**
 * Manual cold course -> briefing -> guided Live probe.
 * Use external Playwright (as with perf-round3); no application dependency.
 * node tests/perf-round4-course-transition.mjs ORIGIN OUTPUT_DIRECTORY [RUNS=5] [BRIEFING_DWELL_MS=1000]
 * Build each exact SHA with build:cloudflare. No login, quota mocking,
 * Turnstile interaction, microphone request, or actual voice start.
 */
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import assert from "node:assert/strict";

const [origin,out,count="5",dwellArg="1000"]=process.argv.slice(2);
const runs=Number(count),dwell=Number(dwellArg);
assert.ok(origin&&out&&Number.isInteger(runs)&&runs>=3&&Number.isFinite(dwell)&&dwell>=0,"ORIGIN OUTPUT_DIRECTORY [RUNS>=3] [DWELL_MS>=0]");
const target=new URL(origin);
assert.ok(["http:","https:"].includes(target.protocol)&&!target.username&&!target.password);
const lesson="biz_u1_l1",course="/teacher/course/business/";
const cta='a[href*="/teacher/live?mode=guided-course&lesson='+lesson+'"]';
const profiles=[
 {name:"mobile",viewport:{width:390,height:844},deviceScaleFactor:2.625,isMobile:true,hasTouch:true},
 {name:"desktop",viewport:{width:1280,height:800},deviceScaleFactor:1,isMobile:false,hasTouch:false}
];
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
const samples=[];
const median=values=>{const nums=values.filter(Number.isFinite).sort((a,b)=>a-b);if(!nums.length)return null;const i=Math.floor(nums.length/2);return nums.length%2?nums[i]:(nums[i-1]+nums[i])/2;};
const safeUrl=raw=>{try{const u=new URL(raw);return u.origin+u.pathname}catch{return ""}};
async function measure(profile,run){
 const {name,...options}=profile;
 const context=await browser.newContext({...options,locale:"zh-TW"});
 try{
  await context.addInitScript(()=>{
   localStorage.setItem("crew_ui_locale_v1","zh-TW");
   localStorage.setItem("crew_onboarding_web_v1","skipped");
   performance.setResourceTimingBufferSize(3000);
  });
  const page=await context.newPage(),cdp=await context.newCDPSession(page);
  await cdp.send("Network.enable");await cdp.send("Network.clearBrowserCache");
  await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:750*1024/8,connectionType:"cellular4g"});
  await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  const requests=new Map();
  cdp.on("Network.requestWillBeSent",event=>{if(event.request.method==="GET"&&/^https?:/.test(event.request.url))requests.set(event.requestId,{url:safeUrl(event.request.url),startEpochMs:event.wallTime*1000,type:event.type});});
  cdp.on("Network.responseReceived",event=>{const row=requests.get(event.requestId);if(row)Object.assign(row,{type:event.type,status:event.response.status,fromDiskCache:event.response.fromDiskCache??false,fromServiceWorker:event.response.fromServiceWorker??false});});
  cdp.on("Network.loadingFinished",event=>{const row=requests.get(event.requestId);if(row)row.transferBytes=event.encodedDataLength;});
  cdp.on("Network.loadingFailed",event=>{const row=requests.get(event.requestId);if(row)row.failed=true;});
  const errors=[];page.on("pageerror",error=>errors.push(error.name));
  await page.goto(new URL(course,target).href,{waitUntil:"networkidle",timeout:90000});
  const originTime=await page.evaluate(()=>performance.timeOrigin);
  const link=page.locator('a.crew-course-lesson[href*="briefing='+lesson+'"]').first();
  const courseClickEpoch=await page.evaluate(()=>performance.timeOrigin+performance.now());
  await link.click({timeout:60000});
  await page.locator(".crew-course-briefing #crew-briefing-title").waitFor({state:"visible",timeout:60000});
  const briefingEpoch=await page.evaluate(()=>performance.timeOrigin+performance.now());
  const title=await page.locator("#crew-briefing-title").innerText();
  const start=page.locator(cta).first();
  await start.waitFor({state:"visible",timeout:60000});
  // Screenshots use a separate run (run=0) so capture does not warm measured samples.
  if(run===0)await page.screenshot({path:join(out,name+"-briefing.png"),animations:"disabled"});
  await page.waitForTimeout(dwell);
  await page.evaluate(selector=>{
   document.addEventListener("click",event=>{if(event.target instanceof Element&&event.target.closest(selector))performance.mark("koolo:perf4:live-click")},{capture:true,once:true});
  },cta);
  await start.click({timeout:60000});
  await page.locator(".teacher-call-page h1").waitFor({state:"visible",timeout:60000});
  await page.locator(".teacher-live-course-progress").waitFor({state:"visible",timeout:60000});
  const ready=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const mark=performance.getEntriesByName("koolo:perf4:live-click").at(-1);
   resolve({timeOrigin:performance.timeOrigin,click:mark?.startTime??null,ready:performance.now(),overflow:document.documentElement.scrollWidth>innerWidth});
  }))));
  assert.equal(ready.timeOrigin,originTime,"must be actual SPA navigation");
  assert.notEqual(ready.click,null,"missing real click timing");
  assert.equal((await page.locator(".teacher-call-page h1").innerText()).trim(),title.trim());
  assert.match(await page.locator(".app-header .app-title").innerText(),/Emma/);
  const clickEpoch=ready.timeOrigin+ready.click;
  // Fixed minimum 10 seconds after click; retain slower samples through ready + 2s.
  await page.waitForTimeout(Math.max(2000,10000-(ready.ready-ready.click)));
  if(run===0)await page.screenshot({path:join(out,name+"-live.png"),animations:"disabled"});
  const rows=[...requests.values()].map(row=>({...row,relativeStartMs:row.startEpochMs-clickEpoch}));
  const asset=row=>row.url.startsWith(target.origin+"/")&&/\.(?:js|css|json|mjs)$/.test(row.url);
  const assets=rows.filter(asset),after=assets.filter(row=>row.relativeStartMs>=0),during=assets.filter(row=>row.startEpochMs>=courseClickEpoch&&row.relativeStartMs<0);
  const bytes=items=>items.reduce((n,row)=>n+(row.transferBytes??0),0);
  const engine=assets.filter(row=>/\/crew-live\.js$/.test(row.url)).map(row=>row.relativeStartMs);
  return {mode:name,run,dwellMs:dwell,actualDwellMs:clickEpoch-briefingEpoch,readyMs:ready.ready-ready.click,crewLiveStartMs:engine.length?Math.min(...engine):null,entryRequests:after.length,entryBytes:bytes(after),entryIncomplete:after.filter(row=>row.transferBytes===undefined).length,briefingRequests:during.length,briefingBytes:bytes(during),allAssetRequests:assets.length,allAssetBytes:bytes(assets),guestCard:await page.locator(".guest-live-entry").isVisible(),verificationSlot:await page.locator('[aria-label="Turnstile verification"]').count()>0,overflow:ready.overflow,errors,requests:rows};
 }finally{await context.close()}
}
try{
 for(const profile of profiles)for(let run=1;run<=runs;run++){
  samples.push(await measure(profile,run));
  await writeFile(join(out,"samples.json"),JSON.stringify(samples,null,2));
 }
 for(const profile of profiles)await measure(profile,0);
}finally{await browser.close()}
const keys=["readyMs","crewLiveStartMs","entryRequests","entryBytes","entryIncomplete","briefingRequests","briefingBytes","allAssetRequests","allAssetBytes"];
const summary=profiles.map(profile=>{const group=samples.filter(s=>s.mode===profile.name);return {mode:profile.name,runs:group.length,dwellMs:dwell,...Object.fromEntries(keys.map(key=>[key,median(group.map(s=>s[key]))])),missingEngineSamples:group.filter(s=>s.crewLiveStartMs===null).length};});
await writeFile(join(out,"summary.json"),JSON.stringify(summary,null,2));console.log(summary);
