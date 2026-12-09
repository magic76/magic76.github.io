"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
test("public home passes unchanged through Fortune Pages middleware; API routes stay active",async()=>{
 const routes=JSON.parse(fs.readFileSync(path.join(root,"_routes.json"),"utf8"));
 assert.ok(routes.include.includes("/"));
 assert.ok(!routes.include.includes("/*"));
 assert.ok(!fs.existsSync(path.join(root,"functions/_middleware.ts")));
 const middleware=fs.readFileSync(path.join(root,"functions/_middleware.js"),"utf8");
 assert.match(middleware,/import \{handleFortuneSite\} from "\.\.\/server\/fortune-cutover\.mjs";/);
 assert.match(middleware,/export const onRequest=handleFortuneSite;/);
 const {handleFortuneSite}=await import("../server/fortune-cutover.mjs");
 const locales=["en","ja","es","pt-BR","id","fr","de","ko","vi","th","zh-CN","zh-TW"];
 const homePaths=["/",...locales.flatMap(locale=>["/"+locale,"/"+locale+"/"])];
 const active={KOOLO_FORTUNE_CUTOVER:"true",KOOLO_FORTUNE_SUBDOMAIN_CHECKOUT:"true",KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"};
 for(const route of homePaths){
  assert.ok(routes.include.includes(route),route);
  for(const env of [{},active])for(const method of ["GET","HEAD"]){
   const request=new Request("https://koolo.app"+route+"?source=test",{method,headers:{"Accept-Language":"ja-JP","Cookie":"locale=en"}});
   const response=new Response(method==="HEAD"?null:"<html>original homepage</html>",{headers:{"Content-Type":"text/html","Cache-Control":"public, max-age=60","ETag":"original"}});
   let calls=0;
   const result=await handleFortuneSite({request,env,next:(...args)=>{assert.equal(args.length,0,"request must not be rewritten");calls++;return response;}});
   assert.equal(calls,1,"exactly one next() call: "+route);
   assert.equal(result,response,"return the original response: "+route);
   assert.equal(result.status,200);
   assert.equal(result.headers.get("Location"),null);
   assert.equal(result.headers.get("ETag"),"original");
   assert.equal(result.headers.get("Cache-Control"),"public, max-age=60");
   assert.equal(await result.text(),method==="HEAD"?"":"<html>original homepage</html>");
  }
 }
 for(const route of ["/api/usage/*","/api/books","/api/auth/*","/api/membership/*","/api/fortune/*","/api/voice/*"])assert.ok(routes.include.includes(route),route);
});
test("language picker still navigates on explicit choice without an edge cookie",()=>{
 const switcher=fs.readFileSync(path.join(root,"web-spa/src/i18n/LanguageSwitcher.tsx"),"utf8");
 assert.doesNotMatch(switcher,/document\.cookie=/);
 assert.match(switcher,/localePrefix\(next\)/);
 assert.match(switcher,/window\.location\.replace\(path\+location\.search\+location\.hash\)/);
});
