const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync("web-spa/src/lib/adminDisplayAccess.ts","utf8");
function compile(fetch,clock){
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^export /gm,"");
 return new Function("fetch","Date",js+"\nreturn {fetchAdminDisplayAccess,invalidateAdminDisplayAccess};")(fetch,clock);
}
test("admin UI shares one GET and a 15-second boolean snapshot",async()=>{
 let now=1000,calls=0,admin=true,release;
 const gate=new Promise(resolve=>{release=resolve});
 const {fetchAdminDisplayAccess:get}=compile(async(url,options)=>{
  calls++;assert.equal(url,"/api/usage/admin");assert.deepEqual(options,{credentials:"same-origin",cache:"no-store"});
  await gate;return {ok:true,json:async()=>({admin})};
 },{now:()=>now});
 const a=get(),b=get();assert.equal(calls,1);release();assert.equal(await a,true);assert.equal(await b,true);
 admin=false;assert.equal(await get(),true);now+=15000;assert.equal(await get(),false);assert.equal(calls,2);
});
test("logout discards old admin result; transport errors are not cached",async()=>{
 let calls=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const {fetchAdminDisplayAccess:get,invalidateAdminDisplayAccess:invalidate}=compile(async()=>{
  calls++;if(calls===1){await gate;return {ok:true,json:async()=>({admin:true})}}
  if(calls===2)throw Error("offline");
  return {ok:true,json:async()=>({admin:false})};
 },{now:()=>1000});
 const old=get();invalidate();assert.equal(await get(),false);assert.equal(await get(),false);release();assert.equal(await old,false);assert.equal(await get(),false);assert.equal(calls,3);
});
test("only UI hints are cached; sensitive checks stay fresh",()=>{
 const read=p=>fs.readFileSync("web-spa/src/"+p,"utf8");
 for(const p of ["pages/KooloAdminEntry.tsx","labs/AiTalkLabEntry.tsx","teacher/InlineTeacherBoard.tsx"])assert.match(read(p),/fetchAdminDisplayAccess\(\)/);
 for(const p of ["analytics/PromptInspectorPage.tsx","live/adminLiveModel.ts"]){
  assert.match(read(p),/fetch\("\/api\/usage\/admin"/);assert.doesNotMatch(read(p),/fetchAdminDisplayAccess/);
 }
 assert.match(read("pages/AccountPage.tsx"),/invalidateAdminDisplayAccess\(\)/);
});
