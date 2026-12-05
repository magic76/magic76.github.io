const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const gameRoot=path.resolve(__dirname,"../web-spa/src/games");
const read=name=>fs.readFileSync(path.join(gameRoot,name),"utf8");

test("all Crew Play Gemini Live entry points expose persistent selected voice",()=>{
 const picker=read("GameVoicePicker.tsx");
 const identity=fs.readFileSync(path.resolve(__dirname,"../web-spa/src/live/voiceIdentity.ts"),"utf8");
 assert.match(picker,/crew_play_live_voice_v1/);
 assert.match(picker,/LIVE_VOICES.map/);
 assert.match(picker,/localStorage.setItem/);
 assert.match(picker,/select aria-label/);
 assert.match(identity,/export const LIVE_VOICES/);
 for(const name of ["MiniGameFrame.tsx","CrewPlayGamePage.tsx"]){
  const page=read(name);
  assert.match(page,/useGameVoice\(/,name);
  assert.match(page,/<GameVoicePicker\b/,name);
  assert.match(page,/resolveGameVoice\(/,name);
 }
 const scene=read("roleScenePlans.ts");
 assert.match(scene,/voice:"Charon"/);
 assert.match(scene,/voice:"Puck"/);
 assert.match(scene,/voice:"Kore"/);
 const roleScene=read("RoleScene.tsx");
 assert.match(roleScene,/selectedRoles=await Promise\.all\(spec\.roles\.map\(async\(role,index\)=>\(\{\.\.\.role,voice:await resolveCharacterVoice\(/);
 assert.match(roleScene,/role\.voice,model\)/);
 assert.match(roleScene,/roles:selectedRoles,scene:spec\.scene/);
});
test("game voice selections do not modify teacher or friend voice identity",()=>{
 const picker=read("GameVoicePicker.tsx");
 assert.doesNotMatch(picker,/teacherStore|buildFriendSystem|FriendProfile/);
 assert.match(picker,/choice==="auto"/);
 assert.match(picker,/normalizeLiveVoice\(defaultVoice\)/);
});

test("scene accents draw distinct regional pronunciation for every supported cast language",async()=>{
 const {drawSceneAccents}=await import("../web-spa/src/games/sceneAccents.mjs");
 for(const code of ["en","zh","ja","ko","es","fr","de","it","vi","th","pt","id"]){
  for(const count of [2,3]){
   const first=drawSceneAccents(code,count,()=>0);
   const last=drawSceneAccents(code,count,()=>0.99);
   assert.equal(first.length,count,code);
   assert.equal(new Set(first).size,count,code);
   assert.notDeepEqual(first,last,code);
   assert.deepEqual(drawSceneAccents(code,count,()=>0),first,code);
   assert.ok(first.every(prompt=>prompt.includes("consistently in every spoken turn")&&prompt.includes("keep the requested language")),code);
  }
 }
 assert.match(drawSceneAccents("zh",1,()=>0)[0],/Taiwan Mandarin/);
 assert.match(drawSceneAccents("en",1,()=>0.99)[0],/Indian English/);
 assert.deepEqual(drawSceneAccents("unknown",2,()=>0),["",""]);
});
test("both fictional games draw accents only at start and send them as role personality",()=>{
 const scene=read("RoleScene.tsx");
 assert.equal((scene.match(/drawSceneAccents\(/g)||[]).length,1);
 assert.match(scene,/async function start\([\s\S]*?const accents=drawSceneAccents\(languageCode,spec\.roles\.length\)/);
 assert.match(scene,/personality:\[role\.personality,accents\[index\]\]\.filter\(Boolean\)\.join\(" "\)/);
 assert.match(scene,/roles:selectedRoles,scene:spec\.scene/);
 const session=fs.readFileSync(path.resolve(gameRoot,"../labs/talkSession.mjs"),"utf8");
 assert.match(session,/function sceneSetup\([\s\S]*?Stay in this fictional role only\. "\+role\.personality/);
});
