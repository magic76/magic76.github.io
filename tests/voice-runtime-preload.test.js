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

test("learning page warmup prepares the voice resources but not a call",()=>{
 const warm=read("web-spa/src/pages/primaryRouteWarmup.ts");
 assert.match(warm,/if\(path==="\/learn"\)\{[\s\S]*?preloadLiveResources\(\)/);
 assert.match(warm,/loadUiNamespace\("voice"\)/);
 assert.doesNotMatch(warm,/ensureLive\(|getUserMedia|new .*Session/);
});
