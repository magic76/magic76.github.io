const test=require("node:test");
const assert=require("node:assert/strict");
const{readFileSync,readdirSync}=require("node:fs");
const{stripTypeScriptTypes}=require("node:module");
const vm=require("node:vm");
const source=readFileSync("web-spa/src/teacher/cameraHandPointer.ts","utf8");
const api=vm.runInNewContext(stripTypeScriptTypes(source.replace(/^export /gm,""),{mode:"strip"})+";({CAMERA_HAND_CONNECTIONS,mapCameraHandPoint,mapCameraHandLandmarks,isCameraHandPinching,createCameraHandPressTracker,createCameraPointTracker,isCameraHandPointing,classifyCameraHandGesture,createCameraGestureTracker})",{});
const focusSource=readFileSync("web-spa/src/teacher/cameraFocus.ts","utf8");
const focusApi=vm.runInNewContext(stripTypeScriptTypes(focusSource.replace(/^export /gm,""),{mode:"strip"})+";({applyContinuousFocus,triggerCameraRefocus,readCameraZoomCapability,applyCameraZoom,describeCameraCapabilities})",{setTimeout});

test("hand pointer maps normalized points to the contain preview and centered zoom",()=>{
 const point=api.mapCameraHandPoint(.25,.25,1600,900,300,600,1);
 assert.ok(Math.abs(point.x-75)<.01);
 assert.ok(Math.abs(point.y-257.8125)<.01);
 const centered=api.mapCameraHandPoint(.5,.5,1600,900,300,600,2);
 assert.equal(centered.x,150);
 assert.equal(centered.y,300);
 assert.equal(api.mapCameraHandPoint(.2,.5,1600,900,300,600,2),null,"points outside the zoomed crop are hidden");
 assert.equal(api.mapCameraHandPoint(1.1,.5,1600,900,300,600),null);
});

test("pinch uses palm-relative distance and target presses require dwell plus a fresh pinch",()=>{
 const open=Array.from({length:21},()=>({x:0,y:0}));
 open[5]={x:0,y:0};open[17]={x:1,y:0};open[4]={x:.2,y:.4};open[8]={x:.7,y:.4};
 assert.equal(api.isCameraHandPinching(open),false);
 open[8]={x:.23,y:.4};
 assert.equal(api.isCameraHandPinching(open),true);
 const tracker=api.createCameraHandPressTracker(350);
 assert.equal(tracker.update("look",false,100),null);
 assert.equal(tracker.update("look",true,449),null,"target was not held long enough");
 tracker.update("look",false,500);
 assert.equal(tracker.update("look",true,501),"look");
 assert.equal(tracker.update("look",true,900),null,"holding a pinch does not repeat a click");
 tracker.reset();
 assert.equal(tracker.update("speak",true,1000),null);
});

