const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const ROOT=path.resolve(__dirname,"..");
const DIST=path.join(ROOT,"dist");
const read=p=>fs.readFileSync(path.join(DIST,p),"utf8");
const pages=["","teacher","story","fortune","research","games"];
// Normal npm test is source-only and does not produce dist. The dedicated
// Cloudflare build job sets this flag after building the deployment artifact.
const check=process.env.CREW_CLOUDFLARE_TEST==="1"?test:test.skip;

check("Cloudflare build uses clean React routes and a dedicated unknown-page 404",()=>{
 assert.ok(fs.existsSync(path.join(DIST,"index.html")));
 const missing=read("404.html");
 assert.match(missing,/<title>404 \| Koolo<\/title>/);
 assert.match(missing,/name="robots" content="noindex,follow"/);
 assert.doesNotMatch(missing,/<script\b|rel="canonical"|assets\/build\//);
 assert.notEqual(missing,read("index.html"));
 const main=fs.readFileSync(path.join(ROOT,"web-spa/src/main.tsx"),"utf8");
 assert.match(main,/BrowserRouter/);
 assert.match(main,/HashRouter/);
 const routes=fs.readFileSync(path.join(ROOT,"web-spa/src/App.tsx"),"utf8");
 for(const slug of ["teacher","story","fortune","research","games","settings"])assert.ok(routes.includes('path="/'+slug+'"'));
 assert.ok(!routes.includes("<BuildVersion/>"),"BuildVersion must not render globally");
 const settings=fs.readFileSync(path.join(ROOT,"web-spa/src/pages/SettingsPage.tsx"),"utf8");
 assert.ok(settings.includes("<BuildVersion/>"),"BuildVersion must be rendered within Settings");
});
check("Pages nearest 404 isolates missing hashed bundles while keeping SPA deep links",()=>{
 const notFoundPath="assets/build/404.html";
 const notFoundFile=path.join(DIST,notFoundPath);
 assert.ok(fs.existsSync(notFoundFile),"build must emit the nested Pages 404 page");
 assert.ok(fs.existsSync(path.join(DIST,"404.html")),"unknown URLs need a real root 404");
 assert.ok(!fs.existsSync(path.join(DIST,"assets","404.html")),"unversioned assets use the root 404");
 assert.ok(fs.statSync(notFoundFile).size>0&&fs.statSync(notFoundFile).size<2048,"asset 404 must stay tiny");
 const notFound=read(notFoundPath);
 assert.match(notFound,/<title>404<\/title>/);
 assert.doesNotMatch(notFound,/<script\b|<link\b|\/assets\/|\bmodule\b|\.js\b|\.css\b/i,"404 must not load any app assets");
 const index=read("index.html");
 assert.notEqual(notFound,index,"nested 404 must not be the SPA index");

 // Pages merges ALL matching _headers blocks in file order. `! Cache-Control`
 // removes prior matches; a later Cache-Control then replaces immutable.
 function userCacheControl(requestPath){
  let values=[];
  for(const block of read("_headers").split(/\r?\n\s*\r?\n/)){
   const lines=block.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith("#"));
   if(!lines.length)continue;
   const [pattern,...directives]=lines;
   if(!pattern.startsWith("/"))continue; // Preview-host rules do not match www.
   const match=new RegExp("^"+pattern.split("*").map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(".*")+"$");
   if(!match.test(requestPath))continue;
   for(const directive of directives){
    if(/^!\s+Cache-Control$/i.test(directive))values=[];
    const set=directive.match(/^Cache-Control:\s*(.+)$/i);
    if(set)values.push(set[1]);
   }
  }
  return values.join(", ");
 }
 // Emulate known explicit private 200 rewrites before asset/nearest-404
 // lookup. This models the published Pages configuration, not a live HTTP probe.
 const privateProxies=read("_redirects").split(/\r?\n/).map(line=>line.trim().split(/\s+/)).filter(([,target,status])=>target==="/_app-noindex"&&status==="200");
 const proxyFor=requestPath=>privateProxies.some(([pattern])=>pattern.endsWith("/*")?requestPath.startsWith(pattern.slice(0,-1)):pattern===requestPath);
 // Pages additionally redirects /404.html to extensionless /404.
 function pagesLookup(requestPath){
  assert.match(requestPath,/^\/[a-zA-Z0-9/_\-.]+$/);
  assert.ok(!requestPath.includes(".."));
  let asset=requestPath.slice(1),status=200;
  if(proxyFor(requestPath)){
   asset="_app-noindex.html";
  }else if(fs.existsSync(path.join(DIST,asset))&&fs.statSync(path.join(DIST,asset)).isFile()){
   // Exact file.
  }else if(fs.existsSync(path.join(DIST,asset+".html"))){
   asset+=".html"; // Extensionless HTML alias.
  }else{
   let cwd=requestPath,nearest=null;
   while(cwd){
    cwd=cwd.slice(0,cwd.lastIndexOf("/"));
    const candidate=path.posix.join(cwd,"404.html").replace(/^\//,"");
    if(fs.existsSync(path.join(DIST,candidate))){nearest=candidate;break;}
   }
   if(nearest){status=404;asset=nearest;}
   else asset="index.html";
  }
  // OSS attachHeaders() strips ALL user cache-control on a 404 and sets no-store.
  const cacheControl=status===404?"no-store":userCacheControl(requestPath);
  return {status,asset,body:fs.readFileSync(path.join(DIST,asset)),cacheControl};
 }
 const missing="/assets/build/does-not-exist-123.js";
 assert.ok(!fs.existsSync(path.join(DIST,missing.slice(1))),"missing-chunk fixture must not exist in dist");
 assert.match(userCacheControl(missing),/immutable/,"missing build URLs do match the broad immutable rule before 404 stripping");
 const fail=pagesLookup(missing);
 assert.equal(fail.status,404);
 assert.equal(fail.asset,notFoundPath);
 assert.equal(fail.body.toString(),notFound);
 assert.notEqual(fail.body.toString(),index);
 assert.equal(fail.cacheControl,"no-store","404 must strip immutable, even though its URL matches the wildcard");

 const hashed=index.match(/src="\/(assets\/build\/[^"/]+-[^"/]+\.js)"/);
 assert.ok(hashed,"must find a real fingerprinted entry script");
 const real=pagesLookup("/"+hashed[1]);
 assert.equal(real.status,200);
 assert.equal(real.asset,hashed[1]);
 assert.ok(real.body.equals(fs.readFileSync(path.join(DIST,hashed[1]))));
 assert.equal(real.cacheControl,"public, max-age=31536000, immutable");

 // Known deep links use generated .html shells or explicit noindex proxies.
 // Neither may become a root or nested 404.
 assert.ok(!fs.existsSync(path.join(DIST,"story/read/x.html")),"story/read/x must exercise the explicit dynamic proxy");
 assert.ok(proxyFor("/story/read/x"),"dynamic story route requires a real published proxy");
 for(const route of ["/teacher/roles","/story/read/x","/usage/phonemes","/en/usage/phonemes"]){
  const deep=pagesLookup(route);
  assert.equal(deep.status,200,route);
  assert.notEqual(deep.asset,notFoundPath,route);
  assert.notEqual(deep.body.toString(),notFound,route);
  const htmlAlias=route.slice(1)+".html";
  const expectedAsset=fs.existsSync(path.join(DIST,htmlAlias))?htmlAlias:"_app-noindex.html";
  assert.equal(deep.asset,expectedAsset,route);
  if(route.endsWith("/usage/phonemes")){assert.match(deep.body.toString(),/name="robots" content="noindex,follow"/);assert.equal(deep.cacheControl,"no-store");}
  assert.ok(deep.body.equals(fs.readFileSync(path.join(DIST,expectedAsset))),route);
 }
 const missingPhoto="/assets/does-not-exist-character-123.webp";
 assert.ok(!fs.existsSync(path.join(DIST,missingPhoto.slice(1))));
 const photo=pagesLookup(missingPhoto);
 assert.equal(photo.status,404,"missing unversioned photos must not return HTML with 200");
 assert.equal(photo.asset,"404.html");
 assert.equal(photo.cacheControl,"no-store");
 for(const unknown of ["/nonexistent-test-404","/manifest.json","/en/nonexistent-test-404","/guides/not-a-real-guide"]){
  const missing=pagesLookup(unknown);
  assert.equal(missing.status,404,unknown);
  assert.equal(missing.asset,"404.html",unknown);
  assert.equal(missing.cacheControl,"no-store",unknown);
  assert.doesNotMatch(missing.body.toString(),/rel="canonical"/,unknown);
 }

 // Direct requests to the 404 HTML are NOT 404-status responses: Pages can
 // redirect /404.html to /404 and serve its HTML as a normal 200 asset.
 for(const url of ["/assets/build/404.html","/assets/build/404"]){
  assert.equal(userCacheControl(url),"no-store",url+" must detach immutable before setting no-store");
 }
 const direct=pagesLookup("/assets/build/404");
 assert.equal(direct.status,200);
 assert.equal(direct.asset,notFoundPath);
 assert.equal(direct.cacheControl,"no-store");
});

check("twelve static SEO entry points boot the same functional React bundle",()=>{
 const root=read("index.html");
 const script=root.match(/<script[^>]*src="(\/assets\/[^"]+\.js)"/);
  const cssFiles=fs.readdirSync(path.join(DIST,"assets","build")).filter(file=>/^index-[^/]+\.css$/.test(file));
 assert.equal(cssFiles.length,1,"expected exactly one initial-entry Vite CSS bundle (lazy routes may emit separate CSS)");
 const compiledCss=read("assets/build/"+cssFiles[0]);
 const coreCssTag='<link rel="stylesheet" href="/assets/build/'+cssFiles[0]+'">';
 const manifest=JSON.parse(read(".vite/manifest.json"));
 // Every CSS file reachable through the initial Vite entry's static imports
 // must be present on every SSG page, including common-component stylesheets
 // split into a separate Arrow-*.css (or any future shared CSS chunk).
 const entryKey=Object.keys(manifest).find(key=>manifest[key].isEntry&&manifest[key].file===script[1].slice(1));
 assert.ok(entryKey,"missing Vite index entry in manifest");
 const entryCssAssets=new Set(),entryVisited=new Set();
 function collectEntryCss(key){
  if(entryVisited.has(key))return;
  entryVisited.add(key);
  const chunk=manifest[key];
  assert.ok(chunk,"missing Vite static import "+key);
  for(const dependency of chunk.imports||[])collectEntryCss(dependency);
  for(const asset of chunk.css||[])entryCssAssets.add(asset);
 }
 collectEntryCss(entryKey);
 assert.ok(entryCssAssets.has("assets/build/"+cssFiles[0]),"manifest must contain the functional app CSS");
 const functionalCss=[...entryCssAssets].filter(asset=>{
  const css=read(asset);
  return css.includes(".app-header")&&css.includes(".global-nav");
 });
 assert.deepEqual(functionalCss,["assets/build/"+cssFiles[0]],"keep exactly one verified functional stylesheet");
 // The actual launcher and its practice-guide CSS are route-local.
 function expectedRouteCss(name){
  const visited=new Set(),assets=new Set();
  function visit(key){
   if(visited.has(key))return;
   visited.add(key);
   const entry=manifest[key];
   assert.ok(entry,"missing Vite manifest entry "+key);
   for(const dependency of entry.imports||[])visit(dependency);
   for(const css of entry.css||[])if(css!=="assets/build/"+cssFiles[0])assets.add(css);
  }
  visit(name);
  return assets;
 }
 const pageStyles={
  "":expectedRouteCss("src/pages/VoicePortalPage.tsx"),
  games:expectedRouteCss("src/games/CrewPlayHubPage.tsx"),
  research:expectedRouteCss("src/briefing/BriefingPage.tsx")
 };
 assert.ok([...pageStyles[""]].some(asset=>read(asset).includes(".voice-portal")),"homepage must preload the portal CSS");
 assert.ok(pageStyles.games.size>=1,"games page must include route CSS");
 assert.ok(pageStyles.research.size>=1,"research must include route CSS");
 const researchCss=[...pageStyles.research].filter(asset=>read(asset).includes(".briefing-reader"));
 assert.ok(researchCss.length>0,"missing lazy briefing stylesheet");
 for(const asset of researchCss){
  assert.ok(!entryCssAssets.has(asset),"briefing CSS must not be an entry dependency");
  assert.ok(!pageStyles[""].has(asset),"homepage must not load briefing CSS");
  for(const locale of ["","en/"])assert.ok(read(locale+"research/index.html").includes('href="/'+asset+'"'),"research hub must preload "+asset);
 }
 const detailCss=expectedRouteCss("src/briefing/BriefingDetailPage.tsx");
 assert.ok([...detailCss].some(asset=>read(asset).includes(".briefing-detail")),"article CSS must be reachable");

 assert.ok(script,"missing app JS");assert.ok(root.includes(coreCssTag),"missing hashed, cacheable app CSS link");
 assert.ok(compiledCss.length>10000&&compiledCss.includes(".global-nav"));
 assert.ok(!root.includes("data-crew-react-css"),"do not duplicate all app CSS into route HTML");
 for(const locale of ["zh","en"])for(const slug of pages){
  const pathname=(locale==="en"?"en/":"")+(slug?slug+"/":"")+"index.html";
  const html=read(pathname);
  const canonical="https://koolo.app/"+(locale==="en"?"en/":"")+(slug?slug+"/":"");
  assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),pathname);
  assert.ok(html.includes('<html lang="'+(locale==="en"?"en":"zh-Hant")+'">'),pathname);
  assert.ok(html.includes('data-crew-ssg-path="'),"must contain route-specific SSG marker");
  assert.ok(html.includes(slug?'<header class="app-header">':'<header class="vp-header">'),"HTML must contain actual React app shell: "+pathname);
  assert.ok(html.includes('class="global-nav"'),"SSG must include actual React navigation: "+pathname);
  assert.ok(!/<section\b[^>]*class="[^"]*crew-build-section/.test(html),"Build version must not appear on non-settings routes: "+pathname);
  assert.ok(html.includes("<h1"),"SSG must contain real product heading: "+pathname);
  assert.ok(!html.includes('class="seo-fallback"'),"old marketing fallback is not SSG: "+pathname);
  assert.ok(!html.includes("crew-bootstrap-shell"),"no duplicate bootstrap page: "+pathname);
  assert.ok(!html.includes('class="site-header"'),"must not ship marketing HTML: "+pathname);
  assert.ok(html.includes('class="voice-portal"')||html.includes('class="hero"')||html.includes('class="hero ')||html.includes('class="briefing')||html.includes('class="crew-play-hero"'),"product screen missing: "+pathname);
  assert.ok(html.includes('html.crew-dynamic-route #root{visibility:hidden!important}'),"deep-route fallback must hide wrong SSG");
  assert.ok(!html.includes('/@fs/'),"Vite dev-only image URL leaked into deployment");
  assert.ok(html.includes(script[1]),pathname);
  // Guard browser HTML parsing, not just the presence of a Vite URL.
  // <script src="/assets/..."> needs a closing </script>. A literal
  // backslash+n outside a tag can terminate <head> and become visible text.
  const headStart=html.indexOf("<head>");
  const headEnd=html.indexOf("</head>");
  const bodyStart=html.indexOf("<body");
  assert.ok(headStart>=0&&headEnd>headStart&&bodyStart>headEnd,"valid head/body order: "+pathname);
  const head=html.slice(headStart,headEnd);
  const moduleOpen=html.match(/<script[^>]*src="\/assets\/[^"]+\.js"[^>]*>/)?.[0];
  assert.ok(moduleOpen,"missing Vite module opening tag: "+pathname);
  assert.ok(head.includes(moduleOpen+"</script>"),"Vite script must be explicitly closed inside <head>: "+pathname);
  assert.ok(head.indexOf(coreCssTag)>=0&&head.indexOf(coreCssTag)<head.indexOf(moduleOpen),"hashed app CSS must precede JS: "+pathname);
  const literalEscape=String.fromCharCode(92)+"n";
  assert.ok(!head.includes("</style>"+literalEscape),"escaped \\n leaked after CSS: "+pathname);
  assert.ok(!head.includes("</script>"+literalEscape),"escaped \\n leaked after script: "+pathname);
  assert.ok(head.includes("html.crew-dynamic-route #root"),"early deep-route guard must remain in head: "+pathname);
  const inlineGuard=head.split("<script>")[1]?.split("</script>")[0];
  assert.ok(inlineGuard,"missing inline route guard: "+pathname);
  assert.doesNotThrow(()=>new vm.Script(inlineGuard),"route guard must be valid browser JavaScript: "+pathname);

  assert.ok(!head.includes("data-crew-react-css"),"avoid route-duplicated styles: "+pathname);
  assert.ok(head.includes(coreCssTag),"SSR shell must load fingerprinted CSS: "+pathname);
  for(const asset of entryCssAssets){
   const tag='<link rel="stylesheet" href="/'+asset+'">';
   assert.equal(head.split(tag).length-1,1,"missing or duplicate entry CSS "+asset+": "+pathname);
   assert.ok(head.indexOf(tag)<head.indexOf(moduleOpen),"late shared CSS "+asset+": "+pathname);
   assert.ok(read(asset).length>0,"empty entry CSS "+asset);
  }
  // SSG page-specific stylesheets also load from hashed, cacheable URLs
  // before JavaScript hydration, instead of repeating CSS in each document.
  for(const asset of pageStyles[slug]||[]){
   const cssTag='<link rel="stylesheet" href="/'+asset+'">';
   assert.ok(head.includes(cssTag),"missing initial route CSS "+asset+": "+pathname);
   assert.ok(head.indexOf(cssTag)<head.indexOf(moduleOpen),"late route CSS: "+pathname);
   assert.ok(read(asset).length>0,"route CSS file is missing/empty: "+asset);
  }

  assert.match(html,/<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i,pathname);
  assert.ok(html.includes('hreflang="en"'),pathname);
  assert.ok(html.includes('hreflang="zh-Hant"'),pathname);
  assert.ok(!html.includes('data-crew-seo-fallback'),"no redundant SEO stylesheet: "+pathname);
  assert.ok(!html.includes('href="/crew-app/#/'),"Public links must stay on clean product routes: "+pathname);
  assert.ok(!html.includes('location.replace("crew-app/#/') ,pathname);
 }
 assert.ok(fs.existsSync(path.join(DIST,script[1].slice(1))));
 assert.ok(fs.existsSync(path.join(DIST,"assets","build",cssFiles[0])));
});
check("search-intent guides serve real localized SSG HTML and enter the sitemap",()=>{
 const slugs=["ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","english-phrasal-verbs","employee-english-training"];
 const domain="https://koolo.app",sitemap=read("sitemap.xml");
 for(const slug of slugs){
  for(const locale of ["zh","en"]){
   const prefix=locale==="en"?"en/":"",relative=prefix+"guides/"+slug+"/index.html";
   const html=read(relative),path="/"+prefix+"guides/"+slug;
   const canonical=domain+path+"/";
   assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),"canonical: "+relative);
   assert.ok(html.includes('<meta name="robots" content="index,follow">'),"robots: "+relative);
   assert.ok(html.includes('data-crew-ssg-path="'+path+'"'),"hydration: "+relative);
   assert.ok(html.includes('<article class="crew-guide">'),"real article HTML: "+relative);
   assert.ok(html.includes('crew-guide-section'),"substantial guide content: "+relative);
   assert.ok(html.includes('class="global-nav"'),"same Crew shell: "+relative);
   assert.match(html,/<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i,"heading: "+relative);
   assert.ok(html.includes('href="'+domain+"/guides/"+slug+'/"'),"Chinese hreflang: "+relative);
   assert.ok(html.includes('href="'+domain+"/en/guides/"+slug+'/"'),"English hreflang: "+relative);
   assert.ok(!html.includes('/@fs/'),"Vite file system leak: "+relative);
   assert.ok(!html.includes('href="/crew-app/#/'),"legacy route leak: "+relative);
   assert.ok(sitemap.includes("<loc>"+canonical+"</loc>"),"guide omitted from sitemap: "+relative);
   const json=html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
   assert.ok(json,"structured data missing: "+relative);
   const graph=JSON.parse(json)["@graph"];
   assert.ok(graph.some(x=>x["@type"]==="BreadcrumbList"));
   assert.ok(graph.some(x=>x["@type"]==="WebPage"&&x.url===canonical));
  }
 }
});
check("employee English guide leads to existing localized business and teamwork lessons",()=>{
 for(const prefix of ["","en/"]){
  const html=read(prefix+"guides/employee-english-training/index.html");
  for(const route of ["teacher/course/business","teacher/course/teamwork"]){
   assert.ok(html.includes('href="/'+prefix+route+'"'),"missing localized course CTA: "+prefix+route);
  }
 }
});
check("zh workplace guide ships comparison, four weeks, matching FAQ and contextual links in static HTML",async()=>{
 const {decodeHtmlText}=await import("../scripts/research-seo.mjs");
 const rel="guides/employee-english-training/",href="/"+rel;
 const html=read(rel+"index.html"),english=read("en/"+rel+"index.html");
 const head=html.split("</head>")[0],body=html.split("</head>")[1];
 const title="員工英文課程與培訓怎麼選？企業內訓 vs AI 口說練習｜Koolo";
 const desc="規劃員工英文課程與內訓前先看這篇：比較傳統企業外派英文班、線上家教與 AI 口說練習的費用與彈性，附 4 週職場英文導入藍圖，協助員工免費開始每日 10 分鐘口說練習。";
 assert.equal(decodeHtmlText(head.match(/<title>(.*?)<\/title>/s)[1]),title);
 for(const [name,value] of [["description",desc],["og:description",desc],["twitter:description",desc],["og:title",title],["twitter:title",title]]){
  const meta=[...head.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)">/g)].filter(m=>m[1]===name);
  assert.equal(meta.length,1,name);
  assert.equal(decodeHtmlText(meta[0][2]),value,name);
 }
 assert.equal(decodeHtmlText(body.match(/<h1[^>]*>(.*?)<\/h1>/s)[1]),"員工英文課程與培訓怎麼規劃？傳統內訓與 AI 口說練習全比較");
 assert.match(body,/<table class="crew-guide-comparison">/);
 assert.equal((body.match(/scope="col"/g)||[]).length,5);
 assert.equal((body.match(/scope="row"/g)||[]).length,3);
 assert.equal((body.match(/class="crew-guide-week"/g)||[]).length,4);
 const faqGraph=JSON.parse(head.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
 const faq=faqGraph.find(item=>item["@type"]==="FAQPage");
 const faqBody=body.split('class="crew-guide-faq"')[1].split('class="crew-guide-end"')[0];
 const visible=[...faqBody.matchAll(/<summary>(.*?)<\/summary><p>(.*?)<\/p>/gs)].map(([,q,a])=>[decodeHtmlText(q),decodeHtmlText(a)]);
 assert.equal(visible.length,4);
 assert.deepEqual(faq.mainEntity.map(x=>[x.name,x.acceptedAnswer.text]),visible);
 const end=body.split('class="crew-guide-end"')[1].split("</section>")[0];
 assert.doesNotMatch(html,/今日運勢|href="\/fortune\?daily=1"/);
 assert.match(end,/href="\/teacher\/course\/business"[^>]*>開始免費練習商務英文口說/);
 assert.match(end,/href="\/teacher\/course\/teamwork"[^>]*>練習團隊協作情境/);
 assert.doesNotMatch(english,/FAQPage|crew-guide-comparison|crew-guide-week/);
 assert.match(english,/Start the business English course/);
 for(const page of ["guides/ai-english-speaking/index.html","features/index.html"]){
  const html=read(page);
  assert.ok(html.includes('<a href="'+href+'"'),page);
  assert.match(html,/員工英文課程與培訓規劃指南<\/a>/);
  assert.doesNotMatch(read("en/"+page),/員工英文課程與培訓規劃指南/);
 }
});
check("travel guide publishes free dialogue quiz in both indexed locales",()=>{
 for(const prefix of ["","en/"]){
  const html=read(prefix+"guides/travel-english-dialogues/index.html");
  assert.ok(html.includes('id="travel-english-quiz"'),prefix);
  assert.ok(html.includes("May I see your passport, please?"),prefix);
  assert.ok(html.includes('<progress'),prefix);
 }
});
check("pronunciation guides ship the free ed ending quiz in both published locales",()=>{
 for(const prefix of ["","en/"]){
  const html=read(prefix+"guides/english-pronunciation/index.html");
  assert.ok(html.includes('id="ed-ending-quiz"'),"quiz missing: "+prefix);
  assert.ok(html.includes('id="ed-quiz-heading"'),"accessible heading missing: "+prefix);
  assert.ok(html.includes("washed"),"initial question missing: "+prefix);
  for(const choice of ["/t/","/d/","/ɪd/"])assert.ok(html.includes(choice),choice);
  assert.ok(html.includes('<progress'),"progress missing: "+prefix);
 }
 for(const prefix of ["","en/"])assert.ok(!read(prefix+"guides/ai-english-speaking/index.html").includes('id="ed-ending-quiz"'),"quiz must stay scoped");
});
check("English Gemini key guide preserves its heading and direct account CTA in rendered HTML",async()=>{
 const {decodeHtmlText}=await import("../scripts/research-seo.mjs");
 const html=read("en/guides/gemini-key-for-ai-practice/index.html");
 const heading=html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i);
 assert.ok(heading);
 assert.equal(decodeHtmlText(heading[1]),"How to get a free Gemini API key");
 assert.ok(html.includes('href="/en/account#settings-gemini"'),"localized direct Gemini setup link missing");
 assert.ok(read("guides/gemini-key-for-ai-practice/index.html").includes('href="/account#settings-gemini"'),"Chinese direct Gemini setup link missing");
});
check("Crew Play SSG has real game cards with correct bilingual canonical and JSON-LD",()=>{
 const origin="https://koolo.app",sitemap=read("sitemap.xml");
 for(const prefix of ["","en/"]){
  const url=origin+"/"+prefix+"games/",html=read(prefix+"games/index.html");
  assert.ok(sitemap.includes("<loc>"+url+"</loc>"),"games sitemap entry missing: "+url);
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),"wrong canonical: "+url);
  assert.ok(html.includes('data-crew-ssg-path="/'+prefix+'games"'),"wrong hydration route: "+url);
  assert.ok(html.includes('class="crew-play-catalog"'),"missing actual SSG game directory: "+url);
  const schema=html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
  assert.ok(schema,"missing JSON-LD: "+url);
  const list=JSON.parse(schema)["@graph"].find(x=>x["@type"]==="ItemList");
  // The hub's existing curated JSON-LD list is a subset of the actual catalog.
  const indexedGames=["friend-gomoku","connect4","reversi","1a2b"];
  const playableGames=[...indexedGames,"nonsense","crazy-court"];
  assert.ok(Array.isArray(list?.itemListElement),"missing ItemList: "+url);
  assert.deepEqual(list.itemListElement.map(item=>item.url),indexedGames.map(id=>url+id+"/"),"wrong games in indexed directory: "+url);
  assert.deepEqual(list.itemListElement.map(item=>item.position),indexedGames.map((_,i)=>i+1),"invalid game list positions: "+url);
  const cards=[...html.matchAll(/<a\b[^>]*class="[^"]*\bcrew-play-game-card\b[^"]*"[^>]*>/g)];
  const cardGames=cards.map(([tag])=>{
   const href=tag.match(/\bhref="([^"]+)"/)?.[1];
   assert.ok(href,"game card missing href: "+url);
   const route=new URL(href,origin).pathname;
   const game=route.match(/^\/(?:en\/)?games\/([^/]+)\/?$/)?.[1];
   assert.ok(game,"invalid game card route: "+href);
   return game;
  });
  assert.deepEqual(cardGames.sort(),playableGames.sort(),"wrong rendered game catalog: "+url);
  for(const id of ["twenty-questions","mystery","number-bomb","memory","taboo"]){
   assert.ok(!sitemap.includes("<loc>"+url+id+"/</loc>"),"retired game indexed: "+url+id);
   assert.doesNotMatch(html,new RegExp('href="/(?:en/)?games/'+id+'/?\"'),"retired game linked: "+url+id);
  }
  assert.ok(html.includes('<link rel="alternate" hreflang="zh-Hant" href="'+origin+'/games/">'),"wrong Chinese alternate: "+url);
  assert.ok(html.includes('<link rel="alternate" hreflang="en" href="'+origin+'/en/games/">'),"wrong English alternate: "+url);
  assert.ok(html.includes('meta name="robots" content="index,follow"'),"games hub should be indexable: "+url);
 }
});


