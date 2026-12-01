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
 assert.match(read("web-spa/src/ssg-entry.tsx"),/loadUiLocale\(locale,path==="\/"\)/);
 assert.match(read("web-spa/src/pages/HomePage.tsx"),/warmAdjacentPrimaryRoutes\("\/"\)/);
 assert.doesNotMatch(read("web-spa/src/pages/primaryRouteWarmup.ts"),/warmProductCatalogs\(\)/);
});
