const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("textbook photo picker uses a directly tappable input for Android WebView",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx");
 const styles=read("web-spa/src/styles.css");
 assert.match(page,/className="textbook-file-input" type="file" accept="image\/\*" multiple/);
 assert.doesNotMatch(page,/type="file"[^>]*\bhidden\b/);
 assert.match(styles,/\.textbook-upload\{position:relative/);
 assert.match(styles,/\.textbook-file-input\{position:absolute;inset:0;display:block;width:100%;height:100%;opacity:0/);
});

test("expanded live material camera fills viewport and restores on Escape",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const styles=read("web-spa/src/styles.css");
 assert.match(camera,/setExpanded\(v=>!v\)/);
 assert.match(camera,/event\.key!=="Escape"/);
 assert.match(camera,/if\(gestureEnabled\)\{setGestureEnabled\(false\);setGestureFeedback\(null\)\}if\(expanded\)setExpanded\(false\)/);
 assert.match(camera,/aria-pressed=\{expanded\}/);
 assert.match(styles,/\.material-live-camera\.expanded\{position:fixed;inset:0;z-index:10000/);
 assert.match(styles,/\.material-live-camera\.expanded \.material-camera-frame\{width:100%;height:65vh;height:65dvh/);
});

test("camera captures exactly the centered cover preview in portrait and landscape",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const source=camera.slice(camera.indexOf("function capture("),camera.indexOf("export function MaterialLiveCamera"));
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 let drawn;
 const canvas={width:0,height:0,getContext:()=>({drawImage:(...args)=>{drawn=args.slice(1)}}),toDataURL:()=>"data:image/jpeg;base64,abc"};
 const capture=vm.runInNewContext(stripTypeScriptTypes(source,{mode:"strip"})+";capture",{document:{createElement:()=>canvas}});
 let frame=capture({videoWidth:720,videoHeight:1280,clientWidth:320,clientHeight:200});
 assert.deepEqual(drawn,[0,415,720,450,0,0,720,450]);
 assert.equal(frame.width,720);assert.equal(frame.height,450);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:400});
 assert.deepEqual(drawn,[555,0,810,1080,0,0,720,960]);
 assert.equal(frame.width,720);assert.equal(frame.height,960);
 assert.equal(capture({videoWidth:720,videoHeight:1280,clientWidth:0,clientHeight:200}),null);
 assert.match(camera,/lockedFrame.current\|\|capture\(videoRef.current,gestureEnabled,digitalZoom\(\)\)/);
 assert.match(camera,/lockedFrame.current=frame;setStill\(frame.preview\)/);
 assert.match(camera,/capture\(videoRef.current,gestureEnabled,digitalZoom\(\)\)/);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:700},true,2);
 assert.deepEqual(drawn,[480,270,960,540,0,0,960,540],"zoomed captures must crop around the visible center");
 assert.match(camera,/live.sendPreparedImage\(frame,/);
 assert.match(camera,/if\(document.hidden\|\|!videoRef.current\)\{stream.getTracks\(\).forEach\(t=>t.stop\(\)\);return\}/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/\.material-camera-frame.is-active video\{[^}]*object-fit:cover;object-position:center/);
 assert.match(css,/\.material-camera-frame.is-locked img\{object-fit:contain;object-position:center/);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:700},true);
 assert.deepEqual(drawn,[0,0,1920,1080,0,0,960,540],"hands-free camera photos must preserve the full sensor frame");
 assert.equal(frame.width,960);assert.equal(frame.height,540);
});

