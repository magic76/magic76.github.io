const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(p,"utf8");
const data=stripTypeScriptTypes(read("web-spa/src/teacher/englishLevelCheck.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");const api={};vm.runInNewContext(data+"\nObject.assign(api,{ENGLISH_LEVEL_ITEMS,ENGLISH_LEVEL_QUESTIONS,estimateEnglishLevel})",{api});
const quiz=stripTypeScriptTypes(read("web-spa/src/teacher/selfStudyQuiz.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");const pure={};vm.runInNewContext(quiz+"\nObject.assign(pure,{validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult})",{pure});
test("EN-32 exactly 30 vocabulary grammar and reading questions have valid unique answers",()=>{
 const items=api.ENGLISH_LEVEL_ITEMS,bank=api.ENGLISH_LEVEL_QUESTIONS;assert.equal(items.length,30);assert.ok(pure.validateQuiz(bank));
 assert.equal(new Set(bank.map(q=>q.prompt)).size,30);
 for(const domain of ["vocabulary","grammar","reading"])assert.equal(items.filter(x=>x.domain===domain).length,10);
 assert.deepEqual([...new Set(items.map(x=>x.level))].sort(),["A1","A2","B1","B2"]);
 for(const i of items){assert.ok(i.question.explanationZh.length>5);assert.ok(i.question.explanationEn.length>5);if(i.domain==="reading")assert.match(i.question.prompt,/\n\n/)}
 let state=pure.createQuizState();for(const q of bank)state=pure.advanceQuiz(pure.answerQuiz(state,bank,q.id,q.correctIndex),bank,q.id);
 const result=pure.quizResult(state,bank);assert.equal(result.correct,30);
 assert.equal(api.estimateEnglishLevel(result).band,"B2");
 assert.equal(api.estimateEnglishLevel({total:30,correct:0,incorrect:bank.map(q=>q.id)}).band,"A1");
 assert.equal(api.estimateEnglishLevel({total:29,correct:29,incorrect:[]}),null);
});
test("EN-32 optional self check gives non-official bands without AI",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read("web-spa/src/teacher/EnglishLevelCheckPage.tsx");
 assert.match(app,/path="level-check" element=\{<Navigate to="\/learn\/plan\?view=self-check" replace\/>\}/);assert.doesNotMatch(hub,/to="\/teacher\/level-check"/);
 assert.match(read("web-spa/src/teacher/LearningPlanEntry.tsx"),/to="\/learn\/plan"/);
 assert.match(page,/not an official CEFR/);assert.match(page,/<SelfStudyQuiz/);assert.match(page,/onComplete=/);assert.match(page,/saveEnglishLevelResult/);assert.match(read("web-spa/src/teacher/englishLevelResultStore.ts"),/ENGLISH_LEVEL_RESULT_KEY/);
 assert.doesNotMatch(page+data,/CrewAI|useLiveSession|mediaDevices|getUserMedia|fetch\s*\(/);
});
