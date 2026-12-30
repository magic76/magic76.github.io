const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");

test("home is photo-first and keeps direct chat and learning links",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/homePhoto\("homeOrb\.title"\)/);assert.match(page,/homePhoto\("homeOrb\.subtitle"\)/);
 assert.match(page,/className="vp-home-orb"[^>]+aria-label=\{homePhoto\("homeOrb\.openCamera"\)\}/);
 assert.match(page,/<Link to=\{TEACHER\} state=\{\{\.\.\.portalState\("free"\),startVoice:true\}\}/);
 assert.match(page,/<Link to="\/chat" onClick=\{\(\)=>trackUsageEvent\("home_entry_click","friend"\)\}/);
 assert.match(page,/trackUsageEvent\("home_entry_click","learn"\)/);
  assert.match(page,/homeDeepLinkDestination\(location\.search\)/);assert.match(page,/schedulePrimaryRouteWarmup\(\(\)=>warmAdjacentPrimaryRoutes\("\/"\),"\/"\)/);
 assert.match(page,/if\(isHome\)document\.title=common\("seo\.home"\)/);
 assert.match(page,/<HeaderControls dark=\{!isHome\}/);
 assert.match(page,/\{isHome\?<[\s\S]*?<\/div>:<div className="vp-orb-stage"><VoicePortalOrb/);
 assert.match(page,/!isHome&&<div className="vp-launch-rail"/);assert.match(page,/showShorts=location\.pathname/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-orb>svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-orb\{[^}]*width:clamp/);
 assert.match(css,/min-height:44px/);assert.match(css,/home-orb-breathe/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.voice-portal\[data-home="true"\] \.vp-home-orb\{animation:none\}\}/);
});

