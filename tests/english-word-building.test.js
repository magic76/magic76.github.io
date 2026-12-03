const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports){
 const source=stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api;
}
test("word building has four meaningful categories, unique examples and valid quiz questions",()=>{
 const {WORD_BUILDING_GROUPS}=load("wordBuilding.ts","WORD_BUILDING_GROUPS");
 const {validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult}=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
 const ids=new Set(),words=new Set(),kinds=new Set();
 assert.equal(WORD_BUILDING_GROUPS.length,13);
 for(const group of WORD_BUILDING_GROUPS){
  assert.ok(!ids.has(group.id));ids.add(group.id);kinds.add(group.kind);
  assert.equal(group.words.length,4);assert.ok(group.meaningZh&&group.meaningEn);
  for(const [first,second,word,zh,en] of group.words){assert.equal(first+second,word);assert.ok(zh&&en&&!words.has(word));words.add(word);}
  assert.ok(validateQuiz(group.questions));
  let state=createQuizState();
  for(const q of group.questions){assert.ok(q.id.startsWith("word-building-"+group.id+"-"));state=advanceQuiz(answerQuiz(state,group.questions,q.id,q.correctIndex),group.questions,q.id);}
  assert.equal(quizResult(state,group.questions).correct,group.questions.length);
 }
 assert.equal(words.size,52);assert.equal(kinds.size,4);
});
test("word building is lazy, reuses quiz, collection and optional teacher; old exact listening context survives",()=>{
 const page=read("PhrasebookPage.tsx"),panel=read("WordBuildingPractice.tsx"),nav=read("LearningStudyNav.tsx"),history=read("selfStudyHistory.ts");
 assert.match(page,/lazy\(\(\)=>import\("\.\/WordBuildingPractice"\)/);
 assert.ok(page.includes('view==="listening"&&!params.get("set")'));
 assert.ok(page.includes('view==="listening"&&code==="en"'));
 assert.ok(nav.includes("view=word-building"));assert.ok(!nav.includes("view=listening"));
 assert.match(panel,/<SelfStudyQuiz key=\{group.id\}/);assert.match(panel,/<StudyTeacherFollowUp/);assert.match(panel,/<SaveStudyItem/);
 assert.match(panel,/next.set\("group",e.target.value\)/);
 assert.doesNotMatch(panel,/fetch\s*\(|useLiveSession|getUserMedia/);
 assert.ok(history.includes('id.startsWith("word-building-")'));assert.ok(history.includes("view=word-building&group="));assert.ok(history.includes("view=listening&set="));
});
