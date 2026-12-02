/** Measure a fresh mobile visit. Playwright is a dev-only optional dependency.
 * Usage: node scripts/measure-cold-start.mjs https://koolo.app
 * For local preview pass its origin. No account, key, analytics interception or mocked content.
 */
import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin=new URL(process.argv[2]||"https://koolo.app").origin;
const samples=Number(process.env.CREW_COLD_SAMPLES||3);
assert.ok(Number.isInteger(samples)&&samples>=1&&samples<=10,"Sample count must be 1-10");
const profile={viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:"zh-TW",serviceWorkers:"block"};
const network={offline:false,latency:150,downloadThroughput:1600000/8,uploadThroughput:750000/8,connectionType:"cellular4g"};
const rounded=value=>typeof value==="number"&&Number.isFinite(value)?Math.round(value):null;
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
async function measure(scenario){
 const context=await browser.newContext(profile);
 try{
  const page=await context.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  const cdp=await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
  await cdp.send("Network.emulateNetworkConditions",network);
  await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  await page.addInitScript(()=>{
   const state={lcp:null,cls:0,session:0,first:0,last:0};
   window.__crewColdPerf=state;
   const observe=(type,callback)=>{
    try{const observer=new PerformanceObserver(list=>list.getEntries().forEach(callback));observer.observe({type,buffered:true});}catch{/* Unsupported metric is reported as unavailable. */}
   };
   observe("largest-contentful-paint",entry=>{state.lcp=entry.startTime});
   observe("layout-shift",entry=>{
    if(entry.hadRecentInput)return;
    const time=entry.startTime;
    if(!state.session||time-state.last>1000||time-state.first>5000){state.session=entry.value;state.first=time;}
    else state.session+=entry.value;
    state.last=time;state.cls=Math.max(state.cls,state.session);
   });
  });
  const direct=scenario==="direct-learn";
  const response=await page.goto(origin+(direct?"/learn":"/"),{waitUntil:"domcontentloaded",timeout:90000});
  assert.ok(response?.ok(),"Initial document must succeed");
  const mark=direct?"learn":"home";
  await page.waitForFunction(name=>performance.getEntriesByName("koolo:primary:mounted:"+name).length>0,mark,{timeout:90000});
  const mounted=await page.evaluate(name=>performance.getEntriesByName("koolo:primary:mounted:"+name).at(-1).startTime,mark);
  if(scenario==="home-warm-learn")await page.waitForTimeout(2000);
  const readMetrics=()=>page.evaluate(()=>{
   const entries=performance.getEntriesByType("resource"),nav=performance.getEntriesByType("navigation")[0];
   return {fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime??null,
    lcp:window.__crewColdPerf.lcp,cls:window.__crewColdPerf.cls,
    ttfb:nav?.responseStart??null,requests:entries.length,
    transferBytes:entries.reduce((total,item)=>total+item.transferSize,nav?.transferSize||0),
    jsBytes:entries.filter(item=>/\.js(?:\?|$)/.test(item.name)).reduce((total,item)=>total+item.transferSize,0),
    cssBytes:entries.filter(item=>/\.css(?:\?|$)/.test(item.name)).reduce((total,item)=>total+item.transferSize,0)};
  });
  let navigationMs=null,learningGate=false,homeMetrics;
  if(!direct){
   homeMetrics=await readMetrics();
   const link=page.locator('.crew-mobile-dock a[href="/learn"]');
   await link.click({timeout:30000});
   await page.waitForFunction(()=>performance.getEntriesByName("koolo:primary:paint-estimate:learn").length>0,null,{timeout:90000});
   navigationMs=await page.evaluate(()=>performance.getEntriesByName("koolo:primary:paint-estimate:learn").at(-1).duration);
   await page.locator(".crew-section-learn").waitFor({state:"visible",timeout:30000});
   // Report the real first-visit language gate, never pre-seed or dismiss it.
   await page.waitForTimeout(500);
   learningGate=await page.locator(".crew-learning-language-dialog[open]").count()>0;
  }else{
   await page.waitForTimeout(1000);
   homeMetrics=await readMetrics();
   learningGate=await page.locator(".crew-learning-language-dialog[open]").count()>0;
  }
  assert.deepEqual(errors,[],"Browser exceptions during cold entry");
  return {scenario,mountedMs:rounded(mounted),fcpMs:rounded(homeMetrics.fcp),lcpMs:rounded(homeMetrics.lcp),
   cls:Number(homeMetrics.cls.toFixed(4)),ttfbMs:rounded(homeMetrics.ttfb),
   requestsBeforeClick:homeMetrics.requests,transferBytesBeforeClick:homeMetrics.transferBytes,
   jsBytesBeforeClick:homeMetrics.jsBytes,cssBytesBeforeClick:homeMetrics.cssBytes,
   firstLearnPaintEstimateMs:rounded(navigationMs),learningGate};
 }finally{await context.close();}
}
try{
 const results=[];
 for(const scenario of ["home-immediate-learn","home-warm-learn","direct-learn"]){
  for(let i=0;i<samples;i++){
   const result=await measure(scenario);results.push(result);
   console.log("COLD_SAMPLE "+JSON.stringify(result));
  }
 }
 const median=values=>{const sorted=values.filter(value=>value!==null).sort((a,b)=>a-b);if(!sorted.length)return null;const mid=Math.floor(sorted.length/2);return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;};
 const summary=Object.fromEntries([...new Set(results.map(row=>row.scenario))].map(scenario=>{
  const rows=results.filter(row=>row.scenario===scenario);
  return [scenario,Object.fromEntries(["mountedMs","fcpMs","lcpMs","cls","ttfbMs","firstLearnPaintEstimateMs","transferBytesBeforeClick","jsBytesBeforeClick","cssBytesBeforeClick"].map(key=>[key,median(rows.map(row=>row[key]))]))];
 }));
 console.log("COLD_PROFILE "+JSON.stringify({origin,network,cpuThrottle:4,samples,summary}));
}finally{await browser.close();}
