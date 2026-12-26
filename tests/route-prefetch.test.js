const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const path=require("node:path");
const read=file=>fs.readFileSync(path.resolve(__dirname,"../",file),"utf8");
const source=read("web-spa/src/runtime/routePrefetch.ts");
const code=stripTypeScriptTypes(source,{mode:"strip"}).replace(/\bexport\s+/g,"");
const {routePrefetchPlan,scheduleRoutePrefetch}=vm.runInNewContext(code+"\n({routePrefetchPlan,scheduleRoutePrefetch})");
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fakeBrowser({idle=true,ready="complete",connection={effectiveType:"4g",downlink:10}}={}){
 let serial=0;
 const timers=new Map(),idles=new Map(),listeners=new Map();
 const browser={
  document:{readyState:ready,visibilityState:"visible"},
  navigator:{onLine:true,connection},
  setTimeout(fn){timers.set(++serial,fn);return serial},
  clearTimeout(id){timers.delete(id)},
  addEventListener(name,fn){listeners.set(name,fn)},
  removeEventListener(name,fn){if(listeners.get(name)===fn)listeners.delete(name)}
 };
 if(idle){
  browser.requestIdleCallback=fn=>{idles.set(++serial,fn);return serial};
  browser.cancelIdleCallback=id=>idles.delete(id);
 }
 const take=queue=>{const item=queue.entries().next().value;if(item){queue.delete(item[0]);item[1]()}};
 return {browser,timers,idles,load(){browser.document.readyState="complete";const fn=listeners.get("load");listeners.delete("load");fn?.()},async step(){take(timers);take(idles);await turn()}};
}
test("home warms all three other tabs; contextual routes are prioritized; immersive and admin routes stay cold",()=>{
 assert.deepEqual(Array.from(routePrefetchPlan("/")),["/learn","/notes","/me"]);
 for(const [route,first] of [["/learn","/teacher/live"],["/adventure","/games"]]){
  const plan=Array.from(routePrefetchPlan(route));
  assert.equal(plan[0],first);
  assert.ok(!plan.includes(route));
  assert.equal(new Set(plan).size,plan.length);
 }
 assert.deepEqual(Array.from(routePrefetchPlan("/me")),["/learn","/notes","/"]);
 assert.deepEqual(Array.from(routePrefetchPlan("/explore")),[]);
 for(const path of ["/learn","/me"])for(const optional of ["/teacher/pronunciation","/lab/ai-talk","/chat","/explore/translate"]){
  assert.ok(!routePrefetchPlan(path).includes(optional),optional+" stays demand-loaded");
 }
 for(const route of ["/chat","/teacher/live","/friend/live","/fortune/live","/lab/ai-talk","/explore/translate","/games/1a2b","/usage","/me/orders"]){
  assert.equal(routePrefetchPlan(route).length,0,route);
 }
});
test("waits for document load and idle; one route at a time; completed work is not repeated",async()=>{
 const f=fakeBrowser({ready:"loading"}),calls=[];
 let release;
 const first=()=>{calls.push("first");return new Promise(resolve=>{release=resolve})};
 const second=async()=>{calls.push("second")};
 const stop=scheduleRoutePrefetch([first,second],f.browser);
 assert.equal(f.timers.size,0);
 f.load();assert.equal(f.timers.size,1);
 const entry=f.timers.entries().next().value;f.timers.delete(entry[0]);entry[1]();
 assert.equal(f.idles.size,1);assert.deepEqual(calls,[]);
 await f.step();assert.deepEqual(calls,["first"]);
 await f.step();assert.deepEqual(calls,["first"]);
 release();await turn();await f.step();assert.deepEqual(calls,["first","second"]);
 stop();
 const again=scheduleRoutePrefetch([first,second],f.browser);
 await f.step();assert.deepEqual(calls,["first","second"]);again();
});
test("slow connections, offline, save-data and hidden documents never begin speculative requests",async()=>{
 for(const connection of [{saveData:true,effectiveType:"4g",downlink:10},{effectiveType:"3g",downlink:10},{effectiveType:"4g",downlink:0.8},{effectiveType:"4g",downlink:4.9},{effectiveType:"4g"},{}]){
  const f=fakeBrowser({connection});
  let count=0;const stop=scheduleRoutePrefetch([async()=>{count++}],f.browser);
  await f.step();assert.equal(count,0);stop();
 }
 for(const mode of ["offline","hidden"]){
  const f=fakeBrowser();let count=0;
  const stop=scheduleRoutePrefetch([async()=>{count++}],f.browser);
  if(mode==="offline")f.browser.navigator.onLine=false;
  else f.browser.document.visibilityState="hidden";
  await f.step();assert.equal(count,0);stop();
 }
});
test("navigation cancels queued work, even while another route is downloading",async()=>{
 const f=fakeBrowser(),calls=[];
 let release;
 const stop=scheduleRoutePrefetch([()=>{calls.push("old");return new Promise(resolve=>{release=resolve})},async()=>{calls.push("cancelled")}],f.browser);
 await f.step();stop();
 const stopNext=scheduleRoutePrefetch([async()=>{calls.push("new")}],f.browser);
 await f.step();assert.deepEqual(calls,["old"]);
 release();await turn();await f.step();assert.deepEqual(calls,["old","new"]);stopNext();
});
test("fallback timer works, failed speculation is isolated and can retry later",async()=>{
 const f=fakeBrowser({idle:false}),calls=[];
 const failing=async()=>{calls.push("failed");throw new Error("offline chunk")};
 const stop=scheduleRoutePrefetch([failing,async()=>{calls.push("next")}],f.browser);
 await f.step();await f.step();assert.deepEqual(calls,["failed","next"]);stop();
 const retry=scheduleRoutePrefetch([failing],f.browser);
 await f.step();assert.deepEqual(calls,["failed","next","failed"]);retry();
});
test("lazy route navigation shares the warmed promise and namespace; no hidden component is mounted",async()=>{
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/reactLazy\(preload\)/);
 assert.match(app,/pending=undefined;throw error/);
 assert.match(app,/withNamespace\(\["lesson","voice","homePhoto"\],import\("\.\/teacher\/TeacherLiveEntry"\)\)/);
 assert.match(app,/<Route path="\/teacher\/live" element=\{new URLSearchParams\(search\)\.get\("intent"\)==="assessment"\?<EnglishAssessmentPage\/>:<TeacherLivePage\/>\}\/>/);
 const entry=read("web-spa/src/teacher/TeacherLiveEntry.tsx");
 assert.match(entry,/export \{TeacherLivePage\} from "\.\/LivePage"/);
 assert.doesNotMatch(entry,/EnglishAssessmentPage|Suspense/);
 assert.match(app,/const EnglishAssessmentPage=lazy\(\(\)=>withNamespace\("voice",import\("\.\/teacher\/EnglishAssessmentPage"\)\)\)/);
 assert.match(app,/\x22\/teacher\/live\x22:TeacherLivePage\.preload/);
 assert.match(app,/\x22\/friend\/live\x22:\(\)=>Promise\.all\(\[warmProductCatalogs\(\),FriendLivePage\.preload\(\)\]\)/);
 assert.match(app,/<\/Routes><RoutePrefetch pathname=\{pathname\}\/>/);
 // Match the API identifier, not the "fetch" suffix in scheduleRoutePrefetch.
 const forbidden=/\bfetch\s*\(|\b(?:WebSocket|getUserMedia|createRoot)\b/;
 assert.doesNotMatch(source,forbidden);
 for(const call of ["fetch('/api')","window.fetch('/api')","fetch ('/api')","new WebSocket(url)","navigator.mediaDevices.getUserMedia({})","createRoot(node)"]){
  assert.match(call,forbidden,call+" must remain forbidden");
 }
 assert.doesNotMatch("scheduleRoutePrefetch(tasks)",forbidden);
 // Exercise the actual loader and route declaration, without mounting React.
 const helper=app.slice(app.indexOf("type LazyComponent="),app.indexOf("import{trackAppOpen"));
 const declaration=app.match(/const TeacherLivePage=lazy\([^;\n]+;/)?.[0];
 assert.ok(declaration,"teacher route loader declaration");
 const js=stripTypeScriptTypes(helper+"\n"+declaration,{mode:"strip"}).replace(/\bimport\(/g,"loadRouteModule(");
 const imports=[],namespaces=[];
 let resolveModule,resolveVoice,resolvePhoto,mounts=0;
 const component=()=>{mounts++};
 const routeModule=new Promise(resolve=>{resolveModule=resolve});
 const voiceNamespace=new Promise(resolve=>{resolveVoice=resolve});
 const photoNamespace=new Promise(resolve=>{resolvePhoto=resolve});
 const route=vm.runInNewContext(js+"\nTeacherLivePage",{
  reactLazy:load=>({loadForNavigation:load}),
  loadRouteModule:name=>{imports.push(name);return routeModule},
  loadUiNamespace:name=>{namespaces.push(name);return name==="voice"?voiceNamespace:name==="homePhoto"?photoNamespace:Promise.resolve()}
 });
 const warmed=route.preload(),navigation=route.loadForNavigation();
 assert.equal(warmed,navigation,"navigation must use the exact warmed promise");
 assert.deepEqual(imports,["./teacher/TeacherLiveEntry"]);
 assert.deepEqual(namespaces,["lesson","voice","homePhoto"]);
 let ready=false;void navigation.then(()=>{ready=true});
 resolveModule({TeacherLivePage:component});
 await turn();
 assert.equal(ready,false,"navigation must wait for the voice catalog too");
 resolveVoice();
 await turn();
 assert.equal(ready,false,"navigation must wait for the photo catalog too");
 resolvePhoto();
 const [warmResult,navResult]=await Promise.all([warmed,navigation]);
 assert.equal(warmResult,navResult);
 assert.equal(navResult.default,component);
 assert.equal(route.preload(),warmed);
 assert.equal(mounts,0,"prefetch must not mount the route component");
});

test("a fast connection that slows down before idle cannot begin speculative route downloads",async()=>{
 const f=fakeBrowser(),calls=[];
 const stop=scheduleRoutePrefetch([async()=>{calls.push("unexpected")}],f.browser);
 f.browser.navigator.connection.downlink=1.6;
 await f.step();assert.deepEqual(calls,[]);stop();
});

test("Tide loads the renderer only on explicit navigation with WebGL2",async()=>{
 for(const from of ["/","/learn","/notes","/me","/adventure","/tide/","/tide/interior"]){
  assert.ok(!routePrefetchPlan(from).some(path=>path.startsWith("/tide")));
 }
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/const TidePage=lazy\(\(\)=>withNamespace\(\["voice","homePhoto","lesson"\],import\("\.\/scene\/TidePage"\)\)\);/);
 assert.doesNotMatch(app,/TidePage\.preload/);
 const {mountScene}=await import("../web-spa/src/scene/scene.js");
 const old=global.document;
 try{
  global.document={createElement:()=>({getContext:()=>null})};
  const states=[];
  const view=mountScene({},undefined,()=>{},state=>states.push(state));
  await turn();
  assert.deepEqual(states,["failed"]);
  view.dispose();
  const leaving=mountScene({},undefined,()=>{},state=>states.push(state));
  leaving.dispose();
  await turn();
  assert.deepEqual(states,["failed"]);
 }finally{
  if(old===undefined)delete global.document;
  else global.document=old;
 }
});
