const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ROOT=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(ROOT,p),"utf8");

test("PWA manifest uses Koolo app name on the canonical domain with installable icons",()=>{
 const m=JSON.parse(read("web-spa/public/site.webmanifest"));
 assert.equal(m.id,"/");
 assert.equal(m.scope,"/");
 assert.equal(m.start_url,"/");
 assert.equal(m.display,"standalone");
 assert.equal(m.short_name,"Koolo");
 assert.match(m.name,/Koolo/);
 assert.ok(m.icons.some(x=>x.sizes==="192x192"&&x.type==="image/png"));
 assert.deepEqual(m.icons.map(icon=>icon.src),["/icons/koolo-v5-192.png","/icons/koolo-v5-512.png","/icons/koolo-v5-maskable-512.png"],"change icon URLs so Chrome 144+ re-fetches updated logo");
 assert.ok(m.icons.some(x=>x.sizes==="512x512"&&x.purpose==="maskable"));
 const html=read("web-spa/index.html");
 assert.match(html,/rel="manifest"/);
 assert.match(html,/apple-touch-icon/);
 assert.match(html,/href="\/icons\/koolo-v5-180\.png"/);
});
test("PWA service worker is network first for navigation and never caches dynamic requests",()=>{
 const script=read("web-spa/public/sw.js");
 assert.doesNotThrow(()=>new vm.Script(script));
 const handlers={};
 const self={location:{origin:"https://www.3sssi.com"},addEventListener:(type,fn)=>handlers[type]=fn};
 vm.runInNewContext(script,{self,URL,
  caches:{open:async()=>({match:async()=>({ok:true})}),match:async()=>({ok:true})},
  fetch:()=>Promise.resolve({ok:true,type:"basic"})
 });
 function intercept(url,mode="cors"){
  let handled=false;
  const event={request:{method:"GET",url,mode},respondWith(){handled=true;},waitUntil(){}};
  handlers.fetch(event);
  return handled;
 }
 for(const p of ["/api/guest/trial","/api/auth/me","/api/video/tts","/api/usage/event","/auth/callback","/usage","/version.json?check=123","/sw.js","/crew.js?v=build","/crew-live.js?v=build","/crew-live-ui.js?v=build","/tv/app/crew.js?v=build","/tv/app/crew-live.js?v=build","/tv/app/crew-live-ui.js?v=build"]){
  assert.equal(intercept("https://www.3sssi.com"+p),false,p);
 }
 assert.equal(intercept("https://www.3sssi.com/assets/build/index-123abc.js"),true);
 assert.equal(intercept("https://www.3sssi.com/assets/build/index-123abc.css"),true);
 assert.equal(intercept("https://www.3sssi.com/assets/friends/crew_friend_ada.webp"),false);
 assert.equal(intercept("https://www.3sssi.com/assets/build/index-123abc.js?token=abc"),false);
 assert.equal(intercept("https://www.3sssi.com/games/1a2b","navigate"),true);
 assert.equal(intercept("https://example.net/anything","navigate"),false);
});
test("PWA icon renderer emits a valid PNG for required device sizes",async()=>{
 const {createCrewPwaIcon,createCrewShortcutIcon}=await import("../scripts/pwa-icons.mjs");
 const official=fs.readFileSync(path.join(ROOT,"web-spa/public/icons/koolo-source-v5.png"));
 assert.deepEqual(createCrewPwaIcon(192),official,"192px PWA icon must be byte-identical to approved Koolo artwork");
 for(const [size,maskable] of [[180,false],[192,false],[512,false],[512,true]]){
  const png=createCrewPwaIcon(size,maskable);
  assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16),size);
  assert.equal(png.readUInt32BE(20),size);
  assert.ok(png.length>1000);
 }
});
test("Maskable Koolo mascot fills its safe zone without clipping",async()=>{
 const {createCrewPwaIcon}=await import("../scripts/pwa-icons.mjs");
 const size=512,png=createCrewPwaIcon(size,true),parts=[];
 for(let offset=8;offset+12<=png.length;){
  const length=png.readUInt32BE(offset);
  if(png.toString("ascii",offset+4,offset+8)==="IDAT")parts.push(png.subarray(offset+8,offset+8+length));
  offset+=length+12;
 }
 const raw=require("node:zlib").inflateSync(Buffer.concat(parts));
 const stride=size*4+1;
 let left=size,right=-1;
 for(let y=0;y<size;y++){
  assert.equal(raw[y*stride],0);
  for(let x=0;x<size;x++){
   const p=y*stride+1+x*4;
   assert.equal(raw[p+3],255,"maskable background must be opaque");
   // The light background is opaque; identify the colored mascot.
   if(Math.max(Math.abs(raw[p]-252),Math.abs(raw[p+1]-249),Math.abs(raw[p+2]-249))<24)continue;
   left=Math.min(left,x);right=Math.max(right,x);
   assert.ok(Math.hypot(x+.5-size/2,y+.5-size/2)<=size*.4,"logo must fit inside the maskable safe circle");
  }
 }
 assert.ok((right-left+1)/size>=.64,"logo must use at least 64% of the canvas width");
});
test("Android shortcuts use distinct real PNG icons, not text/emoji placeholders",async()=>{
 const m=JSON.parse(read("web-spa/public/site.webmanifest"));
 const {createCrewShortcutIcon}=await import("../scripts/pwa-icons.mjs");
 assert.deepEqual(m.shortcuts.map(s=>s.url),["/chat","/learn","/games"]);
 const signatures=new Set();
 for(const [index,entry] of m.shortcuts.entries()){
  const kind=["chat","learn","games"][index];
  assert.deepEqual(entry.icons.map(icon=>icon.sizes),["96x96","192x192"]);
  for(const size of [96,192]){
   const icon=entry.icons.find(icon=>icon.sizes===size+"x"+size);
   assert.equal(icon.src,"/icons/shortcut-"+kind+"-"+size+".png");
   assert.equal(icon.type,"image/png");
   const png=createCrewShortcutIcon(kind,size);
   assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
   assert.equal(png.readUInt32BE(16),size);
   assert.equal(png.readUInt32BE(20),size);
   assert.ok(png.length>300,"shortcut PNG must contain rendered pictogram");
   if(size===96)signatures.add(require("node:crypto").createHash("sha256").update(png).digest("hex"));
  }
 }
 assert.equal(signatures.size,3,"all three shortcuts need distinct artwork");
});
test("PWA is opt-in, excluded from Android WebView and keeps existing build update UX",()=>{
 const runtime=read("web-spa/src/runtime/pwa.ts");
 assert.match(runtime,/isCrewAndroidShell/);
 assert.match(runtime,/location\.pathname\.startsWith\("\/crew-app\/"\)/);
 assert.match(runtime,/serviceWorker\.register\("\/sw\.js"/);
 const entry=read("web-spa/src/components/CrewInstallEntry.tsx");
 assert.match(entry,/requestCrewInstall/);
 assert.match(entry,/isCrewIosSafari/);
 assert.match(read("web-spa/src/components/AppChrome.tsx"),/<CrewInstallEntry\/>/);
 assert.match(read("web-spa/src/components/CrewUpdateNotice.tsx"),/hasNewBuild\(latest\)/);
});
test("Cloudflare build publishes PWA assets and metadata on SSG and private pages",()=>{
 if(process.env.CREW_CLOUDFLARE_TEST!=="1")return;
 const dist=path.join(ROOT,"dist");
 for(const file of ["site.webmanifest","sw.js","offline.html","favicon.svg","favicon.ico","favicon-koolo-v5.png","brand/koolo-wordmark-sticker.png","icons/koolo-v5-180.png","icons/koolo-v5-192.png","icons/koolo-v5-512.png","icons/koolo-v5-maskable-512.png","icons/shortcut-chat-96.png","icons/shortcut-chat-192.png","icons/shortcut-learn-96.png","icons/shortcut-learn-192.png","icons/shortcut-games-96.png","icons/shortcut-games-192.png"]){
  assert.ok(fs.existsSync(path.join(dist,file)),file);
 }
 const favicon=fs.readFileSync(path.join(dist,"favicon-koolo-v5.png"));
 assert.deepEqual(favicon,fs.readFileSync(path.join(ROOT,"web-spa/public/icons/koolo-source-v5.png")));
 const ico=fs.readFileSync(path.join(dist,"favicon.ico"));
 assert.equal(ico.readUInt16LE(2),1);
 assert.equal(ico.readUInt16LE(4),1);
 assert.equal(ico[6],48);
 assert.equal(ico[7],48);
 assert.equal(ico.readUInt32LE(18),22);
 assert.equal(ico.readUInt32LE(14),ico.length-22);
 assert.equal(ico.readUInt32BE(38),48);
 assert.equal(ico.readUInt32BE(42),48);
 for(const shortcut of JSON.parse(read("web-spa/public/site.webmanifest")).shortcuts){
  for(const icon of shortcut.icons){
   const binary=fs.readFileSync(path.join(dist,icon.src.slice(1)));
   assert.equal(binary.readUInt32BE(16),Number.parseInt(icon.sizes,10));
  }
 }
 for(const file of ["index.html","en/index.html","games/index.html","teacher/roles.html","_app-noindex.html"]){
  const html=fs.readFileSync(path.join(dist,file),"utf8");
  assert.match(html,/rel="manifest" href="\/site\.webmanifest"/,file);
  assert.equal([...html.matchAll(/<link\b[^>]*\brel="icon"[^>]*>/g)].length,1,file);
  assert.ok(html.includes('<link rel="icon" type="image/png" sizes="192x192" href="/favicon-koolo-v5.png">'),file);
  assert.match(html,/rel="apple-touch-icon"/,file);
  assert.match(html,/href="\/icons\/koolo-v5-180\.png"/,file);
 }
 const headers=fs.readFileSync(path.join(dist,"_headers"),"utf8");
 assert.match(headers,/\/sw\.js[\s\S]+?Cache-Control: no-store/);
});

test("Install eligibility hides all app display modes and the Android shell, while preserving browser and worker behavior",()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const code=stripTypeScriptTypes(read("web-spa/src/runtime/pwa.ts").replace(/^import .*;\s*$/gm,"").replace(/import\.meta\.env\.MODE/g,'"production"'),{mode:"strip"}).replace(/^export /gm,"");
 function scenario(initial,shell=false,ios=false){
  let mode=initial;
  const mediaListeners=[],events={};
  const window={location:{pathname:"/me",protocol:"https:",hostname:"koolo.app"},matchMedia:query=>({
   get matches(){return query==="(display-mode: "+mode+")"},
   addEventListener:(type,listener)=>{if(type==="change")mediaListeners.push(listener)}
  }),addEventListener:(type,listener)=>events[type]=listener};
  const runtime=new Function("window","navigator","isCrewAndroidShell","trackUsageEvent",code+"\nreturn {canOfferCrewInstall,canRegisterCrewPwa,subscribeCrewInstall};")(window,{standalone:ios},()=>shell,()=>{});
  return {runtime,events,setMode(next){mode=next;mediaListeners.forEach(listener=>listener())}};
 }
 for(const mode of ["standalone","minimal-ui","fullscreen","window-controls-overlay"]){
  const {runtime}=scenario(mode);
  assert.equal(runtime.canOfferCrewInstall(),false,mode);
  assert.equal(runtime.canRegisterCrewPwa(),true,mode+" still updates");
 }
 const shell=scenario("browser",true).runtime;
 assert.equal(shell.canOfferCrewInstall(),false);
 assert.equal(shell.canRegisterCrewPwa(),false);
 assert.equal(scenario("browser",false,true).runtime.canOfferCrewInstall(),false,"iOS standalone");
 const browser=scenario("browser");
 assert.equal(browser.runtime.canOfferCrewInstall(),true);
 const changes=[];
 browser.runtime.subscribeCrewInstall(()=>changes.push(browser.runtime.canOfferCrewInstall()));
 browser.setMode("standalone");
 assert.equal(changes.at(-1),false);
 browser.setMode("browser");
 assert.equal(changes.at(-1),true);
 browser.events.appinstalled();
 assert.equal(changes.at(-1),false);
 const entry=read("web-spa/src/components/CrewInstallEntry.tsx");
 assert.match(entry,/setSupported\(canOfferCrewInstall\(\)\)/);
 assert.match(entry,/if\(!supported\|\|\(!prompt&&!isCrewIosSafari\(\)\)\)return null/);
});
