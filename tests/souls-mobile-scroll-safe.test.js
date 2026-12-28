const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const controls=read("web-spa/src/souls/SoulTransformControls.tsx");
const number=read("web-spa/src/souls/SoulNumberStepper.tsx");
const mask=read("web-spa/src/souls/SoulMaskEditor.tsx");

test("no draggable range sliders in either portrait placement or brush controls",()=>{
 assert.doesNotMatch(controls,/<input[^>]*type="range"/);
 assert.doesNotMatch(mask,/<input[^>]*type="range"/);
 assert.match(controls,/<SoulNumberStepper\b/g);
 assert.match(mask,/<SoulNumberStepper\b/);
 assert.match(number,/onClick=\{\(\)=>adjust\(-1\)\}/);
 assert.match(number,/onClick=\{\(\)=>adjust\(1\)\}/);
 assert.match(number,/min:number;max:number;step:number/);
 assert.match(number,/Math\.max\(min,Math\.min\(max/);
 assert.match(number,/aria-label=\{label\+/);
});

test("placement controls start collapsed and need an explicit gesture button",()=>{
 assert.match(controls,/return <details className="souls-transform-controls"/);
 assert.doesNotMatch(controls,/<details[^>]*\sopen(?:\s|>|=)/);
 assert.match(controls,/gestureEnabled=false/);
 assert.match(controls,/className="souls-gesture-toggle"/);
 assert.match(controls,/aria-pressed=\{gestureEnabled\}/);
 assert.match(controls,/onClick=\{\(\)=>onGestureEnabledChange\(!gestureEnabled\)\}/);
 assert.match(controls,/if\(!e\.currentTarget\.open\)onGestureEnabledChange\(false\)/);
 assert.match(controls,/disabled=\{!faceVisible\}/);
});
