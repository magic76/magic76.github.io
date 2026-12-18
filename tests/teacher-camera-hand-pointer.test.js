const test=require("node:test");
const assert=require("node:assert/strict");
const{readFileSync,readdirSync}=require("node:fs");
const{stripTypeScriptTypes}=require("node:module");
const vm=require("node:vm");
const source=readFileSync("web-spa/src/teacher/cameraHandPointer.ts","utf8");
const api=vm.runInNewContext(stripTypeScriptTypes(source.replaceAll("export function","function"),{mode:"strip"})+";({mapCameraHandPoint,isCameraHandPinching,createCameraHandPressTracker})",{});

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

test("AR hand tracking is opt-in, local to the active camera and exposes two virtual actions",()=>{
 const camera=readFileSync("web-spa/src/teacher/MaterialLiveCamera.tsx","utf8");
 const hook=readFileSync("web-spa/src/teacher/useCameraHandPointer.ts","utf8");
 const overlay=readFileSync("web-spa/src/teacher/CameraHandPointerOverlay.tsx","utf8");
 const css=readFileSync("features/teacher/textbook/styles.css","utf8");
 assert.match(camera,/useCameraHandPointer\(\{enabled:handPointerEnabled&&gestureEnabled&&active&&!paused&&!locked&&connected/);
 assert.match(hook,/if\(!enabled\)\{reset\(\);setStatus\(null\);return\}/);
 assert.match(hook,/createHandLandmarker\(\)/);
 assert.match(hook,/detectForVideo\(video,performance\.now\(\)\)/);
 assert.match(hook,/actionRef\.current\(activated as TargetName\)/);
 assert.match(camera,/setGestureEnabled\(true\);setHandPointerEnabled\(v=>!v\)/);
 assert.match(overlay,/camera-hand-target-look/);
 assert.match(overlay,/camera-hand-target-speak/);
 assert.match(camera,/handPointerEnabled\?t\("textbook\.camera\.handPointerHint"\)/);
 assert.match(camera,/if\(handPointerEnabled\)\{occludedRef\.current=false;stabilizer\.reset\(\);return\}/);
 assert.match(css,/\.camera-hand-targets\{position:absolute;inset:0/);
 assert.match(css,/\.camera-hand-cursor\{position:absolute/);
 for(const locale of readdirSync("web-spa/src/i18n/locales")){
  const json=JSON.parse(readFileSync(`web-spa/src/i18n/locales/${locale}/lesson.json`,"utf8"));
  for(const key of ["handPointerEnable","handPointerDisable","handPointerHint","handPointerLoading","handPointerNoHand","handPointerReady","handPointerError","handTargets","handLook","handSpeak"])
   assert.equal(typeof json.textbook.camera[key],"string",`${locale} missing camera.${key}`);
 }
});
