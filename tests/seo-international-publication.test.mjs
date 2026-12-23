import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {alternatesFor,canonicalUrl,internationalRedirectRules,validateInternationalPages,publishInternationalPages,localizedSeoHead,htmlLanguage,readInternationalPages,PUBLIC_HUB_PAGES} from "../scripts/seo-publication.mjs";
import {inspectPublicPage,alternateLinks,checkReciprocalAlternates,sitemapUrls} from "../scripts/check-live-seo.mjs";
const locales=[{code:"zh-TW",stage:"published"},{code:"en",stage:"published"},{code:"ja",stage:"priority"},{code:"es",stage:"priority"}];
const ja={locale:"ja",path:"/teacher",title:"AI 英会話",description:"英語を話して練習する",lastmod:"2026-11-28",reviewed:true};
test("publication is explicit, reviewed, unique and restricted to eligible routes",()=>{
 assert.deepEqual(validateInternationalPages({version:1,pages:[]},locales),[]);
 assert.deepEqual(validateInternationalPages({version:1,pages:[ja]},locales),[ja]);
 for(const invalid of [{...ja,reviewed:false},{...ja,path:"/teacher/live"},{...ja,locale:"en"},{...ja,lastmod:"2026-02-30"},{...ja,title:" "}]){
  assert.throws(()=>validateInternationalPages({version:1,pages:[invalid]},locales));
 }
 assert.throws(()=>validateInternationalPages({version:1,pages:[ja,ja]},locales),/Duplicate/);
});
test("canonical URLs and hreflang include only actual published counterparts",()=>{
 assert.equal(canonicalUrl("zh-TW","/"),"https://koolo.app/");
 assert.equal(canonicalUrl("pt-BR","/teacher"),"https://koolo.app/pt-BR/teacher/");
 assert.deepEqual(alternatesFor("/teacher",["zh-TW","en","ja"]).map(x=>x.language),["zh-Hant","en","ja","x-default"]);
 assert.deepEqual(alternatesFor("/learn",["ja","es"]).map(x=>x.language),["ja","es"]);
});
test("exact public localized paths take precedence and other routes remain noindex",()=>{
 const preview=locales.filter(x=>x.stage!=="published");
 assert.deepEqual(internationalRedirectRules(preview,[]),["/ja/* /ja/ 200","/es/* /es/ 200"]);
 assert.deepEqual(internationalRedirectRules(preview,[ja]),["/ja/teacher /ja/teacher/ 301","/ja/teacher/ /ja/teacher/ 200","/ja/* /_app-noindex 200","/es/* /es/ 200"]);
});
test("retired explore hub stays available as noindex HTML and is omitted from sitemap",()=>{
 const entries=PUBLIC_HUB_PAGES.filter(entry=>entry.path==="/explore").map(entry=>({...entry,lastmod:"2026-12-24"}));
 assert.equal(entries.length,2);
 assert.ok(entries.every(entry=>entry.indexable===false));
 const out=mkdtempSync(join(tmpdir(),"koolo-explore-noindex-"));
 try{
  const rendered=new Map(entries.map(entry=>[entry.locale+":/explore",'<div class="app-header"><h1>Explore</h1></div>']));
  const makeHtml=(entry,body,links)=>'<html lang="'+htmlLanguage(entry.locale)+'"><head><meta name="robots" content="'+(entry.indexable===false?"noindex,follow":"index,follow")+'">'+localizedSeoHead(entry,links)+'</head><body>'+body+'</body></html>';
  const sitemap='<urlset></urlset>';
  const result=publishInternationalPages({out,pages:entries,rendered,makeHtml,sitemap});
  assert.equal(result,sitemap);
  for(const entry of entries){
   const html=readFileSync(join(out,(entry.locale==="en"?"en/":"")+"explore/index.html"),"utf8");
   assert.match(html,/name="robots" content="noindex,follow"/);
   assert.ok(html.includes('<link rel="canonical" href="'+canonicalUrl(entry.locale,"/explore")+'">'));
  }
  assert.doesNotMatch(result,/\/explore\//);
 }finally{rmSync(out,{recursive:true,force:true});}
});
test("publication writes real localized HTML, reciprocal alternatives and sitemap without changing unrelated entries",()=>{
 const out=mkdtempSync(join(tmpdir(),"koolo-intl-"));
 try{
  const sitemap='<urlset><url><loc>https://koolo.app/teacher/</loc><lastmod>2026-11-01</lastmod></url><url><loc>https://koolo.app/en/teacher/</loc></url><url><loc>https://koolo.app/story/</loc></url></urlset>';
  for(const [locale,folder] of [["zh-TW","teacher"],["en","en/teacher"]]){
   mkdirSync(join(out,folder),{recursive:true});
   writeFileSync(join(out,folder,"index.html"),'<html><head><meta name="robots" content="index,follow"><link rel="canonical" href="'+canonicalUrl(locale,"/teacher")+'"><link rel="alternate" hreflang="en" href="https://koolo.app/en/teacher/"></head><body>original</body></html>');
  }
  const rendered=new Map([["ja:/teacher",'<div class="app-header"><h1>AI 英会話</h1></div>']]);
  const makeHtml=(entry,body,links)=>'<html lang="ja"><head><meta name="robots" content="index,follow">'+localizedSeoHead(entry,links)+'</head><body>'+body+'</body></html>';
  assert.equal(publishInternationalPages({out,pages:[],rendered,makeHtml,sitemap}),sitemap);
  assert.throws(()=>publishInternationalPages({out,pages:[ja],rendered:new Map(),makeHtml,sitemap}),/Missing localized SSG/);
  const result=publishInternationalPages({out,pages:[ja],rendered,makeHtml,sitemap});
  for(const folder of ["teacher","en/teacher","ja/teacher"]){
   const html=readFileSync(join(out,folder,"index.html"),"utf8");
   for(const lang of ["zh-Hant","en","ja","x-default"])assert.equal((html.match(new RegExp('hreflang="'+lang+'"','g'))||[]).length,1);
  }
  assert.match(result,/<loc>https:\/\/koolo\.app\/ja\/teacher\/<\/loc><lastmod>2026-11-28<\/lastmod>/);
  assert.equal((result.match(/hreflang="ja"/g)||[]).length,3);
  assert.ok(result.includes("<url><loc>https://koolo.app/story/</loc></url>"));
  assert.ok(!result.includes("/es/"));
 }finally{rmSync(out,{recursive:true,force:true});}
});

test("all twelve marketing locales publish matching HTML and sitemap hreflang, including zh-Hans self-reference",()=>{
 const out=mkdtempSync(join(tmpdir(),"koolo-features-intl-"));
 try{
  const base=PUBLIC_HUB_PAGES.filter(entry=>entry.path==="/features").map(entry=>({...entry,lastmod:"2026-12-08"}));
  const international=readInternationalPages(process.cwd()).filter(entry=>entry.path==="/features");
  const entries=[...base,...international];
  const expected=new Map([["zh-Hant",canonicalUrl("zh-TW","/features")],["en",canonicalUrl("en","/features")],...["ja","es","pt-BR","id","fr","de","ko","vi","th"].map(locale=>[locale,canonicalUrl(locale,"/features")]),["zh-Hans",canonicalUrl("zh-CN","/features")],["x-default",canonicalUrl("zh-TW","/features")]]);
  assert.equal(entries.length,12);
  const rendered=new Map(entries.map(entry=>[entry.locale+":/features",'<header class="koolo-ad-header"></header><h1>Test</h1>']));
  const makeHtml=(entry,body,links)=>'<html lang="'+htmlLanguage(entry.locale)+'"><head><meta name="robots" content="index,follow">'+localizedSeoHead(entry,links)+'</head><body><div data-crew-ssg-path="'+new URL(canonicalUrl(entry.locale,entry.path)).pathname.slice(0,-1)+'">'+body+'</div></body></html>';
  const first=publishInternationalPages({out,pages:base,rendered,makeHtml,sitemap:'<urlset xmlns:xhtml="http://www.w3.org/1999/xhtml"></urlset>'});
  const sitemap=publishInternationalPages({out,pages:international,rendered,makeHtml,sitemap:first});
  const urls=sitemapUrls(sitemap),pages=new Map();
  assert.deepEqual(new Set(urls),new Set([...expected.values()]));
  for(const url of urls){
   const html=readFileSync(join(out,new URL(url).pathname.slice(1),"index.html"),"utf8");
   inspectPublicPage(html,url);
   const links=alternateLinks(html);
   assert.deepEqual(links,expected,url+" HTML alternatives");
   pages.set(url,links);
   const block=[...sitemap.matchAll(/<url>[\s\S]*?<\/url>/g)].find(match=>match[0].includes("<loc>"+url+"</loc>"))[0];
   const xmlLinks=new Map([...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(match=>[match[1],match[2]]));
   assert.equal((block.match(/<xhtml:link /g)||[]).length,expected.size,url+" no duplicate XML alternates");
   assert.deepEqual(xmlLinks,expected,url+" sitemap alternatives");
   if(url===canonicalUrl("zh-CN","/features")){
    const self='<link rel="alternate" hreflang="zh-Hans" href="'+url+'">';
    assert.ok(html.includes(self));
    assert.throws(()=>inspectPublicPage(html.replace(self,""),url),/Missing localized self hreflang/);
    assert.throws(()=>inspectPublicPage(html.replace(self,self.replace('zh-Hans','zh-CN')),url),/Missing localized self hreflang/);
    assert.throws(()=>inspectPublicPage(html.replace(self,self.replace(url,canonicalUrl("zh-TW","/features"))),url),/Missing localized self hreflang/);
   }
  }
  checkReciprocalAlternates(pages,urls);
 }finally{rmSync(out,{recursive:true,force:true});}
});


test("all reviewed localized home pages publish the real portal shell and reciprocal SEO alternates",()=>{
 const out=mkdtempSync(join(tmpdir(),"koolo-home-intl-"));
 try{
  const entries=readInternationalPages(process.cwd()).filter(entry=>entry.path==="/");
  assert.ok(entries.some(entry=>entry.locale==="ja"));
  const copy=JSON.parse(readFileSync(new URL("../web-spa/src/pages/voicePortalLocales.json",import.meta.url),"utf8"));
  const photo=Object.fromEntries(["zh-TW","en",...entries.map(entry=>entry.locale)].map(locale=>[locale,JSON.parse(readFileSync(new URL("../web-spa/src/i18n/locales/"+locale+"/homePhoto.json",import.meta.url),"utf8")).homeOrb]));
  const shell=locale=>'<main class="voice-portal"><header class="vp-header"></header><h1>'+photo[locale].title+'</h1><button class="vp-home-orb" aria-label="'+photo[locale].openCamera+'"></button><nav class="vp-home-links"><a href="/teacher/live?intent=continue">'+photo[locale].chat+'</a><a href="/learn">'+photo[locale].learn+'</a></nav></main><section class="vp-home-resources"><section class="crew-guide-hub"><a href="/guides/ai-english-speaking/">Guide</a></section></section>'+
   '<nav class="global-nav"></nav><nav class="crew-mobile-dock" data-surface="dark"></nav>';
  const rendered=new Map(entries.map(entry=>[entry.locale+":/",shell(entry.locale)]));
  const makeHtml=(entry,body,links)=>'<html lang="'+htmlLanguage(entry.locale)+'"><head><meta name="robots" content="index,follow">'+localizedSeoHead(entry,links)+'</head><body>'+body+'</body></html>';
  const bases=["zh-TW","en"];
  for(const locale of bases){
   const folder=join(out,locale==="en"?"en":"");
   mkdirSync(folder,{recursive:true});
   writeFileSync(join(folder,"index.html"),makeHtml({locale,path:"/",title:copy[locale].title,description:copy[locale].subtitle},shell(locale),""));
  }
  const initial='<urlset>'+bases.map(locale=>'<url><loc>'+canonicalUrl(locale,"/")+'</loc></url>').join("")+'</urlset>';
  const japanese=entries.find(entry=>entry.locale==="ja");
  for(const invalid of [undefined,'<header class="app-header"></header><h1>Old home</h1>',shell("ja").replace('class="vp-home-orb"','class="missing"'),shell("ja").replace('class="vp-home-links"','class="missing"'),shell("ja").replace('class="crew-guide-hub"','class="missing"')]){
   assert.throws(()=>publishInternationalPages({out,pages:[japanese],rendered:new Map([["ja:/",invalid]]),makeHtml,sitemap:initial}),/Missing localized SSG: ja:\//);
  }
  const result=publishInternationalPages({out,pages:entries,rendered,makeHtml,sitemap:initial});
  const expected=new Map(alternatesFor("/",[...bases,...entries.map(entry=>entry.locale)]).map(({language,href})=>[language,href]));
  const urls=sitemapUrls(result),published=new Map();
  assert.deepEqual(new Set(urls),new Set(expected.values()));
  for(const locale of [...bases,...entries.map(entry=>entry.locale)]){
   const url=canonicalUrl(locale,"/"),html=readFileSync(join(out,new URL(url).pathname.slice(1),"index.html"),"utf8");
   assert.ok(html.includes('<h1>'+photo[locale].title+'</h1>'),locale+" actual localized heading");
   assert.ok(html.includes('name="robots" content="index,follow"'));
   assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
   const links=alternateLinks(html);
   assert.deepEqual(links,expected,locale+" reciprocal HTML alternates");
   published.set(url,links);
   const block=[...result.matchAll(/<url>[\s\S]*?<\/url>/g)].find(match=>match[0].includes("<loc>"+url+"</loc>"))[0];
   assert.deepEqual(new Map([...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(match=>[match[1],match[2]])),expected,locale+" reciprocal sitemap alternates");
  }
  checkReciprocalAlternates(published,urls);
 }finally{rmSync(out,{recursive:true,force:true});}
});
