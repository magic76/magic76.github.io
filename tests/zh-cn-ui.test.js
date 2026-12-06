const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("Simplified Chinese is a selectable non-indexed locale independent of the target language",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 assert.deepEqual(locales.find(x=>x.code==="zh-CN"),{code:"zh-CN",label:"简体中文",stage:"priority"});
 assert.match(read("web-spa/src/i18n/localeCatalog.ts"),/hans\|cn\|sg[^\n]+return "zh-CN"/);
 assert.match(read("web-spa/src/i18n/localeCatalog.ts"),/localeFromPublicPath\(pathname\)\|\|"zh-TW"/);
 assert.ok(!read("web-spa/src/i18n/LanguageSwitcher.tsx").includes("setTargetLanguage"));
 const dir="web-spa/src/i18n/locales/";
 for(const name of fs.readdirSync(path.join(root,dir,"en")).filter(n=>n.endsWith(".json"))){
  const zh=JSON.parse(read(dir+"zh-TW/"+name)),cn=JSON.parse(read(dir+"zh-CN/"+name));
  assert.notDeepEqual(cn,zh,name);
 }
});
