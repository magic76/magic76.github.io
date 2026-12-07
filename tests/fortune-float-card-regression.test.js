const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");

const source=fs.readFileSync(path.join(__dirname,"../web-spa/src/fortune/displayNumber.ts"),"utf8");
const code=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^export /gm,"");
const formatFortuneProse=Function(code+"\nreturn formatFortuneProse;")();

test("existing AI explanations do not show binary float tails",()=>{
 const text="而，五行能量中火元素高達3.3999999999999995，而金元素僅為1.1。";
 assert.equal(formatFortuneProse(text),"而，五行能量中火元素高達3.4，而金元素僅為1.1。");
 assert.equal(formatFortuneProse("元素 0.30000000000000004"),"元素 0.3");
});
test("precision-bearing content is not indiscriminately rounded",()=>{
 assert.equal(formatFortuneProse("12.123456789123456"),"12.123456789123456");
 assert.equal(formatFortuneProse("2026-11-09 11:23"),"2026-11-09 11:23");
});
test("Card keeps sourced personal traits but excludes private chart and overprecise values",()=>{
 const canvas=fs.readFileSync(path.join(__dirname,"../web-spa/src/fortune/fortuneCardCanvas.ts"),"utf8");
 assert.match(canvas,/model\.identity/);
 assert.match(canvas,/fitted\(ctx,labels\.talent,540/);
 assert.match(canvas,/label:labels\.style,value:profile\.style,size:42,weight:600/);
 assert.match(canvas,/label:labels\.contrast,value:profile\.contrast,size:38,weight:400/);
 assert.match(canvas,/fortuneShareProfile\(locale,model\.id,model\.identity\?\.rule\)/);
 assert.match(canvas,/personalFields\(ctx,fields,paint\)/);
 assert.doesNotMatch(canvas,/invite\.fallback/);
 assert.doesNotMatch(canvas,/model\.identity\?\.(evidence|behavior|tension|core)|model\.tagline/);
 assert.match(canvas,/3sssi\.com\/fortune|model\.cta/);
 assert.doesNotMatch(canvas,/weightedFiveElements|reading\.profile|birthDate|birthTime/);
});