test("camera capture and review dialog mount only after the home orb is activated",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),photo=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.match(page,/const HomePhotoNote=lazy\(\(\)=>import\("\.\/PhotoNoteClass"\)/);
 assert.match(page,/captureMounted&&<Suspense fallback=\{null\}><HomePhotoNote/);
 assert.match(page,/setCaptureMounted\(true\);setCaptureRequest\(value=>value\+1\)/);
 assert.match(page,/motionEnabled=\{!paused&&visible\}/);
 assert.match(photo,/openRequest=0,motionEnabled=true/);assert.match(photo,/if\(openRequest>lastOpenRequest\.current\)/);
 assert.match(photo,/pressed\?\?requestPhotoCamera\(facing\)/);
 assert.match(read("web-spa/src/pages/photoCamera.ts"),/getUserMedia\(\{video:\{facingMode:\{ideal:facing\}/);
 assert.match(photo,/const stop=\(\)=>\{stream\.current\?\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\)/);
 assert.match(photo,/cameraError&&<div className="photo-note-class-fallback"/);assert.match(photo,/capture="environment"/);
 assert.match(photo,/saveShot\(\{owner,file:draft\.file,time:draft\.time,token:draft\.token\}\)/);
 assert.match(photo,/stageHomePhoto\(draft\.file/);assert.match(photo,/navigate\(HOME_PHOTO_ROUTE/);
 assert.match(photo,/localStorage\.setItem\(pendingKey,JSON\.stringify\(record\)\)/);
 assert.match(css,/photo-note-class-review-polaroid/);assert.match(css,/photo-note-class-stamp/);
 assert.doesNotMatch(css,/home-orb-open|home-orb-close|home-page-expand|home-stage-grow/);assert.match(css,/data-motion="off"/);
 assert.match(css,/photo-note-class-camera-controls \.photo-note-class-shutter\{width:72px;height:72px/);
 assert.match(css,/\.photo-note-class-dictate svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
});

test("home photo copy is localized as strings in every UI locale",()=>{
 for(const locale of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-CN","zh-TW"]){
  const homePhoto=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/homePhoto.json`));
  for(const key of ["title","subtitle","openCamera","chat","learn"]){const value=homePhoto.homeOrb?.[key];assert.equal(typeof value,"string",`${locale}/${key}`);assert.ok(value.trim(),`${locale}/${key}`)}
 }
});

test("one measured video frame grows without moving, duplicating or stretching the player",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),flow=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.doesNotMatch(page,/getUserMedia|<video|cameraStream/);
 assert.match(page,/ref=\{orb\}/);
 assert.match(page,/HomePhotoNote .*orb=\{orb\}/);
 assert.equal(flow.match(/<video\b/g)?.length,1);
 assert.doesNotMatch(flow,/homeMode|moveOrbVideoTo|sharedCamera/);
 assert.match(flow,/first=orb.*getBoundingClientRect/);
 assert.match(flow,/last=stage.getBoundingClientRect/);
 assert.match(flow,/borderRadius:"50%"/);
 assert.match(flow,/borderRadius:"28px"/);
 assert.match(flow,/stage.animate.*duration:850/);
 assert.match(flow,/prefers-reduced-motion: reduce/);
 assert.match(flow,/if\(!capturing\)return/);
 assert.match(flow,/if\(!alive\).*track.stop/);
 assert.match(css,/photo-note-class-live\{[^}]*object-fit:cover/);
 assert.match(flow,/<\/div>\s*\{!cameraError&&<div className="photo-note-class-camera-controls"/);
});

test("home keeps the orb through camera startup and reveals chrome only late in the morph",()=>{
 const flow=read("web-spa/src/pages/PhotoNoteClass.tsx");
 const css=read("web-spa/src/pages/photoNoteClass.css");
 const home=read("web-spa/src/pages/voicePortal.css");
 assert.match(flow,/await player\.play\(\)[\s\S]*player\.requestVideoFrameCallback\(ready\)/);
 assert.match(flow,/\[step,open,orb,playing\]/);
 assert.match(flow,/disabled=\{!playing\}/);
 assert.match(flow,/step!=="orb"&&!playing&&!cameraError&&<span className="capture-wait" role="status"/);
 assert.match(flow,/className="photo-note-home-close"[^>]*onClick=\{close\}/);
 assert.match(flow,/className="photo-note-home-skip" onClick=\{\(\)=>setStep\(2\)\}/);
 assert.match(flow,/morph\.onfinish=\(\)=>setStep\(1\)/);
 assert.match(flow,/if\(!playing\)morph\.pause\(\)/);
 assert.doesNotMatch(flow,/setTimeout\(expand|onPlaying=/);
 assert.match(flow,/step==="orb"&&!playing&&<button[^>]*onClick=\{close\}/);
 assert.match(flow,/cancelVideoFrameCallback\(frameId\)/);
 assert.match(home,/\.capture-flow\[open\]\[data-playing="true"\]\)>\*\{opacity:0/);
 assert.match(css,/dialog\.capture-flow\[data-orb="true"\]\{background:transparent/);
 assert.match(css,/\[data-playing="false"\] \.photo-note-class-live\{opacity:0/);
 assert.match(css,/\[data-playing="true"\] \.photo-note-class-camera-stage::after\{[^}]*conic-gradient/);
 const timing=flow.match(/stage\.animate.*duration:(\d+),delay:(\d+)/);
 const chrome=css.match(/\[data-playing="true"\] :is\(\.photo-note-home-close,\.photo-note-home-skip,\.photo-note-class-camera-controls\),\s*[^{}]+\{animation:capture-controls ([.\d]+)s ease ([.\d]+)s/);
 assert.ok(timing&&chrome);
 const duration=Number(timing[1]),delay=Number(timing[2]),start=Number(chrome[2])*1000;
 assert.equal(delay,0,"first frame should immediately start expansion");
 assert.ok(start>=delay+duration*.7 && start+Number(chrome[1])*1000<=delay+duration);
});

test("idle warms code only, a primary pointer press starts a cancellable camera request",async()=>{
 const hook=read("web-spa/src/pages/usePhotoPress.ts");
 assert.match(hook,/schedulePrimaryRouteWarmup\(preload,"home-photo"\)/);
 assert.match(hook,/const preload=\(\)=>Promise.all\(\[import\("\.\/PhotoNoteClass"\),loadUiNamespace\("photoNoteClass"\)\]\)/);
 assert.match(hook,/function onPointerDown[\s\S]*!event.isPrimary\|\|event.button!==0[\s\S]*startPhotoPress\(event.pointerId\)/);
 assert.match(hook,/onPointerMove:checkBounds,onPointerUp,onPointerCancel,onClick/);
 assert.match(hook,/updatePlaybackRate/);
 assert.match(hook,/startX:event\.clientX,startY:event\.clientY/);
 assert.match(hook,/Math\.max\(-14,Math\.min\(14,\(event\.clientX-press\.startX\)\*\.35\)\)/);
 assert.match(hook,/Clear the drag transform before open\(\) measures the orb for CaptureFlow/);
 assert.match(hook,/dataset\.pressBurst="true"/);
 assert.match(hook,/open\(\); \/\/ Keyboard and assistive clicks may have no pointer request/);
 const homeCss=read("web-spa/src/pages/voicePortal.css");
 assert.match(homeCss,/.vp-home-orb\{touch-action:none\}/);
 assert.match(homeCss,/home-orb-press-burst 480ms ease-out/);
 assert.match(homeCss,/\.vp-home-orb:is\(\[data-press="down"\],\[data-press="released"\]\)\{translate:var\(--vp-press-x,0px\) var\(--vp-press-y,0px\)\}/);
 assert.match(homeCss,/\.vp-home-orb\[data-press="released"\]\{translate:none\}/);
 assert.doesNotMatch(homeCss,/\.vp-home-orb:is\(\[data-press="down"\],\[data-press="released"\]\)\{transform:translate/);
 assert.match(homeCss,/home-orb-press-return 420ms cubic-bezier\(\.3,1\.2,\.45,1\)/);
 assert.match(homeCss,/data-motion="on"\] \.vp-home-orb\[data-press-burst="true"\]/);
 assert.doesNotMatch(homeCss,/vp-home-orb\[data-press="down"\]::before[\s\S]*animation-duration/);
 assert.doesNotMatch(read("web-spa/src/pages/voicePortal.css"),/vp-home-orb\[data-press="down"\]::before[\s\S]*animation-duration/);
 const {stripTypeScriptTypes}=require("node:module");
 const src=stripTypeScriptTypes(read("web-spa/src/pages/photoCamera.ts")).replaceAll("export function","function").replace("export async function","async function");
 let resolve,calls=0,stops=0;
 const stream={getTracks:()=>[{stop:()=>stops++}]};
 const getUserMedia=()=>{calls++;return new Promise(done=>{resolve=done})};
 const start=require("node:vm").runInNewContext(src+"\nstartPhotoPress",{navigator:{mediaDevices:{getUserMedia}}});
 assert.equal(calls,0);
 const cancelled=start(1);
 assert.equal(calls,1);
 cancelled.cancel();resolve(stream);
 await cancelled.result;
 assert.equal(stops,1,"late permission after cancellation must release the track");
 const confirmed=start(2);
 resolve(stream);
 assert.equal(await confirmed.result,stream);
 assert.equal(calls,2);
 assert.equal(stops,1);
});

test("saved notes stay in the Notes tab without a home card",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),capture=read("web-spa/src/pages/PhotoNoteClass.tsx");
 assert.doesNotMatch(page,/HomeSavedNote|savedNote|readPendingPhotoNote|pendingKey/);
 assert.match(capture,/if\(!andStudy\)localStorage\.setItem\(pendingKey,JSON.stringify\(record\)\)/);
 assert.match(read("web-spa/src/pages/NotesPage.tsx"),/LearnCollectionWall/);
 assert.match(read("web-spa/src/App.tsx"),/NotesPage/);
});

test("successful save-only feedback targets the visible Notes tab without blocking reduced motion or causing rollback",()=>{
 const flow=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.match(flow,/localStorage\.setItem\(pendingKey,[\s\S]*if\(!andStudy&&motionEnabled\)await flyToNotes\(dialog.current\)\.catch\(\(\)=>\{\}\)/);
 assert.match(flow,/async function flyToNotes[\s\S]*prefers-reduced-motion: reduce[\s\S]*crew-mobile-dock a[\s\S]*global-nav a[\s\S]*box.width&&box.height/);
 assert.match(css,/photo-polaroid-develop \.28s/);
 assert.match(css,/prefers-reduced-motion:reduce[\s\S]*animation:none!important/);
});

test("save animation follows the visible dock, skips missing destinations and respects reduced motion",async()=>{
 const source=read("web-spa/src/pages/PhotoNoteClass.tsx");
 const helper=require("node:module").stripTypeScriptTypes(source.slice(source.indexOf("async function flyToNotes"),source.indexOf("export function PhotoNoteClass")));
 let reduced=false,visible=true;
 const frames=[];
 const node={querySelector:()=>({
  getBoundingClientRect:()=>({left:45,top:70,width:300,height:300}),
  animate:keyframes=>{frames.push(keyframes);return {finished:Promise.resolve()}}
 }),classList:{add:()=>{}}};
 const fly=require("node:vm").runInNewContext(helper+"\nflyToNotes",{
  matchMedia:()=>({matches:reduced}),
  document:{querySelectorAll:()=>[{getBoundingClientRect:()=>({width:0,height:0})},
   {getBoundingClientRect:()=>({left:120,top:750,width:visible?60:0,height:60})}]}
 });
 await fly(node);
 assert.match(frames[0][1].transform,/translate\(-45px,560px\)/);
 reduced=true;await fly(node);
 reduced=false;visible=false;await fly(node);
 assert.equal(frames.length,1);
});

test("the home moment shows the learning target, reserves room for a photo and never sends it",()=>{
 const moment=read("web-spa/src/pages/PhotoMoment.tsx"),hook=read("web-spa/src/pages/useHomePhotoMoment.ts");
 const home=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 for(const [,code] of read("web-spa/src/teacher/targetLanguages.ts").matchAll(/code:"([a-z]+)"/g)){
  assert.match(moment,new RegExp(code+':"[^"]+"'));
 }
 assert.match(moment,/photo\?"\/notes":code==="en"\?"\/teacher\/scenarios\/cafe-order\?mode=show":null/);
 assert.match(moment,/lang=\{code\}/);
 assert.match(moment,/state=\{photo\?\{previewPhotoId:photo\.id\}:undefined\}/);
 assert.match(home,/onSaved=\{moment\.refresh\}/);
 assert.match(css,/\.vp-intro \.photo-moment\{[^}]+min-height:/);
 assert.match(hook,/subscribeAssessmentMember,getAssessmentMemberId/);
 assert.match(hook,/request===version&&getAssessmentMemberId\(\)===current&&mayPreview\(\)/);
 assert.match(hook,/readPhotos\(current,0,1\);\s*if\(valid\(\).*canPreviewPhoto.*data:image\/jpeg;base64,/);
 assert.doesNotMatch(moment+hook,/stageHomePhoto|startVoice|trackUsageEvent|localStorage\.setItem/);
});

test("the home photo cursor stops after one row without changing the five-row wall page",async()=>{
 const code=read("web-spa/src/pages/photoNoteMedia.ts");
 const source=require("node:module").stripTypeScriptTypes(code.replace(/^import .*$/gm,"").replace(/^export /gm,""));
 let reads=0;
 const db={transaction:()=>({objectStore:()=>({openCursor:(range,direction)=>{
  assert.equal(direction,"prev");
  assert.equal(range[0],"learn-photo:a%3Ab:");
  const request={};
  const step=()=>queueMicrotask(()=>{
   reads++;
   request.result={value:{id:range[0]+reads},continue:step};
   request.onsuccess();
  });
  step();
  return request;
 }})})};
 const readPhotos=Function("window","getAssessmentMemberId","IDBKeyRange",source+";return readPhotos")({CrewDB:{open:()=>db}},()=>"a:b",{bound:(...args)=>args});
 assert.equal((await readPhotos("a:b",0,1)).length,1);
 assert.equal(reads,1);
 assert.equal((await readPhotos("a:b",0)).length,5);
 assert.equal(reads,6);
 await assert.rejects(readPhotos("a",0,1),/Account changed/);
 assert.equal(reads,6);
});
