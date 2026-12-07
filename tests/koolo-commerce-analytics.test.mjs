import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {writePaidEvent} from "../server/koolo-fortune-paid-analytics.mjs";
const id="12345678-1234-4234-8234-123456789012";
test("voice settlement events use the existing private dataset and cannot masquerade as book events",()=>{
 const points=[],env={ANALYTICS_ENGINE:{writeDataPoint:p=>points.push(p)}};
 assert.equal(writePaidEvent(env,"voice_paid_payment_success",{mode:"voice",orderId:id,amountTwd:10,adminTest:true}),true);
 assert.equal(writePaidEvent(env,"voice_paid_credit_granted",{mode:"voice",orderId:id,amountTwd:10,adminTest:true}),true);
 assert.equal(writePaidEvent(env,"voice_paid_payment_success",{mode:"bazi",orderId:id,amountTwd:10}),false);
 assert.equal(writePaidEvent(env,"fortune_paid_payment_success",{mode:"voice",orderId:id,amountTwd:10}),false);
 assert.equal(points.length,2);
 assert.equal(points[0].blobs[2],"voice");
 assert.equal(points[0].blobs[7],"admin_test");
 assert.equal(points[0].blobs[6],points[1].blobs[6]);
 assert.equal(points[0].doubles[1],10);
});
test("commerce observations distinguish browser interactions from verified money and keep period rollups independent of the detail limit",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.ok(read("functions/api/usage/event.ts").includes('value.event.startsWith("voice_paid_")'));
 assert.ok(read("web-spa/src/analytics/useCommerceOffer.ts").includes("intersectionRatio>=0.25"));
 const report=read("functions/api/usage/report.ts");
 assert.ok(report.includes("GROUP BY event, mode, audience LIMIT 250"));
 assert.ok(report.includes("blob8 IN ('public','admin_test')"));
 const orders=read("server/koolo-newebpay-orders.mjs");
 assert.ok(orders.includes('if(result[0]?.meta?.changes===1)writePaidEvent(env,"voice_paid_payment_success"'));
 assert.ok(orders.includes('if(result[2]?.meta?.changes===1&&result[3]?.meta?.changes===1)writePaidEvent(env,"voice_paid_credit_granted"'));
});
