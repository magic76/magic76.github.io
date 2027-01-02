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

test("one immersive view replaces the small and expanded camera previews",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const styles=read("features/teacher/textbook/styles.css");
 assert.doesNotMatch(camera,/setExpanded|teacher-shared-preview|enableAutoSend|16\/9/);
 assert.match(camera,/const immersive=active;/);
 assert.equal((camera.match(/<video /g)||[]).length,1);
 assert.match(styles,/\.material-camera-frame\.is-active video\{object-fit:contain;object-position:center/);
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
 assert.match(camera,/capture\(videoRef.current,true,zoomRef.current\)/);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:700},true,2);
 assert.deepEqual(drawn,[480,270,960,540,0,0,960,540],"zoomed captures must crop around the visible center");
 assert.match(camera,/live.stageCameraImage\(frame\)/);
 assert.match(camera,/if\(document.hidden\|\|!videoRef.current\)\{stream.getTracks\(\).forEach\(t=>t.stop\(\)\);return\}/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/\.material-camera-frame.is-active video\{[^}]*object-fit:cover;object-position:center/);
 assert.match(css,/\.material-camera-frame.is-locked img\{object-fit:contain;object-position:center/);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:700},true);
 assert.deepEqual(drawn,[0,0,1920,1080,0,0,960,540],"hands-free camera photos must preserve the full sensor frame");
 assert.equal(frame.width,960);assert.equal(frame.height,540);
});

