const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
test("both home layouts share exactly the same destination objects, with their original order",async()=>{
 const code=stripTypeScriptTypes(readFileSync("web-spa/src/pages/homeShortcuts.ts","utf8"),{mode:"strip"});
 const {HOME_SHORTCUTS:mobile,DESKTOP_HOME_SHORTCUTS:desktop}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
 assert.deepEqual(mobile.map(({id,to,icon,event})=>[id,to,icon,event]),[
  ["friends","/chat","chat","friend"],["teacher","/learn","teacher","learn"],["games","/games","play","play"],["fortune","/fortune","fortune","fortune"],["shorts","/teacher/shorts","image","shorts"],["scenarios","/teacher/course","scene","learn"]
 ]);
 assert.deepEqual(desktop,[mobile[1],mobile[0],...mobile.slice(2)]);
 for(const entry of desktop)assert.ok(mobile.includes(entry));
});

test("both home layouts expose the same optional public links outside primary action cards",()=>{
 const read=path=>readFileSync(path,"utf8");
 const mobile=read("web-spa/src/pages/MobileHomePage.tsx"),desktop=read("web-spa/src/pages/DesktopHomePage.tsx");
 const links=read("web-spa/src/pages/HomeProductLinks.tsx"),css=read("web-spa/src/pages/home.css");
 assert.match(mobile,/<HomeProductLinks\/>\s*<section className="cmh-apps"/);
 assert.match(desktop,/<HomeProductLinks\/>\s*<Link className="kdh-pronunciation-banner"/);
 assert.equal((mobile.match(/<HomeProductLinks\/>/g)||[]).length,1);
 assert.equal((desktop.match(/<HomeProductLinks\/>/g)||[]).length,1);
 assert.match(links,/to="\/features\/"[^>]*>/);
 assert.match(links,/const guide="\/guides\/gemini-key-for-ai-practice\/"/);
 assert.match(links,/locale==="zh-TW"\|\|locale==="zh-CN"\?"":"\/en"/);
 assert.match(links,/href=\{guideHref\}/);
 assert.doesNotMatch(links,/useEffect|fetch\(|<img|<button/);
 assert.match(css,/\.crew-home-product-links\{[^}]*flex-wrap:wrap/);
 assert.match(css,/\.crew-home-product-links a\{[^}]*min-height:44px/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales){
  const info=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/home.json")).productInfo;
  assert.ok(info.about&&info.freeKey,code);
 }
});
