const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const gameRoot=path.resolve(__dirname,"../web-spa/src/games");
const read=name=>fs.readFileSync(path.join(gameRoot,name),"utf8");

test("Only multi-role scenes restore Live; local games stay independent",()=>{
 for(const name of ["MiniGameFrame.tsx","CrewPlayGamePage.tsx","FriendGomokuPage.tsx","NumberGamePage.tsx"]){
  assert.doesNotMatch(read(name),/useGameVoice\(|<GameVoicePicker\b|<GameVoiceDock\b|useLiveSession|openMeteredGuestSocket/,name);
 }
 const scene=read("roleScenePlans.ts");
 for(const voice of ["Charon","Puck","Kore"])assert.ok(scene.includes('voice:"'+voice+'"'));
 const ui=read("RoleScene.tsx");
 assert.match(ui,/selectedRoles=await Promise\.all\(spec\.roles\.map\(async\(role,index\)=>\(\{\.\.\.role,voice:await resolveCharacterVoice\(/);
 assert.match(ui,/roles:selectedRoles,scene:spec\.scene/);
 assert.match(ui,/GuestDiscussionStarter sceneRoles=\{sceneRoles\}/);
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
