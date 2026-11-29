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
const engine=load("selfStudyQuiz.ts","createQuizState,validateQuiz,answerQuiz,advanceQuiz,quizResult");
const bank=load("topicCourseQuizzes.ts","topicCourseQuiz,TOPIC_COURSE_QUIZZES");
const materials=load("topicCourseMaterials.ts","TOPIC_MATERIAL_IDS");
const questions=bank.topicCourseQuiz("grammar_a1_be");
test("the three pilot lessons each contain five valid original questions",()=>{
 assert.equal(Object.keys(bank.TOPIC_COURSE_QUIZZES).length,3);
 const ids=new Set();
 for(const [topic,items] of Object.entries(bank.TOPIC_COURSE_QUIZZES)){
  assert.ok(materials.TOPIC_MATERIAL_IDS.includes(topic));
  assert.equal(items.length,5);assert.ok(engine.validateQuiz(items));
  for(const question of items){assert.ok(!ids.has(question.id));ids.add(question.id);}
 }
 assert.equal(ids.size,15);
 for(const unknown of ["","unknown","constructor","__proto__"])assert.equal(bank.topicCourseQuiz(unknown).length,0);
});
test("quiz validation rejects duplicate options, IDs, missing explanations and invalid keys",()=>{
 const q=questions[0];
 assert.equal(engine.validateQuiz([]),false);
 assert.equal(engine.validateQuiz([q,q]),false);
 for(const bad of [{...q,options:["am"," AM "]},{...q,correctIndex:3},{...q,explanationEn:""},{...q,options:["am"," "]}]){
  assert.equal(engine.validateQuiz([bad]),false);
 }
});
test("answers are immutable, cannot double count and must be revealed before advancing",()=>{
 let s=engine.createQuizState();
 assert.equal(engine.advanceQuiz(s,questions,questions[0].id),s);
 assert.equal(engine.answerQuiz(s,questions,questions[1].id,0),s);
 assert.equal(engine.answerQuiz(s,questions,questions[0].id,-1),s);
 const first=engine.answerQuiz(s,questions,questions[0].id,questions[0].correctIndex);
 assert.notEqual(first,s);assert.equal(Object.keys(s.answers).length,0);
 assert.equal(engine.answerQuiz(first,questions,questions[0].id,1),first);
 s=engine.advanceQuiz(first,questions,questions[0].id);
 assert.equal(engine.advanceQuiz(s,questions,questions[0].id),s);
 for(let i=1;i<questions.length;i++){
  const q=questions[i];s=engine.answerQuiz(s,questions,q.id,(q.correctIndex+1)%q.options.length);
  s=engine.advanceQuiz(s,questions,q.id);
 }
 const result=engine.quizResult(s,questions);
 assert.equal(result.answered,5);assert.equal(result.correct,1);assert.equal(result.incorrect.length,4);
 assert.equal(engine.advanceQuiz(s,questions,questions[4].id),s);
 assert.equal(engine.quizResult(engine.createQuizState(),questions).answered,0);
});
test("the existing free material renders local quiz with lesson-key reset and no AI grading",()=>{
 const material=read("TopicCourseMaterial.tsx"),ui=read("SelfStudyQuiz.tsx");
 assert.match(material,/topicCourseQuiz\(lesson.id\)/);
 assert.match(material,/<SelfStudyQuiz key=\{lesson.id\} questions=\{questions\}/);
 assert.match(ui,/role="status"/);
 assert.match(ui,/disabled=\{revealed\}/);
 assert.match(ui,/onClick=\{restart\}/);
 for(const name of ["selfStudyQuiz.ts","topicCourseQuizzes.ts","SelfStudyQuiz.tsx"]){
  assert.doesNotMatch(read(name),/CrewAI|ensureCore|fetch\s*\(|useLiveSession|saveLessonProgress|saveTextLessonProgress|localStorage/);
 }
});
