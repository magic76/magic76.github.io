const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");
function load(name,exports){
 const source=stripTypeScriptTypes(read("teacher/"+name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api;
}
const bank=load("englishScenarios.ts","ENGLISH_SCENARIOS,englishScenario");
const quiz=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("thirty free English scenarios contain original bilingual dialogue, five phrases and three validated questions each",()=>{
 const slugs=new Set(),ids=new Set(),prompts=new Set(),lines=new Set();
 const tracks={daily:0,travel:0,business:0};
 for(const s of bank.ENGLISH_SCENARIOS){
  assert.match(s.slug,/^[a-z]+(?:-[a-z]+)*$/);
  assert.ok(!slugs.has(s.slug));slugs.add(s.slug);
  assert.equal(bank.englishScenario(s.slug),s);
  assert.ok(Object.hasOwn(tracks,s.track));tracks[s.track]++;
  assert.match(s.level,/^(A1|A2|B1)$/);
  assert.ok(s.titleZh.trim()&&s.titleEn.trim());
  assert.equal(s.roles.length,2);assert.equal(s.rolesZh.length,2);
  assert.equal(s.lines.length,6);assert.equal(s.phrases.length,5);
  for(const [speaker,en,zh] of s.lines){
   assert.ok(speaker===0||speaker===1);assert.ok(en.trim()&&zh.trim());
   assert.ok(!lines.has(en),en);lines.add(en);
  }
  for(const [en,zh] of s.phrases){
   assert.ok(en.trim()&&zh.trim());
   assert.ok(s.lines.some(line=>line[1].toLowerCase().includes(en.toLowerCase())),en);
  }
  assert.equal(new Set(s.phrases.map(p=>p[0].toLowerCase())).size,5);
  assert.equal(s.questions.length,3);assert.ok(quiz.validateQuiz(s.questions),s.slug);
  let state=quiz.createQuizState();
  for(const q of s.questions){
   assert.ok(!ids.has(q.id)&&!prompts.has(q.prompt),q.id);ids.add(q.id);prompts.add(q.prompt);
   assert.equal(q.options.length,3);
   state=quiz.answerQuiz(state,s.questions,q.id,q.correctIndex);
   state=quiz.advanceQuiz(state,s.questions,q.id);
  }
  assert.equal(quiz.quizResult(state,s.questions).correct,3);
  assert.equal(quiz.quizResult(quiz.createQuizState(),s.questions).answered,0);
 }
 assert.deepEqual(tracks,{daily:10,travel:11,business:9});
 assert.equal(slugs.size,30);assert.equal(lines.size,180);assert.equal(ids.size,90);
 for(const id of ["","unknown","__proto__","constructor"])assert.equal(bank.englishScenario(id),undefined);
 const prep=fs.readFileSync("scripts/prepare-cloudflare.mjs","utf8");
 const shellSlugs=JSON.parse(prep.match(/const scenarioSlugs=(\[[^\n]+\]);/)[1]);
 assert.deepEqual(shellSlugs,Array.from(slugs));
});
test("free scenario navigation and optional device speech do not call AI or request microphone",()=>{
 const app=read("App.tsx"),hub=read("pages/LearnHubExtras.tsx"),page=read("teacher/EnglishScenariosPage.tsx");
 assert.match(app,/path="scenarios" element=\{<EnglishScenariosPage\/>\}/);
 assert.match(app,/path="scenarios\/:slug" element=\{<EnglishScenariosPage\/>\}/);
 assert.match(hub,/englishSelfStudy&&<Link[^>]+to="\/teacher\/scenarios"/);
 assert.match(page,/<ScenarioDetail key=\{scenario.slug\}/);
 assert.match(page,/<SelfStudyQuiz key=\{scenario.slug\} questions=\{scenario.questions\}/);
 assert.match(page,/speakLearningText\(text,"en",\{speed:slow\?"slow":"normal"\}\)/);
 assert.match(page,/getDeviceCapabilities\(\).tts==="browser"/);
 assert.match(page,/speechError&&<p role="status"/);
 assert.match(page,/stopLearningSpeech\(\)/);
 assert.match(page,/window.scrollTo\(0,0\)/);
 assert.match(page,/to=\{"\/teacher\/course\/"\+scenario.track\}/);
 assert.match(page,/to="\/teacher\/course"/);
 for(const name of ["englishScenarios.ts","EnglishScenariosPage.tsx"])assert.doesNotMatch(read("teacher/"+name),/CrewAI|ensureCore|fetch\s*\(|useLiveSession|geminiKey|saveLessonProgress|saveTextLessonProgress|mediaDevices|getUserMedia/);
});
