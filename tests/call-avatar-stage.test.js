const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
const stage=read("web-spa/src/live/CallAvatarStage.tsx");
const renderer=read("web-spa/src/live/CallAnimatedPortrait.tsx");
const css=read("web-spa/src/live/callAvatarStage.css");
const manifests=["zoe","emma"].map(id=>JSON.parse(read("web-spa/public/assets/characters/"+id+"/manifest.json")));

test("Zoe and Emma share an accessible tap-to-expand portrait with escape and close controls",()=>{
 assert.match(stage,/aria-expanded=\{expanded&&!blocked\}/);
 assert.match(stage,/event.key==="Escape"/);
 assert.match(stage,/setExpanded\(false\)/);
 assert.match(stage,/avatarExpand.hint/);
 assert.match(stage,/localStorage.getItem\(HINT_KEY\)/);
});
test("portrait renderer validates every full-canvas layer and keeps the static photo until all layers load",()=>{
 assert.match(renderer,/manifest.id!==id/);
 assert.match(renderer,/image.width!==manifest.width\|\|image.height!==manifest.height/);
 assert.match(renderer,/createImageBitmap/);
 assert.match(renderer,/setReady\(true\)/);
 assert.match(renderer,/!ready&&<img src=\{fallback\}/);
 assert.match(renderer,/controller.abort\(\)/);
});
test("audio-driven mouth motion respects reduced motion and manifest pivots",()=>{
 assert.match(renderer,/audio.current/);
 assert.match(renderer,/manifest.mouth.pivot/);
 assert.match(renderer,/prefers-reduced-motion: reduce/);
 assert.match(renderer,/motion\|\|!Number.isFinite\(audio.current\)\?0/);
});
test("390x844 mobile expansion reserves transcript flow and cannot cover correction cards",()=>{
 assert.match(css,/\.friend-phone-stage>\.call-avatar-expanded\{order:2/);
 assert.match(css,/\.teacher-call-header>\.call-avatar-expanded\{position:relative/);
 assert.doesNotMatch(css,/\.call-avatar-expanded\{position:fixed/);
 assert.match(css,/height:clamp\(100px,24dvh,240px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("Muse manifests define identical transparent 768x1024 full-canvas WebP layers",()=>{
 for(const manifest of manifests){
  assert.equal(manifest.width,768);assert.equal(manifest.height,1024);
  assert.deepEqual(manifest.layers.map(layer=>layer.file),["body.webp","hair-back.webp","face.webp","eyes.webp","mouth-upper.webp","mouth-lower.webp","smile-line.webp","hair-front.webp"]);
  assert.ok(manifest.layers.every(layer=>layer.purpose&&Number.isInteger(layer.order)));
 }
});