test("immersive camera mode uses full-screen view with captions, hand gestures, and call controls overlaid",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),css=read("features/teacher/textbook/styles.css");
 assert.match(camera,/immersive\?" is-gesture-mode":""/);
 assert.match(camera,/style=\{\{transform:`scale\(\$\{zoom\}\)`\}\}/);
 assert.match(camera,/onTouchMove=\{onCameraTouchMove\}/);
 assert.match(camera,/className="material-camera-zoom"/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-stage\{position:absolute;inset:0/);
 assert.match(css,/\.material-live-camera\.is-gesture-mode \.material-camera-frame\.is-active video\{object-fit:contain/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-captions\{position:absolute/);
 assert.match(css,/:has\(\.material-live-camera\.is-gesture-mode\) \.textbook-call-dock\{position:absolute/);
 assert.match(css,/max-height:560px\)\{[^}]*\.textbook-call-stage\.friend-phone-stage\{position:absolute;inset:0;display:block/);
});

test("textbook camera and photo share the teacher immersive call workspace and reachable controls",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),page=read("web-spa/src/teacher/TextbookPage.tsx"),view=read("web-spa/src/teacher/TextbookCallView.tsx");
 assert.match(page,/<MaterialLiveCamera live=\{live\}/);
 assert.match(page,/callRequested&&!memberGate&&<TextbookCallPanel/);
 assert.match(page,/immersive=callRequested\|\|active\|\|live.state==="error"/);
 assert.match(page,/data-call=\{immersive\?"true":undefined\}/);
 assert.match(view,/<FriendCallEnd live=\{live\} onEnd=\{onEnd\}\/>/);
 assert.match(view,/<FriendCallControls live=\{live\} onEnd=\{onEnd\} dock=\{composerDock\} manualSpeaking=\{manualSpeaking\} speechMode=\{speechMode\} statusLabel=\{statusLabel\} header\/>/);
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
 assert.match(page,/onClick=\{startCamera\}/);
 assert.match(page,/callRequested&&mode==="camera"&&!memberGate&&<MaterialLiveCamera/);
 assert.match(page,/flushSync\(\(\)=>\{setMode\(kind\);setSession\(material\);[^}]*setCallRequested\(true\);/);
 assert.match(page,/sentRef.current="";\s*memberAutoStarted.current=false;\s*if\(!useMemberGrant\)void liveStartRef.current\(\)/);
 assert.doesNotMatch(page,/CrewTextbookLesson\.prepare|textbook\.prepare"|withPlan/);
 assert.doesNotMatch(page.slice(page.indexOf("async function createMaterial"),page.indexOf("async function move")),/geminiKey|fetchAccountSession/);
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
 assert.match(camera,/aria-label=\{t\("textbook.camera.close"\)\}[^>]*onClick=\{shared\?closeShared:stopCamera\}/);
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
 const api=vm.runInNewContext(source+";({createCameraOcclusionDetector,createOcclusionGestureTracker,cameraGestureForDuration})");
 const {createCameraOcclusionDetector,createOcclusionGestureTracker,cameraGestureForDuration}=api;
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

});

test("textbook camera keeps immersive gesture controls, gesture- or button-only capture, no continuous video stream, pinch zoom, tap focus, and lens switching",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(camera,/current\.interrupt\(\)/);
 assert.match(camera,/cameraGestureForDuration/);
 assert.match(camera,/stageCameraImage\(frame\)/);
 const companion=read("web-spa/src/teacher/cameraCompanion.ts");
 assert.match(camera,/onPoint:\(\)=>snapRef\.current\("gesture"\)/);
 assert.match(camera,/<CameraHandPointerOverlay[^\n]*skeleton=\{handPointer\.skeleton\}/);
 assert.doesNotMatch(companion,/AUTO_CAPTURE_STABLE_MS|createCameraSceneStabilizer|setInterval\(|getImageData\(/);
 assert.match(camera,/onAction=\{target=>\{if\(target==="look"\)snap\(\)/);
 assert.match(camera,/snapRef\.current\("gesture"\)/);
 assert.match(camera,/onClick=\{\(\)=>snap\(\)\}/);
 assert.doesNotMatch(companion,/sendVideoFrame\(|\.interrupt\(/);
 assert.doesNotMatch(camera,/sendVideoFrame\(/);
 assert.match(camera,/onCameraTouchMove/);
 assert.match(camera,/focusAt/);
 assert.match(camera,/flipFacing/);
 assert.match(camera,/switchLens/);
 assert.match(camera,/fetchAdminDisplayAccess/);
 assert.match(camera,/camera-admin-capture-toast/);
 assert.match(camera,/notifyAdminCapture\(trigger,frame\.width,frame\.height\)/);
 assert.doesNotMatch(camera,/notifyAdminCapture\(frame\./);
 const liveHook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(liveHook,/pageKey==="teacher_textbook"/);
 assert.match(liveHook,/turnWatchdog:sharedVoiceWatchdog\|\|configRef\.current\.manualReading===true\|\|configRef\.current\.manualSpeaking===true/);
});

test("explicit camera triggers replace a local photo without sending and stop when hidden or closed",()=>{
 const vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const code=camera.slice(camera.indexOf(" const snap=("),camera.indexOf(" snapRef.current=snap;"));
 let now=2000,id=0,latest=null;
 const document={hidden:false};
 const streamRef={current:{}},videoRef={current:{}},captures=[];
 const nop=()=>{};
 const snap=vm.runInNewContext(stripTypeScriptTypes(code)+";snap",{
  snapshot:false,recentPage:{current:null},friendMode:false,pageSample:()=>null,
  cancelPendingGestureSnap:nop,performance:{now:()=>now},lastSnapAtRef:{current:0},
  SNAP_COOLDOWN_MS:1500,document,videoRef,streamRef,connected:true,stageOnly:false,requesting:false,
  shared:false,context:"lesson",cameraPrompt:()=>"lesson prompt",
  live:{stageCameraImage:frame=>{latest=frame;return true},sendPhotoNow:frame=>{latest=frame;return true}},
  lockedFrame:{current:null},zoomRef:{current:1},capture:()=>({id:++id,preview:String(id),width:720,height:1280}),
  playCameraGestureCue:nop,notifyAdminCapture:trigger=>captures.push(trigger),setError:nop,setGestureFeedback:nop,
  feedbackTimer:{current:null},window:{setTimeout:()=>1,clearTimeout:nop}
 });
 for(let i=0;i<20;i++){videoRef.current.currentTime=i;now+=1000}
 assert.equal(id,0,"scene changes never capture");
 snap();snap("gesture");assert.deepEqual(captures,["button"]);
 now+=2000;snap("gesture");assert.deepEqual(captures,["button","gesture"]);assert.equal(latest.id,2);
 now+=2000;document.hidden=true;snap();assert.equal(latest.id,2);
 document.hidden=false;streamRef.current=null;snap();assert.equal(latest.id,2);
});

test("camera only reuses a recently sent teacher page on the same connection",()=>{
 const vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const helpers=camera.slice(camera.indexOf("function pageSample("),camera.indexOf("export function MaterialLiveCamera"));
 const reset=camera.slice(camera.indexOf(" useEffect(",camera.indexOf(" const recentPage=")),camera.indexOf(" const immersive=active"));
 const code=camera.slice(camera.indexOf(" const snap=("),camera.indexOf(" snapRef.current=snap;"));
 const nop=()=>{},staged=[],pixels=new Uint8ClampedArray(64*64*4).fill(80);
 const canvas={getContext:()=>({drawImage:nop,getImageData:()=>({data:pixels.slice()})})};
 let now=0,resetPage;
 const sentNow=[];const live={stageCameraImage(frame){assert.ok(!("canvas" in frame));staged.push(frame);live.pendingImage=frame;return true},sendPhotoNow(frame,prompt){sentNow.push({frame,prompt});return true}};
 const env={
  t:nop,snapshot:false,useEffect:fn=>{resetPage=fn},recentPage:{current:null},live,friendMode:false,active:true,shared:false,context:"lesson",
  cancelPendingGestureSnap:nop,performance:{now:()=>now},lastSnapAtRef:{current:-Infinity},
  SNAP_COOLDOWN_MS:1500,document:{hidden:false},videoRef:{current:{}},streamRef:{current:{}},
  connected:true,stageOnly:false,requesting:false,lockedFrame:{current:null},zoomRef:{current:1},
  capture:()=>({canvas,preview:String(now),width:720,height:1280}),
  playCameraGestureCue:nop,notifyAdminCapture:nop,setError:nop,setGestureFeedback:nop,cameraPrompt:(ctx,kind)=>ctx+" "+kind+" prompt"
 };
 const snap=vm.runInNewContext(stripTypeScriptTypes(helpers+reset+code)+";snap",env);
 let closed=0;env.stopCamera=()=>{closed++;env.active=false};env.closeShared=()=>{closed++};
 const step=(expected,reason)=>{now+=2000;snap("gesture");assert.equal(sentNow.length,expected,reason);assert.equal(staged.length,0,"shutter sends now, never stages while the turn is free")};
 const sent=()=>{live.lastImage=sentNow.at(-1).frame;live.pendingImage=null;resetPage()};
 step(1,"first page sends now");step(2,"second shutter sends again");sent();
 pixels.fill(82);step(2,"sensor noise should reuse the page");
 pixels.fill(150,0,36);step(3,"a local change must reach the teacher");sent();
 env.zoomRef.current=2;step(4,"zoom");sent();
 env.connected=false;resetPage();env.connected=true;step(5,"reconnect");sent();
 now+=31000;step(6,"expire to allow an intentional retry");sent();
 env.friendMode=true;env.shared=true;env.context="friend";step(7,"friend shutter sends now");
 assert.equal(sentNow.at(-1).prompt,"friend point prompt");
 assert.equal(closed,1,"shared camera closes so the reply is visible");
 env.snapshot=true;env.friendMode=false;env.shared=false;env.context="lesson";pixels.fill(200);
 step(8,"snapshot sends the new page now");assert.equal(closed,2);sent();
 env.active=true;step(8,"reopening the camera preserves same-page reuse");assert.equal(closed,3);
 env.live.sendPhotoNow=()=>false;env.live.stageCameraImage=()=>false;env.live.lastImage=null;
 step(8,"failed shutter");assert.equal(closed,3,"keep camera open on failure");
});

test("home companion preview requires an explicit start and preserves direct Learn camera entry",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx");
 const route=read("web-spa/src/teacher/cameraCompanionEntry.ts");
 assert.match(route,/CAMERA_COMPANION_PREVIEW_ENTRY="camera-preview"/);
 assert.match(route,/CAMERA_COMPANION_HOME_ROUTE="\/teacher\/textbook\?entry="\+CAMERA_COMPANION_HOME_ENTRY/);
 assert.match(page,/cameraPreview=entry===CAMERA_COMPANION_PREVIEW_ENTRY/);
 assert.match(page,/!\["photos","resume"\]\.includes\(entry\)\)return/);
 const preview=page.slice(page.indexOf('cameraPreview&&<section'),page.indexOf('!cameraPreview&&<>'));
 assert.match(preview,/onClick=\{startCamera\}>\{previewStart\}/);
 assert.doesNotMatch(preview,/MaterialLiveCamera|getUserMedia|\.start\(/);
 assert.match(page,/callRequested&&mode==="camera"&&!memberGate&&<MaterialLiveCamera/);
 const locales=JSON.parse(read("config/ui-locales.json")).locales.map(item=>item.code);
 for(const locale of locales)assert.ok(route.includes(JSON.stringify(locale)+":[")||route.includes("\n "+locale+":["),locale);
});

test("home camera allows local BYOK key directly, checks server session otherwise, and OAuth resumes only the fixed companion route",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx"),account=read("web-spa/src/pages/AccountPage.tsx");
 const guard=page.slice(page.indexOf("if(!cameraHome||callRequested)"),page.indexOf("const add=useCallback"));
 const byok=guard.indexOf("if(geminiKey())"),check=guard.indexOf("fetchAccountSession()"),deny=guard.indexOf("!account.enabled||!account.user?.id"),start=guard.indexOf('startCall("camera",null,!geminiKey())');
 assert.ok(byok>=0&&byok<check&&deny>check&&start>deny);
 assert.ok(guard.includes('startCall("camera",null,false)'));
 assert.ok(guard.includes("entryHandled.current=key"));
 assert.match(account,/if\(authNotice\)\{takeLesson\(\);takeCameraCompanionSignIn\(\);takeTeacherVoiceSignIn\(\);return\}/);
 assert.match(account,/if\(!state\?\.enabled\|\|!state\.user\?\.id\)return;/);
 assert.match(account,/navigate\(CAMERA_COMPANION_HOME_ROUTE,\{replace:true\}\)/);
});

test("camera entry uses a local key, an authenticated platform grant, or sign-in without starting a call",async()=>{
 const vm=require("node:vm");
 const page=read("web-spa/src/teacher/TextbookPage.tsx");
 const body=page.slice(page.indexOf("if(!cameraHome||callRequested)"),page.indexOf("},[cameraHome,callRequested"));
 async function run({key="",account,route=true,requested=false}){
  const events=[];
  vm.runInNewContext("(()=>{"+body+"})()",{
   cameraHome:route,callRequested:requested,location:{key:"test",pathname:"/teacher/textbook"},
   CAMERA_COMPANION_HOME_ENTRY:"camera-home",CAMERA_COMPANION_SIGN_IN_ROUTE:"/account?continue=camera-companion",
   entryHandled:{current:""},geminiKey:()=>key,fetchAccountSession:async()=>{events.push(["account"]);return account},
   startCall:(kind,material,grant)=>events.push(["call",kind,material,grant]),
   setMemberOwner:owner=>events.push(["owner",owner]),navigate:url=>events.push(["navigate",url])
  });
  await new Promise(resolve=>setImmediate(resolve));
  return events;
 }
 assert.deepEqual(await run({key:"test"}),[["call","camera",null,false],["navigate","/teacher/textbook"]]);
 assert.deepEqual(await run({account:{enabled:true,user:{id:"member"}}}),[["account"],["owner","member"],["call","camera",null,true],["navigate","/teacher/textbook"]]);
 assert.deepEqual(await run({account:{enabled:true}}),[["account"],["navigate","/account?continue=camera-companion"]]);
 assert.deepEqual(await run({route:false}),[]);
 assert.deepEqual(await run({requested:true}),[]);
});

test("all companion camera entrances use the shared platform gate or BYOK, while photos retain their existing path",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx");
 assert.match(page,/cameraHome=entry===CAMERA_COMPANION_HOME_ENTRY\|\|entry==="camera"/);
 assert.match(page,/startCamera=\(\)=>navigate\(CAMERA_COMPANION_HOME_ROUTE,\{replace:true\}\)/);
 assert.equal((page.match(/onClick=\{startCamera\}/g)||[]).length,2);
 assert.match(page,/memberGate&&<GuestLiveStarter role="teacher" memberOnly teacherAuxiliary allowPaid autoStart=\{memberAutoStart\}/);
 assert.match(page,/setAuxiliaryToken\(grant.auxiliaryToken\);setMemberGranted\(true\);await live.start\(grant\)/);
 assert.match(page,/startCall\("photos",last\)/);
 const live=read("web-spa/src/live/useLiveSession.ts");
 assert.match(live,/const freeRole=memoryConfig\.pageKey\.startsWith\("teacher"\)\?"teacher"/);
 assert.match(live,/requestPaidVoiceGrant\(\{role:freeRole\?\?undefined,sessionRecall:grant\?\.sessionRecall,/);
});

test("teacher camera fills the call and keeps the original controls above the camera",()=>{
 const css=read("features/teacher/textbook/styles.css"),dock=read("web-spa/src/live/callDock.css");
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(camera,/className="textbook-workspace call-camera-companion" data-call="true" role="region" aria-label=\{t\(stageOnly\?"live.tools.takePhoto":"textbook.camera.previewAria"\)\}/);
 assert.doesNotMatch(dock,/\.call-camera-companion/);
 assert.match(css,/\.friend-phone-stage:has\(>\.call-camera-companion\)\{position:fixed;inset:0;[^}]*height:100dvh/);
 assert.match(css,/>\.call-camera-companion\[data-call="true"\]\{position:absolute;inset:0;z-index:1;/);
 assert.match(css,/body:has\(\.friend-phone-stage>\.call-camera-companion\) \.app-header\{display:block;position:fixed;z-index:1510/);
 assert.match(css,/\.friend-phone-captions\.friend-chat-bubbles,\s*[^{}]+\.textbook-call-captions\{[^}]+z-index:4;[^}]+max-height:min\(22dvh,190px\)/);
 assert.match(css,/\.teacher-call-voice-dock,\.friend-shorts-controls,\.friend-shorts-first-action\),\s*[^{}]+\.textbook-call-dock\{[^}]+z-index:11/);
 assert.match(css,/\.friend-phone-captions\.friend-chat-bubbles\{[^}]*overflow-y:auto/);
});

test("ordinary fullscreen camera keeps the voice dock below drafts and the text composer keyboard-aware",()=>{
 const css=read("features/teacher/textbook/styles.css");
 const stage=/body\.teacher-theme\.session-page \.friend-live-page \.live-stage\.friend-phone-stage:has\(>\.call-camera-companion\)/.source;
 assert.match(css,new RegExp(stage+"\\{[^}]*height:100dvh;max-height:none;[^}]*padding:0;gap:0"));
 assert.match(css,new RegExp(stage+':has\\(\\.friend-phone-controls\\[data-composer-mode="text"\\]\\)\\{height:var\\(--crew-friend-viewport-height,100dvh\\)'));
 assert.match(css,/:is\(\.teacher-call-voice-dock,\.friend-shorts-controls\):has\(\.friend-phone-controls\[data-composer-mode="voice"\]\)\{order:10\}/);
 assert.match(read("web-spa/src/live/callDock.css"),/\.friend-phone-stage:has\(\.friend-phone-controls:not\(\[data-composer-mode=text\]\) \.camera-belt-thumbnail\)>\.friend-unified-composer>\.teacher-photo-draft\[data-voice-only\]\{display:none\}/);
 assert.match(read("web-spa/src/live/LiveComposer.tsx"),/data-voice-only=\{live\.pendingImage\.voiceOnly\|\|undefined\}/);
});

test("camera shutter and pending photo share the unchanged voice dock without a new height reservation",()=>{
 const css=read("features/teacher/textbook/styles.css"),dock=read("web-spa/src/live/callDock.css"),camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),overlay=read("web-spa/src/teacher/CameraHandPointerOverlay.tsx"),tools=read("web-spa/src/teacher/TeacherLiveTools.tsx");
 assert.match(camera,/belt&&createPortal\(<>{shutter}/);
 assert.match(camera,/handTargetRefs\.current\.look=node/);
 assert.match(camera,/reading-snapshot" hidden=\{!!belt\}/);
 assert.match(overlay,/!dockShutter&&<button/);
 assert.match(tools,/live\.pendingImage\?\.voiceOnly&&<CameraPendingThumbnail/);
 assert.match(dock,/camera-belt-thumbnail\)\{\s*position:absolute;top:-48px/);
 assert.match(dock,/left:calc\(50% - 96px\)/);
 assert.match(dock,/camera-belt-thumbnail\{right:calc\(50% - 96px\)/);
 assert.match(dock,/:has\(\.camera-belt-shutter\) \.teacher-image-dock-button\{visibility:hidden/);
 assert.doesNotMatch(css,/\[data-shutter\]\) \.textbook-call-captions/);
 assert.match(css,/\.textbook-call-captions\{position:absolute;inset:auto 8px calc\(160px/);
});
