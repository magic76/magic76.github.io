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
const bank=load("writingPractice.ts","WRITING_PRACTICE_IDS,writingPractice");
const materials=load("topicCourseMaterials.ts","TOPIC_MATERIAL_IDS,topicCourseMaterial");
const quiz=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("every existing writing lesson has a worked revision, three manual checks and three valid fixed-answer questions",()=>{
 const ids=Array.from(materials.TOPIC_MATERIAL_IDS.filter(id=>id.startsWith("writing_"))).sort();
 assert.equal(ids.length,12);
 assert.deepEqual(Array.from(bank.WRITING_PRACTICE_IDS).sort(),ids);
 const qids=new Set(),prompts=new Set();
 for(const id of ids){
  const p=bank.writingPractice(id),m=materials.topicCourseMaterial(id);
  assert.ok(m.exerciseZh&&m.exerciseEn&&m.answer,id);
  assert.ok(p.before.trim()&&p.after.trim()&&p.before!==p.after,id);
  assert.ok(p.whyZh.trim()&&p.whyEn.trim(),id);
  assert.equal(p.checks.length,3,id);
  assert.equal(new Set(p.checks.map(c=>c[0])).size,3,id);
  for(const c of p.checks)assert.ok(c.length===2&&c.every(s=>typeof s==="string"&&s.trim()),id);
  assert.equal(p.questions.length,3,id);
  assert.ok(quiz.validateQuiz(p.questions),id);
  let state=quiz.createQuizState();
  for(const q of p.questions){
   assert.ok(!qids.has(q.id)&&!prompts.has(q.prompt),q.id);
   qids.add(q.id);prompts.add(q.prompt);
   assert.equal(q.options.length,3,q.id);
   state=quiz.answerQuiz(state,p.questions,q.id,q.correctIndex);
   state=quiz.advanceQuiz(state,p.questions,q.id);
  }
  assert.equal(quiz.quizResult(state,p.questions).correct,3,id);
  assert.equal(quiz.quizResult(quiz.createQuizState(),p.questions).answered,0,id);
 }
 assert.equal(qids.size,36);
 for(const id of [...materials.TOPIC_MATERIAL_IDS.filter(id=>id.startsWith("grammar_")),"","unknown","__proto__","constructor"])assert.equal(bank.writingPractice(id),undefined,id);
});
test("writing drafts and manual checklists are page-local, reset on edit and never automatically graded",()=>{
 const page=read("TopicCourseMaterial.tsx"),panel=read("WritingPracticePanel.tsx");
 assert.match(page,/writingPractice\(lesson.id\)/);
 assert.match(page,/<WritingPracticePanel key=\{lesson.id\} practice=\{writing\}/);
 assert.match(page,/<SelfStudyQuiz key=\{lesson.id\+"-writing"\} questions=\{writing.questions\}/);
 assert.match(page,/<SelfStudyQuiz key=\{lesson.id\} questions=\{questions\}/);
 assert.ok(page.indexOf("<WritingPracticePanel")<page.indexOf("Show sample answer"));
 assert.match(panel,/const \[draft,setDraft\]=useState\(""\)/);
 assert.match(panel,/setDraft\(event.target.value\);setChecked\(\[\]\)/);
 assert.match(panel,/<fieldset disabled=\{!hasDraft\}/);
 assert.match(panel,/type="checkbox" checked=\{checked.includes\(index\)\}/);
 assert.match(panel,/not a writing score/);
 for(const file of ["writingPractice.ts","WritingPracticePanel.tsx"])assert.doesNotMatch(read(file),/CrewAI|ensureCore|fetch\s*\(|useLiveSession|geminiKey|saveLessonProgress|saveTextLessonProgress|localStorage|sessionStorage|mediaDevices/);
});
