const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const {stripTypeScriptTypes}=require("node:module");
const read=path=>fs.readFileSync(path,"utf8");
const source=stripTypeScriptTypes(read("web-spa/src/teacher/irregularVerbs.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const api={};vm.runInNewContext(source+"\nObject.assign(api,{IRREGULAR_VERBS,findIrregularVerbs,irregularVerbQuiz})",{api});
const quiz=stripTypeScriptTypes(read("web-spa/src/teacher/selfStudyQuiz.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");const util={};vm.runInNewContext(quiz+"\nObject.assign(util,{validateQuiz,answerQuiz,advanceQuiz,createQuizState,quizResult})",{util});
test("EN-30 has 100 distinct irregular verbs with bilingual examples and unique-answer quizzes",()=>{
 const verbs=api.IRREGULAR_VERBS;assert.equal(verbs.length,100);
 assert.equal(new Set(verbs.map(v=>v.base)).size,100);
 for(const v of verbs){assert.match(v.base,/^[a-z]+$/);for(const field of ["past","participle","meaningZh","exampleEn","exampleZh"])assert.ok(v[field].trim(),v.base+" "+field);}
 assert.equal(api.findIrregularVerbs(" WENT ").length,1);assert.equal(api.findIrregularVerbs("went")[0].base,"go");assert.equal(api.findIrregularVerbs("未收錄").length,0);
 assert.equal(api.findIrregularVerbs("").length,100);
 const ids=new Set();for(let i=0;i<10;i++){const bank=api.irregularVerbQuiz(i);assert.equal(bank.length,10);assert.ok(util.validateQuiz(bank),"set "+i);
  let state=util.createQuizState();for(const q of bank){assert.ok(!ids.has(q.id));ids.add(q.id);assert.equal(q.options.length,3);assert.equal(new Set(q.options).size,3);state=util.advanceQuiz(util.answerQuiz(state,bank,q.id,q.correctIndex),bank,q.id);}
  assert.equal(util.quizResult(state,bank).correct,10);
 }
 assert.equal(ids.size,100);
});
test("EN-30 has a free no-key/no-mic route and device-only speech",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read("web-spa/src/teacher/IrregularVerbsPage.tsx"),prep=read("scripts/prepare-cloudflare.mjs");
 assert.match(app,/path="irregular-verbs"/);assert.doesNotMatch(hub,/to="\/teacher\/irregular-verbs"/);assert.match(read("web-spa/src/teacher/CoursePage.tsx"),/to="\/teacher\/irregular-verbs"/);
 assert.match(page,/type="search"/);assert.match(page,/<SelfStudyQuiz/);assert.match(page,/speakLearningText/);
 assert.match(prep,/"irregular-verbs"/);
 assert.doesNotMatch(page+source,/CrewAI|useLiveSession|mediaDevices|getUserMedia|fetch\s*\(/);
});
