const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports){
 const source=stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api;
}
const bank=load("englishListening.ts","ENGLISH_LISTENING_SETS,englishListeningSet");
const engine=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("ten listening sets contain five valid evidence-based questions each",()=>{
 const ids=new Set(),prompts=new Set(),levels=new Set();
 assert.equal(bank.ENGLISH_LISTENING_SETS.length,10);
 for(const set of bank.ENGLISH_LISTENING_SETS){
  assert.equal(bank.englishListeningSet(set.id),set);
  assert.ok(!ids.has(set.id));ids.add(set.id);levels.add(set.level);
  assert.ok(set.transcript.split(/\s+/).length>=40&&set.translation.trim());
  assert.equal(set.questions.length,5);assert.ok(engine.validateQuiz(set.questions),set.id);
  let state=engine.createQuizState();
  for(const q of set.questions){
   assert.ok(!ids.has(q.id)&&!prompts.has(q.prompt),q.id);ids.add(q.id);prompts.add(q.prompt);
   state=engine.answerQuiz(state,set.questions,q.id,q.correctIndex);
   state=engine.advanceQuiz(state,set.questions,q.id);
  }
  assert.equal(engine.quizResult(state,set.questions).correct,5);
 }
 assert.equal(prompts.size,50);assert.equal(levels.size,4);
 assert.equal(bank.englishListeningSet("unknown"),undefined);
});
test("English listening is offered before legacy practice, with transcript and device-only speech",()=>{
 const page=read("PhrasebookPage.tsx"),panel=read("EnglishListeningPractice.tsx"),quiz=read("SelfStudyQuiz.tsx");
 assert.ok(page.indexOf('<EnglishListeningPractice locale=')<page.indexOf('view==="listening"&&current&&choices.length>=3'));
 assert.match(page,/view==="listening"&&code==="en"/);
 assert.match(panel,/speakLearningText\(set.transcript,"en",\{speed:slow\?"slow":"normal"\}\)/);
 assert.match(panel,/setFailed\(true\);setReading\(true\)/);
 assert.match(panel,/answerContext=\{reading\?undefined:evidence\}/);
 assert.match(quiz,/\{answerContext\}/);
 assert.match(panel,/next.set\("set",e.target.value\)/);
 assert.doesNotMatch(panel,/CrewAI|geminiKey|useLiveSession|fetch\s*\(|mediaDevices|getUserMedia/);
});
