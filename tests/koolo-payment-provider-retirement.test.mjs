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

test("retired sandbox module exposes only the shared CheckMacValue helper",async()=>{
 const stage=await import("../server/koolo-ecpay-stage.mjs");
 assert.deepEqual(Object.keys(stage),["ecpayCheckMac"]);
 const source=readFileSync(new URL("../server/koolo-ecpay-stage.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(source,/\b(?:stageConfig|stageOrder|stageOrders|stageOrderStatus|stageNotify|stageOrderAction|stageQuery|compactFacts|buildTestReport)\b/);
 const fields={TradeDesc:"促銷方案",PaymentType:"aio",MerchantTradeDate:"2023/03/12 15:30:23",
  MerchantTradeNo:"ecpay20230312153023",MerchantID:"3002607",
  ReturnURL:"https://www.ecpay.com.tw/receive.php",ItemName:"Apple iphone 15",
  TotalAmount:"30000",ChoosePayment:"ALL",EncryptType:"1"};
 assert.equal(await stage.ecpayCheckMac(fields),"6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840");
});
