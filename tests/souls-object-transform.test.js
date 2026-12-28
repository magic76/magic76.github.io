const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const ts=read("web-spa/src/souls/soulTransform.ts");
const compiled=stripTypeScriptTypes(ts,{mode:"strip"})
 .replace(/\bexport\s+const\s+/g,"const ")
 .replace(/\bexport\s+function\s+/g,"function ");
const moduleBox={exports:{}};
new Function("module",compiled+"\nmodule.exports={DEFAULT_TRANSFORM,safeTransform,applyGesture,stageToObjectPoint};")(moduleBox);
const {DEFAULT_TRANSFORM,safeTransform,applyGesture,stageToObjectPoint}=moduleBox.exports;
const p=(id,x,y)=>({id,x,y});
const approx=(value,expected,tolerance=.002)=>assert.ok(Math.abs(value-expected)<tolerance,`${value} != ${expected}`);

test("old Souls without stored object transforms use identity transform",()=>{
 assert.deepEqual(safeTransform(undefined),DEFAULT_TRANSFORM);
 assert.deepEqual(safeTransform(null),DEFAULT_TRANSFORM);
});
test("invalid stored positions, scale and rotation are bounded",()=>{
 assert.deepEqual(safeTransform({x:999,y:-999,scale:100,rotation:540}),
  {x:.65,y:-.65,scale:2.8,rotation:-180});
 assert.deepEqual(safeTransform({x:NaN,y:Infinity,scale:-Infinity,rotation:NaN}),
  {x:-.65,y:-.65,scale:.5,rotation:0});
});
test("single pointer drag moves the entire photo by stage-relative distance",()=>{
 const out=applyGesture(DEFAULT_TRANSFORM,[p(1,100,160)],[p(1,150,110)],250,200);
 approx(out.x,.2);approx(out.y,-.25);approx(out.scale,1);approx(out.rotation,0);
});
test("pinch simultaneously scales, rotates and translates without drift",()=>{
 const initial={x:.05,y:-.1,scale:1.25,rotation:10};
 const out=applyGesture(initial,[p(1,100,100),p(2,200,100)],
  [p(1,85,85),p(2,235,135)],400,400);
 approx(out.x,.075);approx(out.y,-.075);
 approx(out.scale,1.25*Math.hypot(150,50)/100);
 approx(out.rotation,10+Math.atan2(50,150)*180/Math.PI);
});
test("pointer order does not matter; mismatched IDs cannot move the object",()=>{
 const a=applyGesture(DEFAULT_TRANSFORM,[p(10,40,40),p(20,140,40)],
  [p(20,160,60),p(10,60,60)],200,200);
 approx(a.x,.1);approx(a.y,.1);
 assert.deepEqual(applyGesture(DEFAULT_TRANSFORM,[p(1,0,0)],[p(2,100,100)],200,200),DEFAULT_TRANSFORM);
});
test("face editor inverts rotation, zoom and translation so eyes remain on object",()=>{
 const local=stageToObjectPoint(70,75,100,100,{x:.05,y:-.05,scale:1.5,rotation:90});
 approx(local.x,.7);approx(local.y,.4);
 const untouched=stageToObjectPoint(27,62,100,100,DEFAULT_TRANSFORM);
 approx(untouched.x,.27);approx(untouched.y,.62);
});
