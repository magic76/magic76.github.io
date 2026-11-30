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
