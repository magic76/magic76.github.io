const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const {stripTypeScriptTypes}=require("node:module");const read=p=>fs.readFileSync(p,"utf8");
function load(path,names){const source=stripTypeScriptTypes(read("web-spa/src/teacher/"+path),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");const out={};vm.runInNewContext(source+"\nObject.assign(out,{"+names+"})",{out});return out}
const words=load("workplaceWords.ts","WORKPLACE_WORDS,searchWorkplaceWords"),sets=load("workplacePractice.ts","WORKPLACE_PRACTICE_SETS"),quiz=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("EN-31 contains 100 bilingual workplace words and ten original reading/listening sets",()=>{
 assert.equal(words.WORKPLACE_WORDS.length,100);assert.equal(new Set(words.WORKPLACE_WORDS.map(w=>w.term)).size,100);
 for(const w of words.WORKPLACE_WORDS)for(const k of ["term","meaningZh","exampleEn","exampleZh"])assert.ok(w[k].trim(),k);
 assert.equal(words.searchWorkplaceWords(" INVOICE ")[0].term,"invoice");assert.equal(words.searchWorkplaceWords("").length,100);
 const practice=sets.WORKPLACE_PRACTICE_SETS;assert.equal(practice.length,10);assert.equal(practice.filter(x=>x.mode==="reading").length,5);assert.equal(practice.filter(x=>x.mode==="listening").length,5);
 const slugs=new Set(),ids=new Set(),prompts=new Set();
 for(const set of practice){assert.ok(!slugs.has(set.slug));slugs.add(set.slug);assert.ok(set.passage.length>130&&set.translationZh.length>15);assert.equal(set.questions.length,5);assert.ok(quiz.validateQuiz(set.questions));
  let state=quiz.createQuizState();
  for(const q of set.questions){assert.ok(!ids.has(q.id)&&!prompts.has(q.prompt));ids.add(q.id);prompts.add(q.prompt);assert.equal(q.options.length,3);state=quiz.advanceQuiz(quiz.answerQuiz(state,set.questions,q.id,q.correctIndex),set.questions,q.id)}
  assert.equal(quiz.quizResult(state,set.questions).correct,5);
 }assert.equal(ids.size,50);
});
test("EN-31 has optional device listening and explicitly disclaims official TOEIC content",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read("web-spa/src/teacher/WorkplaceEnglishPage.tsx");
 assert.match(app,/path="workplace-english"/);assert.doesNotMatch(hub,/to="\/teacher\/workplace-english"/);assert.match(read("web-spa/src/teacher/EnglishScenariosPage.tsx"),/to="\/teacher\/workplace-english\?view=reading"/);
 assert.match(page,/not past exam questions/);assert.match(page,/<SelfStudyQuiz/);assert.match(page,/speakLearningText/);
 assert.doesNotMatch(page,/CrewAI|useLiveSession|mediaDevices|getUserMedia|fetch\s*\(/);
});
