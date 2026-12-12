const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const vm=require("node:vm");
const source=readFileSync("web-spa/src/runtime/buildUpdates.ts","utf8");
function fixture(fetch){
 let now=10000;
 const code=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import .*;$/gm,"").replace(/^export /gm,"").replaceAll("import.meta.env.BASE_URL",JSON.stringify("/"));
 const ctx={fetch,AbortController,Date:{now:()=>now,parse:Date.parse},document:{visibilityState:"visible"},navigator:{onLine:true},__CREW_BUILD_INFO__:{buildId:"old"}};
 const check=vm.runInNewContext(code+"\ncheckCrewBuild",ctx);
 return {check,advance:ms=>{now+=ms},ctx};
}
const info={schema:1,buildId:"new",builtAt:"2026-12-12T00:00:00Z",commit:null,version:null,environment:"Production"};
const response=()=>({ok:true,json:async()=>info});
test("focus and visibility checks coalesce only after a successful public version response",async()=>{
 let calls=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const f=fixture(async()=>{calls++;await gate;return response()});
 const first=f.check();await f.check();assert.equal(calls,1);release();await first;
 await f.check();f.advance(4999);await f.check();assert.equal(calls,1);
 f.advance(1);await f.check();assert.equal(calls,2);
});
test("failure and invalid version responses never block immediate recovery",async()=>{
 let calls=0;
 const f=fixture(async()=>{calls++;if(calls===1)throw Error("offline");if(calls===2)return {ok:true,json:async()=>({})};return response()});
 await f.check();await f.check();await f.check();await f.check();assert.equal(calls,3);
 f.advance(90000);f.ctx.document.visibilityState="hidden";await f.check();assert.equal(calls,3);
});
