const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync(path.resolve(__dirname,"../web-spa/src/games",name),"utf8");
const load=(name,returns)=>new Function(stripTypeScriptTypes(read(name).replace(/^import .*$/gm,"")).replace(/^export /gm,"")+"\nreturn {"+returns+"};")();
const {courtCases}=load("crazyCourtEngine.ts","courtCases");
const {courtScene}=load("roleScenePlans.ts","courtScene");
test("all 15 original court cases retain bilingual premises and three distinct factual exhibits",()=>{
 assert.equal(courtCases.length,15);
 assert.equal(new Set(courtCases.map(c=>c.id)).size,15);
 for(const c of courtCases){
  assert.equal(c.evidence.length,3);
  assert.equal(new Set(c.evidence.map(e=>e.id)).size,3);
  for(const lang of ["zh","en"]){
   assert.ok(c.title[lang]&&c.description[lang]&&c.defendant[lang]);
   assert.ok(c.evidence.every(e=>e.title[lang]&&e.detail[lang]));
   const spec=courtScene(c,lang);
   assert.equal(spec.roles.length,3);
   assert.equal(new Set(spec.roles.map(r=>r.voice)).size,3);
   const facts=JSON.parse(spec.scene.context);
   assert.equal(facts.case,c.title[lang]);
   assert.deepEqual(facts.evidence,c.evidence.map(e=>({title:e.title[lang],detail:e.detail[lang]})));
   assert.deepEqual(spec.scene.steps.map(s=>s.actor),[0,1,2,0,1,2,0]);
   assert.match(spec.scene.steps.at(-1).instruction,/verdict/);
  }
 }
});
test("court has one Live setup, no scored trial or secondary call",()=>{
 const page=read("CrazyCourtPage.tsx"),ui=read("RoleScene.tsx");
 assert.match(page,/<RoleScene \{\.\.\.courtScene\(court,language\)\} zh=\{zh\} game="crazy-court" setup=/);
 assert.match(page,/courtCases.map/);
 assert.match(page,/court.evidence.map/);
 assert.doesNotMatch(page,/MiniGameVoice|courtJudge|courtGuidance|openTrial|sceneOpen|setRole|targetLanguage/);
 assert.match(ui,/status==="idle"\?<div className="role-scene-setup"/);
 assert.match(ui,/status==="idle"&&<label/);
 assert.match(ui,/disabled=\{!hasKey\|\|startDisabled\} onClick=\{\(\)=>void start\(\)\}/);
 assert.match(ui,/new AudioContext\(\)/);
 assert.match(ui,/new TalkSession\(/);
 assert.match(ui,/status==="finished"/);
});