test("gesture mode uses a full-screen camera with captions and call controls overlaid",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),css=read("features/teacher/textbook/styles.css");
 assert.match(camera,/gestureEnabled\?" is-gesture-mode":""/);
 assert.match(camera,/video\?capture\(video,true,digitalZoom\(\)\):null/);
 assert.match(camera,/createCameraSceneStabilizer\(3000\)/);
 assert.match(camera,/autoPhotoRef\.current\(\)/);
 assert.match(camera,/style=\{\{transform:`scale\(\$\{lens.hardwareZoom\?1:zoom\}\)`\}\}/);
 assert.match(camera,/onTouchMove=\{onCameraTouchMove\}/);
 assert.match(camera,/className="material-camera-zoom"/);
 assert.match(camera,/!gestureEnabled&&<button[^>]*aria-pressed=\{expanded\}/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-stage\{position:absolute;inset:0/);
 assert.match(css,/\.material-live-camera\.is-camera-active \.material-camera-frame\.is-active video\{object-fit:cover/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-captions\{position:absolute/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-dock\{position:absolute/);
 assert.match(css,/max-height:560px\)\{[^}]*\.textbook-call-stage\.friend-phone-stage\{position:absolute;inset:0;display:block/);
});

test("textbook camera and photo share the teacher immersive call workspace and reachable controls",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),page=read("web-spa/src/teacher/TextbookPage.tsx"),view=read("web-spa/src/teacher/TextbookCallView.tsx");
 assert.match(page,/<MaterialLiveCamera live=\{live\} expanded=\{expanded\} setExpanded=\{setExpanded\}/);
 assert.match(page,/callRequested&&<TextbookCallPanel/);
 assert.match(page,/immersive=callRequested\|\|active\|\|live.state==="error"\|\|expanded/);
 assert.match(page,/data-call=\{immersive\?"true":undefined\}/);
 assert.match(view,/<FriendCallControls live=\{live\} onEnd=\{onEnd\} splitSideControls/);
 const controls=read("web-spa/src/friends/FriendCallControls.tsx");
 assert.match(controls,/splitSideControls&&!speechMode&&!manualSpeaking&&interrupt/);
 assert.match(controls,/!splitSideControls&&!manualSpeaking&&interrupt/);
 assert.match(view,/<LiveControls live=\{live\} onEnd=\{onEnd\}/);
 assert.match(view,/<FriendCallCaptions/);
 assert.match(view,/<FriendCallMenu /);
 assert.match(view,/<FriendVoiceMute volume=\{live.volume\}/);
 assert.match(view,/<TeacherAvatar profile=\{profile\} decorative/);
 assert.match(view,/teacherLanguageTransition\(language,s.nativeLanguage,mode/);
 assert.match(page,/<details className="textbook-study-details"/);
 assert.doesNotMatch(camera,/<LiveControls|<FriendCallControls/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/\[data-call="true"\]\) :is\(\.app-header,\.global-nav,\.crew-mobile-dock/);
 assert.match(css,/\.textbook-workspace\[data-call="true"\]\{position:fixed;inset:0;[^}]*background:#000/);
 assert.match(css,/\.textbook-workspace\[data-call="true"\] \.textbook-call-dock\{[^}]*flex:none;position:static/);
 assert.match(css,/\.material-live-camera.expanded\{position:static/);
});

test("textbook sources are explicit one-action calls; new photos start directly without planning",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx"),camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(page,/useState<"choose"\|"camera"\|"photos">\(entry===/);
 assert.match(page,/onClick=\{\(\)=>startCall\("camera"\)\}/);
 assert.match(page,/callRequested&&mode==="camera"&&<MaterialLiveCamera/);
 assert.match(page,/flushSync\(\(\)=>\{setMode\(kind\);setSession\(material\);[^}]*setCallRequested\(true\);/);
 assert.match(page,/sentRef.current="";\s*void liveStartRef.current\(\)/);
 assert.doesNotMatch(page,/CrewTextbookLesson\.prepare|textbook\.prepare"|withPlan|geminiKey/);
 assert.match(page,/images:draft.slice\(\),plan:null,currentPage:0/);
 assert.match(page,/await window.CrewTextbookStore.save\(s\);\s*if\(operation.current!==id\)return;\s*setLast\(s\);\s*startCall\("photos",s\)/);
 assert.match(page,/onClick=\{\(\)=>void createMaterial\(\)\}/);
 assert.match(page,/onClick=\{\(\)=>startCall\("photos",last\)\}/);
 assert.match(page,/session.plan&&<div className="textbook-notes"/);
 assert.match(camera,/if\(!connected\|\|autoOpened.current\|\|document.hidden\)return;autoOpened.current=true;void openCamera\(\)/);
 assert.match(camera,/if\(version!==requestVersion.current\)\{stream.getTracks\(\).forEach\(t=>t.stop\(\)\);return\}/);
});

test("direct photo prompts work without a preparation request and saved plans remain usable",()=>{
 const vm=require("node:vm"),window={};
 let requests=0;
 vm.runInNewContext(read("features/teacher/textbook/lesson.js"),{window,CrewGeminiVision:{generate:()=>{requests++;throw Error("unexpected planning request")}}});
 const session={images:[{},{}],targetLanguage:"日文",plan:null};
 const direct=window.CrewTextbookLesson.pagePrompt(session,1);
 assert.match(direct,/第 2 頁，共 2 頁/);
 assert.match(direct,/日文/);
 assert.match(direct,/教材圖片教學/);
 assert.doesNotMatch(direct,/備課重點：/);
 const planned=window.CrewTextbookLesson.pagePrompt({...session,plan:{pages:[{}, {summary:"custom summary",keywords:["word"],practice:"custom practice"}]}},1);
 assert.match(planned,/custom summary/);
 assert.match(planned,/custom practice/);
 assert.equal(requests,0);
});

test("camera actions remain a single accessible toolbar with no overflow menu",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),css=read("features/teacher/textbook/styles.css");
 assert.doesNotMatch(camera,/textbook-camera-more|<details/);
 assert.match(camera,/aria-pressed=\{expanded\} aria-label=\{t\(expanded\?"textbook.camera.restore":"textbook.camera.enlarge"\)\}/);
 assert.match(camera,/aria-pressed=\{paused\} aria-label=\{t\(paused\?"textbook.camera.resumeSync":"textbook.camera.pauseSync"\)\}/);
 assert.match(camera,/aria-label=\{t\("textbook.camera.close"\)\}[^>]*onClick=\{stopCamera\}/);
 assert.match(camera,/\{locked\?<button[^>]*aria-label=\{t\("textbook.camera.lookPage"\)\}[^>]*onClick=\{snap\}/);
 assert.match(css,/\.material-camera-actions\{display:grid;grid-template-columns:repeat\(4,44px\)/);
 assert.match(css,/\.textbook-camera-tool\{[^}]*width:44px;min-width:44px;min-height:44px/);
 assert.doesNotMatch(css,/textbook-camera-more/);
});

test("Learn textbook popup opens the camera or carries selected material into the lesson",()=>{
 const dialog=read("web-spa/src/pages/LearnHubDialog.tsx"),page=read("web-spa/src/teacher/TextbookPage.tsx");
 assert.ok(dialog.includes('to="/teacher/textbook?entry=camera"'));
 assert.ok(dialog.includes("textbookFiles:files"));
 assert.ok(dialog.includes("lesson:textbook.resume"));
 assert.ok(page.includes('entry==="camera"'));
 assert.ok(page.includes('entry==="photos"'));
 assert.ok(page.includes('entry==="resume"'));
 assert.ok(page.includes("add(routeFiles.slice(0,4))"));
 assert.ok(page.includes("navigate(location.pathname,{replace:true,state:null})"));
});


test("camera companion gestures recognize partial local occlusion and ignore full-scene texture changes",()=>{
 const vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/cameraOcclusionGesture.ts"),{mode:"strip"}).replace(/^export /gm,"");
 const api=vm.runInNewContext(source+";({createCameraOcclusionDetector,createCameraSceneStabilizer,createOcclusionGestureTracker,cameraGestureForDuration})");
 const {createCameraOcclusionDetector,createCameraSceneStabilizer,createOcclusionGestureTracker,cameraGestureForDuration}=api;
 const render=(cover=false,shift=0)=>{
  const width=96,height=72,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const covered=cover&&x<48&&y<36,value=covered?165:((x+y)%2?235:205)+shift,index=(y*width+x)*4;
   data[index]=value;data[index+1]=value;data[index+2]=value;data[index+3]=255;
  }
  return data;
 };
 const detector=createCameraOcclusionDetector();
 assert.equal(detector.sample(render(),96,72),false);
 assert.equal(detector.sample(render(false,18),96,72),false);
 detector.reset();detector.sample(render(),96,72);
 assert.equal(detector.sample(render(true),96,72),true,"a connected patch covering one quarter of the preview should count");
 const tracker=createOcclusionGestureTracker();
 assert.equal(tracker.update(true,0),null);assert.equal(tracker.update(true,220).type,"start");
 tracker.update(true,800);tracker.update(false,1000);tracker.update(true,1100);
 tracker.update(false,1200);
 const released=tracker.update(false,1380);
 assert.equal(released.type,"end");assert.equal(released.durationMs,1200);
 assert.equal(cameraGestureForDuration(500),null);
 assert.equal(cameraGestureForDuration(1000),"speak");
 assert.equal(cameraGestureForDuration(2100),"ambiguous");
 assert.equal(cameraGestureForDuration(3000),null,"a long camera cover must not trigger a photo");
 const stabilizer=createCameraSceneStabilizer(3000);
 assert.equal(stabilizer.sample(render(),96,72,0),false,"the initial view is not a page-change signal");
 assert.equal(stabilizer.sample(render(),96,72,1200),false);
 assert.equal(stabilizer.sample(render(false,20),96,72,1500),false,"a changed page starts the stillness timer");
 assert.equal(stabilizer.sample(render(false,40),96,72,2000),false,"continued motion restarts the stillness timer");
 assert.equal(stabilizer.sample(render(false,40),96,72,4999),false);
 assert.equal(stabilizer.sample(render(false,40),96,72,5000),true,"capture only after 3 seconds without movement");
 assert.equal(stabilizer.sample(render(false,40),96,72,5100),false,"one scene change produces one photo");
 stabilizer.reset();
 assert.equal(stabilizer.sample(render(),96,72,6000),false,"a reset establishes a fresh baseline");
});

test("textbook camera exposes an opt-in local gesture mode while preserving existing camera controls",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(camera,/setGestureEnabled\(v=>!v\)/);
 assert.match(camera,/getImageData\(0,0,canvas\.width,canvas\.height\)/);
 assert.match(camera,/occludedRef\.current\|\|/);
 assert.match(camera,/current\.interrupt\(\)/);
 assert.match(camera,/cameraGestureForDuration/);
 assert.match(camera,/sendPreparedImage\(frame,/);
 assert.match(camera,/gesturesHint/);
 assert.match(camera,/material-camera-zoom-step/);
 assert.doesNotMatch(camera,/zoomOut|zoomIn/);
});


test("textbook camera HUD: full-screen background, one-row toolbar, fading hint and focal-length pill",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),css=read("features/teacher/textbook/styles.css");
 assert.match(camera,/\+\(active\?" is-camera-active":""\)/);
 assert.match(css,/\[data-call="true"\]:has\(\.material-live-camera\.is-camera-active\) \.textbook-tutor-header\{position:absolute;inset:0 0 auto/);
 assert.match(css,/is-camera-active\) \.textbook-tutor-header\{[^}]*background:linear-gradient/);
 assert.match(css,/\.material-live-camera\.is-camera-active \.material-camera-actions\{[^}]*display:flex;flex-wrap:nowrap/);
 assert.match(camera,/material-camera-gesture-toggle/);
 assert.doesNotMatch(camera,/className="material-camera-gesture"/);
 assert.match(camera,/setTimeout\(\(\)=>setHintVisible\(false\),5000\)/);
 assert.match(camera,/className=\{"material-camera-hint"/);
 assert.match(camera,/\[1,1\.5,2,/);
 assert.match(css,/\.material-camera-zoom-step\{[^}]*min-width:44px;height:44px/);
});

test("camera lens helpers use hardware zoom/focus when exposed and fall back safely",async()=>{
 const vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/cameraLensControls.ts"),{mode:"strip"}).replace(/^export /gm,"");
 const api=vm.runInNewContext(source+";({readLensInfo,applyHardwareZoom,refocusLens})",{window:{setTimeout:(f)=>f()}});
 const applied=[];
 const track=(caps,fail=false)=>({getCapabilities:()=>caps,applyConstraints:async c=>{if(fail)throw Error("nope");applied.push(JSON.parse(JSON.stringify(c)))}});
 const stream=t=>({getVideoTracks:()=>[t]});
 let info=api.readLensInfo(stream({}));
 assert.equal(info.hardwareZoom,false);assert.equal(info.maxZoom,3);
 assert.equal(await api.applyHardwareZoom(stream({}),2),false);
 const hw=track({zoom:{min:1,max:8,step:.1},focusMode:["continuous","single-shot"]});
 info=api.readLensInfo(stream(hw));
 assert.equal(info.hardwareZoom,true);assert.equal(info.maxZoom,3);
 assert.equal(await api.applyHardwareZoom(stream(hw),5),true);
 assert.equal(applied.pop().advanced[0].zoom,3);
 assert.equal(await api.refocusLens(stream(hw),info.focusModes),true);
 assert.equal(applied.shift().advanced[0].focusMode,"single-shot");
 assert.equal(applied.shift().advanced[0].focusMode,"continuous");
 assert.equal(await api.applyHardwareZoom(stream(track({zoom:{min:1,max:4}},true)),2),false);
 assert.equal(await api.refocusLens(stream(track({})),[]),false);
 assert.equal(api.readLensInfo(null).hardwareZoom,false);
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(camera,/const digitalZoom=\(\)=>hardwareZoomRef\.current\?1:zoomRef\.current/);
 assert.match(camera,/material-camera-focus-ring/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.material-camera-frame \.material-camera-focus-ring\{animation:none\}/);
});
