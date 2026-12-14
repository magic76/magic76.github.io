const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const game=name=>fs.readFileSync(path.join(__dirname,"../web-spa/src/games",name),"utf8");
const compile=source=>stripTypeScriptTypes(source.replace(/^import .*$/gm,""),{mode:"strip"}).replace(/^export /gm,"");
const makeStorage=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};};
function numberModel(store=makeStorage()){
 const engine=compile(game("numberGameEngine.ts"));
 const daily=compile(game("dailyNumberChallenge.ts"));
 return new Function("localStorage",engine+"\n"+daily+"\nreturn {dailyNumberDate,dailyNumberSecret,readNumberRecord,readDailyResult,saveNumberResult,legalNumber};")(store);
}
test("same UTC day/difficulty always gives a legal daily number",()=>{
 const m=numberModel();
 assert.equal(m.dailyNumberDate(new Date("2026-10-24T23:30:00Z")),"2026-10-24");
 for(const digits of [3,4,5]){
  const one=m.dailyNumberSecret(digits,"2026-10-24");
  assert.ok(m.legalNumber(one,digits));
  assert.equal(one,m.dailyNumberSecret(digits,"2026-10-24"));
 }
});
test("daily record is first completed game only, best only improves after winning, streak rolls",()=>{
 const m=numberModel();
 assert.equal(m.readNumberRecord(4).best,null);
 assert.equal(m.saveNumberResult(4,7,true,"2026-10-24").best,7);
 assert.equal(m.saveNumberResult(4,2,true,"2026-10-24").best,7);
 assert.deepEqual(m.readDailyResult(4,"2026-10-24"),{attempts:7,won:true});
 assert.equal(m.saveNumberResult(4,8,false,"2026-10-25").streak,2);
 assert.equal(m.readNumberRecord(4).played,2);
 assert.equal(m.saveNumberResult(4,6,true,null).best,6);
 assert.equal(m.readNumberRecord(3).played,0);
});
test("daily mode preserves its board and no longer mounts voice",()=>{
 const number=game("NumberGamePage.tsx");
 assert.match(number,/crew-mini-number-board/);
 assert.doesNotMatch(number,/MiniGameVoice|GameVoiceDock/);
 assert.match(number,/dailyNumberSecret\(digits,dailyDate\)/);
 assert.match(number,/readDailyResult/);
 assert.match(number,/saveResultImage\(/);
});
test("Taboo no longer has a playable page",()=>{
 assert.equal(fs.existsSync(path.join(__dirname,"../web-spa/src/games/TabooGamePage.tsx")),false);
 assert.doesNotMatch(game("CrewPlayHubPage.tsx"),/id:"taboo"/);
});

test("Catalog distinguishes local play from AI voice interaction",()=>{
 const hub=game("CrewPlayHubPage.tsx");
 assert.match(hub,/gameRequiresAI\(id\)/);
 assert.match(hub,/playHub\.offlineOptional/);
 assert.match(hub,/playHub\.discovery\.liveTag/);
 assert.doesNotMatch(game("CrewPlayGamePage.tsx"),/GuestLiveStarter|useLiveSession/);
});

test("Board games preserve local progress and winner events without a voice dependency",()=>{
 const board=game("CrewBoardGames.tsx");
 assert.match(board,/onReaction\?\.\("progress"\)/);
 assert.match(board,/onReaction\?\.\(winner/);
 assert.doesNotMatch(game("CrewPlayGamePage.tsx"),/GameVoiceDock|useLiveSession/);
});
