const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ROOT=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(ROOT,p),"utf8");
function dispatchAsset(listeners,request){
 let response,done;
 listeners.fetch({request,respondWith:p=>{response=p;},waitUntil:p=>{done=p;}});
 assert.ok(response,"asset response must be registered synchronously");
 assert.ok(done,"background lifetime must be registered synchronously");
 return {response,done};
}
async function fetchAndStore(listeners,request){
 const {response,done}=dispatchAsset(listeners,request);
 const result=await response;
 await done;
 return result;
}

test("a standalone install registers and updates the service worker without an install prompt",()=>{
 const pwa=read("web-spa/src/runtime/pwa.ts");
 const main=read("web-spa/src/main.tsx");
 assert.match(pwa,/export function canRegisterCrewPwa\(\)/);
 assert.match(pwa,/!canRegisterCrewPwa\(\)\|\|registrationStarted/);
 assert.match(pwa,/export function canOfferCrewInstall\(\)/);
 assert.match(pwa,/isCrewInstalled\(\)/);
 assert.doesNotMatch(pwa,/registerCrewPwa\(\)\{\s*if[^\n]*!canOfferCrewInstall\(\)/);
 assert.match(main,/function ensureCrewPwaUpdates\(\)/);
 assert.match(main,/import\("\.\/runtime\/pwa"\)\.then\(module=>module\.registerCrewPwa\(\)\)/);
 assert.match(main,/window\.addEventListener\("load",ensureCrewPwaUpdates/);
 assert.match(pwa,/isCrewAndroidShell\(\)/);
});

test("a missing optional route-independent lazy chunk never kills the entire PWA",()=>{
 const app=read("web-spa/src/App.tsx");
 const boundary=read("web-spa/src/components/OptionalWidgetBoundary.tsx");
 for(const name of ["CrewInstallNudge","CrewUpdateNotice","OnboardingGate","LearningLanguageGate"]){
  assert.match(app,new RegExp("<OptionalWidgetBoundary><Suspense fallback=\\{null\\}><"+name));
 }
 assert.match(boundary,/static getDerivedStateFromError\(\)\{return \{failed:true\};\}/);
 assert.match(boundary,/this\.state\.failed\?null:this\.props\.children/);
 assert.match(app,/<RouteErrorBoundary key=\{pathname\}>/);
});

test("Service Worker repairs an HTML SPA fallback with one cache-busted refetch and caches only JS",async()=>{
 const src=read("web-spa/public/sw.js");
 assert.match(src,/STATIC_CACHE="crew-pwa-static-v2"/);
 const listeners={};
 const memory=new Map();
 const put=[];
 const cache={
  match:async request=>memory.get(request.url)||null,
  put:async(request,response)=>{put.push(request.url);memory.set(request.url,response);},
  keys:async()=>[...memory.keys()].map(url=>({url}))
 };
 const responses=[
  {ok:true,type:"basic",headers:{get:()=>"text/html; charset=utf-8"},clone(){return this;}},
  {ok:true,type:"basic",headers:{get:()=>"text/javascript; charset=utf-8"},clone(){return this;}}
 ];
 const requests=[];
 vm.runInNewContext(src,{
  self:{location:{origin:"https://www.3sssi.com"},addEventListener:(name,fn)=>{listeners[name]=fn;}},
  caches:{open:async()=>cache,match:async()=>null,keys:async()=>[]},
  URL,Response,fetch:async(request,opts)=>{requests.push({request,opts});return responses[Math.min(requests.length-1,1)];}
 });
 const request={url:"https://www.3sssi.com/assets/build/fortune-old.js",mode:"cors",method:"GET"};
 const fetchAsset=()=>fetchAndStore(listeners,request);
 const first=await fetchAsset();
 assert.equal(first.headers.get("content-type"),"text/javascript; charset=utf-8");
 assert.equal(requests.length,2,"one original and exactly one cache-busted request");
 assert.match(requests[1].request,/fortune-old\.js\?__crew_asset_retry=/);
 assert.equal(requests[1].opts.cache,"no-store");
 assert.deepEqual(put,[request.url],"only verified JS may be cached at the original URL");
 await fetchAsset();
 assert.equal(requests.length,2,"subsequent fetch uses repaired cache entry");
});

test("Service Worker cannot persist HTML when a cache-busted retry also returns HTML",async()=>{
 const src=read("web-spa/public/sw.js");
 const listeners={},calls=[];let saved=0;
 const html={ok:true,type:"basic",headers:{get:()=>"text/html; charset=utf-8"},clone(){return this;}};
 vm.runInNewContext(src,{
  self:{location:{origin:"https://www.3sssi.com"},addEventListener:(name,fn)=>{listeners[name]=fn;}},
  caches:{open:async()=>({match:async()=>null,put:async()=>{saved++;},keys:async()=>[]}),match:async()=>null,keys:async()=>[]},
  URL,Response,fetch:async(request)=>{calls.push(request);return html;}
 });
 const result=await fetchAndStore(listeners,{url:"https://www.3sssi.com/assets/build/broken.css",mode:"cors",method:"GET"});
 assert.equal(result,html);
 assert.equal(calls.length,2,"retry once only");
 assert.equal(saved,0,"no HTML cache poisoning");
});

test("Fortune failures and update failures are distinguishable without exposing route or user data",()=>{
 const boundary=read("web-spa/src/components/RouteErrorBoundary.tsx");
 const client=read("web-spa/src/analytics/usage.ts");
 const server=read("functions/api/usage/event.ts");
 assert.match(boundary,/trackUsageEvent\("route_load_error",isAssetLoadError\(error\)\?"asset":"runtime"\)/);
 assert.match(boundary,/此頁面的程式執行發生錯誤/);
 assert.match(boundary,/新版頁面檔案載入失敗/);
 assert.match(boundary,/RETRY_WINDOW_MS=60_000/);
 assert.match(boundary,/window\.location\.replace\(url\.toString\(\)\)/);
 for(const str of ["route_load_error","asset","runtime"]){
  assert.ok(client.includes('"'+str+'"'),str+" client");
  assert.ok(server.includes('"'+str+'"'),str+" server");
 }
});

test("asset recovery rejects poisoned cache and retries 404 or network failure only once",async()=>{
 const src=read("web-spa/public/sw.js");
 const request={url:"https://koolo.app/assets/build/chat-hash.js",mode:"cors",method:"GET"};
 const response=(mime,ok=true)=>({ok,type:"basic",headers:{get:()=>mime},clone(){return this;}});
 const html=response("text/html"),js=response("text/javascript"),missing=response("text/html",false);
 for(const first of [missing,new Error("network")]){
  const listeners={},calls=[],deleted=[],saved=[];
  let cached=html;
  const cache={match:async()=>cached,delete:async req=>{deleted.push(req.url);cached=null;},put:async(req,res)=>{saved.push(req.url);cached=res;},keys:async()=>[]};
  vm.runInNewContext(src,{self:{location:{origin:"https://koolo.app"},addEventListener:(name,fn)=>{listeners[name]=fn;}},caches:{open:async()=>cache},URL,Response,fetch:async(req,opts)=>{
   calls.push({req,opts});
   if(calls.length===1){if(first instanceof Error)throw first;return first;}
   return js;
  }});
  const fetchAsset=()=>fetchAndStore(listeners,request);
  assert.equal(await fetchAsset(),js);
  assert.deepEqual(deleted,[request.url]);
  assert.deepEqual(saved,[request.url]);
  assert.equal(calls.length,2);
  assert.match(calls[1].req,/__crew_asset_retry=/);
  assert.equal(calls[1].opts.cache,"no-store");
  assert.equal(await fetchAsset(),js);
  assert.equal(calls.length,2,"valid cached JS needs no extra network fetch");
 }
});

test("two failed network requests terminate recovery without caching an invalid response",async()=>{
 const listeners={};let calls=0,saved=0;
 vm.runInNewContext(read("web-spa/public/sw.js"),{self:{location:{origin:"https://koolo.app"},addEventListener:(name,fn)=>{listeners[name]=fn;}},caches:{open:async()=>({match:async()=>null,put:async()=>{saved++;}})},URL,Response,fetch:async()=>{calls++;throw new Error("offline");}});
 const result=await fetchAndStore(listeners,{url:"https://koolo.app/assets/build/chat-hash.js",method:"GET",mode:"cors"});
 assert.equal(result.type,"error");
 assert.equal(calls,2);
 assert.equal(saved,0);
});

test("asset delivery does not wait for Cache Storage writes, enumeration or eviction",async()=>{
 for(const [ext,mime] of [["js","text/javascript"],["css","text/css"]]){
  const listeners={},deleted=[];
  const request={url:"https://koolo.app/assets/build/entry-hash."+ext,method:"GET",mode:"cors"};
  const copy={};
  const original={ok:true,type:"basic",headers:{get:()=>mime},clone(){return copy;}};
  let releaseWrite,releaseKeys,releaseDelete;
  const writeGate=new Promise(resolve=>{releaseWrite=resolve;});
  const keysGate=new Promise(resolve=>{releaseKeys=resolve;});
  const deleteGate=new Promise(resolve=>{releaseDelete=resolve;});
  const keys=[{url:"https://koolo.app/offline.html"},...Array.from({length:73},(_,i)=>({url:"https://koolo.app/assets/build/old-"+i+".js"}))];
  let written=false,enumerated=false,finished=false;
  const cache={
   match:async()=>null,
   put:async(req,res)=>{assert.equal(req,request);assert.equal(res,copy);await writeGate;written=true;},
   keys:async()=>{await keysGate;enumerated=true;return keys;},
   delete:async item=>{await deleteGate;deleted.push(item.url);}
  };
  vm.runInNewContext(read("web-spa/public/sw.js"),{self:{location:{origin:"https://koolo.app"},addEventListener:(name,fn)=>{listeners[name]=fn;}},caches:{open:async()=>cache},URL,Response,fetch:async()=>original});
  const {response,done}=dispatchAsset(listeners,request);
  void done.then(()=>{finished=true;});
  const nextTurn=()=>new Promise(resolve=>setImmediate(()=>resolve("still waiting")));
  try{
   assert.equal(await Promise.race([response,nextTurn()]),original,"browser receives the asset while disk write is blocked");
   assert.equal(written,false);assert.equal(finished,false);
   releaseWrite();await nextTurn();
   assert.equal(written,true);assert.equal(enumerated,false);assert.equal(finished,false);
   releaseKeys();await nextTurn();
   assert.equal(enumerated,true);assert.equal(finished,false);
  }finally{releaseWrite();releaseKeys();releaseDelete();await done;}
  assert.deepEqual(deleted,keys.slice(1,3).map(item=>item.url),"trim only surplus assets and preserve offline page");
  assert.equal(finished,true);
 }
});

test("cache storage failures do not prevent valid network asset delivery",async()=>{
 const request={url:"https://koolo.app/assets/build/entry-hash.js",method:"GET",mode:"cors"};
 const js={ok:true,type:"basic",headers:{get:()=>"text/javascript"},clone(){return this;}};
 for(const failure of ["open","match","put","keys","delete"]){
  const listeners={};
  const fail=()=>{throw Error("storage unavailable");};
  const cache={
   match:async()=>failure==="match"?fail():null,
   put:async()=>{if(failure==="put")fail();},
   keys:async()=>failure==="keys"?fail():Array.from({length:73},(_,i)=>({url:"https://koolo.app/assets/build/old-"+i+".js"})),
   delete:async()=>{if(failure==="delete")fail();}
  };
  vm.runInNewContext(read("web-spa/public/sw.js"),{self:{location:{origin:"https://koolo.app"},addEventListener:(name,fn)=>{listeners[name]=fn;}},caches:{open:async()=>failure==="open"?fail():cache},URL,Response,fetch:async()=>js});
  assert.equal(await fetchAndStore(listeners,request),js,failure);
 }
});
