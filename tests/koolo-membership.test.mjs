import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {onRequest} from "../functions/api/membership/index.js";

test("retired subscription endpoint cannot grant any plan or read the database",async()=>{
 const env=new Proxy({},{get(){throw Error("retired subscription must not access runtime bindings")}});
 for(const origin of ["https://koolo.app","https://example.com"]){
  for(const method of ["GET","POST"]){
   for(const cookie of ["","__Host-crew_session="+"a".repeat(43)]){
    const response=await onRequest({request:new Request(origin+"/api/membership",{method,headers:{Cookie:cookie}}),env});
    assert.equal(response.status,410);
    assert.equal(response.headers.get("Cache-Control"),"no-store");
    assert.deepEqual(await response.json(),{error:"SUBSCRIPTION_NOT_AVAILABLE"});
   }
  }
 }
});
test("subscription diagnostics are retired but one-time orders and account login remain",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.doesNotMatch(read("web-spa/src/analytics/UsageDashboardPage.tsx"),/MembershipDiagnosticsPanel/);
 assert.match(read("functions/api/membership/orders.js"),/purchaseOrders/);
 assert.match(read("server/koolo-purchase-status.mjs"),/checkoutEnabled:false/);
 const routes=JSON.parse(read("_routes.json"));
 assert.ok(routes.include.includes("/api/auth/*"));
 assert.ok(routes.include.includes("/api/membership/*"));
 assert.ok(routes.include.includes("/api/voice/*"));
});
