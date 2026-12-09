// One Pages project serves both hosts. Never redirect API, callback, private
// report, admin, transient reading, or non-Fortune routes.
const MAIN="https://koolo.app", FORTUNE="https://fortune.koolo.app";
const locales=new Set(["en","ja","es","pt-BR","id","fr","de","ko","vi","th","zh-CN","zh-TW"]);
const bazi=new Set(["jia-wood","yi-wood","bing-fire","ding-fire","wu-earth","ji-earth","geng-metal","xin-metal","ren-water","gui-water","five-elements","ten-gods","luck-cycles"]);
const guides=new Set(["2027-bazi-luck","2027-personal-year","2027-goat-zodiac"]);
function splitPath(pathname){
 const segments=pathname.replace(/\/+$/,"").split("/").slice(1);
 const locale=locales.has(segments[0])?segments.shift():"";
 return {locale,segments,prefix:locale?"/"+locale:""};
}
export function publicFortunePath(pathname){
 const {segments:s,prefix,locale}=splitPath(pathname);
 const base=!locale||locale==="en";
 if(s.length===1&&s[0]==="fortune")return prefix+"/fortune/";
 if(s.length===2&&s[0]==="fortune"&&s[1]==="reading")return prefix+"/fortune/reading";
 if(base&&s[0]==="fortune"&&((s[1]==="bazi"&&(s.length===2||s.length===3&&bazi.has(s[2])))||(s[1]==="numerology"&&(s.length===2||s.length===3&&/^[1-9]$/.test(s[2])))))return prefix+"/"+s.join("/")+"/";
 if(base&&s.length===2&&s[0]==="guides"&&guides.has(s[1]))return prefix+"/"+s.join("/")+"/";
 return null;
}
export function fortuneCutoverEnabled(env){
 return env?.KOOLO_FORTUNE_CUTOVER==="true"&&env?.KOOLO_FORTUNE_SUBDOMAIN_CHECKOUT==="true"&&env?.KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED==="true";
}
const privacy={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Frame-Options":"SAMEORIGIN"};
function redirect(location,status,noindex=false){
 return new Response(null,{status,headers:{...privacy,Location:location,...(noindex?{"X-Robots-Tag":"noindex"}:{})}});
}
function migratedUrl(value){
 try{
  const url=new URL(value);
  return url.origin===MAIN&&publicFortunePath(url.pathname)?FORTUNE+publicFortunePath(url.pathname)+url.search+url.hash:value;
 }catch{return value}
}
export function rewriteFortuneSitemap(xml,fortuneHost){
 return xml.replace(/<url>[\s\S]*?<\/url>/g,block=>{
  const loc=block.match(/<loc>([^<]+)<\/loc>/)?.[1];
  const moved=Boolean(loc&&migratedUrl(loc)!==loc);
  if(moved!==fortuneHost)return "";
  return moved?block.replace(/https:\/\/koolo\.app\/[^<"\s]+/g,migratedUrl):block;
 });
}
export function rewriteFortuneHtml(html,pathname){
 const canonical=html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
 if(!canonical||!html.includes('name="robots" content="index,follow"')||canonical!==MAIN+publicFortunePath(pathname))return null;
 // Only existing public URLs move; images, external links and main-site pages stay put.
 return html.replace(/https:\/\/koolo\.app\/[^\s"'<>\\]*/g,migratedUrl)
  .replaceAll("https://koolo.app/#website",FORTUNE+"/fortune/#website");
}
function responseWithBody(response,body,headers){
 const h=new Headers(response.headers);
 for(const name of ["content-length","content-encoding","etag","last-modified"])h.delete(name);
 for(const [name,value] of Object.entries({...privacy,...headers})){
  if(value===null)h.delete(name);else h.set(name,value);
 }
 return new Response(body,{status:response.status,headers:h});
}
export function fortuneSiteStatus({request,env}){
 const url=new URL(request.url);
 if(url.origin!==MAIN&&url.origin!==FORTUNE)return new Response(null,{status:404,headers:privacy});
 return Response.json({active:fortuneCutoverEnabled(env)},{headers:{...privacy,"X-Robots-Tag":"noindex"}});
}
export async function handleFortuneSite({request,env,next}){
 const url=new URL(request.url),sub=url.origin===FORTUNE,main=url.origin===MAIN;
 if((!sub&&!main)||request.method!=="GET"&&request.method!=="HEAD")return next();
 const path=url.pathname,active=fortuneCutoverEnabled(env),destination=publicFortunePath(path);
 // Preserve old in-memory chart URLs, paid shelves, callbacks and migration page.
 const privateReading=url.searchParams.has("history")||url.searchParams.has("reportId");
 if(main&&active&&destination&&!privateReading)return redirect(FORTUNE+destination+url.search,301);
 const root=splitPath(path);
 if(sub&&root.segments.length===0)return redirect(FORTUNE+root.prefix+"/fortune/"+url.search,active?301:302,!active);
 if(path==="/robots.txt"&&sub)return new Response(request.method==="HEAD"?null:"User-agent: *\nAllow: /\n"+(active?"Sitemap: "+FORTUNE+"/sitemap.xml\n":""),{headers:{...privacy,"Content-Type":"text/plain; charset=utf-8",...(active?{}:{"X-Robots-Tag":"noindex"})}});
 if(path==="/sitemap.xml"&&sub&&!active)return new Response(null,{status:404,headers:{...privacy,"X-Robots-Tag":"noindex"}});
 const transform=active&&(path==="/sitemap.xml"||sub&&destination&&!privateReading);
 if(!transform)return next();
 // Conditional requests must not get a cached main-host body/304 after cutover.
 const reqHeaders=new Headers(request.headers);
 reqHeaders.delete("if-none-match");reqHeaders.delete("if-modified-since");
 const response=await next(new Request(request,{method:"GET",headers:reqHeaders}));
 if(!response.ok)return response;
 if(path==="/sitemap.xml"){
  const xml=rewriteFortuneSitemap(await response.text(),sub);
  return responseWithBody(response,request.method==="HEAD"?null:xml,{"Content-Type":"application/xml; charset=utf-8","X-Robots-Tag":null});
 }
 if(!response.headers.get("Content-Type")?.includes("text/html"))return response;
 const html=await response.text(),rewritten=rewriteFortuneHtml(html,path);
 // A fallback/private/unreviewed locale can never become indexable.
 return responseWithBody(response,request.method==="HEAD"?null:rewritten??html,{"X-Robots-Tag":rewritten!==null?null:"noindex, nofollow"});
}
