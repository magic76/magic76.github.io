import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8"),root="web-spa/src/";
// LY 2026-12-25: a photo sent in a friend call must be answered in that turn,
// not staged silently until the next utterance (the friend then denied seeing it).
test("friend and teacher shutter send the photo now, staging only as busy fallback",()=>{
 const camera=read(root+"teacher/MaterialLiveCamera.tsx");
 assert.match(camera,/const sentNow=!reuse&&!stageOnly&&live\.sendPhotoNow\(frame,cameraPrompt\(context,trigger==="gesture"\?"point":"manual"\)\)/);
 assert.match(camera,/const ok=reuse\|\|sentNow\|\|live\.stageCameraImage\(frame\)/);
 assert.match(camera,/if\(stageOnly\|\|\(sentNow&&shared\)\)\{closeShared\(\);return\}/);
});
test("friend and teacher gallery send now, staging only as busy fallback",()=>{
 const tools=read(root+"teacher/TeacherLiveTools.tsx");
 assert.match(tools,/void live\.sendImageFile\(f,cameraPrompt\(friendMode\?"friend":"teacher","manual"\)\)\.then\(ok=>\{if\(!ok\)void live\.sendImageFile\(f,"",true\)\}\)/);
});
test("sendPhotoNow is an immediate turn and shows the polaroid",()=>{
 const session=read(root+"live/useLiveSession.ts");
 assert.match(session,/const sendPhotoNow=useCallback/);
 assert.match(session,/const ok=s\.sendImage\(image,\{prompt,statusText:"最新照片已送出"\}\);\s*if\(ok\)showSentPhoto/);
 assert.match(session,/sendImageFile,sendPreparedImage,sendPhotoNow,stageCameraImage/);
});
test("friend photo prompt says the photo is visible now",()=>{
 const prompt=read(root+"teacher/cameraCompanion.ts");
 assert.match(prompt,/you can see it now\. React to it right away/);
 assert.match(prompt,/Never say you cannot see photos/);
 assert.match(prompt,/The learner just sent you this photo in this call and you can see it now\. Respond to it right away/);
});