check("indexed game URLs each ship route-specific hydrated SSG HTML, metadata and accessible links",()=>{
 const games=["friend-gomoku","connect4","reversi","1a2b","crazy-court","nonsense"];
 const sitemap=read("sitemap.xml");
 for(const locale of ["","en/"])for(const game of games){
  const path=locale+"games/"+game+"/";
  const canonical="https://koolo.app/"+path;
  const html=read(path+"index.html");
  assert.ok(sitemap.includes("<loc>"+canonical+"</loc>"),"missing indexed URL "+path);
  assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),"bad canonical "+path);
  assert.ok(html.includes('<meta name="robots" content="index,follow">'),"not indexable "+path);
  assert.ok(html.includes('data-crew-ssg-path="/'+path.slice(0,-1)+'"'),"hydration route missing "+path);
  assert.ok(html.includes('<h1'),"missing semantic game heading "+path);
  assert.ok(html.includes('class="app-header"'),"missing actual game shell "+path);
  assert.ok(html.includes('hreflang="en"')&&html.includes('hreflang="zh-Hant"'),"game language alternates "+path);
  assert.ok(!html.includes("/@fs/"),"Vite dev-only path "+path);
  const match=html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
  assert.ok(match,"missing JSON-LD "+path);
  const graph=JSON.parse(match[1])["@graph"];
  assert.ok(graph.some(item=>item["@type"]==="BreadcrumbList"),"breadcrumbs "+path);
  assert.ok(graph.some(item=>item["@type"]==="SoftwareApplication"&&item.applicationCategory==="GameApplication"),"game schema "+path);
 }
});
check("English research detail deep links redirect to zh articles rather than the indexable homepage fallback",()=>{
 const lines=read("_redirects").trim().split(/\r?\n/);
 assert.ok(lines.includes("/en/research/:date/:article/ /research/:date/:article/ 301"));
 assert.ok(lines.includes("/en/research/:date/:article /research/:date/:article/ 301"));
 assert.ok(!lines.some(line=>/^\/en\/research\/\s/.test(line)),"English research hub must not be redirected");
 assert.ok(fs.existsSync(path.join(DIST,"en","research","index.html")),"English research hub must remain published");
 assert.ok(fs.existsSync(path.join(DIST,"research","index.html")),"Chinese research hub must remain published");
});

