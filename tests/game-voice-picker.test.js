const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const gameRoot=path.resolve(__dirname,"../web-spa/src/games");
const read=name=>fs.readFileSync(path.join(gameRoot,name),"utf8");

test("Playable game entry points do not mount game voice controls",()=>{
 for(const name of ["MiniGameFrame.tsx","CrewPlayGamePage.tsx","FriendGomokuPage.tsx","NumberGamePage.tsx","RoleScene.tsx"]){
  assert.doesNotMatch(read(name),/useGameVoice\(|<GameVoicePicker\b|<GameVoiceDock\b|useLiveSession|openMeteredGuestSocket/,name);
 }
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
test("Both fictional games send the selected language and role to a text model",()=>{
 const scene=read("RoleScene.tsx");
 assert.match(scene,/selectedLanguage/);
 assert.match(scene,/role\.name/);
 assert.match(scene,/role\.personality/);
 assert.match(scene,/preferLive:false/);
 assert.doesNotMatch(scene,/drawSceneAccents|resolveCharacterVoice|TalkSession/);
});

