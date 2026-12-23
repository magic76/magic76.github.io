"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");

const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

// Exercise the actual TypeScript decision logic, without a browser or a Vite server.
function loadLocalePolicy(){
 const source=read("web-spa/src/i18n/localeCatalog.ts");
 // Node 22 strips TS types directly; this does not depend on TypeScript compiler APIs.
 const js=stripTypeScriptTypes(source)
  .replace(/^import definitions from .*?;$/m,"")
  .replace(/\bexport (?=(?:const|function)\b)/g,"");
 const definitions=JSON.parse(read("config/ui-locales.json"));
 return new Function("definitions",js+"\nreturn {resolveInitialUiLocale};")(definitions);
}
const {resolveInitialUiLocale}=loadLocalePolicy();
const visit=(pathname,languages,storedLocale=null,userAgent="Mozilla/5.0")=>
 resolveInitialUiLocale({pathname,storedLocale,browserLanguages:languages,userAgent});

test("public URLs default to Traditional Chinese irrespective of device languages or saved preferences",()=>{
 for(const languages of [["ja-JP"],["en-US"],["zh-Hant-TW"],["ru-RU","es-AR"],["pt-PT"],[]]){
  for(const path of ["/","/explore","/learn","/games/taboo"]){
   assert.equal(visit(path,languages),"zh-TW");
   assert.equal(visit(path,languages,"en"),"zh-TW");
  }
 }
});
test("explicit public language prefixes beat both saved and device languages",()=>{
 assert.equal(visit("/ja/chat",["fr-FR"],"en"),"ja");
 assert.equal(visit("/en/teacher",["ja-JP"],"zh-TW"),"en");
 assert.equal(visit("/pt-BR/story",["en-US"],"ko"),"pt-BR");
});
test("legacy HashRouter retains explicit preference; SSG is deterministic",()=>{
 assert.equal(visit("/crew-app/",["ja-JP"],"en"),"en");
 assert.equal(visit("/crew-app/",["ja-JP"]),"zh-TW");
 assert.equal(resolveInitialUiLocale({pathname:"/",storedLocale:"ja",isBrowser:false}),"zh-TW");
});
test("public startup cannot redirect by locale, including crawlers",()=>{
 const bot="Mozilla/5.0 (compatible; Googlebot/2.1; +https://google.com/bot.html)";
 assert.equal(visit("/",["en-US"],null,bot),"zh-TW");
 assert.equal(visit("/teacher",["ja-JP"],"en",bot),"zh-TW");
 assert.equal(visit("/ja/explore",["en-US"],null,bot),"ja");
 const main=read("web-spa/src/main.tsx");
 assert.doesNotMatch(main,/preferredPublicLocaleDestination|navigator\.language/);
 const canonicalExpression=main.match(/const kooloCanonicalDestination=([\s\S]*?);/);
 const destinationExpression=main.match(/const destination=([^;]+);/);
 assert.ok(canonicalExpression&&destinationExpression,"startup must compose hostname routing before hydration");
 const canonical=new Function("window","return "+canonicalExpression[1]+";");
 const policy=stripTypeScriptTypes(read("web-spa/src/lib/fortuneDomain.ts")).replace(/\bexport (?=(?:const|function)\b)/g,"");
 const fortuneDomainDestination=new Function(policy+"\nreturn fortuneDomainDestination;")();
 const chooseDestination=new Function("kooloCanonicalDestination","fortuneDomainDestination","window","languagePrefix","return "+destinationExpression[1]+";");
 const destination=(url,prefix)=>{
  const location=new URL(url);
  return chooseDestination(canonical({location}),fortuneDomainDestination,{location},prefix);
 };
 for(const origin of ["https://koolo.app","https://www.3sssi.com","https://example.pages.dev"]){
  for(const [pathname,prefix] of [["/",undefined],["/teacher",undefined],["/ja/explore","/ja"],["/en/fortune?daily=1#chart","/en"]]){
   assert.equal(destination(origin+pathname,prefix),null,"no locale redirect: "+origin+pathname);
  }
 }
 for(const [pathname,prefix] of [["/",undefined],["/ja/explore?daily=1#chart","/ja"],["/en/fortune","/en"]]){
  assert.equal(destination("https://www.koolo.app"+pathname,prefix),"https://koolo.app"+pathname,"www canonical destination takes priority");
 }
 const location=new URL("https://www.koolo.app/en/fortune");
 assert.equal(chooseDestination(canonical({location}),()=>{throw Error("canonical redirect must short-circuit");},{location},"/en"),"https://koolo.app/en/fortune");
 assert.equal(destination("https://fortune.koolo.app/?daily=1#chart",undefined),"https://fortune.koolo.app/fortune?daily=1#chart");
 assert.equal(destination("https://fortune.koolo.app/ja/?daily=1#chart","/ja"),"https://fortune.koolo.app/ja/fortune?daily=1#chart");
 assert.equal(destination("https://fortune.koolo.app/en/fortune/purchases/book","/en"),null);
 assert.equal(destination("https://fortune.koolo.app/ja/explore?daily=1#chart","/ja"),"https://koolo.app/ja/explore?daily=1#chart");
 assert.match(main,/if\(destination\)\{\s*window\.location\.replace\(destination\);\s*\}\s*else\s*\{[\s\S]*?void localeResourcesReady\.then\(/,"hostname redirect must precede hydration");
 assert.doesNotMatch(read("web-spa/src/i18n/index.ts"),/navigator\.languages?/);
});

test("only an intentional language picker choice persists, and Teacher target language stays separate",()=>{
 const index=read("web-spa/src/i18n/index.ts");
 const switcher=read("web-spa/src/i18n/LanguageSwitcher.tsx");
 assert.doesNotMatch(index,/localStorage\.setItem\(UI_LOCALE_KEY/);
 assert.match(switcher,/localStorage\.setItem\(UI_LOCALE_KEY,next\)/);
 assert.match(switcher,/rememberManualChoice\(next\)/);
 assert.doesNotMatch(switcher,/setTargetLanguage/);
});
