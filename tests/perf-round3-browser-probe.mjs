/**
 * Manual PERF-00 browser evidence, not a Lighthouse substitute.
 * Run from a clean exact-SHA worktree against its separately built static server:
 * node tests/perf-round3-browser-probe.mjs http://127.0.0.1:4179 /tmp/perf-round3/base 5
 * Uses the existing browser-smoke Playwright toolchain; no app dependency.
 * No quota fixture, API interception, account sign-in, or voice session.
 */
import {chromium} from "playwright";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {performance} from "node:perf_hooks";

const [origin,output,runsArg="5"]=process.argv.slice(2);
const runs=Number(runsArg);
if(!origin||!output||!Number.isInteger(runs)||runs<3)throw Error("Usage: node tests/perf-round3-browser-probe.mjs ORIGIN OUTPUT_DIRECTORY RUNS (>=3)");
const target=new URL(origin);
if(!["http:","https:"].includes(target.protocol)||target.username||target.password)throw Error("Use a public or local HTTP(S) origin without credentials");
await mkdir(output,{recursive:true});
const modes=[
 {name:"mobile",width:390,height:844,mobile:true,dpr:2.625,throttled:true},
 {name:"desktop",width:1280,height:800,mobile:false,dpr:1,throttled:false}
];
const browser=await chromium.launch();
const samples=[];
const safeUrl=value=>{try{const url=new URL(value);return url.origin+url.pathname}catch{return ""}};
async function fresh(mode){
 const context=await browser.newContext({viewport:{width:mode.width,height:mode.height},deviceScaleFactor:mode.dpr,isMobile:mode.mobile,hasTouch:mode.mobile,locale:"zh-TW",...(mode.mobile?{userAgent:"Mozilla/5.0 (Linux; Android 11; Moto G Power) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Mobile Safari/537.36"}:{})});
 await context.addInitScript(()=>{
  localStorage.setItem("crew_ui_locale_v1","zh-TW");
  localStorage.setItem("crew_onboarding_web_v1","skipped");
  const safe=value=>{try{const url=new URL(value,location.href);return url.origin+url.pathname}catch{return ""}};
  const selector=node=>{const element=node instanceof Element?node:node?.parentElement;return element?element.tagName.toLowerCase()+(element.id?"#"+element.id:"")+(typeof element.className==="string"&&element.className.trim()?"."+element.className.trim().replace(/\s+/g,"."):""):""};
  const result={lcp:[],shifts:[]};
  window.__kooloPerfProbe=result;
  new PerformanceObserver(list=>{
   for(const entry of list.getEntries())result.lcp.push({startTime:entry.startTime,renderTime:entry.renderTime,loadTime:entry.loadTime,size:entry.size,url:entry.url?safe(entry.url):"",element:selector(entry.element),currentSrc:entry.element instanceof HTMLImageElement?safe(entry.element.currentSrc):""});
  }).observe({type:"largest-contentful-paint",buffered:true});
  new PerformanceObserver(list=>{
   for(const entry of list.getEntries())if(!entry.hadRecentInput)result.shifts.push({startTime:entry.startTime,value:entry.value,sources:entry.sources.map(source=>({node:selector(source.node),previous:source.previousRect.toJSON(),current:source.currentRect.toJSON()}))});
  }).observe({type:"layout-shift",buffered:true});
  performance.setResourceTimingBufferSize(3000);
 });
 const page=await context.newPage(),cdp=await context.newCDPSession(page);
 await cdp.send("Network.enable");await cdp.send("Network.clearBrowserCache");
 if(mode.throttled){
  await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:750*1024/8,connectionType:"cellular4g"});
  await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
 }
 const requests=new Map();
 cdp.on("Network.requestWillBeSent",event=>{if(event.request.method==="GET"&&/^https?:/.test(event.request.url))requests.set(event.requestId,{url:safeUrl(event.request.url),type:event.type,start:event.timestamp})});
 cdp.on("Network.responseReceived",event=>{const row=requests.get(event.requestId);if(row)Object.assign(row,{type:event.type,status:event.response.status,mimeType:event.response.mimeType,fromDiskCache:event.response.fromDiskCache??false,fromServiceWorker:event.response.fromServiceWorker??false})});
 cdp.on("Network.loadingFinished",event=>{const row=requests.get(event.requestId);if(row)Object.assign(row,{transferBytes:event.encodedDataLength,durationMs:(event.timestamp-row.start)*1000})});
 cdp.on("Network.loadingFailed",event=>{const row=requests.get(event.requestId);if(row)row.failed=true});
 return {context,page,requests};
}
async function snapshot(page){
 return page.evaluate(()=>{
  const safe=value=>{try{const url=new URL(value,location.href);return url.origin+url.pathname}catch{return ""}};
  const active=document.querySelector(".cmh-slide[data-active=true]");
  const images=[...document.images].filter(img=>{const r=img.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}).map(img=>({src:safe(img.currentSrc||img.src),naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,loading:img.loading,priority:img.fetchPriority,rect:img.getBoundingClientRect().toJSON()}));
  return {path:location.pathname,timeOrigin:performance.timeOrigin,observed:window.__kooloPerfProbe,activeSlide:active?.className??null,images,overflow:document.documentElement.scrollWidth>innerWidth,resources:performance.getEntriesByType("resource").map(e=>({url:safe(e.name),initiator:e.initiatorType,startMs:e.startTime,durationMs:e.duration,transferBytes:e.transferSize,encodedBytes:e.encodedBodySize})),marks:performance.getEntriesByType("mark").filter(e=>e.name.startsWith("koolo:primary:")).map(e=>({name:e.name,startMs:e.startTime}))};
 });
}
async function learnReady(page){
 await page.waitForFunction(()=>/^\/learn\/?$/.test(location.pathname)&&document.querySelector(".crew-learn-heading")&&document.querySelector(".crew-learn-teacher-card")&&document.querySelector(".crew-learn-tool-grid-host .crew-section-card")&&document.querySelector(".crew-learning-plan-entry")&&performance.getEntriesByName("koolo:primary:mounted:learn").length>0&&!document.querySelector(".spa-loading"),null,{timeout:60000});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}