check("circle board keeps its dedicated title and noindex shell",()=>{
 const circle=read("circle/index.html");
 assert.ok(circle.includes("<title>媽媽友小圈圈｜交流板</title>"));
 assert.ok(circle.includes('name="robots" content="noindex,follow"'));
});

check("deep interactive routes keep their URLs and noindex SPA shell, including query strings",async()=>{
 const {v2BundleReady,privateShareHead}=await import("../scripts/seo-image-v2.mjs");
 const v2=v2BundleReady(DIST);
 const shell=read("_app-noindex.html");
 const redirects=read("_redirects");
 assert.ok(shell.includes("<title>Koolo · Interactive App</title>"));
 assert.ok(shell.includes('name="robots" content="noindex,follow"'));
 assert.ok(!shell.includes('rel="canonical"'));
 assert.ok(shell.includes('src="/assets/')&&shell.includes('id="root"'),"private shell must boot the React app");

 // Physical files are served by Pages at their clean, extensionless paths.
 // /teacher/roles?mode=friends must never become /_app-noindex?mode=friends.
 for(const route of ["/me","/notes","/magic","/settings","/teacher/live","/teacher/roles","/learn/plan","/me/voice-credits","/fortune/purchases"]){
  for(const prefix of ["","/en"]){
   const publicPath=prefix+route;
   const file=publicPath.slice(1)+".html";
   // PWA tags are appended in a final pass, after per-route share metadata.
   // Ignore only their ordering while retaining exact checks for the shell and OG tags.
   const pwaTags=[
    '<link rel="manifest" href="/site.webmanifest">',
    '<link rel="apple-touch-icon" sizes="180x180" href="/icons/koolo-v5-180.png">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="Koolo">'
   ];
   const actual=read(file);
   for(const tag of pwaTags)assert.ok(actual.includes(tag),"missing PWA tag at "+publicPath+": "+tag);
   const withoutPwaTags=html=>pwaTags.reduce((value,tag)=>value.replace(tag+"\n",""),html);
   assert.equal(withoutPwaTags(actual),withoutPwaTags(v2?privateShareHead(shell,publicPath):shell),"missing private SPA shell at "+publicPath);
   assert.ok(!redirects.split("\n").some(line=>line.startsWith(publicPath+" ")),"private route unexpectedly redirected: "+publicPath);
  }
 }
 for(const route of ["/story/read/*","/en/story/read/*","/briefing/*","/fortune/purchases/*","/en/fortune/purchases/*"]){
  assert.ok(redirects.includes(route+" /_app-noindex 200"),"missing clean-path dynamic route proxy "+route);
 }
 assert.doesNotMatch(redirects,/\.html 200(?:\n|$)/,"HTML rewrite targets trigger Cloudflare's clean URL redirect");
 for(const route of ["/games/friend-gomoku","/games/connect4","/games/1a2b","/games/nonsense","/research/*"]){
  assert.ok(!redirects.split("\n").some(line=>line.startsWith(route+" ")),"indexable page incorrectly rewritten "+route);
 }
});
 
