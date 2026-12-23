const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");

test("first browser render resolves the same locale and catalog scope as SSG",()=>{
 const client=read("web-spa/src/i18n/index.ts");
 const ssg=read("web-spa/src/ssg-entry.tsx");
 const entry=read("web-spa/src/main.tsx");
 assert.match(ssg,/await loadUiLocale\(locale,usesSharedBaseCatalogs\(path\)\);\s*await i18n\.changeLanguage\(locale\)/);
 assert.match(client,/return usesSharedBaseCatalogs\(path\)/);
 assert.match(client,/localeResourcesReady=loadUiLocale\(activeLocale,initialHomeRoute\(\)\)\.then\(async\(\)=>\{\s*await i18n.changeLanguage\(activeLocale\)/);
 assert.match(entry,/localeResourcesReady\.then\(async\(\)=>\{[\s\S]*?hydrateRoot\(root,app\)/);
 assert.match(client,/homeOnly\?homeNamespaces:namespaceNames/);
 assert.doesNotMatch(client,/^import .* from "\.\/locales\/(?:en|ja)\//m);
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 assert.equal(locales.length,12);
 assert.ok(locales.some(locale=>locale.code==="zh-CN"));
 const published=JSON.parse(read("config/seo-international.json")).pages;
 assert.ok(published.some(page=>page.locale==="ja"&&page.path==="/"));
 for(const route of ["/en/","/ja/","/en/fortune/"]){
  assert.ok(["/en/","/en/fortune/"].includes(route)||published.some(page=>"/"+page.locale+(page.path==="/"?"/":page.path+"/")===route));
 }
});

test("adding a dynamic catalog requires reselecting language to refresh resolvedLanguage",async()=>{
 const i18next=require("i18next");
 for(const locale of ["en","ja"]){
  const instance=i18next.createInstance();
  await instance.init({
   lng:locale,
   fallbackLng:{"zh-TW":["zh-TW"],default:["en","zh-TW"]},
   supportedLngs:["zh-TW","en","ja"],
   ns:["home"],defaultNS:"home",initImmediate:false,
   resources:{"zh-TW":{home:{headline:"繁中"}}}
  });
  assert.equal(instance.resolvedLanguage,"zh-TW",locale+" starts with the bundled fallback");
  instance.addResourceBundle(locale,"home",{headline:locale==="ja"?"日本語":"English"},true,true);
  assert.equal(instance.resolvedLanguage,"zh-TW",locale+" stays stale after addResourceBundle");
  await instance.changeLanguage(locale);
  assert.equal(instance.resolvedLanguage,locale,locale+" resolves after changeLanguage");
  assert.equal(instance.t("headline"),locale==="ja"?"日本語":"English");
 }
});

test("production browser smoke detects minified React #418 on all affected SSG routes",()=>{
 const smoke=read("tests/cloudflare-browser-smoke.mjs");
 assert.match(smoke,/Minified React error #\(\?:418\|423\|425\)/);
 for(const route of ["/en/","/ja/","/en/fortune/"])assert.ok(smoke.includes('"'+route+'"'),route+" must be checked");
});

test("Fortune subdomain hydrates matching SSG snapshots with the same guards as the main site",()=>{
 const entry=read("web-spa/src/main.tsx");
 assert.match(entry,/if\(!legacy&&prerenderedPath===pathname&&!alternateHub&&!alternateCourse\)\{\s*markHomeStartup\("hydrate-requested"\);\s*hydrateRoot\(root,app\);\s*\}else\{\s*markHomeStartup\("client-render-requested"\);\s*createRoot\(root\)\.render\(app\);/);
 assert.doesNotMatch(entry,/if\([^)]*isFortuneDomain\(\)[^\n]*prerenderedPath===pathname/);
 assert.match(entry,/const initialHome=!legacy&&!isFortuneDomain\(\)&&initialPath==="\/";/);
 assert.match(entry,/if\(initialHome\)\{\s*markHomeStartup\("home-module-start"\);\s*void preloadInitialHome\(\)/);
});
