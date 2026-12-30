const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const compose=vm.runInNewContext(stripTypeScriptTypes(read("web-spa/src/live/composePrompt.ts"),{mode:"strip"}).replace(/^export /gm,"")+"\ncomposePrompt;");
test("prompt assembly retains the last identical block and leaves dynamic content untouched",()=>{
 const data='User data: {"text":"line 1\\nline 2"}';
 assert.equal(compose(["language","persona","","language",data]),["persona","language",data].join("\n"));
 assert.equal(compose(["a\nb","a","b"," a "]),"a\nb\na\nb\n a ");
 assert.equal(compose([]),"");
});
test("live recovery takes roleplay from typed session config, not model prose",()=>{
 const hook=read("web-spa/src/live/useLiveSession.ts")+"\n"+read("web-spa/src/live/liveSessionHelpers.ts");
 assert.match(hook,/roleplay\?:boolean/);
 assert.match(hook,/const roleplay=configRef\.current\.roleplay\?\?/);
 assert.doesNotMatch(hook,/\/NOT a language tutor\/\.test/);
 assert.match(read("web-spa/src/teacher/LivePage.tsx"),/roleplay:isRoleplay/);
});