check("every SPA route has a built direct-entry contract in both published locales",async()=>{
 // Discover JSX declarations rather than depending on App.tsx's location.
 const routes=new Set();
 function scan(directory){
  for(const entry of fs.readdirSync(directory,{withFileTypes:true})){
   const file=path.join(directory,entry.name);
   if(entry.isDirectory()){scan(file);continue;}
   if(!/\.[jt]sx$/.test(file))continue;
   const source=fs.readFileSync(file,"utf8");
   const parents=[];
   const tokens=/<\/Route\s*>|<Route\b([\s\S]*?)\}\s*(\/?)>/g;
   let openings=0;
   for(const token of source.matchAll(tokens)){
    if(token[0].startsWith("</")){assert.ok(parents.length,"unmatched Route close: "+file);parents.pop();continue;}
    openings++;
    const attrs=token[1],literal=attrs.match(/^\s*path\s*=\s*(["'])(.*?)\1/);
    const parent=parents.at(-1)||"";
    assert.ok(literal||/^\s*index\b/.test(attrs),"unsupported Route declaration: "+file+" "+attrs.slice(0,100));
    const value=literal?.[2]||"";
    assert.ok(value.startsWith("/")||value==="*"||parent,"relative Route without parent: "+file+" "+value);
    const route=value.startsWith("/")||value==="*"?value:(parent.replace(/\/$/,"")+(value?"/"+value:""));
    routes.add(route);
    if(!token[2])parents.push(route);
   }
   assert.equal(openings,(source.match(/<Route\b/g)||[]).length,"unparsed Route declaration: "+file);
   assert.equal(parents.length,0,"unclosed Route declaration: "+file);
  }
 }
 scan(path.join(ROOT,"web-spa/src"));
 assert.ok(routes.has("/")&&routes.has("*"),"SPA route discovery must find root and fallback");
 const excluded=new Set(["/zh-TW/*","*"]);
 const rules=read("_redirects").split(/\r?\n/).map(line=>line.trim().split(/\s+/));
 // Match a declaration's entire path space, not a single sample ID.
 // Only existing clean shell proxies or permanent redirects count.
 const coveredByRule=route=>rules.some(([pattern,target,status])=>{
  if(status!=="301"&&!(status==="200"&&target==="/_app-noindex"))return false;
  const from=pattern.replace(/\/$/,"").split("/"),to=route.replace(/\/$/,"").split("/");
  return from.every((part,i)=>part==="*"?i===from.length-1&&i<to.length:part.startsWith(":")?Boolean(to[i]):part===to[i])&&
   (from.at(-1)==="*"||from.length===to.length);
 });
 const exists=file=>fs.existsSync(path.join(DIST,file));
 const covered=route=>exists(route.slice(1).replace(/\/$/,"")+"/index.html")||
  exists(route.slice(1)+".html")||coveredByRule(route);
 // Load the same finite catalogs used by the publisher, without duplicating
 // slug lists. Scenario details are finite private shells, not public SSG.
 const {GAME_SEO_SLUGS}=await import("../scripts/game-seo.mjs");
 const {COURSE_SEO}=await import("../scripts/course-seo.mjs");
 const {readPublishedResearch,articlePath}=await import("../scripts/research-seo.mjs");
 const {createServer}=await import("vite");
 const vite=await createServer({configFile:path.join(ROOT,"vite.web.config.ts"),server:{middlewareMode:true},appType:"custom",logLevel:"warn"});
 try{
  const {guideSlugs}=await vite.ssrLoadModule("/src/guides/catalog.ts");
  const {confusingWordsSeoPages}=await vite.ssrLoadModule("/src/teacher/confusingWordsSeo.ts");
  const {ENGLISH_SCENARIOS}=await vite.ssrLoadModule("/src/teacher/englishScenarios.ts");
  const {days}=readPublishedResearch(ROOT);
  const {lessons}=await vite.ssrLoadModule("/src/teacher/lessonLandings.ts");
  for(const {path:route,title,image} of lessons){
   const html=read(route.slice(1)+"/index.html");
   assert.ok(html.includes("<title>"+title+"</title>"));
   assert.ok(html.includes('property="og:image" content="https://koolo.app'+image+'"'));
   assert.ok(html.includes('data-crew-ssg-path="'+route+'"'));
   assert.equal((html.match(/class="landing-choice"/g)||[]).length,3);
   for(const suffix of ["","/"])assert.ok(rules.some(([from,to,status])=>from==="/en"+route+suffix&&to===route+"/"&&status==="301"));
  }
  const families=new Map([
   ["/learn/:slug",lessons.map(lesson=>lesson.path)],
   ["/games/:gameId",GAME_SEO_SLUGS.map(slug=>"/games/"+slug)],
   ["/teacher/course/:slug",[...COURSE_SEO.map(course=>"/teacher/course/"+course.slug),"/teacher/course/picture-english"]],
   ["/guides/:slug",guideSlugs.map(slug=>"/guides/"+slug)],
   ["/teacher/confusing-words/:slug",confusingWordsSeoPages().filter(page=>page.locale==="zh-TW"&&page.slug).map(page=>page.path)],
   ["/research/:date/:id",[...days].flatMap(([date,day])=>day.items.map(item=>articlePath(date,item).replace(/\/$/,"")))],
   ["/teacher/scenarios/:slug",ENGLISH_SCENARIOS.map(item=>"/teacher/scenarios/"+item.slug)],
   ["/start/:scene",["restaurant","smalltalk","directions","photo"].map(scene=>"/start/"+scene)]
  ]);
  for(const route of routes){
   if(excluded.has(route))continue;
   if(route==="/circle"){assert.ok(exists("circle/index.html"),"missing dedicated circle shell");continue;}
   const family=families.get(route);
   if(family)assert.ok(family.length,"empty route catalog: "+route);
   for(const concrete of family||[route])for(const prefix of ["","/en"]){
    const url=prefix+(concrete==="/"?"/":concrete);
    assert.ok(covered(url),"uncovered SPA route: "+url+" ("+route+")");
   }
  }
 }finally{await vite.close();}
});

check("private direct-entry headers mirror zh rules and legacy redirects preserve locale",()=>{
 const blocks=new Map(read("_headers").split(/\r?\n\s*\r?\n/).map(block=>{
  const [pattern,...directives]=block.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith("#"));
  return [pattern,directives];
 }));
 for(const [route,robots,cache] of [["/fortune/purchases*","noindex, nofollow",true],["/me/voice-credits*","noindex, nofollow",true],["/usage*","noindex",true],["/feedback*","noindex",false],["/fortune/ecpay/test*","noindex, nofollow",true]]){
  const expected=["X-Robots-Tag: "+robots,...(cache?["Cache-Control: no-store"]:[])];
  for(const prefix of ["","/en"])assert.deepEqual(blocks.get(prefix+route),expected,prefix+route);
 }
 const redirects=read("_redirects").split(/\r?\n/);
 for(const [route,target] of [["/play","/games/"],["/fortune/ecpay/test","/fortune/"]])for(const prefix of ["","/en"])for(const suffix of ["","/"]){
  assert.ok(redirects.includes(prefix+route+suffix+" "+prefix+target+" 301"),"missing locale-preserving redirect: "+prefix+route+suffix);
 }
});

check("existing runtime scripts, shared services and daily research feed are available from the domain root",()=>{
 for(const file of ["crew.js","crew-live.js","crew-live-ui.js","features/shared/db.js",
  "features/story/shelf/store.js","features/fortune/shared/profile.js","briefings/index.json",
  "sitemap.xml","robots.txt","seo.css","social/og/og-teacher-v3.png","features/teacher/shorts/posts.json"]){
  assert.ok(fs.existsSync(path.join(DIST,file)),"missing required asset: "+file);
 }
 const index=JSON.parse(read("briefings/index.json"));
 assert.ok(Array.isArray(index.days));
});
check("React SSG hydration keeps one app and uses client-side routing for deep links",()=>{
 const main=fs.readFileSync(path.join(ROOT,"web-spa/src/main.tsx"),"utf8");
 assert.ok(main.includes("hydrateRoot(root,app)"));
 assert.ok(main.includes("createRoot(root).render(app)"),"deep links must still use SPA mode");
 assert.ok(main.includes("prerenderedPath===pathname"),"never hydrate a different route's HTML");
 const renderer=fs.readFileSync(path.join(ROOT,"scripts/ssg-renderer.mjs"),"utf8");
 assert.ok(renderer.includes('await vite.ssrLoadModule("/src/ssg-entry.tsx")'));
 const entry=fs.readFileSync(path.join(ROOT,"web-spa/src/ssg-entry.tsx"),"utf8");
 assert.ok(entry.includes("prerender(")&&entry.includes("<App/>"),"async SSG must fully prerender real React App including lazy routes");
 const r=read("teacher/index.html");
 assert.ok(r.includes('data-crew-ssg-path="/teacher"'));
 assert.ok(!r.includes('data-crew-seo-fallback'),"SSG must not load a separate SEO CSS");
 const en=read("en/teacher/index.html");
 assert.ok(en.includes('data-crew-ssg-path="/en/teacher"'));
 const headline=html=>html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i)?.[1];
 assert.ok(headline(r)&&headline(en),"SSR must include product h1");
 assert.notEqual(headline(r),headline(en),"localized headings must differ");
});

