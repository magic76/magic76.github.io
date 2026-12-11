const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync("web-spa/src/analytics/usage.ts","utf8");
const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import .*?;\s*/,"")
 .replaceAll('import("./ga4")','loadGa4Mock()')
 .replace(/export (function|const) /g,"$1 ")+"\nthis.api={trackAppOpen,trackPageView,trackUsageEvent,setUsageDisabled};";
function browser(search="",saved={},blocked=false){
 const calls=[],ga=[],views=[],local=new Map(),session=new Map(Object.entries(saved));
 const listeners=new Map(),idle=new Map(),timers=new Map();let nextIdle=0;
 const storage=map=>({getItem:k=>{if(blocked&&map===session)throw Error("blocked");return map.get(k)||null},setItem:(k,v)=>{if(blocked&&map===session)throw Error("blocked");map.set(k,v)},removeItem:k=>map.delete(k)});
 const location={hostname:"koolo.app",pathname:"/learn",search};
 const context={URLSearchParams,location,window:{location,
  addEventListener:(type,fn)=>listeners.set(type,fn),
  removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)},
  setTimeout:(fn,ms)=>{timers.set(++nextIdle,{fn,ms});return nextIdle},
  clearTimeout:id=>timers.delete(id),
  requestIdleCallback:fn=>{idle.set(++nextIdle,fn);return nextIdle},
  cancelIdleCallback:id=>idle.delete(id)
 },document:{referrer:"",readyState:"loading"},navigator:{},localStorage:storage(local),sessionStorage:storage(session),crypto:{randomUUID:()=>"uuid"},Date,Map,Set,Promise,usagePlatform:()=>"web",
 fetch:(...args)=>{calls.push(args);return Promise.resolve()},loadGa4Mock:()=>{ga.push("load");return Promise.resolve({setGa4Enabled:()=>{},sendGa4PageView:(pathname,at)=>{ga.push("view");views.push({pathname,at})},sendGa4Event:()=>ga.push("event")})}};
 vm.runInNewContext(js,context);return {api:context.api,location,session,calls,ga,views,listeners,idle,fire:type=>listeners.get(type)?.(),flushIdle:()=>{for(const [id,fn] of [...idle]){idle.delete(id);fn()}},deadline:()=>{for(const {fn,ms} of [...timers.values()])if(ms===5000)fn()}};
}
test("preview suppresses all GA and usage traffic across navigation and reload",async()=>{
 const b=browser("?kooloPreview=1");
 b.api.trackAppOpen();b.api.trackPageView("/learn");b.api.trackUsageEvent("game_open","connect4");
 b.location.search="";b.api.trackPageView("/games");b.api.trackUsageEvent("shorts_view");
 await new Promise(setImmediate);assert.equal(b.calls.length,0);assert.deepEqual(b.ga,[]);
 const reloaded=browser("",Object.fromEntries(b.session));
 reloaded.api.trackAppOpen();reloaded.api.trackPageView("/learn");
 await new Promise(setImmediate);assert.equal(reloaded.calls.length,0);assert.deepEqual(reloaded.ga,[]);
});
test("ordinary visitors continue reporting, including after explicitly leaving preview",async()=>{
 for(const b of [browser(),browser("?kooloPreview=0",{koolo_workbench_preview_v1:"1"})]){
  b.api.trackAppOpen();b.api.trackPageView("/learn");
  await new Promise(setImmediate);assert.ok(b.calls.length>0);assert.deepEqual(b.ga,[]);
  b.fire("pointerdown");await new Promise(setImmediate);assert.ok(b.ga.includes("view"));
 }
});
test("blocked storage still suppresses the marked document and SPA navigation",async()=>{
 const b=browser("?kooloPreview=1",{},true);
 b.api.trackAppOpen();b.location.search="";b.api.trackPageView("/learn");
 await new Promise(setImmediate);assert.equal(b.calls.length,0);assert.deepEqual(b.ga,[]);
});

test("GA4 waits for load and idle when there is no gesture, preserving queued navigation",async()=>{
 const b=browser("?utm_source=threads");
 b.api.trackAppOpen();b.api.trackPageView("/learn");
 b.location.pathname="/teacher/live";b.location.search="";
 b.api.trackPageView("/teacher/live");
 await new Promise(setImmediate);assert.deepEqual(b.ga,[]);assert.ok(b.calls.length>0);
 b.fire("load");await new Promise(setImmediate);assert.deepEqual(b.ga,[]);assert.equal(b.idle.size,1);
 b.flushIdle();await new Promise(setImmediate);
 assert.deepEqual(b.views.map(view=>view.pathname),["/learn","/teacher/live"]);
 assert.ok(b.views.every(view=>Number.isFinite(view.at)));
 assert.equal(b.ga.filter(event=>event==="load").length,1);
 assert.equal(b.listeners.size,0);
});
test("Opt-out discards queued GA4 events even if opted back in before idle",async()=>{
 const b=browser();
 b.api.trackAppOpen();b.api.trackPageView("/learn");
 b.api.setUsageDisabled(true);
 b.location.pathname="/teacher/live";b.api.setUsageDisabled(false);
 b.fire("keydown");await new Promise(setImmediate);
 assert.deepEqual(b.views.map(view=>view.pathname),["/teacher/live"]);
 assert.deepEqual(b.ga,["load","view"]);
});
test("Preview stays private even when load and idle or a gesture occurs",async()=>{
 const b=browser("?kooloPreview=1");
 b.api.trackAppOpen();b.api.trackPageView("/learn");
 b.fire("load");b.flushIdle();b.fire("pointerdown");
 await new Promise(setImmediate);
 assert.deepEqual(b.ga,[]);assert.equal(b.calls.length,0);
});

test("GA4 startup has a deadline even if window load never fires",async()=>{
 const b=browser();
 b.api.trackPageView("/learn");await new Promise(setImmediate);assert.deepEqual(b.ga,[]);
 b.deadline();await new Promise(setImmediate);
 assert.deepEqual(b.views.map(view=>view.pathname),["/learn"]);assert.equal(b.listeners.size,0);
});
