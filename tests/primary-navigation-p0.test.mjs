import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const source=read("web-spa/src/runtime/primaryNavigation.ts");
const compiled=stripTypeScriptTypes(source);
const fresh=async()=>import("data:text/javascript;base64,"+Buffer.from(compiled).toString("base64")+"#"+(++serial));
let serial=0;
function browser(t,{saveData=false,effectiveType="4g",downlink=10,readyState="complete",visibilityState="visible"}={}){
 const frames=[],idle=new Map(),events=new Map();let next=0;
 const globals={navigator:{onLine:true,connection:{saveData,effectiveType,downlink}},document:{readyState,visibilityState},window:{
  requestIdleCallback:fn=>{idle.set(++next,fn);return next},cancelIdleCallback:id=>idle.delete(id),
  addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:(name,fn)=>{if(events.get(name)===fn)events.delete(name)},
  requestAnimationFrame:fn=>{frames.push(fn);return frames.length},cancelAnimationFrame:id=>{frames[id-1]=()=>{}}
 }};
 for(const [key,value] of Object.entries(globals)){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key]});
 }
 return {idle,events,frames,runIdle:()=>{for(const [id,fn] of [...idle]){idle.delete(id);fn()}}};
}
test("primary tabs warm after paint without waiting for window load; cancellation is safe",async t=>{
 const b=browser(t,{readyState:"loading"}),m=await fresh();let calls=0;
 const load=async()=>{calls++};
 const cleanup=m.schedulePrimaryRouteWarmup(load);
 assert.equal(b.idle.size,0);
 cleanup();b.frames.shift()();assert.equal(b.idle.size,0);
 m.schedulePrimaryRouteWarmup(load);
 assert.equal(b.events.has("load"),false);
 b.frames.shift()();assert.equal(b.idle.size,0);
 b.frames.shift()();assert.equal(calls,0);assert.equal(b.idle.size,1);
 b.runIdle();await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
 m.schedulePrimaryRouteWarmup(load);assert.equal(b.idle.size,0);
});
test("save-data and slow networks do not warm",async t=>{
 const b=browser(t,{saveData:true});
 for(const connection of [{saveData:true,effectiveType:"4g",downlink:10},{saveData:false,effectiveType:"2g",downlink:10},{saveData:false,effectiveType:"slow-2g",downlink:10},{saveData:false,effectiveType:"3g",downlink:10},{saveData:false,effectiveType:"4g",downlink:1.6},{saveData:false,effectiveType:"4g",downlink:4.9},{saveData:false,effectiveType:"4g",downlink:undefined},{saveData:false,effectiveType:undefined,downlink:undefined}]){
  Object.assign(navigator.connection,connection);
  const m=await fresh();
  m.schedulePrimaryRouteWarmup(()=>{throw Error("must not load")});
  assert.equal(b.frames.length,0,"slow or unknown connection must not queue a frame");
  assert.equal(b.idle.size,0);
 }
});
test("measures only matching primary tab clicks and next-frame estimate",async t=>{
 const b=browser(t),m=await fresh();
 const commit="koolo:primary:commit:learn",paint="koolo:primary:paint-estimate:learn";
 t.after(()=>{performance.clearMeasures(commit);performance.clearMeasures(paint)});
 m.beginPrimaryNavigation("/","/teacher/live");m.finishPrimaryNavigation("/learn");
 assert.equal(performance.getEntriesByName(commit).length,0);
 m.beginPrimaryNavigation("/learn","/learn/plan");m.finishPrimaryNavigation("/learn");
 assert.equal(performance.getEntriesByName(commit).length,0);
 // Use integer timestamps for an exact 5ms fixture, not a fractional wall-clock sample.
 const start=Math.max(0,Math.floor(performance.now())-5);
 m.beginPrimaryNavigation("/","/learn",start);m.finishPrimaryNavigation("/learn",start+5);
 assert.equal(performance.getEntriesByName(commit).length,1);
 assert.equal(performance.getEntriesByName(commit)[0].duration,5);
 b.frames.shift()();assert.equal(performance.getEntriesByName(paint).length,0);
 b.frames.shift()();
 assert.equal(performance.getEntriesByName(paint).length,1);
 assert.equal(m.isPrimaryRoute("/explore/"),true);assert.equal(m.isPrimaryRoute("/learn/"),true);assert.equal(m.isPrimaryRoute("/teacher/live"),false);assert.equal(m.isPrimaryRoute("/learn/plan"),false);
});
test("lazy pages own warmup and diagnostics, and primary-only motion stays scoped",()=>{
 const app=read("web-spa/src/App.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),css=read("web-spa/src/motion.css");
 const home=read("web-spa/src/pages/VoicePortalPage.tsx"),section=read("web-spa/src/pages/SectionFrame.tsx");
 for(const name of ["Chat","Learn","Explore","Me"])assert.match(app,new RegExp(name+"SectionPage=lazy\\("));
 assert.match(home,/schedulePrimaryRouteWarmup\(\(\)=>warmAdjacentPrimaryRoutes\("\/"\),"\/"\)/);
 assert.match(home,/finishPrimaryNavigation\("\/"\)/);
 assert.match(section,/finishPrimaryNavigation\("\/"\+section\)/);
 assert.match(section,/schedulePrimaryRouteWarmup\(\(\)=>warmAdjacentPrimaryRoutes/);
 assert.match(source,/\.crew-mobile-dock a, \.global-nav a/);
 assert.doesNotMatch(app+chrome,/primaryNavigation/);
 assert.match(chrome,/data-primary-route=/);
 assert.match(css,/data-primary-route="true"\].*animation:none/);
});

test("primary warmup rechecks link conditions before the idle callback",async t=>{
 const b=browser(t),m=await fresh();let calls=0;
 const cleanup=m.schedulePrimaryRouteWarmup(async()=>{calls++});
 b.frames.shift()();b.frames.shift()();
 assert.equal(b.idle.size,1);
 navigator.connection.downlink=1.6;
 b.runIdle();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,0);cleanup();
});

test("notes tab softly enters on a matching click only and respects reduced motion",async t=>{
 browser(t);
 const m=await fresh(),animations=[];
 let motion=true;
 window.matchMedia=query=>({matches:motion&&query==="(prefers-reduced-motion: no-preference)"});
 document.getElementById=id=>{assert.equal(id,"crew-main-content");return {animate:frames=>animations.push(frames)}};
 m.finishPrimaryNavigation("/notes");
 assert.equal(animations.length,0);
 m.beginPrimaryNavigation("/","/notes");m.finishPrimaryNavigation("/notes");
 assert.equal(animations.length,1);
 assert.equal(animations[0].at(-1).opacity,1);
 motion=false;
 m.beginPrimaryNavigation("/notes","/learn");m.finishPrimaryNavigation("/learn");
 assert.equal(animations.length,1);
});