check("production SEO metadata, sitemap and preview noindex are consistent",async()=>{
 const robots=read("robots.txt"),sitemap=read("sitemap.xml"),headers=read("_headers");
 const domain="https://koolo.app";
 assert.ok(robots.includes("Sitemap: "+domain+"/sitemap.xml"),"robots must point to production sitemap");
 const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 const expected=[];
 for(const locale of ["zh","en"])for(const slug of pages){
  const prefix=locale==="en"?"/en":"";
  const route=(slug?"/"+slug:"")+"/";
  const canonical=domain+prefix+route;
  expected.push(canonical);
  const pathname=(locale==="en"?"en/":"")+(slug?slug+"/":"")+"index.html";
  const html=read(pathname);
  const zhHref=domain+route,enHref=domain+"/en"+route;
  assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),"canonical mismatch: "+pathname);
  assert.ok(html.includes('<link rel="alternate" hreflang="zh-Hant" href="'+zhHref+'">'),"Chinese alternate mismatch: "+pathname);
  assert.ok(html.includes('<link rel="alternate" hreflang="en" href="'+enHref+'">'),"English alternate mismatch: "+pathname);
  assert.ok(html.includes('<meta name="robots" content="index,follow">'),"public page must remain indexable: "+pathname);
  assert.ok(sitemap.includes("<loc>"+canonical+"</loc>"),"sitemap missing: "+canonical);
 }
 const {readPublishedResearch,articlePath,articleCanonical,indexableArticle,hasArticleHeading,articleHeadingText}=await import("../scripts/research-seo.mjs");
 const {days}=readPublishedResearch(ROOT);
 let total=0,indexed=0;
 for(const [date,day] of days)for(const item of day.items){
  total++;
  const route=articlePath(date,item);
  const html=read(route.slice(1)+"index.html");
  const canonical=articleCanonical(date,item);
  assert.ok(html.includes('<div id="root" data-crew-ssg-path="'+route.slice(0,-1)+'">'),"missing article hydration marker: "+route);
  assert.ok(html.includes('<article class="briefing briefing-detail">'),"must render actual React article: "+route);
  assert.ok(hasArticleHeading(html,item.title),"article title missing in HTML: "+route+" (actual h1: "+JSON.stringify(articleHeadingText(html)?.slice(0,120)??null)+")");
  assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),"article canonical incorrect: "+route);
  assert.ok(html.includes('<meta property="og:url" content="'+canonical+'">'),"article og URL incorrect: "+route);
  assert.ok(html.includes('<script id="crew-research-seed" type="application/json">'),"missing hydration public seed: "+route);
  const rawSeed=html.split('<script id="crew-research-seed" type="application/json">')[1]?.split("</script>")[0];
  const seed=JSON.parse(rawSeed);
  assert.equal(seed.article.id,item.id,"wrong article seed: "+route);
  assert.equal(seed.day.date,date);
  assert.ok(!html.includes("seo-fallback"),"duplicate SEO landing: "+route);
  assert.ok(!html.includes("crew_teacher_spa_state"),"user state must not be embedded: "+route);
  const structured=html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
  assert.ok(structured,"missing Article structured data: "+route);
  const ld=JSON.parse(structured);
  assert.equal(ld["@type"],"BlogPosting");
  assert.equal(ld.mainEntityOfPage["@id"],canonical);
  assert.equal(ld.datePublished,day.generatedAt,"should distinguish published research edition from cited paper date");
  if(indexableArticle(item)){
   indexed++;expected.push(canonical);
   assert.ok(html.includes('<meta name="robots" content="index,follow">'),"substantial article must be indexable: "+route);
   assert.ok(sitemap.includes("<loc>"+canonical+"</loc>"),"curated article absent from sitemap: "+route);
  }else{
   assert.ok(html.includes('<meta name="robots" content="noindex,follow">'),"thin article should not be indexed: "+route);
   assert.ok(!sitemap.includes("<loc>"+canonical+"</loc>"),"thin article must not enter sitemap: "+route);
  }
 }
 assert.ok(total>0,"public research feed must produce article pages, even when no articles qualify for indexing");
 const discovery=JSON.parse(read("briefings/discovery.json"));
 assert.equal(Object.keys(discovery).length,total,"every public article must appear in discovery manifest");
 for(const [pagePath,entries] of Object.entries(discovery)){
  assert.ok(Array.isArray(entries)&&entries.length<=3,"maximum 3 recommendations");
  for(const entry of entries){
   assert.ok(fs.existsSync(path.join(DIST,entry.path.slice(1),"index.html")),"unpublished recommendation: "+entry.path);
   assert.notEqual(pagePath,entry.path,"article must not recommend itself");
   const expectedSeed=JSON.parse(read(pagePath.slice(1)+"index.html").split('<script id="crew-research-seed" type="application/json">')[1].split("</script>")[0]);
   assert.deepEqual(expectedSeed.related,entries,"hydration data and discovery manifest disagree: "+pagePath);
  }
 }

 // SEO guides are indexed only in published Chinese and English locales.
 for(const slug of ["ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","english-phrasal-verbs","employee-english-training"]){
  expected.push(domain+"/guides/"+slug+"/");
  expected.push(domain+"/en/guides/"+slug+"/");
 }
 for(const slug of ["games/friend-gomoku","games/connect4","games/reversi","games/1a2b","games/crazy-court","games/nonsense"]){
  expected.push(domain+"/"+slug+"/");expected.push(domain+"/en/"+slug+"/");
 }
 for(const slug of ["bazi","bazi/jia-wood","bazi/yi-wood","bazi/bing-fire","bazi/ding-fire","bazi/wu-earth","bazi/ji-earth","bazi/geng-metal","bazi/xin-metal","bazi/ren-water","bazi/gui-water","bazi/five-elements","bazi/ten-gods","bazi/luck-cycles"]){expected.push(domain+"/fortune/"+slug+"/",domain+"/en/fortune/"+slug+"/")}
 for(const slug of ["numerology",...Array.from({length:9},(_,i)=>"numerology/"+(i+1))]){expected.push(domain+"/fortune/"+slug+"/",domain+"/en/fortune/"+slug+"/")}
 for(const slug of ["free-english-speaking","ai-english-conversation","english-interview-practice","2027-bazi-luck","2027-personal-year","2027-goat-zodiac"]){expected.push(domain+"/guides/"+slug+"/",domain+"/en/guides/"+slug+"/")}
 for(const slug of ["travel","business","daily","teamwork","tickets","services","grammar","writing"]){expected.push(domain+"/teacher/course/"+slug+"/",domain+"/en/teacher/course/"+slug+"/")}
 for(const slug of ["","say-tell","speak-talk","borrow-lend","bring-take","look-see-watch","make-do","affect-effect","since-for","much-many","job-work","accept-except","advice-advise","lose-loose","quiet-quite","weather-whether","personal-personnel","principal-principle","dessert-desert","rise-raise","lie-lay","hear-listen","fun-funny","hope-wish","remember-remind","travel-trip","learn-teach","win-beat","wear-put-on","another-other","fewer-less"])for(const prefix of ["","en/"]){
  expected.push(domain+"/"+prefix+"teacher/confusing-words/"+(slug?slug+"/":""));
 }
 // Published editorial entries must be represented by actual HTML documents, not SPA fallbacks.
 const {readEditorial}=await import("../scripts/editorial-articles.mjs");
 const editorial=readEditorial(ROOT);
 for(const item of editorial)for(const locale of ["","en/"]){
  const route="/"+locale+"articles/"+item.slug+"/",canonical=domain+route;
  expected.push(canonical);
  const html=read(locale+"articles/"+item.slug+"/index.html");
  assert.ok(html.includes('<link rel="canonical" href="'+canonical+'">'),"editorial canonical: "+route);
  assert.ok(html.includes('data-editorial-ssg-path="'+route+'"'),"missing editorial HTML content: "+route);
  assert.ok(html.includes('<meta name="robots" content="index,follow">'),"editorial page indexability: "+route);
 }
 for(const locale of ["","en/"]){
  const route="/"+locale+"articles/";
  expected.push(domain+route);
  assert.ok(read(locale+"articles/index.html").includes('data-editorial-ssg-path="'+route+'"'),"editorial index missing: "+route);
 }
 const {readInternationalPages,canonicalUrl,PUBLIC_HUB_PAGES}=await import("../scripts/seo-publication.mjs");
 for(const entry of PUBLIC_HUB_PAGES){
  if(entry.indexable!==false)expected.push(canonicalUrl(entry.locale,entry.path));
  if(entry.path==="/features"){
   const prefix=entry.locale==="en"?"en/":"",html=read(prefix+"features/index.html");
   assert.ok(html.includes('class="koolo-ad-header"')&&html.includes('class="koolo-ad-end"'),"standalone marketing shell");
   assert.ok(!html.includes('class="global-nav"')&&!html.includes("crew-mobile-dock-inner"),"marketing page must not mount app navigation");
   assert.ok(html.includes('class="koolo-ad-multi-visual"'),"marketing must show multi-AI");
   const officialJames=fs.readFileSync(path.join(ROOT,"assets/teacher/teacher-james.webp"));
   for(const className of ["koolo-ad-teacher-photo","koolo-ad-duet-photo"]){
    const images=[...html.matchAll(/<img\b[^>]*>/g)].map(match=>match[0]).filter(tag=>tag.includes('class="'+className+'"'));
    assert.equal(images.length,1,"one official James portrait: "+className);
    const image=images[0],src=image.match(/\bsrc="(\/assets\/[A-Za-z0-9_./-]+\.webp)"/)?.[1];
    assert.ok(src&&!src.includes(".."),"published WebP portrait URL: "+className);
    assert.ok(fs.readFileSync(path.join(DIST,src.slice(1))).equals(officialJames),"official James portrait bytes: "+className);
    assert.match(image,/\bwidth="384"/);assert.match(image,/\bheight="384"/);
    assert.match(image,/\bloading="lazy"/);
   }
   assert.ok(html.includes('<strong class="koolo-ad-introvert">'+(entry.locale==="en"?"Immersive AI voice practice built for introverts":"專為 I 人打造的沉浸式 AI 語音體驗")+'</strong>'),"marketing introvert message rendered in base locale");
   assert.ok(!html.includes('href="/'+prefix+'explore/translate"')&&!html.includes('href="/'+prefix+'research"'),"removed promotions must stay off the landing page");
   assert.ok(html.includes('<link rel="canonical" href="'+canonicalUrl(entry.locale,entry.path)+'">'));
   for(const route of ["/teacher/live","/teacher/textbook","/teacher/course/grammar","/chat","/lab/ai-talk","/games?mode=voice"])assert.ok(html.includes('href="/'+prefix+route.slice(1)+'"'),"marketing CTA missing "+route);
   for(const route of ["/teacher/pronunciation","/fortune","/souls"])assert.ok(!html.includes('href="/'+prefix+route.slice(1)+'"'),"unrelated advertising CTA "+route);
   assert.ok(!html.includes('class="koolo-ad-wave"'),"no simulated waveform");
   assert.ok(html.indexOf('class="koolo-ad-end"')<html.indexOf('class="koolo-ad-band koolo-ad-discovery"'),"discovery follows final CTA");
   assert.match(html,/<meta property="og:title" content="[^"]+">/);
   assert.match(html,/<meta property="og:description" content="[^"]+">/);
   assert.match(html,/<meta property="og:image" content="https:\/\/koolo\.app\/social\/[^"]+">/);
  }
 }
 for(const entry of readInternationalPages(ROOT))if(entry.indexable!==false)expected.push(canonicalUrl(entry.locale,entry.path));
 const {createServer}=await import("vite");
 const lessonVite=await createServer({configFile:path.join(ROOT,"vite.web.config.ts"),server:{middlewareMode:true},appType:"custom",logLevel:"warn"});
 try{
  const {lessons}=await lessonVite.ssrLoadModule("/src/teacher/lessonLandings.ts");
  for(const lesson of lessons)expected.push(canonicalUrl("zh-TW",lesson.path));
 }finally{await lessonVite.close()}
 assert.equal(urls.length,expected.length,"sitemap should enumerate all public and playable game routes");
 assert.deepEqual([...urls].sort(),expected.sort(),"sitemap URLs do not match SSG routes");
 // Read actual host-scoped rules from the deployed artifact, not comments.
 const hostRules=headers.trim().split(/\r?\n\s*\r?\n/).map(block=>{
  const [pattern,...directives]=block.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith("#"));
  return {pattern,directives};
 }).filter(rule=>/^https?:\/\//.test(rule.pattern||""));
 const previewRules=hostRules.filter(rule=>/\.pages\.dev\//.test(rule.pattern));
 assert.deepEqual(previewRules.map(rule=>rule.pattern).sort(),[
  "https://:version.magic76-github-io.pages.dev/*",
  "https://magic76-github-io.pages.dev/*"
 ].sort(),"exactly the two Cloudflare Pages preview aliases");
 for(const rule of previewRules)assert.ok(rule.directives.includes("X-Robots-Tag: noindex"),"preview alias must be noindex: "+rule.pattern);
 const fortuneRules=hostRules.filter(rule=>rule.pattern==="https://fortune.koolo.app/*");
 assert.equal(fortuneRules.length,1,"staged Fortune host must have one all-path rule");
 assert.ok(fortuneRules[0].directives.includes("X-Robots-Tag: noindex"),"staged Fortune must remain noindex before canonical cutover");
 // Reject additional host patterns that could accidentally noindex production.
 assert.deepEqual(hostRules.map(rule=>rule.pattern).sort(),[
  ...previewRules.map(rule=>rule.pattern),"https://fortune.koolo.app/*"
 ].sort(),"no unexpected host-wide rules");
 assert.ok(urls.every(url=>url.startsWith(domain+"/")),"sitemap must remain on the production apex");
 assert.match(headers,/\/version\.json\s*\n\s*Cache-Control: no-store/,"live version feed must not be cached");
 assert.match(headers,/\/assets\/build\/\*\s*\n\s*Cache-Control: public, max-age=31536000, immutable/,"only hashed bundles may be cached immutably");
 assert.ok(!/\/assets\/\*\s*\n\s*Cache-Control:.*immutable/.test(headers),"unversioned images must not be immutable");
 assert.ok(!headers.includes("https://koolo.app/"),"production must remain indexable");
 assert.ok(!headers.includes("no-transform"),"Cloudflare automatic Web Analytics needs unmodified HTML");
});

check("public product SEO content is visible in the real React SSG screens",()=>{
 for(const slug of ["teacher","story","fortune"]){
  const html=read(slug+"/index.html"),en=read("en/"+slug+"/index.html");
  assert.ok(html.includes('class="section crew-product-about"'),"public explainer missing: "+slug);
  assert.ok(en.includes('class="section crew-product-about"'),"English explainer missing: "+slug);
  assert.ok(html.includes('<a')&&en.includes('<a'),"explainers must link to real product actions");
  assert.ok(!html.includes('class="seo-fallback"'),"avoid extra marketing page");
 }
});

check("old HashRouter links resolve to clean URLs with query strings",()=>{
 const html=read("crew-app/index.html");
 assert.ok(html.includes('name="robots" content="noindex,follow"'));
 assert.ok(html.includes("location.hash"));
 assert.ok(html.includes("location.replace("));
 assert.ok(html.includes("parsed.search"));
 assert.ok(!html.includes("crew_ui_locale_v1"));
});


check("Cloudflare build emits version metadata matching the currently shipped JavaScript",()=>{
 const metadata=JSON.parse(read("version.json"));
 assert.equal(metadata.schema,1);
 assert.ok(typeof metadata.buildId==="string"&&metadata.buildId.length>8,"missing build ID");
 assert.ok(typeof metadata.builtAt==="string"&&Number.isFinite(Date.parse(metadata.builtAt)),"missing build time");
 assert.ok(metadata.commit===null||/^[a-f0-9]{7,40}$/i.test(metadata.commit),"invalid SHA");
 assert.ok(["Production","Preview","Cloudflare Pages"].includes(metadata.environment));
 const jsFiles=fs.readdirSync(path.join(DIST,"assets","build")).filter(file=>file.endsWith(".js"));
 assert.ok(jsFiles.some(file=>read("assets/build/"+file).includes(metadata.buildId)),"version feed differs from running app build");
});


