import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const source=readFileSync(new URL("../web-spa/src/components/zoeAdminAccess.ts",import.meta.url),"utf8");
const {createZoeAdminCheck}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(source)).toString("base64"));
const cache=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}};
const response=(ok,body)=>({ok,json:async()=>body});
test("Zoe gate requires OK JSON rows and deduplicates concurrent and later checks",async()=>{
 const session=cache();let calls=0;
 const check=createZoeAdminCheck(()=>session,async(url,options)=>{calls++;assert.equal(url,"/api/usage/report?days=1");assert.deepEqual(options,{credentials:"same-origin",cache:"no-store"});return response(true,{rows:[]})});
 assert.deepEqual(await Promise.all([check(),check()]),[true,true]);assert.equal(await check(),true);assert.equal(calls,1);
 assert.equal(await createZoeAdminCheck(()=>session,async()=>{throw Error("should not probe")})(),true);
});
test("Zoe gate denies 403, HTML login redirects, wrong shape and network errors; denial is cached",async()=>{
 for(const probe of [async()=>response(false,{rows:[]}),async()=>({ok:true,json:async()=>{throw new SyntaxError("HTML")}}),async()=>response(true,{}),async()=>response(true,{rows:{}}),async()=>response(true,null),async()=>{throw Error("network")}]){
  const session=cache();assert.equal(await createZoeAdminCheck(()=>session,probe)(),false);let calls=0;
  assert.equal(await createZoeAdminCheck(()=>session,async()=>{calls++;return response(true,{rows:[]})})(),false);assert.equal(calls,0);
 }
});
test("Zoe gate remains fail closed without sessionStorage",async()=>{
 const noStorage=()=>{throw Error("storage disabled")};let calls=0;
 const check=createZoeAdminCheck(noStorage,async()=>{calls++;throw Error("network")});assert.equal(await check(),false);assert.equal(await check(),false);assert.equal(calls,1);
});