async function teacherReady(page){
 const emma=page.locator('.crew-role-gateway .crew-role-entry.teacher[href="/learn"]');
 await emma.waitFor({state:"visible",timeout:60000});
 // Empty new visitor: SSG shows Continue, hydration removes it.
 await page.locator('.crew-role-gateway a[href="/teacher/live?intent=continue"]').waitFor({state:"detached",timeout:60000});
 return emma;
}
async function visit(mode,run,path,label){
 const {context,page,requests}=await fresh(mode);
 try{
  await page.goto(new URL(path,target).href,{waitUntil:"domcontentloaded",timeout:60000});
  if(label==="home")await page.waitForFunction(()=>performance.getEntriesByName("koolo:primary:mounted:home").length>0,null,{timeout:60000});
  else if(label==="learn-direct")await learnReady(page);
  else await page.locator("#koolo-ad-trial-note").waitFor({state:"visible",timeout:60000});
  const first=await snapshot(page);
  await page.waitForTimeout(4500);
  const settled=await snapshot(page);
  if(run===1)await page.screenshot({path:join(output,mode.name+"-"+label+".png"),animations:"disabled"});
  return {mode:mode.name,run,label,first,settled,network:[...requests.values()]};
 }finally{await context.close()}
}
async function navigation(mode,run){
 const {context,page,requests}=await fresh(mode);
 try{
  await page.goto(new URL("/teacher/",target).href,{waitUntil:"domcontentloaded",timeout:60000});
  let emma=await teacherReady(page);
  const legs=[];
  for(const label of ["cold","warm"]){
   const before=await snapshot(page);
   await page.evaluate(()=>performance.clearMarks("koolo:primary:mounted:learn"));
   const start=performance.now();
   await emma.click({timeout:60000});
   await learnReady(page);
   const elapsedMs=performance.now()-start,after=await snapshot(page);
   if(before.timeOrigin!==after.timeOrigin)throw Error("Not a hydrated SPA navigation; repeat with the teacher page ready");
   legs.push({label,elapsedMs,before,after});
   if(label==="cold"){
    if(run===1)await page.screenshot({path:join(output,mode.name+"-learn-navigation.png"),animations:"disabled"});
    await page.goBack({timeout:60000});emma=await teacherReady(page);
   }
  }
  return {mode:mode.name,run,label:"teacher-to-learn",legs,network:[...requests.values()]};
 }finally{await context.close()}
}
try{
 for(const mode of modes)for(let run=1;run<=runs;run++){
  for(const [path,label] of [["/","home"],["/learn/","learn-direct"],["/features/","features"]]){
   samples.push(await visit(mode,run,path,label));
   await writeFile(join(output,"samples.json"),JSON.stringify(samples,null,2));
  }
  samples.push(await navigation(mode,run));
  await writeFile(join(output,"samples.json"),JSON.stringify(samples,null,2));
 }
}finally{await browser.close()}
const median=values=>{const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2};
const summary=modes.map(mode=>{
 const values=samples.filter(s=>s.mode===mode.name&&s.label==="teacher-to-learn");
 return {mode:mode.name,coldMs:median(values.map(s=>s.legs[0].elapsedMs)),warmMs:median(values.map(s=>s.legs[1].elapsedMs))};
});
await writeFile(join(output,"summary.json"),JSON.stringify(summary,null,2));console.log(summary);
