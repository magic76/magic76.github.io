const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports,context={}){
 const source=stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api,...context});return api;
}
const grammar=load("topicCourseQuizzes.ts","topicCourseQuiz");
const words=load("confusingWords.ts","confusingWordsTopic");
const engine=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult,incorrectQuizQuestions");
const bank=load("mixedQuizSets.ts","MIXED_QUIZ_SETS,mixedQuizSet,filterMixedQuizSets",{...grammar,...words});
test("ten mixed sets each reuse five grammar and five word questions with distinct IDs",()=>{
 const ids=new Set(),levels=new Set();
 assert.equal(bank.MIXED_QUIZ_SETS.length,10);
 for(const set of bank.MIXED_QUIZ_SETS){
  assert.equal(bank.mixedQuizSet(set.id),set);levels.add(set.level);
  assert.equal(set.questions.length,10);assert.ok(engine.validateQuiz(set.questions),set.id);
  const grammarQuestions=grammar.topicCourseQuiz(set.grammarId),wordQuestions=words.confusingWordsTopic(set.wordId).questions;
  for(let i=0;i<5;i++){assert.equal(set.questions[i*2],grammarQuestions[i]);assert.equal(set.questions[i*2+1],wordQuestions[i]);}
  for(const q of set.questions){assert.ok(!ids.has(q.id),q.id);ids.add(q.id);}
 }
 assert.equal(ids.size,100);assert.equal(levels.size,4);
 assert.equal(bank.filterMixedQuizSets("all","all").length,10);
 assert.ok(bank.filterMixedQuizSets("B2","work").every(s=>s.level==="B2"&&s.theme==="work"));
 assert.equal(bank.filterMixedQuizSets("A1","work").length,0);
});
test("mistake-only retry preserves exact question IDs and excludes unanswered and correct questions",()=>{
 const questions=bank.MIXED_QUIZ_SETS[0].questions;
 let state=engine.createQuizState();state=engine.answerQuiz(state,questions,questions[0].id,(questions[0].correctIndex+1)%questions[0].options.length);
 state=engine.advanceQuiz(state,questions,questions[0].id);
 state=engine.answerQuiz(state,questions,questions[1].id,questions[1].correctIndex);
 const retry=engine.incorrectQuizQuestions(state,questions);
 assert.equal(retry.length,1);assert.equal(retry[0],questions[0]);
 assert.equal(engine.incorrectQuizQuestions(engine.createQuizState(),questions).length,0);
 assert.match(read("SelfStudyQuiz.tsx"),/setRetryQuestions\(incorrectQuizQuestions\(state,questions\)\)/);
 assert.match(read("MixedQuizPage.tsx"),/filterMixedQuizSets\(level,theme\)/);
 assert.doesNotMatch(read("MixedQuizPage.tsx"),/CrewAI|geminiKey|useLiveSession|fetch\s*\(|mediaDevices|getUserMedia/);
});
