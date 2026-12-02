const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync(path.resolve(__dirname,"..",name),"utf8");
const topic={id:"moon",category:"science",zh:"月亮宣布罷工",en:"The Moon is on strike"};
test("improv news uses the same role scene with two voices, fictional context and no forced player turns",()=>{
 const src=read("web-spa/src/games/roleScenePlans.ts").replace(/^import .*$/gm,"");
 const js=stripTypeScriptTypes(src).replace(/^export /gm,"");
 const plan=new Function(js+"\nreturn newsScene;")();
 for(const language of ["zh","en"]){
  const spec=plan(topic,language);
  assert.equal(spec.title,topic[language]);
  assert.equal(spec.roles.length,2);
  assert.equal(new Set(spec.roles.map(role=>role.voice)).size,2);
  assert.equal(JSON.parse(spec.scene.context).fiction,true);
  assert.equal(JSON.parse(spec.scene.context).headline,topic[language]);
  assert.deepEqual(spec.scene.steps.map(step=>step.actor),[0,1,0,1,0,1,0]);
  assert.match(spec.scene.steps.at(-1).instruction,/sign-off/);
 }
 const page=read("web-spa/src/games/NonsenseLiveNewsPage.tsx");
 assert.match(page,/newsScene\(liveTopic,language\)/);
 assert.match(page,/game="nonsense" startDisabled=\{!validCustom\}/);
 assert.match(page,/nextScene=\{nextBroadcast\}/);
 assert.match(page,/setup=\{/);
 assert.match(page,/pickNonsenseTopic/);
 assert.match(page,/All 150 topics/);
 assert.match(page,/customNonsenseTopic/);
 assert.doesNotMatch(page,/startNonsenseNewsLive|nextNewsScene|playStyle|sceneOpen|switchToText|GameVoicePicker|speechSynthesis/);
 const ui=read("web-spa/src/games/RoleScene.tsx");
 assert.match(ui,/status==="idle"\?<div className="role-scene-setup"/);
 assert.match(ui,/status==="idle"&&<label/);
 assert.match(ui,/new TalkSession\(/);
 assert.match(ui,/submitInterruptionText/);
 assert.match(ui,/submitAudio/);
 assert.match(ui,/captureLearner/);
 assert.doesNotMatch(ui,/onBack\?:|role-scene-back/);
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/import\("\.\/games\/NonsenseLiveNewsPage"\)/);
 assert.match(app,/path="\/games\/nonsense"/);
});
test("retired news engines and scored speech challenge are removed",()=>{
 for(const name of ["NonsenseChampionshipPage.tsx","NonsenseNewsStage.tsx","NonsenseNewsStoryboard.tsx","NonsenseDirectorCards.tsx","nonsenseDirector.ts","nonsenseNewsEngine.ts","nonsenseNewsLive.ts","nonsenseNewsShare.ts","nonsenseNews.css","NonsenseJudgeRow.tsx","nonsenseHost.ts","nonsenseJudge.ts","nonsenseShare.ts","nonsenseChampionship.css"]){
  assert.equal(fs.existsSync(path.resolve(__dirname,"../web-spa/src/games",name)),false,name);
 }
});
