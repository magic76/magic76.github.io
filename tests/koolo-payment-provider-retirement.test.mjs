import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("all retired sandbox endpoints refuse requests even with old enabled settings",async()=>{
 for(const name of ["test-action","test-config","test-notify","test-order","test-orders","test-status"]){
  const {onRequest}=await import("../functions/api/fortune/ecpay/"+name+".js");
  for(const method of ["GET","POST"]){
   const env=new Proxy({},{get(){throw Error("Retired endpoint must not access runtime bindings")}});
   const response=await onRequest({request:new Request("https://koolo.app/api/fortune/ecpay/"+name,{method}),env});
   assert.equal(response.status,410,name);
   assert.equal((await response.json()).error,"PAYMENT_PROVIDER_RETIRED");
  }
 }
});
test("NewebPay is the default and provider-less legacy POSTs cannot be converted into charges",()=>{
 const handler=readFileSync(new URL("../functions/admin/payment-test.js",import.meta.url),"utf8");
 assert.doesNotMatch(handler,/koolo-ecpay-live-test|liveTestPost\(/);
 assert.match(handler,/provider\(context\)===null\|\|provider\(context\)==="newebpay"/);
 assert.match(handler,/onRequestPost=context=>provider\(context\)==="newebpay"\?newebpayTestPost/);
 assert.match(handler,/status:410/);
 const page=readFileSync(new URL("../server/koolo-newebpay-live-test.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(page,/>綠界<\/a>/);
 const legacy=readFileSync(new URL("../functions/api/fortune/ecpay/live-test-notify.js",import.meta.url),"utf8");
 assert.match(legacy,/liveTestNotify/,"existing real receipts remain verifiable");
});