check("home SSG omits Gemini header status badges and false setup banners",()=>{
 for(const page of ["index.html","en/index.html"]){
  const body=read(page).split("</head>")[1]||"";
  assert.doesNotMatch(body,/crew-key-status-placeholder/,"obsolete Gemini header status placeholder in SSG body: "+page);
  assert.doesNotMatch(body,/class="[^"]*crew-home-setup(?:\s|")/,"false setup banner in SSG body: "+page);
  assert.doesNotMatch(body,/class="[^"]*status (?:connected|pending)"/,"personal connection state in public SSG: "+page);
 }
});

check("international locale routes only index explicitly reviewed pages; other paths remain noindex",async()=>{
 const {readInternationalPages,publicPath,canonicalUrl,htmlLanguage,internationalRedirectRules,alternatesFor,BASE_SEO_LOCALES}=await import("../scripts/seo-publication.mjs");
 const {hasPublicHomeShell}=await import("../scripts/ssg-home-shell.mjs");
 const locales=JSON.parse(fs.readFileSync(path.join(ROOT,"config/ui-locales.json"),"utf8")).locales;
 const approved=readInternationalPages(ROOT);
 assert.equal(htmlLanguage("zh-TW"),"zh-Hant");
 assert.equal(htmlLanguage("zh-CN"),"zh-Hans");
 assert.equal(publicPath("zh-TW","/"),"/");
 assert.equal(publicPath("zh-CN","/"),"/zh-CN/");
 const sitemap=read("sitemap.xml");
 const urls=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]));
 const rewrites=read("_redirects").split(/\r?\n/);
 const previewLocales=locales.filter(locale=>locale.stage!=="published");
 for(const rule of internationalRedirectRules(previewLocales,approved))assert.ok(rewrites.includes(rule),rule);
 for(const {code,stage} of previewLocales){
  const entries=approved.filter(entry=>entry.locale===code);
  const allowed=new Set(entries.map(entry=>canonicalUrl(code,entry.path)));
  const actual=[...urls].filter(url=>url.startsWith("https://koolo.app/"+code+"/"));
  assert.deepEqual(actual.sort(),[...allowed].sort(),code+" only approved routes in sitemap");
  if(!entries.some(entry=>entry.path==="/")){
   const preview=read(code+"/index.html");
   assert.ok(preview.includes('<html lang="'+htmlLanguage(code)+'">'),code+" preview HTML language: "+(preview.match(/<html\b[^>]*>/i)?.[0]||"missing html tag"));
   assert.ok(preview.includes('name="robots" content="noindex,follow"'));
   assert.ok(preview.includes('name="crew-i18n-stage" content="'+stage+'"'));
   assert.ok(!preview.includes('rel="canonical"'));
  }
  for(const entry of entries){
   const canonical=canonicalUrl(code,entry.path);
   const html=read(publicPath(code,entry.path).slice(1)+"index.html");
   assert.ok(html.includes('<html lang="'+htmlLanguage(code)+'">'));
   assert.ok(html.includes('name="robots" content="index,follow"'));
   assert.ok(html.includes('rel="canonical" href="'+canonical+'"'));
   assert.ok(html.includes("<h1")&&(entry.path==="/features"?html.includes('class="koolo-ad-header"')&&!html.includes('class="global-nav"'):entry.path==="/"?hasPublicHomeShell(html):html.includes('class="app-header"')));
   if(entry.path==="/"){
    const copy=JSON.parse(fs.readFileSync(path.join(ROOT,"web-spa/src/i18n/locales",code,"homePhoto.json"),"utf8")).homeOrb;
    assert.ok(html.includes("<h1>"+copy.title+"</h1>"),code+" localized home headline");
    assert.ok(html.includes('href="/'+code+'/teacher/live?intent=continue"'),code+" localized direct chat link");
    assert.ok(html.includes(copy.openCamera),code+" localized camera action");
    assert.doesNotMatch(html,/data-choice="course"|class="vp-camera-companion"/,code+" no retired home actions");
   }
   if(entry.path==="/features"){
    const copy=JSON.parse(fs.readFileSync(path.join(ROOT,"web-spa/src/pages/featuresLandingLocales.json"),"utf8"))[code];
    assert.ok(html.includes('<div class="crew-section-features koolo-ad" lang="'+htmlLanguage(code)+'">'),code+" marketing content language");
    for(const route of ["/teacher/live","/teacher/textbook","/teacher/course/grammar","/chat","/lab/ai-talk","/games?mode=voice"])assert.ok(html.includes('href="/'+code+route+'"'),code+" locale-aware marketing CTA "+route);
    assert.ok(html.includes(copy.hero2)&&html.includes(copy.start),code+" localized headline and CTA");
    assert.ok(html.includes('<strong class="koolo-ad-introvert">'+copy.introvert+'</strong>'),code+" localized introvert message");
    assert.ok(html.includes("<title>"+entry.title+"</title>"),code+" localized marketing title");
   }
   if(entry.path==="/teacher")assert.ok(html.includes("<h1"),code+" localized teacher route heading");
   const counterparts=[...BASE_SEO_LOCALES.filter(locale=>urls.has(canonicalUrl(locale,entry.path))),...approved.filter(other=>other.path===entry.path).map(other=>other.locale)];
   for(const locale of counterparts){
    const otherHtml=read(publicPath(locale,entry.path).slice(1)+"index.html");
    for(const alt of alternatesFor(entry.path,counterparts))assert.ok(otherHtml.includes('hreflang="'+alt.language+'" href="'+alt.href+'"'),locale+" reciprocal "+alt.language);
   }
   assert.ok(rewrites.indexOf(publicPath(code,entry.path)+" "+publicPath(code,entry.path)+" 200")<rewrites.indexOf("/"+code+"/* /_app-noindex 200"));
  }
 }
 assert.ok(!rewrites.some(rule=>rule.startsWith("/en/*")),"published English routes must retain SSG");
 assert.ok(read("_app-noindex.html").includes('name="robots" content="noindex,follow"'));
});


check("all published SSG OG images are present, 1200x630 PNG, and route-specific",async()=>{
 const origin="https://koolo.app",paths=[];
 const push=route=>paths.push(route+"index.html");
 for(const lang of ["","en/"]){
  for(const slug of pages)push(lang+(slug?slug+"/":""));
  for(const slug of ["travel","business","daily","teamwork","tickets","services","grammar","writing"])push(lang+"teacher/course/"+slug+"/");
  for(const slug of ["ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","english-phrasal-verbs","employee-english-training"])push(lang+"guides/"+slug+"/");
  for(const slug of ["friend-gomoku","connect4","reversi","1a2b","crazy-court","nonsense"])push(lang+"games/"+slug+"/");
 }
 const {readPublishedResearch}=await import("../scripts/research-seo.mjs");
 const {days}=readPublishedResearch(ROOT);
 for(const [date,day] of days)for(const item of day.items)push("research/"+date+"/"+item.id+"/");
 const {readInternationalPages,publicPath}=await import("../scripts/seo-publication.mjs");
 for(const entry of readInternationalPages(ROOT))if(entry.path==="/"||entry.path==="/teacher")push(publicPath(entry.locale,entry.path).slice(1));
 const {v2BundleReady,v2ShareFor}=await import("../scripts/seo-image-v2.mjs");
 const v2=v2BundleReady(DIST);
 for(const page of paths){
  const html=read(page);
  const meta=tag=>html.match(new RegExp('<meta '+tag+' content="([^"]+)">'))?.[1];
  const og=meta('property="og:image"'),secure=meta('property="og:image:secure_url"'),twitter=meta('name="twitter:image"');
  assert.ok(og&&og.startsWith(origin+"/social/"),"missing OG URL: "+page);
  assert.equal(secure,og,"OG HTTPS version must match "+page);
  assert.equal(twitter,og,"Twitter preview must match "+page);
  const imagePath=new URL(og).pathname.slice(1);
  assert.ok(!imagePath.includes("..")&&imagePath.startsWith("social/"),"unsafe OG path "+page);
  const data=fs.readFileSync(path.join(DIST,imagePath));
  const selected=v2?v2ShareFor("/"+page.replace(/index\.html$/,"")):null;
   if(selected){
   assert.equal(og,selected.url,"wrong V2 image "+page);
   assert.deepEqual([...data.subarray(0,8)],[137,80,78,71,13,10,26,10],"bad curated PNG "+page);
   assert.equal(data.readUInt32BE(16),1200);assert.equal(data.readUInt32BE(20),630);
   assert.equal(meta('property="og:image:type"'),"image/png");
  }else{
   assert.deepEqual([...data.subarray(0,8)],[137,80,78,71,13,10,26,10],"bad PNG "+page);
   assert.equal(data.readUInt32BE(16),1200,"wrong width "+page);
   assert.equal(data.readUInt32BE(20),630,"wrong height "+page);
   if(page==="index.html"||page==="en/index.html")assert.equal(og,origin+"/social/koolo-shared-v3"+(page.startsWith("en/")?"-en":"")+".png");
  }
  assert.ok(meta('property="og:image:alt"'),"missing accessible OG alt "+page);
 }
 for(const slug of ["teacher","story","fortune","research","games"]){
  for(const lang of ["","en/"]){
   const url=origin+"/social/og/og-"+slug+"-v3"+(lang==="en/"?"-en":"")+".png";
   const selected=v2?v2ShareFor("/"+lang+slug):null;
   assert.ok(read(lang+slug+"/index.html").includes('<meta property="og:image" content="'+(selected?.url||url)+'">'));
  }
 }
 for(const slug of ["travel","business","daily","teamwork","tickets","services","grammar","writing"]){
  for(const lang of ["zh","en"]){
   const html=read((lang==="en"?"en/":"")+"teacher/course/"+slug+"/index.html");
   assert.ok(html.includes(origin+"/social/og/course/"+slug+"-"+lang+".png"),slug+" "+lang);
  }
 }
});


check("public product hubs have actual localized SSG, canonical metadata and no private shell",async()=>{
 const {inspectPublicPage,alternateLinks}=await import("../scripts/check-live-seo.mjs");
 const {v2BundleReady,v2ShareFor}=await import("../scripts/seo-image-v2.mjs");
 const sitemap=read("sitemap.xml"),titles=new Set(),v2=v2BundleReady(DIST);
 for(const lang of ["","en/"])for(const route of ["chat","learn","explore"]){
  const relative=lang+route,pathname="/"+relative,url="https://koolo.app"+pathname+"/";
  const html=read(relative+"/index.html");
  if(route==="explore")assert.match(html,/name="robots" content="noindex,follow"/);
  else inspectPublicPage(html,url);
  assert.ok(html.includes('data-crew-ssg-path="'+pathname+'"'),pathname);
  assert.ok(html.includes("crew-section-"+route),pathname);
  assert.equal(sitemap.includes("<loc>"+url+"</loc>"),route!=="explore",pathname+" sitemap indexability");
  assert.equal(alternateLinks(html).get("x-default"),"https://koolo.app/"+route+"/");
  assert.ok(!fs.existsSync(path.join(DIST,relative+".html")),"obsolete private shell "+pathname);
  const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title&&!titles.has(title),"unique title "+pathname);titles.add(title);
  if(v2&&v2ShareFor(pathname))assert.ok(html.includes(v2ShareFor(pathname).url),pathname);
  if(route==="learn"){
   assert.match(html,/\/teacher\/course\/grammar/);
   assert.match(html,/\/teacher\/course\/writing/);
  }
 }
});

check("V2 interactive share shells remain noindex and out of sitemap",async()=>{
 const {v2BundleReady,v2ShareFor}=await import("../scripts/seo-image-v2.mjs");
 const v2=v2BundleReady(DIST),sitemap=read("sitemap.xml");
 for(const lang of ["","en/"])for(const route of ["lab/ai-talk"]){
  const pathname="/"+lang+route,html=read(lang+route+".html");
  assert.ok(html.includes('name="robots" content="noindex,follow"'),pathname);
  assert.ok(!sitemap.includes("<loc>https://koolo.app"+pathname+"/</loc>"),pathname);
  if(v2)assert.ok(html.includes('<meta property="og:image" content="'+v2ShareFor(pathname).url+'">'),pathname);
 }
});

