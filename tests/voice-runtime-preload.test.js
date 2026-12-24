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
 assert.match(ensure,/preloadLiveResources\(\)/);
 assert.match(ensure,/await Promise\.all\(\[\s*ensureCore\(\),\s*requireLegacyGlobal\("CrewLive",\(\)=>loadScript\(liveScriptPath\(\)\),\(\)=>window\.CrewLive\),\s*requireLegacyGlobal\("CrewLiveUI",\(\)=>loadScript\("\/crew-live-ui\.js"\),\(\)=>window\.CrewLiveUI\)\s*\]\)/);
 assert.match(runtime,/s\.src=src;s\.async=false/);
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
 // The public homepage is now VoicePortalPage; the old HomePage is TV-only.
 for(const network of [undefined,{effectiveType:"3g",downlink:1},{effectiveType:"4g",downlink:1.6},{effectiveType:"4g",downlink:4.9},{effectiveType:"4g"},{...fast,saveData:true}]){
  const calls=await execute("/learn",network);
  assert.ok(calls.includes("./VoicePortalPage"));
  assert.ok(!calls.includes("./HomePage"));
  assert.ok(!calls.includes("../teacher/LivePage"));
  assert.ok(!calls.includes("ns:voice"));
 }
 assert.ok(loaded.includes("./VoicePortalPage"));
 assert.ok(loaded.includes("./NotesPage"));
 assert.ok(!loaded.includes("./HomePage"));
 const threshold=await execute("/learn",{...fast,downlink:5});
 assert.ok(threshold.includes("../teacher/LivePage"));
 assert.ok(threshold.includes("ns:voice"));
 const home=await execute("/",fast);
 assert.ok(home.includes("./LearnSectionPage"));
 assert.ok(home.includes("./NotesPage"));
 assert.ok(home.includes("./LearnCollectionWall"));
 assert.ok(!home.includes("./PhotoNoteClass"));
 assert.ok(!home.includes("../teacher/LivePage"));
 assert.ok(!home.includes("ns:voice"));
 assert.doesNotMatch(warm.replace(/\/\/[^\n]*/g,""),/preloadLiveResources|ensureLive\(|getUserMedia|WebSocket|new .*Session/);
});

function runtimeHarness({pathname="/",globals={},buildId="test build"}={}){
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 const source=read("web-spa/src/lib/runtime.ts");
 const window={location:{pathname},...globals};
 const scripts=[],links=[];
 const document={createElement(tag){return {tag,setAttribute(){},remove(){this.removed=true}}},head:{appendChild(node){(node.tag==="script"?scripts:links).push(node)}}};
 const code=stripTypeScriptTypes(source.slice(source.indexOf("const loaded=new Map"),source.indexOf("export async function ensureVision")),{mode:"strip"}).replace(/\bexport\s+(?=(?:async )?function\b)/g,"");
 const api=vm.runInNewContext(code+"\n;({ensureLive,ensureCore,preloadLiveResources})",{window,document,currentBuild:{buildId},setTimeout:()=>1,clearTimeout:()=>{}});
 const complete=(script,name)=>{window[name]={};script.onload()};
 return {api,scripts,links,window,complete};
}
test("ensureLive enqueues ordered classic scripts before any response and deduplicates concurrent callers",async()=>{
 for(const pathname of ["/teacher/live","/tv/app/"]){
  const h=runtimeHarness({pathname}),prefix=pathname.startsWith("/tv/")?"/tv/app":"";
  const first=h.api.ensureLive(),second=h.api.ensureLive();
  const urls=["/crew.js","/crew-live.js","/crew-live-ui.js"].map(url=>prefix+url+"?v=test%20build");
  assert.deepEqual(h.scripts.map(s=>s.src),urls);
  assert.deepEqual(h.links.map(s=>s.href),urls);
  assert.ok(h.scripts.every(s=>s.async===false),"browser ordered classic-script queue");
  let resolved=false;void first.then(()=>{resolved=true});
  h.complete(h.scripts[0],"CrewAI");await Promise.resolve();assert.equal(resolved,false);
  h.complete(h.scripts[1],"CrewLive");await Promise.resolve();assert.equal(resolved,false);
  h.complete(h.scripts[2],"CrewLiveUI");await Promise.all([first,second]);
  assert.equal(resolved,true);await h.api.ensureLive();assert.equal(h.scripts.length,3);
 }
});
test("core-only load shares its versioned URL with later live preloads, including development builds",async()=>{
 const h=runtimeHarness({buildId:null});
 const core=h.api.ensureCore();
 assert.equal(h.scripts[0].src,"/crew.js?v=dev");
 h.api.preloadLiveResources();
 assert.deepEqual(h.links.map(link=>link.href),["/crew-live.js?v=dev","/crew-live-ui.js?v=dev"]);
 h.complete(h.scripts[0],"CrewAI");await core;
 const live=h.api.ensureLive();
 assert.deepEqual(h.scripts.map(script=>script.src),["/crew.js?v=dev","/crew-live.js?v=dev","/crew-live-ui.js?v=dev"]);
 h.complete(h.scripts[1],"CrewLive");h.complete(h.scripts[2],"CrewLiveUI");await live;
});
test("parallel runtime rejects missing globals and retries a failed script without duplicating successful siblings",async()=>{
 const missing=runtimeHarness(),bad=missing.api.ensureLive();
 missing.complete(missing.scripts[0],"CrewAI");missing.scripts[1].onload();missing.complete(missing.scripts[2],"CrewLiveUI");
 await assert.rejects(bad,/Legacy runtime did not initialize: CrewLive/);
 const h=runtimeHarness(),initial=h.api.ensureLive();
 h.complete(h.scripts[0],"CrewAI");h.scripts[1].onerror();h.complete(h.scripts[2],"CrewLiveUI");
 await assert.rejects(initial,/無法載入/);
 const retry=h.api.ensureLive();assert.equal(h.scripts.length,4);assert.match(h.scripts[3].src,/crew-live\.js/);
 h.complete(h.scripts[3],"CrewLive");await retry;
});
test("only mounted course briefings warm the actual teacher route and both namespaces without starting a session",()=>{
 const briefing=read("web-spa/src/teacher/CourseBriefing.tsx"),course=read("web-spa/src/teacher/CoursePage.tsx"),app=read("web-spa/src/App.tsx");
 assert.match(briefing,/useEffect\(\(\)=>\{\s*preloadLiveResources\(\);\s*void Promise\.all\(\[import\("\.\/TeacherLiveEntry"\),loadUiNamespace\("lesson"\),loadUiNamespace\("voice"\)\]\)\.catch\(\(\)=>\{\}\);\s*\},\[\]\)/);
 assert.match(app,/withNamespace\(\["lesson","voice","homePhoto"\],import\("\.\/teacher\/TeacherLiveEntry"\)\)/);
 assert.match(course,/if\(briefing&&lessonUnlocked\(briefing.id\)\)return <CourseBriefing lesson=\{briefing\}\/>/);
 assert.doesNotMatch(course,/preloadLiveResources\(|import\("\.\/TeacherLiveEntry"\)/);
 assert.doesNotMatch(briefing,/ensureLive\(|getUserMedia|new WebSocket|new .*Session/);
});
