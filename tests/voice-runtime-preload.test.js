const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("Live preloads exact versioned script URLs without executing or connecting",()=>{
 const runtime=read("web-spa/src/lib/runtime.ts");
 const preload=runtime.slice(runtime.indexOf("export function preloadLiveResources"),runtime.indexOf("export function loadScript"));
 assert.match(preload,/for\(const path of \["\/crew\.js",liveScriptPath\(\),"\/crew-live-ui\.js"\]\)/);
 assert.match(preload,/const src=runtimeScriptUrl\(path\)/);
 assert.match(preload,/loaded\.has\(src\)\|\|preloadedLiveScripts\.has\(src\)/);
 assert.match(preload,/link\.rel="preload";link\.as="script";link\.href=src/);
 assert.match(preload,/link\.onerror=\(\)=>\{preloadedLiveScripts\.delete\(src\);link\.remove\(\)\}/);
 assert.doesNotMatch(preload,/loadScript\(|getUserMedia|WebSocket|guest|new .*Session/);
 assert.match(runtime,/src=runtimeScriptUrl\(src\)/);
 const ensure=runtime.slice(runtime.indexOf("export async function ensureLive()"),runtime.indexOf("export async function ensureVision"));
 assert.match(ensure,/preloadLiveResources\(\);\s*await ensureCore\(\);\s*await requireLegacyGlobal\("CrewLive",\(\)=>loadScript\(liveScriptPath\(\)\)/);
 assert.match(ensure,/await requireLegacyGlobal\("CrewLiveUI"/);
 assert.match(runtime,/currentBuild\.buildId\|\|"dev"/);
});

test("learning page warmup prepares the teacher route only on fast networks, without loading legacy scripts or starting a call",async()=>{
 const warm=read("web-spa/src/pages/primaryRouteWarmup.ts");
 const {stripTypeScriptTypes}=require("node:module");
 const vm=require("node:vm");
 const code=stripTypeScriptTypes(warm,{mode:"strip"})
  .replace(/^import .*?;\s*/m,"")
  .replace(/\bimport\(/g,"loadRouteMock(")
  .replace(/export (async function|function) /g,"$1 ")+"\nthis.warm=warmAdjacentPrimaryRoutes;";
 const execute=async(path,connection)=>{
  const calls=[];
  const context={navigator:{connection},loadRouteMock:async name=>{calls.push(name)},loadUiNamespace:async name=>{calls.push("ns:"+name)}};
  vm.runInNewContext(code,context);await context.warm(path);return calls;
 };
 const fast={effectiveType:"4g",downlink:10,saveData:false};
 const loaded=await execute("/learn",fast);
 assert.ok(loaded.includes("../teacher/LivePage"));
 assert.ok(loaded.includes("ns:lesson"));
 assert.ok(loaded.includes("ns:voice"));
 for(const network of [undefined,{effectiveType:"3g",downlink:1},{effectiveType:"4g",downlink:1.6},{...fast,saveData:true}]){
  const calls=await execute("/learn",network);
  assert.ok(calls.includes("./HomePage"));
  assert.ok(!calls.includes("../teacher/LivePage"));
  assert.ok(!calls.includes("ns:voice"));
 }
 const home=await execute("/",fast);
 assert.ok(home.includes("./LearnSectionPage"));
 assert.ok(!home.includes("../teacher/LivePage"));
 assert.doesNotMatch(warm.replace(/\/\/[^\n]*/g,""),/preloadLiveResources|ensureLive\(|getUserMedia|WebSocket|new .*Session/);
});