check("Fortune challenge URL is readable by link preview crawlers without running React",()=>{
 for(const relative of ["fortune/reading.html","en/fortune/reading.html"]){
  const html=read(relative),head=html.split("</head>")[0];
  for(const name of ["og:title","og:description","og:image","og:url","twitter:card"]){
   assert.match(head,new RegExp('(?:property|name)="'+name+'"'),relative+" missing "+name);
  }
  assert.ok(head.includes("我算出了自己的命格身份！換你看看，你是哪一型？"),relative);
  const image=relative.startsWith("en/")?"https://koolo.app/social/og/og-fortune-v3-en.png":"https://koolo.app/social/og/og-fortune-v3.png";
  assert.ok(head.includes(image),relative);
  assert.ok(head.includes('content="summary_large_image"'),relative);
  assert.ok(!head.includes("birthDate")&&!head.includes("dayMaster"),"Never expose a personal chart in public OG");
  assert.ok(head.includes('name="robots" content="noindex,follow"'),"Private reading must not become indexable");
 }
});

check("every generated sitemap URL has indexable content and reciprocal HTML alternates",async()=>{
 const {sitemapUrls,inspectPublicPage,alternateLinks,checkReciprocalAlternates}=await import("../scripts/check-live-seo.mjs");
 const urls=sitemapUrls(read("sitemap.xml"));
 const pages=new Map();
 for(const url of urls){
  const relative=new URL(url).pathname.slice(1)+"index.html";
  const html=read(relative);
  try{
   inspectPublicPage(html,url);
   pages.set(url,alternateLinks(html));
  }catch(error){throw new Error(url+": "+error.message);}
 }
 checkReciprocalAlternates(pages,urls);
});

check("Chromium 79 TV app has isolated hashed module assets and no PWA metadata",()=>{
 const html=read("tv/app/index.html");
 assert.match(html,/name="robots" content="noindex,nofollow"/);
 assert.doesNotMatch(html,/rel="manifest"|apple-mobile-web-app|\/assets\/build\//);
 assert.match(html,/tv-boot-error/);
 assert.match(html,/tv-boot-probe/);
 for(const tag of html.matchAll(/<script(?:\s[^>]*)?>/gi)){
  assert.match(tag[0],/data-cfasync="false"/,"TV startup scripts must bypass Rocket Loader");
  if(tag[0].includes("src="))assert.ok(tag[0].indexOf("data-cfasync=")<tag[0].indexOf("src="));
 }
 const scripts=[...html.matchAll(/<script[^>]+src="(\/tv\/app\/assets\/[^"]+\.js)"/g)];
 assert.ok(scripts.length>0,"TV entry module missing");
 const legacy=html.match(/<script data-cfasync="false" nomodule src="(\/tv\/app\/assets\/legacy53-[a-f0-9]{12}\.js)">/);
 assert.ok(legacy,"Chromium 53 classic fallback missing");
 new vm.Script(read(legacy[1].slice(1)));
 assert.doesNotMatch(read("index.html"),/legacy53-/);
 for(const script of scripts)assert.ok(fs.existsSync(path.join(DIST,script[1].slice(1))),script[1]);
 assert.ok(fs.readdirSync(path.join(DIST,"tv/app/assets")).filter(f=>f.endsWith(".js")).length>1,"TV routes must retain code splitting");
 assert.ok(fs.existsSync(path.join(DIST,"tv/app/assets/404.html")));
 assert.doesNotMatch(read("index.html"),/\/tv\/app\/assets\//);
 assert.doesNotMatch(read("sitemap.xml"),/\/tv\/app\//);
});

check("TV classic Live runtime initializes and both worklets register without modern syntax",()=>{
 const files=["crew.js","crew-live.js","crew-live-ui.js","crew-live-input-worklet.js","crew-live-output-worklet.js"];
 for(const file of files){
  const original=fs.readFileSync(path.join(ROOT,file),"utf8");
  assert.equal(read(file),original,"original runtime must remain byte-identical: "+file);
  const compatible=read("tv/app/"+file);
  assert.doesNotMatch(compatible,/\?\.|\?\?|&&=|\|\|=/,file+" contains unsupported syntax");
  new vm.Script(compatible,{filename:file});
 }
 const browser={window:{}};
 vm.runInNewContext(read("tv/app/crew-live.js"),browser);
 vm.runInNewContext(read("tv/app/crew-live-ui.js"),browser);
 assert.equal(typeof browser.window.CrewLive.Session,"function");
 assert.equal(typeof browser.window.CrewLiveUI.bind,"function");
 const processors=[];
 for(const file of files.slice(3)){
  vm.runInNewContext(read("tv/app/"+file),{AudioWorkletProcessor:class {},registerProcessor:(name,processor)=>{assert.equal(typeof processor,"function");processors.push(name)}});
 }
 assert.deepEqual(processors,["crew-live-input","crew-live-output"]);
});

check("TV diagnostic is copied as an isolated static asset",()=>{
 const source=fs.readFileSync(path.join(ROOT,"web-spa/public/tv/index.html"),"utf8");
 assert.equal(read("tv/index.html"),source);
 assert.match(source,/name="robots" content="noindex,nofollow"/);
 assert.doesNotMatch(source,/<script[^>]+src=|assets\/build\//);
});

check("free confusing-word lessons publish real bilingual React SSG with unique metadata and crawlable links",async()=>{
 const {sitemapUrls,inspectPublicPage,alternateLinks,checkReciprocalAlternates}=await import("../scripts/check-live-seo.mjs");
 const slugs=["say-tell","speak-talk","borrow-lend","bring-take","look-see-watch","make-do","affect-effect","since-for","much-many","job-work","accept-except","advice-advise","lose-loose","quiet-quite","weather-whether","personal-personnel","principal-principle","dessert-desert","rise-raise","lie-lay","hear-listen","fun-funny","hope-wish","remember-remind","travel-trip","learn-teach","win-beat","wear-put-on","another-other","fewer-less"],origin="https://koolo.app",urls=sitemapUrls(read("sitemap.xml")),links=new Map(),titles=new Set(),descriptions=new Set();
 for(const prefix of ["","en/"]){
  const root="/"+prefix+"teacher/confusing-words/";
  assert.ok(read(prefix+"teacher/index.html").includes('href="'+root+'"'));
  for(const slug of ["",...slugs]){
   const route=root+(slug?slug+"/":""),url=origin+route,html=read(route.slice(1)+"index.html");
   assert.ok(urls.includes(url),url);
   inspectPublicPage(html,url);links.set(url,alternateLinks(html));
   assert.ok(html.includes('data-crew-ssg-path="'+route.slice(0,-1)+'"'));
   const title=html.match(/<title>([^<]+)<\/title>/)?.[1],description=html.match(/<meta name="description" content="([^"]+)"/)?.[1];
   assert.ok(title&&!titles.has(title),url);titles.add(title);
   assert.ok(description&&!descriptions.has(description),url);descriptions.add(description);
   assert.ok(html.includes('class="crew-learning-focus crew-confusing-words"'));
   if(slug){assert.ok(html.includes('crew-confusing-detail'));assert.ok((html.match(/class="crew-confusing-examples"/g)||[]).length>=2);assert.ok(html.includes('crew-listening-choices'));assert.ok(html.includes('href="'+root+'"'));}
   else for(const key of slugs)assert.ok(html.includes('href="'+root+key+'/"'),key);
  }
  const invalid=read(root.slice(1)+"404.html");assert.match(invalid,/name="robots" content="noindex,follow"/);assert.doesNotMatch(invalid,/rel="canonical"/);
  assert.ok(!urls.includes(origin+root+"404.html"));
 }
 assert.equal(titles.size,62);assert.equal(descriptions.size,62);checkReciprocalAlternates(links,urls);
});

check("free scenario routes boot the noindex app without copying homepage canonical",()=>{
 const shell=read("_app-noindex.html"),sitemap=read("sitemap.xml");
 for(const prefix of ["","en/"])for(const slug of ["",...["cafe-order","airport-check-in","hotel-check-in","asking-directions","shopping-clothes","weekend-plans","rescheduling","project-update","online-meeting","job-interview"]]){
  const route=prefix+"teacher/scenarios"+(slug?"/"+slug:"");
  assert.equal(read(route+".html"),shell,route);
  assert.ok(!sitemap.includes("<loc>https://koolo.app/"+route+"/</loc>"),route);
 }
});

check("mixed quiz route uses the noindex app shell",()=>{
 const shell=read("_app-noindex.html");
 for(const prefix of ["","en/"]){const path=prefix+"teacher/mixed-quiz";assert.equal(read(path+".html"),shell);assert.ok(!read("sitemap.xml").includes("<loc>https://koolo.app/"+path+"/</loc>"));}
});

check("retired truth news routes redirect to the games hub without published pages",()=>{
 const redirects=read("_redirects").trim().split(/\r?\n/);
 for(const prefix of ["","/en"]){
  for(const suffix of ["","/"])assert.ok(redirects.includes(prefix+"/games/truth-news"+suffix+" "+prefix+"/games/ 301"));
 }
 assert.doesNotMatch(read("sitemap.xml"),/\/games\/truth-news\//);
});

check("retired word games redirect to the games hub without published pages",()=>{
 const redirects=read("_redirects").trim().split(/\r?\n/);
 for(const prefix of ["","/en"])for(const id of ["twenty-questions","mystery"])for(const suffix of ["","/"]){
  assert.ok(redirects.includes(prefix+"/games/"+id+suffix+" "+prefix+"/games/ 301"));
  assert.ok(!fs.existsSync(path.join(DIST,prefix.slice(1),"games",id,"index.html")));
 }
 assert.doesNotMatch(read("sitemap.xml"),/\/games\/(twenty-questions|mystery)\//);
});

check("retired werewolf routes redirect to the games hub without published pages",()=>{
 const redirects=read("_redirects").trim().split(/\r?\n/);
 for(const prefix of ["","/en"]){
  for(const suffix of ["","/"])assert.ok(redirects.includes(prefix+"/games/werewolf"+suffix+" "+prefix+"/games/ 301"));
 }
 assert.doesNotMatch(read("sitemap.xml"),/\/games\/werewolf\//);
});

check("public home SSG renders the photo-first entry, chat and guide links without loading Shorts",async()=>{
 const {hasPublicHomeShell}=await import("../scripts/ssg-home-shell.mjs");
 for(const prefix of ["","en/"]){
  const html=read(prefix+"index.html"),body=html.slice(html.indexOf("<body"));
  assert.ok(hasPublicHomeShell(body),prefix+" complete published home shell");
  assert.ok(body.includes('class="voice-portal"'));
  assert.ok(body.includes('class="vp-home-orb"'));
  assert.ok(body.includes('class="vp-home-links"'));
  assert.ok(body.includes('href="/'+prefix+'teacher/live?intent=continue"'));
  assert.ok(body.includes('href="/'+prefix+'chat"'));
  assert.doesNotMatch(body,/class="vp-launch-rail"|class="home-note-entry"/);
  assert.doesNotMatch(body,/vp-camera-companion|data-choice="course"/);
  assert.doesNotMatch(body,/data-quick-practice=|data-sentence-practice=|今天練過|今日練過/);
  assert.ok(body.includes(prefix?"With a teacher":"跟老師練習"));
  assert.ok(body.includes(prefix?"With a friend":"和朋友聊天"));
  assert.doesNotMatch(body,/class="vp-launch-dots"/);
  assert.ok(body.includes('class="vp-home-resources"'));
  const disclosure=body.match(/<details\b[^>]*class="vp-resource-disclosure"[^>]*>[\s\S]*?<\/details>/)?.[0];
  assert.ok(disclosure,prefix+" native resources disclosure in SSG");
  assert.doesNotMatch(disclosure.match(/^<details\b[^>]*>/)[0],/\sopen(?:=|\s|>)/);
  assert.match(disclosure,/<summary>[\s\S]*?<\/summary>/);
  assert.ok(disclosure.includes('class="crew-guide-hub"'),prefix+" guide links are inside the disclosure before hydration");
  assert.ok(disclosure.includes('href="/'+prefix+'guides/ai-english-speaking/"'));
  assert.match(body,/<\/details><footer class="vp-home-footer"/);
  assert.ok(body.includes('class="vp-home-orb"'));
  for(const route of ["teacher/live?intent=continue","guides/ai-english-speaking/"])assert.ok(body.includes('href="/'+prefix+route+'"'),route);
  // Notes replaces Explore only in the shared navigation. Direct Explore URLs
  // still receive their indexed, fully prerendered content below.
  for(const cls of ["global-nav","crew-mobile-dock"]){
   const nav=body.match(new RegExp('<nav\\b[^>]*class="'+cls+'"[^>]*>[\\s\\S]*?</nav>'))?.[0];
   assert.ok(nav,prefix+" "+cls+" exists in home SSG");
   const routes=[...nav.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match=>match[1]===`/${prefix}`&&prefix?`/${prefix.slice(0,-1)}`:match[1]);
   assert.deepEqual(routes,[prefix?"/"+prefix.slice(0,-1):"/","/"+prefix+"notes","/"+prefix+"learn","/"+prefix+"me"],prefix+" "+cls+" actual four destinations");
  }
  assert.doesNotMatch(body,/crew-home-shorts-seed|crew-home-short-card|crew-home-portal|crew-mobile-home|koolo-desktop-home/);
  assert.ok(body.includes('data-surface="light"'));
  assert.match(body,/<div\b[^>]*class="crew-header-controls"[^>]*data-surface="light"/,prefix+" shared light home header");
  assert.match(body,/<label class="crew-header-target">[\s\S]*?<select\b[\s\S]*?<\/select><\/label>/);
  assert.match(body,/<details class="crew-header-settings">/);
 }
 for(const prefix of ["","en/"])for(const section of ["learn","explore"]){
  const file=prefix+section+"/index.html",html=read(file);
  assert.match(html,/<nav\b[^>]*class="crew-mobile-dock"[^>]*data-surface="light"/,file);
  assert.match(html,/<div\b[^>]*class="crew-header-controls"[^>]*data-surface="light"/,file+" shared light header");
  assert.ok(html.includes('class="crew-section-hub crew-section-'+section+'"'),file+" actual prerendered content");
  assert.ok(html.includes('name="robots" content="'+(section==="explore"?"noindex,follow":"index,follow")+'"'),file);
 }
});

check("My account stays a private SPA asset, and its actual React route renders the light shared dock",async()=>{
 const sitemap=read("sitemap.xml");
 for(const prefix of ["","en/"]){
  const notes=prefix+"notes.html";
  assert.match(read(notes),/name="robots" content="noindex,follow"/,notes);
  assert.ok(!fs.existsSync(path.join(DIST,prefix+"notes/index.html")),notes+" personal notes must not become public SSG");
  assert.ok(!sitemap.includes("<loc>https://koolo.app/"+prefix+"notes/</loc>"),notes+" personal notes must not be indexed");
  const file=prefix+"me.html",html=read(file);
  assert.ok(!fs.existsSync(path.join(DIST,prefix+"me/index.html")),file+" must not become directory SSG");
  assert.match(html,/name="robots" content="noindex,follow"/,file);
  assert.doesNotMatch(html,/name="robots" content="index,follow"|rel="canonical"|data-crew-ssg-path/);
  assert.match(html,/<div\b[^>]*id="root"/,file);
  assert.match(html,/<script\b[^>]*src="\/assets\/build\/[^"]+\.js"/,file);
  assert.ok(!sitemap.includes("<loc>https://koolo.app/"+prefix+"me/</loc>"),file);
 }
 // Render the real router in memory with empty visitor storage, just as the
 // public prerenderer does. Never emit this private route as a static page.
 const {createServer}=await import("vite");
 const globals={localStorage:{getItem(){return null},setItem(){},removeItem(){},clear(){}},
  sessionStorage:{getItem(){return null},setItem(){},removeItem(){},clear(){}},
  navigator:{language:"zh-TW",languages:["zh-TW"]}};
 const saved=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 let vite;
 try{
  for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
  vite=await createServer({configFile:path.join(ROOT,"vite.web.config.ts"),server:{middlewareMode:true},appType:"custom",logLevel:"warn"});
  const {renderStaticRoute}=await vite.ssrLoadModule("/src/ssg-entry.tsx");
  for(const locale of ["zh-TW","en"]){
   const html=await renderStaticRoute("/me",locale);
   assert.match(html,/<div\b[^>]*class="crew-section-hub crew-section-me"/,locale+" actual React account page");
   assert.match(html,/<div\b[^>]*class="crew-header-controls"[^>]*data-surface="light"/,locale+" shared light header");
   const dock=html.match(/<nav\b[^>]*class="crew-mobile-dock"[^>]*>[\s\S]*?<\/nav>/)?.[0];
   assert.ok(dock,locale+" shared dock");
   assert.match(dock,/<nav\b[^>]*data-active="me"[^>]*data-surface="light"/,locale);
   const active=dock.match(/<a\b[^>]*aria-current="page"[^>]*>/g)||[];
   assert.equal(active.length,1,locale+" exactly one active tab");
   assert.ok(active[0].includes('href="'+(locale==="en"?"/en":"")+'/me"'),locale+" My account selected");
   assert.equal((dock.match(/<a\b/g)||[]).length,4,locale+" four shared destinations");
  }
 }finally{
  try{if(vite)await vite.close()}finally{
   for(const [key,descriptor] of Object.entries(saved)){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor);
    else delete globalThis[key];
   }
  }
 }
});

check("Learn SSG exposes the teacher, collection wall section and accessible no-JS library links",()=>{
 for(const file of ["learn/index.html","en/learn/index.html"]){
  const html=read(file);
  const teacher=html.search(/class="crew-learn-teacher-card crew-learn-hub-teacher(?: crew-learn-hub-compact)?"/);
  const say=html.indexOf('class="learn-say-group"');
  const practice=html.indexOf('class="learn-practice-group"');
  const library=html.indexOf('class="learn-slim-secondary"');
  assert.ok(say>=0&&teacher>say&&practice>teacher&&library>practice,file+" teacher, collection wall and library order");
  assert.doesNotMatch(html,/<div class="learn-daily-milestones">/,file+" does not publish a user-progress snapshot");
  assert.match(html,/<a\b[^>]*class="crew-learn-teacher-start"[^>]*href=/,file+" primary recommendation is available in static HTML");
  const cards=(html.match(/<a\b[^>]*>/g)||[]).filter(tag=>tag.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/).includes("learn-slim-path-card"));
  assert.equal(cards.length,1,file+" one static Picture English path remains alongside the collection wall");
  const picture=cards.filter(tag=>tag.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/).includes("picture-english-entry"));
  assert.equal(picture.length,1,file+" one Picture English path");
  assert.match(picture[0],/href="[^"]*\/teacher\/course\/picture-english\?lesson=[^"]+"/,file+" Picture English lesson link");
  assert.match(html,/href="[^"]*\/teacher\/pronunciation"/);
  assert.doesNotMatch(html,/class="crew-learn-mission-shortcut"|crew-live-course-recommendation/);
  const fallback=html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1];
  assert.ok(fallback,file+" no-JavaScript material links");
  for(const route of ["/learn/plan","/teacher/course/grammar","/teacher/course/writing","/teacher/textbook","/teacher/reading-library","/teacher/confusing-words"])assert.ok(fallback.includes(route),file+" "+route);
  assert.doesNotMatch(html,/<a\b[^>]*href="[^"]*\/teacher\/level-check"/);
 }
});

check("AEO published learning HTML is fully readable before JavaScript and has public reading links",()=>{
 const sitemap=read("sitemap.xml"),llms=read("llms.txt");
 for(const file of ["index.html","en/index.html","learn/index.html","en/learn/index.html","teacher/index.html","en/teacher/index.html"]){
  const html=read(file);
  assert.match(html,/<noscript><section class="seo-reading-fallback"/,file);
  assert.doesNotMatch(html,/<!--\$\?-->|<div hidden id="S:/,file+" no script-dependent streamed React segments");
  if(/(?:learn|teacher)\/index\.html$/.test(file)){
   assert.match(html,/class="tips-question"/,file);
   assert.match(html,/class="theater-shelf"/,file);
   const manifest=JSON.parse(read(".vite/manifest.json"));
   for(const key of ["src/pages/LearnSectionPage.tsx","src/teacher/TheaterShelf.tsx"]){
    for(const css of manifest[key].css||[])assert.ok(html.includes('rel="stylesheet" href="/'+css+'"'),file+" no-JS styles "+css);
   }
   for(const key of ["src/teacher/PictureEnglishEntryCard.tsx","src/teacher/TheaterShelf.tsx"]){
    assert.ok(!html.includes('rel="modulepreload" crossorigin href="/'+manifest[key].file+'"'),file+" keep lesson JS lazy");
   }
  }
 }
 const lesson=read("learn/take/index.html");
 assert.match(lesson,/<noscript><section class="seo-reading-fallback"[\s\S]*Take your time\.[\s\S]*<dt lang="en">/);
 assert.equal((lesson.match(/class="landing-choice"/g)||[]).length,3);
 assert.match(sitemap,/<loc>https:\/\/koolo\.app\/learn\/take\/<\/loc>/);
 assert.doesNotMatch(sitemap,/<loc>https:\/\/koolo\.app\/en\/learn\/take/);
 const urls=[...llms.matchAll(/\]\((https:\/\/koolo\.app[^)]+)\)/g)].map(m=>m[1]);
 assert.ok(urls.length>=10);
 for(const url of urls){
  assert.ok(sitemap.includes("<loc>"+url+"</loc>"),url);
  const pathName=new URL(url).pathname.slice(1);
  const html=read(pathName+"index.html");
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url);
  assert.ok(html.includes('name="robots" content="index,follow"'),url);
 }
 for(const file of ["teacher/live.html","friend/live.html","ja/index.html","_app-noindex.html"])assert.doesNotMatch(read(file),/class="seo-reading-fallback"/,file);
});

