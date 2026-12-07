import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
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

test("admin checkout telemetry observes the exact native link and cleans up without intercepting navigation",()=>{
 const source=readFileSync(new URL("../web-spa/src/analytics/useCommerceOffer.ts",import.meta.url),"utf8");
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import .*;$/gm,"").replace("export function useCommerceOffer","function useCommerceOffer");
 const page=readFileSync(new URL("../web-spa/src/pages/VoiceCreditsPage.tsx",import.meta.url),"utf8");
 const hrefExpression=page.match(/const checkoutHref=(.*);/);
 assert.ok(hrefExpression,"checkout href must be derived from the selected language");
 assert.match(hrefExpression[1],/encodeURIComponent\(i18n\.resolvedLanguage\|\|i18n\.language\|\|"zh-TW"\)/);
 assert.match(page,/useCommerceOffer\(admin&&state==="ready"&&wallet!==null,"voice_admin",checkoutHref\)/);
 assert.match(page,/<a className="btn" href=\{checkoutHref\}>/);
 const checkoutHref=new Function("i18n","return "+hrefExpression[1]);
 assert.equal(checkoutHref({resolvedLanguage:"ja-JP",language:"en"}),"/api/voice/checkout?locale=ja-JP");
 assert.equal(checkoutHref({language:"en"}),"/api/voice/checkout?locale=en");
 assert.equal(checkoutHref({}),"/api/voice/checkout?locale=zh-TW");
 const observed=[],effects=[],clicks=[];
 const link=(href)=>({
  getAttribute:()=>href,
  addEventListener(type,fn,options){observed.push({href,type,fn,options});},
  removeEventListener(type,fn){observed.push({href,type,fn,removed:true});}
 });
 const japanese=checkoutHref({resolvedLanguage:"ja-JP"});
 const english=checkoutHref({resolvedLanguage:"en"});
 const node={querySelectorAll:()=>[link("/other"),link("/api/voice/checkout"),link(english),link(japanese)]};
 const build=new Function("useEffect","useRef","trackUsageEvent","IntersectionObserver",js+"\nreturn useCommerceOffer;");
 const useOffer=build(effect=>effects.push(effect),initial=>({current:initial===null?node:initial}),(...args)=>clicks.push(args),undefined);
 useOffer(false,"voice_admin",japanese);
 effects.splice(0).forEach(effect=>effect());
 assert.equal(observed.length,0);
 useOffer(true,"voice_admin",checkoutHref({resolvedLanguage:"ko"}));
 effects.splice(0).forEach(effect=>effect());
 assert.equal(observed.length,0,"an absent exact locale link must not fall back to another link");
 const verifyMountAndCleanup=(href)=>{
  const offset=observed.length;
  const cleanups=effects.splice(0).map(effect=>effect());
  assert.equal(observed.length,offset+1);
  assert.equal(observed[offset].href,href);
  assert.equal(observed[offset].type,"click");
  assert.equal(observed[offset].options.passive,true);
  observed[offset].fn({preventDefault(){throw Error("must not intercept native navigation")}});
  cleanups.forEach(fn=>fn?.());
  assert.equal(observed.length,offset+2);
  assert.deepEqual(observed[offset+1],{href,type:"click",fn:observed[offset].fn,removed:true});
 };
 useOffer(true,"voice_admin",japanese);
 verifyMountAndCleanup(japanese);
 useOffer(true,"voice_admin",english);
 verifyMountAndCleanup(english);
 assert.deepEqual(clicks,[["commerce_buy_click","voice_admin"],["commerce_buy_click","voice_admin"]]);
});
