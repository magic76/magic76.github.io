const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
const stage=read("web-spa/src/live/CallAvatarStage.tsx");
const renderer=read("web-spa/src/live/CallAnimatedPortrait.tsx");
const teacher=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
const friend=read("web-spa/src/friends/FriendCallAvatar.tsx");
const css=read("web-spa/src/live/callAvatarStage.css");
const manifests=["zoe","emma","alex","james","mia","sophie","lina","oliver","victor","aria","ruby","leo","nora","kai","olivia","ethan","chloe"].map(id=>JSON.parse(read("web-spa/public/assets/characters/"+id+"/manifest.json")));

test("Zoe and Emma share an accessible tap-to-expand portrait with escape and close controls",()=>{
 assert.match(stage,/aria-expanded=\{expanded&&!blocked\}/);
 assert.match(stage,/event.key==="Escape"/);
 assert.match(stage,/setExpanded\(false\)/);
 assert.match(stage,/avatarExpand.hint/);
 assert.match(stage,/localStorage.getItem\(HINT_KEY\)/);
});
test("portrait renderer validates every full-canvas layer and never shows the static photo in the expanded stage",()=>{
 assert.match(renderer,/manifest.id!==id/);
 assert.match(renderer,/image.width!==manifest.width\|\|image.height!==manifest.height/);
 assert.match(renderer,/createImageBitmap/);
 assert.doesNotMatch(renderer,/<img/);
 assert.doesNotMatch(stage,/fallback=\{<img/);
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
 assert.match(css,/height:clamp\(180px,40dvh,420px\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
test("Zoe and teacher manifests ship real full-canvas WebP layers within budget",()=>{
 for(const manifest of manifests){
  assert.equal(manifest.width,1024);assert.equal(manifest.height,1024);
  assert.ok(manifest.layers.length>=14);
  const purposes=manifest.layers.map(layer=>layer.purpose);
  for(const purpose of ["hair-back","body","face","eyes","mouth-upper","mouth-lower","smile-line","hair-front"])assert.ok(purposes.includes(purpose),manifest.id+" missing "+purpose);
  assert.ok(manifest.layers.every(layer=>layer.purpose&&Number.isInteger(layer.order)));
  assert.ok(manifest.mouth.pivot[0]>0&&manifest.mouth.cornerX>0&&manifest.mouth.maxOpen>0);
  assert.ok(manifest.mouth.cornerX<=90,manifest.id+" cornerX "+manifest.mouth.cornerX+" cavity wider than lips");
  if(!["zoe","emma"].includes(manifest.id)){
   assert.ok(Array.isArray(manifest.mouth.cavity)&&manifest.mouth.cavity.length===3,manifest.id+" missing sampled cavity colour");
  }
  assert.ok(manifest.head.eyeY>200&&manifest.head.eyeY<520,manifest.id+" eyeY "+manifest.head.eyeY+" outside face band");
  let total=0;
  for(const layer of manifest.layers){
   const file="web-spa/public/assets/characters/"+manifest.id+"/layers/"+layer.file;
   assert.ok(fs.existsSync(file),file+" must exist");
   total+=fs.statSync(file).size;
  }
  const fallback="web-spa/public/assets/characters/"+manifest.id+"/fallback.webp";
  assert.ok(fs.existsSync(fallback));
  total+=fs.statSync(fallback).size;
  assert.ok(total<1.5*1024*1024,manifest.id+" assets "+total+" over 1.5MB budget");
 }
});
test("expanding preloads immediately, caches layers, and fades animation in over the gradient",()=>{
 assert.doesNotMatch(stage,/requestIdleCallback/);
 assert.match(stage,/preloadAvatar\(id\)/);
 assert.match(renderer,/export function preloadAvatar/);
 assert.match(renderer,/const cache=new Map/);
 assert.match(renderer,/Promise\.all\(layers\.map/);
 assert.match(renderer,/setFading\(true\)/);
 assert.match(css,/\.call-avatar-canvas\{position:relative;opacity:0;transition:opacity/);
 assert.match(css,/\.call-avatar-canvas\.is-ready\{opacity:1\}/);
 assert.match(css,/\.call-avatar-loading\{/);
});

test("mouth cavity uses the per-character sampled colour, not a fixed pale lens",()=>{
 assert.match(renderer,/manifest\.mouth\.cavity/);
 // Lens must tuck under the dropped lower lip and darken downwards,
 // or a pale skin band shows above the lower lip when the mouth opens.
 assert.match(renderer,/botC=cornerY\+8\+drop\*1\.45/);
 assert.doesNotMatch(renderer,/cav\[0\]\+42/);
});

test("generative open-mouth patch ships for every character with Mia v2 blend",()=>{
 for(const manifest of manifests){
  const gen=manifest.mouth.gen;
  assert.ok(gen,manifest.id+" missing generative mouth");
  for(const file of [gen.patch,gen.erase]){
   assert.ok(fs.existsSync("web-spa/public/assets/characters/"+manifest.id+"/"+file),manifest.id+" "+file+" must exist");
  }
  assert.ok(gen.w>0&&gen.h>0&&gen.pivot[0]>gen.x&&gen.pivot[0]<gen.x+gen.w,manifest.id+" gen pivot outside patch");
 }
 assert.match(renderer,/scaleY=0\.10\+0\.90\*Math\.pow\(mouth,0\.85\)/);
 assert.match(renderer,/clamp\(\(mouth-0\.02\)\/0\.08,0,1\)/);
 assert.match(renderer,/clamp\(\(mouth-0\.02\)\/0\.04,0,1\)/);
 assert.match(renderer,/ctx\.globalAlpha=eraseAlpha;\s*ctx\.drawImage\(gen\.erase/);
 assert.match(renderer,/ctx\.globalAlpha=ramp;\s*const scaleY=/);
 assert.doesNotMatch(renderer,/mouth\/0\.30/);
});

test("asset URLs carry manifest assetVersion so replaced WebPs bust the 4h cache",()=>{
 // 2026-12-17: Olivia mouth-frame fix deployed but LY still saw the old
 // frame — fixed file names + max-age=14400 served the stale patch.
 // Manifest revalidates (max-age=0), so bumping assetVersion must change
 // every layer/gen asset URL.
 for(const manifest of manifests){
  assert.match(manifest.assetVersion||"",/^[a-z0-9-]+$/i,manifest.id+" missing assetVersion");
 }
 assert.match(renderer,/manifest\.assetVersion/);
 assert.match(renderer,/"\?v="\+manifest\.assetVersion/);
 assert.match(renderer,/layer\.file\+version/);
 assert.match(renderer,/file\+version/);
});

test("nose parallax depth stays close to face so the nose shadow does not slide",()=>{
 // 2026-12-17: LY flagged weird noses on the whitelist. The nose layer
 // is painted shading; at depth 1 against face 0.78 it slid across the
 // cheek during the idle turn and read as a moving pale blob.
 assert.match(renderer,/nose:0\.86/);
 assert.doesNotMatch(renderer,/nose:1[,}]/);
});

test("live animated expand covers all 17 LY-approved characters",()=>{
 // 2026-12-17 verdict: the first 8 went animated at midday; the other
 // 9 (alex/james/oliver/victor/ruby/leo/kai/ethan/chloe) were approved
 // the same evening after mesh/gen mouth fixes, so all 17 expand.
 assert.match(stage,/ANIMATED_AVATAR_IDS=new Set\(\["zoe","emma","alex","james","mia","sophie","lina","oliver","victor","aria","ruby","leo","nora","kai","olivia","ethan","chloe"\]\)/);
});

test("beard closed patch ships for james and victor and renders unscaled",()=>{
 // LY 2026-12-17: mouth moved the mustache/beard. The reshaped beard
 // is a static closed patch under erase/open; whitelist unchanged.
 for(const id of ["james","victor"]){
  const manifest=manifests.find(m=>m.id===id),closed=manifest.mouth.gen.closed;
  assert.ok(closed,id+" missing gen.closed");
  assert.ok(fs.existsSync("web-spa/public/assets/characters/"+id+"/"+closed.patch),id+" closed patch must exist");
 }
 assert.match(renderer,/genMouth\.closed/);
});

test("mouth envelope smooths the 65ms stepped level instead of chasing it",()=>{
 // LY 2026-12-17 phone recording: Emma's mouth jerked between the
 // closed line and a barely-open patch. The meter emits instantaneous
 // RMS every 65ms and speech sits low on it, so the renderer expands
 // the range, peak-holds through consonant dips, cascades two
 // low-pass stages and slew-limits; gen blend now ends by mouth=0.10.
 assert.match(renderer,/Math\.pow\(clamp\(\(target-0\.02\)\/0\.55,0,1\),0\.8\)/);
 assert.match(renderer,/MOUTH_HOLD_SECONDS=0\.30,MOUTH_HOLD_FLOOR=0\.12/);
 assert.match(renderer,/const decay=silence>MOUTH_HOLD_SECONDS\?9:4\.2/);
 assert.match(renderer,/envelope=Math\.max\(gained,envelope\*Math\.exp\(-dt\*decay\)\)/);
 assert.match(renderer,/if\(silence>0&&silence<=MOUTH_HOLD_SECONDS&&wasSpeaking\)envelope=Math\.max\(envelope,MOUTH_HOLD_FLOOR\)/);
 assert.match(renderer,/if\(gained>MOUTH_HOLD_FLOOR\)wasSpeaking=true/);
 assert.match(renderer,/if\(silence>MOUTH_HOLD_SECONDS&&envelope<0\.02\)wasSpeaking=false/);
 assert.match(stage,/AvatarAudioRef=\{current:number;speaking\?:boolean\}/);
 assert.match(teacher,/avatarAudio\.speaking=speaking/);
 assert.match(teacher,/return\(\)=>\{avatarAudio\.speaking=false\}/);
 assert.match(friend,/audio\.speaking=state==="speaking"/);
 assert.match(friend,/return\(\)=>\{audio\.speaking=false\}/);
 assert.match(renderer,/MOUTH_SPEAKING_FLOOR=0\.16,MOUTH_SPEAKING_SLOPE=0\.72/);
 assert.match(renderer,/const mapped=gained>0\?MOUTH_SPEAKING_FLOOR\+MOUTH_SPEAKING_SLOPE\*gained:0/);
 assert.match(renderer,/const decay=audio\.speaking\?MOUTH_SPEAKING_DECAY:MOUTH_IDLE_DECAY/);
 assert.match(renderer,/audio\.speaking&&wasSpeaking&&!motion/);
 assert.match(renderer,/stage\+=\(envelope-stage\)/);
 assert.match(renderer,/smooth=before\+clamp\(smooth-before,-4\.5\*dt,4\.5\*dt\)/);
 assert.doesNotMatch(renderer,/target>smooth\?22:11/);
 assert.doesNotMatch(renderer,/mouth\/0\.14/);
});

test("speaking state is shared by teacher and Zoe and keeps mouth motion above the close threshold",()=>{
 assert.match(stage,/AvatarAudioRef=\{current:number;speaking\?:boolean\}/);
 assert.match(teacher,/avatarAudio\.speaking=speaking/);
 assert.match(teacher,/return\(\)=>\{avatarAudio\.speaking=false\}/);
 assert.match(friend,/audio\.speaking=state==="speaking"/);
 assert.match(friend,/return\(\)=>\{audio\.speaking=false\}/);
 assert.match(renderer,/MOUTH_SPEAKING_FLOOR=0\.16/);
 assert.match(renderer,/MOUTH_SPEAKING_DECAY=3\.2/);
 assert.match(renderer,/MOUTH_IDLE_DECAY=7/);
 assert.match(renderer,/const mapped=gained>0\?MOUTH_SPEAKING_FLOOR\+MOUTH_SPEAKING_SLOPE\*gained:0/);
 assert.match(renderer,/if\(audio\.speaking&&wasSpeaking&&!motion\)envelope=Math\.max\(envelope,MOUTH_SPEAKING_FLOOR\)/);
 assert.match(renderer,/if\(audio\.speaking===undefined\)/);
});

test("mesh mouth ships for the non-whitelist 6 with unified batch parameters",()=>{
 // 2026-12-17: James/Victor/Leo de-bearded, Oliver beard retained,
 // Alex/Ruby/Kai/Ethan/Chloe — triangle-mesh warp of upper/cavity/lower
 // layers over a feathered closed-mouth base patch, driven by the
 // smoothed envelope. Batches A/B/C unified into mouth.mesh: clip mode
 // bottom (A, fadeA + closedBottomY), both (B, lipOff baked into alpha,
 // fade [0,0.18]), half + vRange (C, v is lip-edge to lip-edge, not bbox).
 const meshIds=["james","leo","alex","kai","ethan","chloe"];
 for(const id of meshIds){
  const manifest=manifests.find(m=>m.id===id),mesh=manifest.mouth.mesh;
  assert.ok(mesh,id+" missing mouth.mesh");
  assert.ok(manifest.assetVersion.startsWith("20261217-mesh"),id+" assetVersion not bumped");
  assert.ok(mesh.corners[1]>mesh.corners[0]&&mesh.closedY>0,id+" mesh corners/closedY");
  assert.ok(Array.isArray(mesh.cavityPoly)&&mesh.cavityPoly.length>=8,id+" cavityPoly");
  for(const box of [mesh.base,mesh.layers.upper,mesh.layers.cavity,mesh.layers.lower]){
   assert.ok(box.w>0&&box.h>0,id+" mesh box "+box.file);
   for(const root of ["web-spa/public/assets/characters/","crew-app/assets/characters/"]){
    assert.ok(fs.existsSync(root+id+"/"+box.file),root+id+"/"+box.file+" must exist");
   }
  }
  for(const key of ["cavityUp","lowerUpTop","lowerUpBottom","upperDownClosed","upperUpOpen"]){
   assert.ok(Number.isFinite(mesh.disp[key])&&mesh.disp[key]>=(key==="upperDownClosed"?0:1),id+" disp."+key);
  }
  assert.ok(Array.isArray(mesh.clip.fadeA)&&mesh.clip.fadeA.length===2,id+" clip.fadeA");
  const crew=JSON.parse(read("crew-app/assets/characters/"+id+"/manifest.json"));
  assert.deepEqual(crew.mouth.mesh,mesh,id+" crew-app manifest mesh drift");
 }
 const mode=id=>manifests.find(m=>m.id===id).mouth.mesh.clip.mode;
 for(const id of ["james","leo"]){
  assert.equal(mode(id),"bottom",id+" clip mode");
  const clip=manifests.find(m=>m.id===id).mouth.mesh.clip;
  assert.ok(Number.isFinite(clip.closedBottomY)&&Number.isFinite(clip.thresholdY),id+" clip bottom params");
 }
 for(const id of ["alex"]){
  assert.equal(mode(id),"both",id+" clip mode");
  const fade=manifests.find(m=>m.id===id).mouth.mesh.clip.fadeA;assert.ok(fade[0]>=0&&fade[1]>fade[0]&&fade[1]<=0.5,id+" cavity fade");
 }
 for(const id of ["kai","ethan","chloe"]){
  assert.equal(mode(id),"half",id+" clip mode");
  const vRange=manifests.find(m=>m.id===id).mouth.mesh.vRange;
  assert.ok(vRange&&vRange.upper[1]>vRange.upper[0]&&vRange.lower[1]>vRange.lower[0],id+" vRange");
 }
 // Whitelist 8 keep the gen path untouched: no mesh, no version bump.
 for(const id of ["zoe","emma","mia","sophie","lina","aria","nora","olivia"]){
  assert.equal(manifests.find(m=>m.id===id).mouth.mesh,undefined,id+" whitelist must not gain mesh");
 }
 // LY 2026-12-17: Oliver/Victor/Ruby mesh lips still read fake/double/
 // cracked after three rounds, so they return to the whitelist gen
 // patch route. gen.closed is the single closed-mouth source (Oliver
 // head-straight beard, Victor de-bearded, Ruby wide smile); lip and
 // smile layers are blanked so nothing doubles under the patch.
 for(const id of ["oliver","victor","ruby"]){
  const manifest=manifests.find(m=>m.id===id);
  assert.equal(manifest.mouth.mesh,undefined,id+" must not keep mesh");
  assert.ok(manifest.assetVersion.startsWith(id==="victor"?"20261217-genmouth3":"20261217-v17"),id+" assetVersion not bumped");
  const closed=manifest.mouth.gen.closed;
  assert.ok(closed&&closed.w>0&&closed.h>0,id+" missing gen.closed");
  for(const root of ["web-spa/public/assets/characters/","crew-app/assets/characters/"]){
   assert.ok(fs.existsSync(root+id+"/"+closed.patch),root+id+"/"+closed.patch+" must exist");
   assert.ok(!fs.existsSync(root+id+"/mesh-base.webp"),root+id+" mesh assets must be removed");
  }
  const crew=JSON.parse(read("crew-app/assets/characters/"+id+"/manifest.json"));
  assert.deepEqual(crew.mouth.gen,manifest.mouth.gen,id+" crew-app manifest gen drift");
 }
 // Renderer: 12x6 triangle warp, bell-pinned corners, cavity clip modes,
 // mesh takes precedence over gen, old mouth/smile layers suppressed.
 assert.match(renderer,/const cols=12,rows=6/);
 assert.match(renderer,/Math\.pow\(Math\.sin\(Math\.PI\*clamp\(\(x-cornerL\)\/\(cornerR-cornerL\),0,1\)\),0\.7\)/);
 assert.match(renderer,/clip\.mode==="both"/);
 assert.match(renderer,/clip\.mode==="half"/);
 assert.match(renderer,/clip\.mode==="bottom"/);
 assert.match(renderer,/meshMouth\.vRange/);
 assert.match(renderer,/if\(meshMouth\)drawMeshMouth\(\)/);
 assert.match(renderer,/const alpha=meshMouth\?0:/);
 assert.match(renderer,/warpLayer\(mesh\.cavity/);
 assert.match(renderer,/warpLayer\(mesh\.lower/);
 assert.match(renderer,/warpLayer\(mesh\.upper/);
});

test("non-immersive calls keep tap-to-expand; only immersive teacher calls auto-open and persist the hide choice",()=>{
 assert.match(stage,/immersive=false/);
 assert.match(stage,/const autoOpen=immersive&&/);
 assert.match(stage,/onClick=\{\(\)=>\{toggle\(!open\);setHint\(false\)\}\}/);
 assert.match(stage,/const toggle=\(show:boolean\)=>\{setExpanded\(show\);if\(immersive\)rememberImmersive\(show\)\}/);
 assert.doesNotMatch(read("web-spa/src/friends/FriendCallAvatar.tsx"),/immersive/);
});