test("AR hand tracking runs in immersive camera mode and exposes two virtual actions",()=>{
 const camera=readFileSync("web-spa/src/teacher/MaterialLiveCamera.tsx","utf8");
 const hook=readFileSync("web-spa/src/teacher/useCameraHandPointer.ts","utf8");
 const overlay=readFileSync("web-spa/src/teacher/CameraHandPointerOverlay.tsx","utf8");
 const css=readFileSync("features/teacher/textbook/styles.css","utf8");
 assert.match(camera,/useCameraHandPointer\(\{enabled:immersive&&!paused&&!locked&&connected/);
 assert.match(hook,/if\(!enabled\)\{reset\(\);setStatus\(null\);return\}/);
 assert.match(hook,/createHandLandmarker\(\)/);
 assert.match(hook,/detectForVideo\(video,performance\.now\(\)\)/);
 assert.match(hook,/classifyCameraHandGesture\(landmarks,aspect\)/);
 assert.match(hook,/actionRef\.current\(activated\)/);
 assert.match(camera,/playCameraGestureCue\("arm"\)/);
 assert.match(camera,/playCameraGestureCue\("shutter"\)/);
 assert.match(camera,/playCameraGestureCue\("speak"\)/);
 assert.match(overlay,/camera-hand-target-look/);
 assert.doesNotMatch(overlay,/camera-hand-target-speak/);
 assert.match(css,/\.camera-hand-targets\{position:absolute;inset:0/);
 assert.match(css,/\.camera-hand-cursor\{position:absolute/);
 for(const locale of readdirSync("web-spa/src/i18n/locales")){
  const json=JSON.parse(readFileSync(`web-spa/src/i18n/locales/${locale}/lesson.json`,"utf8"));
  for(const key of ["handPointerEnable","handPointerDisable","handPointerHint","handPointerLoading","handPointerNoHand","handPointerReady","handPointerError","handTargets","handLook","handSpeak"])
   assert.equal(typeof json.textbook.camera[key],"string",`${locale} missing camera.${key}`);
 }
 assert.match(overlay,/camera-hand-skeleton/);
 assert.match(overlay,/camera-hand-outline-mask/);
 assert.match(overlay,/camera-hand-outline/);
 assert.match(hook,/mapCameraHandLandmarks/);
 assert.match(camera,/applyContinuousFocus/);
 assert.match(camera,/triggerCameraRefocus/);
 assert.match(camera,/camera-focus-ring/);
 assert.match(camera,/toggleFacing/);
 assert.match(camera,/cycleRearLens/);
});

test("hand skeleton maps all 21 landmarks with frame offset and hides out-of-crop joints",()=>{
 assert.equal(api.CAMERA_HAND_CONNECTIONS.length,21);
 const landmarks=Array.from({length:21},(_,i)=>({x:i===0?.1:.5,y:.5}));
 const mapped=api.mapCameraHandLandmarks(landmarks,1600,900,300,600,2,10,20);
 assert.equal(mapped.length,21);
 assert.equal(mapped[0],null,"out-of-crop joint is omitted");
 assert.deepEqual({...mapped[8]},{x:160,y:320});
});

test("camera focus enables continuous autofocus and falls back gracefully on refocus",async()=>{
 const calls=[];
 const track={
  getCapabilities:()=>({focusMode:["continuous","single-shot"]}),
  applyConstraints:async c=>{
   calls.push(c);
   if(c.pointsOfInterest||c.advanced?.[0]?.pointsOfInterest)throw new Error("pointsOfInterest unsupported");
  }
 };
 const init=await focusApi.applyContinuousFocus(track);
 assert.deepEqual({...init},{ok:true,supported:true,mode:"continuous",usedPoint:false,reason:undefined});
 const refocus=await focusApi.triggerCameraRefocus(track,{x:.3,y:.7});
 assert.deepEqual({...refocus},{ok:true,supported:true,mode:"single-shot",usedPoint:false});
 assert.equal(calls.length,4);
 const unsupported=await focusApi.triggerCameraRefocus({getCapabilities:()=>({}),applyConstraints:async()=>{throw new Error("no")}},{x:.5,y:.5});
 assert.equal(unsupported.ok,false);
 assert.equal(unsupported.mode,"unsupported");
});

test("camera focus nudges manual to continuous on Android tracks without single-shot and supports hardware zoom",async()=>{
 const applied=[];
 const track={
  getCapabilities:()=>({focusMode:["continuous","manual"],focusDistance:{min:.1,max:10,step:.1},zoom:{min:1,max:8,step:.1}}),
  getSettings:()=>({focusMode:"continuous",zoom:1}),
  applyConstraints:async c=>{applied.push(c)}
 };
 const res=await focusApi.triggerCameraRefocus(track,{x:.5,y:.5});
 assert.equal(res.ok,true);
 assert.equal(res.mode,"continuous");
 assert.equal(applied[0].advanced[0].focusMode,"manual");
 assert.equal(applied[1].advanced[0].focusMode,"continuous");
 const zCap=focusApi.readCameraZoomCapability(track);
 assert.equal(zCap.supported,true);
 assert.equal(zCap.max,8);
 const zRes=await focusApi.applyCameraZoom(track,2.5);
 assert.deepEqual({...zRes},{applied:true,zoom:2.5,hardware:true});
 assert.match(focusApi.describeCameraCapabilities(track),/AF:continuous,manual.*Zoom:1\.0-8\.0x/);
});

test("index-only pointing excludes open hands, folded fingers and pinch",()=>{
 const hand=Array.from({length:21},()=>({x:0,y:0}));
 hand[5]={x:0,y:1};hand[6]={x:0,y:2};hand[8]={x:0,y:3};hand[17]={x:1,y:1};
 hand[18]={x:1,y:2};hand[20]={x:1,y:1};
 assert.equal(api.isCameraHandPointing(hand),true);
 hand[9]={x:.5,y:1};hand[10]={x:.5,y:2};hand[12]={x:.5,y:3};
 assert.equal(api.isCameraHandPointing(hand),false);
 hand[12]=hand[9];hand[4]=hand[8];
 assert.equal(api.isCameraHandPointing(hand),false);
 hand[4]=hand[0];hand[8]=hand[5];
 assert.equal(api.isCameraHandPointing(hand),false);
});

test("five stable points fire once each, including jitter and short hand loss",()=>{
 const tracker=api.createCameraPointTracker();
 let t=0;
 for(let x=50;x<=250;x+=50){
  for(let i=0;i<15;i++){
   const tip=i===8?null:{x:x+i%4,y:100};
   assert.equal(tracker.update(tip,t),i===5);
   t+=100;
  }
 }
 for(let i=0;i<5;i++){tracker.update(null,t);t+=100}
 for(let i=0;i<=5;i++){assert.equal(tracker.update({x:250,y:100},t),i===5);t+=100}
});

test("sweeping, interrupted and stale hand samples never count toward dwell",()=>{
 const tracker=api.createCameraPointTracker();
 for(let i=0;i<40;i++)assert.equal(tracker.update({x:i*3,y:100},i*100),false);
 const tip={x:117,y:100};
 assert.equal(tracker.update(tip,6000),false);
 for(let i=1;i<=8;i++)assert.equal(tracker.update(i===4?null:tip,6000+i*100),false);
 tracker.reset();
 assert.equal(tracker.update(tip,8300),false);
});

test("hand gesture classifier distinguishes V-sign photo and spread open-palm speak anywhere in frame",()=>{
 const makeHand=({thumb,idx,mid,ring,pinky,spread=.6,splayed=true})=>{
  const h=Array.from({length:21},()=>({x:0,y:0}));
  h[0]={x:.5,y:0};
  h[2]={x:-.2,y:.4};h[3]={x:-.4,y:.6};h[4]=thumb?{x:-1.0,y:1.2}:{x:.1,y:.7};
  h[5]={x:0,y:1};h[6]={x:0,y:2};h[8]=idx?(splayed?{x:-spread/2,y:3.2}:{x:.1,y:3.2}):{x:0,y:1.3};
  h[9]={x:.33,y:1};h[10]={x:.33,y:2};h[12]=mid?(splayed?{x:.33+spread/2,y:3.2}:{x:.35,y:3.2}):{x:.33,y:1.3};
  h[13]={x:.66,y:1};h[14]={x:.66,y:2};h[16]=ring?(splayed?{x:1.05,y:3.2}:{x:.6,y:3.2}):{x:.66,y:1.3};
  h[17]={x:1,y:1};h[18]={x:1,y:2};h[20]=pinky?(splayed?{x:1.5,y:3.2}:{x:.85,y:3.2}):{x:1,y:1.3};
  return h;
 };
 assert.equal(api.classifyCameraHandGesture(makeHand({thumb:false,idx:true,mid:true,ring:false,pinky:false})),"look");
 assert.equal(api.classifyCameraHandGesture(makeHand({thumb:true,idx:true,mid:true,ring:true,pinky:true,splayed:true})),"speak");
 // Five extended fingers pressed together must NOT trigger speak
 assert.equal(api.classifyCameraHandGesture(makeHand({thumb:true,idx:true,mid:true,ring:true,pinky:true,splayed:false})),null);
 assert.equal(api.classifyCameraHandGesture(makeHand({thumb:false,idx:true,mid:false,ring:false,pinky:false})),null);
 assert.equal(api.classifyCameraHandGesture(makeHand({thumb:false,idx:false,mid:false,ring:false,pinky:false})),null);
});

test("gesture tracker requires steady hold, fires once, and rejects moving open palm",()=>{
 const tracker=api.createCameraGestureTracker(500,1500,850);
 assert.equal(tracker.update("look",0,{x:.5,y:.5}),null);
 assert.equal(tracker.update("look",300,{x:.5,y:.5}),null);
 assert.equal(tracker.update("look",500,{x:.5,y:.5}),"look");
 assert.equal(tracker.update("look",900,{x:.5,y:.5}),null);
 assert.equal(tracker.update(null,1200),null);
 assert.equal(tracker.update(null,1500),null);
 // Moving open palm (e.g. flipping a page) must not trigger speak
 assert.equal(tracker.update("speak",1600,{x:.2,y:.5}),null);
 assert.equal(tracker.update("speak",2100,{x:.35,y:.5}),null);
 assert.equal(tracker.update("speak",2600,{x:.5,y:.5}),null);
 // Steady open palm held for 850ms triggers speak
 assert.equal(tracker.update("speak",3100,{x:.51,y:.5}),null);
 assert.equal(tracker.update("speak",3450,{x:.51,y:.5}),"speak");
});