check("Cloudflare SPA documents install one boot recovery guard before the entry module",()=>{
 const paths=["index.html","learn/index.html","explore/index.html","en/index.html","friend/live.html","teacher/live.html","guides/ai-english-speaking/index.html","en/guides/ai-english-speaking/index.html"];
 for(const file of paths){
  const html=read(file);
  const entry=html.match(/<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="\/assets\/build\/[^"/]+-[^"/]+\.js")[^>]*>/);
  assert.ok(entry,file+" must have a fingerprinted entry");
  assert.equal((html.match(/id="crew-boot-recovery"/g)||[]).length,1,file);
  assert.ok(html.indexOf('id="crew-boot-recovery"')<entry.index,file+" recovery must run first");
 }
 // Intent SEO articles are standalone HTML, unlike the React SSG guides above.
 for(const prefix of ["","en/"]){
  const file=prefix+"guides/free-english-speaking/index.html",html=read(file);
  assert.ok(html.includes("<main><article>"),file+" must retain its static article");
  assert.ok(html.includes('data-seo-cta="top"'),file+" must retain its CTA");
  assert.doesNotMatch(html,/<script\b[^>]*\btype="module"|<script\b[^>]*\bsrc="\/assets\/build\//i,file+" must not depend on the SPA entry");
  assert.doesNotMatch(html,/id="crew-boot-recovery"/,file+" must not install SPA recovery");
 }
 for(const file of ["assets/build/404.html","offline.html","tv/app/index.html"]){
  assert.doesNotMatch(read(file),/id="crew-boot-recovery"/,file+" must remain independent");
 }
});

check("React SSG uses one inline scrollbar policy, without duplicating the marketing template",()=>{
 for(const file of ["index.html","en/index.html","learn/index.html","games/index.html","teacher/index.html"]){
  const html=read(file);
  assert.equal([...html.matchAll(/<style id="koolo-scrollbar-style">/g)].length,1,file);
  assert.doesNotMatch(html,/<style id="koolo-static-scrollbar-style">/,file);
  assert.match(html,/<style id="koolo-scrollbar-style">[\s\S]*?scrollbar-width\s*:\s*none\s*!important/);
 }
});
