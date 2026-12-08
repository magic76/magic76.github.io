import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {handleFortuneSite,fortuneCutoverEnabled,rewriteFortuneHtml,rewriteFortuneSitemap,publicFortunePath} from "../server/fortune-cutover.mjs";
import {exportCharts,importCharts} from "../web-spa/public/fortune/migration.mjs";
const main="https://koolo.app",fortune="https://fortune.koolo.app";
const active={KOOLO_FORTUNE_CUTOVER:"true",KOOLO_FORTUNE_SUBDOMAIN_CHECKOUT:"true",KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"};
const fallback=()=>new Response("unchanged");
const visit=(url,env={},next=fallback,method="GET")=>handleFortuneSite({request:new Request(url,{method}),env,next});
test("cutover fails closed and redirects only mapped public URLs",async()=>{
 assert.equal(fortuneCutoverEnabled({KOOLO_FORTUNE_CUTOVER:"true"}),false);
 assert.equal((await visit(main+"/fortune",{})).status,200);
 for(const [path,target] of [["/fortune","/fortune/"],["/en/fortune/","/en/fortune/"],["/ja/fortune","/ja/fortune/"],["/fortune/reading?mode=bazi","/fortune/reading?mode=bazi"],["/en/fortune/reading?mode=tarot","/en/fortune/reading?mode=tarot"],["/fortune/reading?mode=vedic","/fortune/reading?mode=vedic"],["/fortune/bazi/jia-wood","/fortune/bazi/jia-wood/"],["/fortune/numerology/7/","/fortune/numerology/7/"],["/guides/2027-personal-year","/guides/2027-personal-year/"]]){
  const response=await visit(main+path,active);assert.equal(response.status,301,path);assert.equal(response.headers.get("Location"),fortune+target);
 }
 for(const path of ["/fortune/reading?history=reading_1","/fortune/purchases","/fortune/purchases/book","/fortune/report-lab","/fortune/migrate","/fortune/live","/api/fortune/newebpay/product-return","/fortune/bazi/unknown","/teacher","/guides/free-english-speaking"]){
  assert.equal(await (await visit(main+path,active)).text(),"unchanged",path);
 }
 assert.equal(await (await visit(main+"/fortune/reading",active,fallback,"POST")).text(),"unchanged");
 assert.equal(publicFortunePath("/fortune/modes/cover.webp"),null);
 assert.equal((await visit(fortune+"/en/",{})).headers.get("Location"),fortune+"/en/fortune/");
 assert.equal((await visit(fortune+"/sitemap.xml",{})).status,404);
});
test("SEO canonical, alternate and sitemap change together, never index private fallback",async()=>{
 const html='<link rel="canonical" href="'+main+'/fortune/"><meta name="robots" content="index,follow"><link rel="alternate" hreflang="en" href="'+main+'/en/fortune/"><meta property="og:url" content="'+main+'/fortune/"><img src="'+main+'/fortune/modes/cover.webp">';
 const next=()=>new Response(html,{headers:{"Content-Type":"text/html","X-Robots-Tag":"noindex",ETag:"old"}});
 const staged=await visit(fortune+"/fortune/",{},next);assert.equal(staged.headers.get("X-Robots-Tag"),"noindex");
 const moved=await visit(fortune+"/fortune/",active,next);assert.equal(moved.headers.get("X-Robots-Tag"),null);assert.equal(moved.headers.get("ETag"),null);
 const text=await moved.text();assert.match(text,/rel="canonical" href="https:\/\/fortune\.koolo\.app\/fortune\/"/);assert.match(text,/hreflang="en" href="https:\/\/fortune\.koolo\.app\/en\/fortune\/"/);assert.ok(text.includes(main+"/fortune/modes/cover.webp"));
 assert.equal(rewriteFortuneHtml(html,"/fortune/reading"),null);
 const xml="<urlset><url><loc>"+main+"/fortune/</loc><xhtml:link href=\""+main+"/en/fortune/\"/></url><url><loc>"+main+"/learn/</loc></url></urlset>";
 assert.match(rewriteFortuneSitemap(xml,true),/https:\/\/fortune\.koolo\.app\/en\/fortune\//);
 assert.doesNotMatch(rewriteFortuneSitemap(xml,true),/\/learn\//);
 assert.doesNotMatch(rewriteFortuneSitemap(xml,false),/\/fortune\//);
 assert.match(await (await visit(fortune+"/robots.txt",active)).text(),/Sitemap: https:\/\/fortune\.koolo\.app\/sitemap\.xml/);
 const routes=JSON.parse(readFileSync(new URL("../_routes.json",import.meta.url),"utf8"));
 for(const route of ["/fortune","/fortune/*","/en/fortune/*","/robots.txt","/sitemap.xml"])assert.ok(routes.include.includes(route));
});
const memory=initial=>{const data=new Map(Object.entries(initial||{}));return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
test("chart transfer is explicit, allowlisted, additive and never migrates payment or credentials",()=>{
 const profile={birthDate:"1990-01-02",birthTime:"12:00",gender:"1"},row={id:"reading_1",mode:"bazi",profile,result:{fourPillars:"test"}};
 const source=memory({crew_fortune_profile_v2:JSON.stringify(profile),crew_fortune_readings_v2:JSON.stringify([row]),crew_gemini_key:"private",crew_fortune_live_prompt:"private"});
 const target=memory({crew_fortune_readings_v2:JSON.stringify([{...row,id:"reading_2"}]),crew_fortune_profile_v2:JSON.stringify({...profile,birthDate:"1991-01-01"})});
 const json=exportCharts(source);assert.doesNotMatch(json,/private|gemini|live_prompt/);
 assert.equal(importCharts(target,json),2);assert.equal(importCharts(target,json),2);
 assert.equal(JSON.parse(target.getItem("crew_fortune_readings_v2")).length,2);assert.equal(JSON.parse(target.getItem("crew_fortune_profile_v2")).birthDate,"1991-01-01");
 assert.equal(source.data.size,4);
 const malicious=JSON.parse(json);malicious.entries.crew_gemini_key="bad";assert.throws(()=>importCharts(target,JSON.stringify(malicious)));
 const full=memory({crew_fortune_readings_v2:JSON.stringify(Array.from({length:30},(_,i)=>({...row,id:"old_"+i})))});
 assert.throws(()=>importCharts(full,json),/Not enough chart slots/);assert.equal(full.getItem("crew_fortune_profile_v2"),null);
});
