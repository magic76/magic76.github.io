const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports){
 const source=stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api;
}
const bank=load("englishReading.ts","ENGLISH_READING,englishReading");
const engine=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("ten original passages cover A1-B2 and 50 main/detail/inference questions",()=>{
 const ids=new Set(),prompts=new Set(),levels=new Set();
 assert.equal(bank.ENGLISH_READING.length,10);
 for(const p of bank.ENGLISH_READING){
  assert.ok(!ids.has(p.id));ids.add(p.id);levels.add(p.level);
  assert.equal(bank.englishReading(p.id),p);
  assert.ok(p.text.split(/\s+/).length>=45);
  assert.equal(p.vocabulary.length,4);
  for(const [word,meaning] of p.vocabulary)assert.ok(word.trim()&&meaning.trim());
  assert.equal(p.questions.length,5);assert.ok(engine.validateQuiz(p.questions),p.id);
  assert.deepEqual(Array.from(p.questions,q=>q.kind),["main","detail","detail","detail","inference"]);
  let state=engine.createQuizState();
  for(const q of p.questions){
   assert.ok(!ids.has(q.id)&&!prompts.has(q.prompt),q.id);ids.add(q.id);prompts.add(q.prompt);
   state=engine.answerQuiz(state,p.questions,q.id,q.correctIndex);state=engine.advanceQuiz(state,p.questions,q.id);
  }
  assert.equal(engine.quizResult(state,p.questions).correct,5);
 }
 assert.equal(prompts.size,50);assert.equal(levels.size,4);
 assert.equal(bank.englishReading("unknown"),undefined);
});
test("reading library prioritizes free comprehension and retains optional classic practice",()=>{
 const page=read("ReadingLibraryPage.tsx"),panel=read("ReadingComprehensionPanel.tsx");
 assert.ok(page.indexOf("<ReadingComprehensionPanel")<page.indexOf('className="hero"'));
 assert.match(page,/CLASSIC_READING_LIBRARY.map/);
 assert.match(page,/teacher\/pronunciation\?passage=/);
 assert.match(panel,/params.get\("study"\)/);
 assert.match(panel,/window.scrollTo\(0,0\)/);
 assert.match(panel,/speakLearningText\(passage.text,"en",\{speed:slow\?"slow":"normal"\}\)/);
 assert.match(panel,/<SelfStudyQuiz key=\{passage.id\} questions=\{passage.questions\}/);
 assert.doesNotMatch(panel,/CrewAI|useLiveSession|geminiKey|fetch\s*\(|getUserMedia|mediaDevices/);
});
