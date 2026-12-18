const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
test("homepage entry excludes inactive English and product-only base catalogs",()=>{
 const source=read("web-spa/src/i18n/index.ts");
 assert.doesNotMatch(source,/^import .* from "\.\/locales\/(?:en\/|zh-TW\/(?:story|fortune)\.json)/m);
 assert.match(source,/locale==="zh-TW"\?\["zh-TW"\]/);
 assert.match(source,/homeOnly\?homeNamespaces:namespaceNames/);
 assert.match(source,/loadUiLocale\(activeLocale,initialHomeRoute\(\)\)/);
 assert.match(source,/loadUiLocale\("en",initialHomeRoute\(\)\)/);
 assert.match(source,/locale==="en"\?\["en","zh-TW"\]/);
 assert.match(read("web-spa/src/App.tsx"),/pendingProductCatalogs\(\)/);
 assert.match(read("web-spa/src/ssg-entry.tsx"),/loadUiLocale\(locale,usesSharedBaseCatalogs\(path\)\)/);
 assert.match(read("web-spa/src/pages/HomePage.tsx"),/warmAdjacentPrimaryRoutes\("\/"\)/);
 assert.doesNotMatch(read("web-spa/src/pages/primaryRouteWarmup.ts"),/warmProductCatalogs\(\)/);
});

test("primary hubs skip unrelated product catalogs in SPA and direct entry",()=>{
 const source=read("web-spa/src/i18n/index.ts");
 const predicate=source.match(/export function usesSharedBaseCatalogs\(pathname:string\):boolean\{([\s\S]*?)\n\}/);
 assert.ok(predicate);
 const shared=new Function("pathname",predicate[1]);
 for(const path of ["/","/learn","/learn/","/chat","/explore","/me","/teacher/live","/teacher/live/","/teacher/pronunciation"])assert.equal(shared(path),true,path);
 for(const path of ["/story","/fortune","/teacher/course","/teacher/fortune","/settings","/account","/learn/other"])assert.equal(shared(path),false,path);
 assert.match(source,/return usesSharedBaseCatalogs\(path\)/);
 assert.match(read("web-spa/src/App.tsx"),/usesSharedBaseCatalogs\(pathname\) \? children : <ProductCatalogGate>/);
});


test("eager Traditional Chinese base catalogs do not also enter the dynamic import graph",()=>{
 const source=read("web-spa/src/i18n/index.ts");
 const pattern=source.match(/const localeImports=import\.meta\.glob\((\[[^\]]+\])/);
 assert.ok(pattern,"explicit positive and negative Vite glob patterns");
 const [include,exclude]=JSON.parse(pattern[1]);
 assert.equal(include,"./locales/*/{common,home,settings,teacher,friends,story,fortune}.json");
 assert.equal(exclude,"!./locales/zh-TW/{common,home,settings,teacher,friends}.json");
 const eager=[...source.matchAll(/^import (\w+) from "\.\/locales\/zh-TW\/([^"]+)\.json";$/gm)].map(match=>match[2]);
 assert.deepEqual(eager.sort(),["common","friends","home","settings","teacher"]);
 assert.match(source,/"zh-TW":bundledZhBase/);
 // Home photo copy must remain route-scoped, including the Traditional Chinese catalog.
 assert.doesNotMatch(source,/^import .* from "\.\/locales\/.*\/homePhoto\.json"/m);
 assert.match(source,/namespace==="homePhoto"\?\(\)=>import\("\.\/homePhotoCatalog"\)/);
 assert.doesNotMatch(source,/^import .* from "\.\/locales\/.*\/lesson\.json"/m);
 assert.match(source,/const routeNamespaceImports=import\.meta\.glob\("\.\/locales\/\*\/\{[^}]*lesson[^}]*\}\.json",\{import:"default"\}\)/);
 assert.match(source,/namespace==="gifts"\?\(\)=>import\("\.\/giftCatalog"\)/);
 assert.doesNotMatch(source,/import\.meta\.glob[^\n]*gifts/);
 const gifts=read("web-spa/src/i18n/giftCatalog.ts");
 assert.match(gifts,/import\.meta\.glob\("\.\/locales\/\*\/gifts\.json"/);
 const photoCatalog=read("web-spa/src/i18n/homePhotoCatalog.ts");
 assert.match(photoCatalog,/import\.meta\.glob\("\.\/locales\/\*\/homePhoto\.json",\{import:"default"\}\)/);
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/VoicePortalPage=lazy\(\(\)=>withNamespace\("homePhoto",import\("\.\/pages\/VoicePortalPage"\)\)\)/);
 assert.match(app,/FriendLivePage=lazy\(\(\)=>withNamespace\(\["voice","homePhoto","lesson","gifts"\],import\("\.\/friends\/FriendLivePage"\)\)/);
 for(const locale of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-CN","zh-TW"]){
  const root="web-spa/src/i18n/locales/"+locale+"/";
  assert.equal(JSON.parse(read(root+"home.json")).photoEntry,undefined);
  assert.ok(JSON.parse(read(root+"homePhoto.json")).photoEntry.cta);
 }
 assert.match(source,/i18n\.addResourceBundle\(locale,namespace,bundledZhBase\[namespace\],true,true\)/);
});
