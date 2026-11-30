// Compare the real Cloudflare builds, not the source text alone.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,statSync} from "node:fs";
import {resolve,join,extname,sep} from "node:path";
import {chromium} from "playwright";
const types={".html":"text/html; charset=utf-8",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".woff2":"font/woff2"};
async function serve(directory){
 const root=resolve(directory);
 const server=createServer((req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   let file=resolve(root,"."+pathname);
   if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
   try{if(statSync(file).isDirectory())file=join(file,"index.html")}catch{if(!extname(file)&&!pathname.startsWith("/api/"))file=join(root,"index.html")}
   const body=readFileSync(file);
   res.writeHead(200,{"Content-Type":types[extname(file)]||"application/octet-stream","Cache-Control":"no-store"});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 return {url:"http://127.0.0.1:"+server.address().port,close:()=>new Promise(ok=>server.close(ok))};
}
const before=await serve(process.argv[2]||"../lean-base/dist"),after=await serve("dist");
const browser=await chromium.launch({headless:true});
async function inspect(origin,path,width,{native=false,staticOnly=false,pr=false}={}){
 const context=await browser.newContext({viewport:{width,height:844},locale:"zh-TW",reducedMotion:"reduce",javaScriptEnabled:!staticOnly,...(native?{userAgent:"Mozilla/5.0 Chrome/130.0.0.0 Mobile CrewAndroidShell/1"}:{})});
 const page=await context.newPage(),errors=[];
 page.on("pageerror",error=>errors.push(error.message));
 await page.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 if(!staticOnly)await page.addInitScript(()=>{
  // Compare the same randomized feed and Taiwan-local daily recommendation.
  let seed=244948974;
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  Date.now=()=>Date.parse("2026-11-30T04:00:00Z");
  localStorage.setItem("crew_onboarding_web_v1","completed");
 });
 await page.goto(origin+path,{waitUntil:"load"});
 const visible=width<=767?".crew-mobile-home":".koolo-desktop-home";
 await page.locator(visible).waitFor({state:"visible"});
 if(pr&&!native&&!staticOnly)await page.waitForFunction(()=>!document.querySelector(".crew-home-legacy .crew-home"));
 if(!staticOnly)await page.waitForTimeout(600);
 const state=await page.evaluate(({visible,staticOnly})=>{
  const root=document.querySelector(staticOnly?"#root":visible);
  return {headings:[...root.querySelectorAll("h1")].map(e=>e.textContent.trim()),links:[...root.querySelectorAll("a[href]")].map(e=>e.getAttribute("href")).filter(Boolean).sort(),
   canonical:document.querySelector('link[rel="canonical"]')?.getAttribute("href"),description:document.querySelector('meta[name="description"]')?.content,
   legacy:!!document.querySelector(".crew-home-legacy .crew-home"),nodes:document.querySelectorAll("*").length};
 },{visible,staticOnly});
 if(pr&&!native&&!staticOnly){
  await page.setViewportSize({width:width<=767?1280:390,height:844});
  await page.locator(width<=767?".koolo-desktop-home":".crew-mobile-home").waitFor({state:"visible"});
  assert.equal(await page.locator(".crew-home-legacy .crew-home").count(),0,"resize must not mount legacy home");
 }
 await context.close();
 return {...state,errors};
}
try{
 for(const path of ["/","/en/"]){
  const a=await inspect(before.url,path,390,{staticOnly:true}),b=await inspect(after.url,path,390,{staticOnly:true,pr:true});
  assert.equal(b.legacy,true,"SSR legacy markup must be preserved at this stage");
  for(const key of ["headings","links","canonical","description"])assert.deepEqual(b[key],a[key],path+" static SEO "+key);
 }
 for(const width of [390,1280])for(const path of ["/","/?tab=chat&friend=noah"]){
  const a=await inspect(before.url,path,width),b=await inspect(after.url,path,width,{pr:true});
  assert.equal(a.legacy,true);assert.equal(b.legacy,false);
  assert.deepEqual(b.headings,a.headings);assert.deepEqual(b.links,a.links);assert.deepEqual(b.errors,a.errors);
  assert.ok(b.nodes<a.nodes,"hidden subtree must reduce DOM nodes");
  console.log(JSON.stringify({path,width,beforeNodes:a.nodes,afterNodes:b.nodes}));
 }
 const native=await inspect(after.url,"/",390,{native:true,pr:true});
 assert.equal(native.legacy,true,"Android shell fallback must remain mounted");
 console.log("PERF-01 browser/SSG parity passed (emulated Android shell; real devices not verified)");
}finally{await browser.close();await Promise.all([before.close(),after.close()])}
