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
test("all 40 grammar lessons each contain five valid original questions",()=>{
 const grammarIds=materials.TOPIC_MATERIAL_IDS.filter(id=>id.startsWith("grammar_"));
 assert.equal(grammarIds.length,40);
 assert.deepEqual(Object.keys(bank.TOPIC_COURSE_QUIZZES).sort(),Array.from(grammarIds).sort());
 assert.equal(Object.keys(bank.TOPIC_COURSE_QUIZZES).length,40);
 const ids=new Set();
 for(const [topic,items] of Object.entries(bank.TOPIC_COURSE_QUIZZES)){
  assert.ok(materials.TOPIC_MATERIAL_IDS.includes(topic));
  assert.equal(items.length,5);assert.ok(engine.validateQuiz(items));
  for(const question of items){assert.ok(!ids.has(question.id));ids.add(question.id);}
 }
 assert.equal(ids.size,200);
 for(const level of ["a1","a2","b1","b2"])assert.equal(grammarIds.filter(id=>id.startsWith("grammar_"+level+"_")).length,10);
 for(const id of materials.TOPIC_MATERIAL_IDS.filter(id=>id.startsWith("writing_")))assert.equal(bank.topicCourseQuiz(id).length,0);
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

 test("every grammar lesson scores all five answers without leaking state across attempts",()=>{
 const prompts=new Set();
 for(const items of Object.values(bank.TOPIC_COURSE_QUIZZES)){
  let state=engine.createQuizState();
  for(const q of items){
   assert.ok(!prompts.has(q.prompt),q.id);prompts.add(q.prompt);
   assert.equal(q.options.length,3,q.id);
   assert.ok(q.explanationZh.length>10&&q.explanationEn.length>10,q.id);
   state=engine.answerQuiz(state,items,q.id,q.correctIndex);
   state=engine.advanceQuiz(state,items,q.id);
  }
  assert.equal(engine.quizResult(state,items).correct,5);
  assert.equal(engine.quizResult(state,items).answered,5);
  assert.equal(engine.quizResult(engine.createQuizState(),items).answered,0);
 }
 assert.equal(prompts.size,200);
 });
test("learning materials omit internal AI billing and course grading copy",()=>{
 const files=["SelfStudyQuiz","TopicCourseMaterial","FreeGrammarPanel","EnglishLookupToolsPage","WorkplaceEnglishPage","EnglishScenariosPage","EnglishSelfStudyGamesPage","EnglishLevelCheckPage","StudyTeacherFollowUp","CourseBriefing","PracticePage"];
 for(const name of files){const source=require("node:fs").readFileSync("web-spa/src/teacher/"+name+".tsx","utf8");assert.doesNotMatch(source,/不計入 AI 課程評分|不會消耗 AI 額度|不需 Gemini 額度|免登入、免 AI|not an AI course grade|No login or AI required|Existing AI limits apply|not Gemini quota|免費英文遊戲|Free English games|AI利用枠を消費/);}
 const quiz=require("node:fs").readFileSync("web-spa/src/teacher/SelfStudyQuiz.tsx","utf8");assert.match(quiz,/saveCurrentStudyAnswer/);assert.match(quiz,/StudyTeacherFollowUp/);assert.match(quiz,/incorrectQuizQuestions/);
 const level=require("node:fs").readFileSync("web-spa/src/teacher/EnglishLevelCheckPage.tsx","utf8");assert.match(level,/not an official CEFR certification/);
});

test("shared quiz uses compact touch targets, a single progress header and readable feedback",()=>{
 const ui=read("SelfStudyQuiz.tsx"),css=read("learningFlow.css"),material=read("TopicCourseMaterial.tsx");
 assert.match(ui,/className="crew-self-study-quiz"/);
 assert.match(ui,/className="crew-self-study-heading"[\s\S]*?state\.index\+1/);
 assert.match(ui,/<progress max=\{questions.length\} value=\{result.answered\}/);
 assert.match(ui,/onClick=\{\(\)=>submit\(question.id,index\)\}/);
 assert.match(ui,/disabled=\{revealed\}/);
 assert.match(ui,/useCorrectAnswerAdvance\(correct/);
 assert.match(css,/\.crew-self-study-quiz \.crew-listening-choices \.quiz-choice\{[^}]*min-height:46px/);
 assert.match(css,/\.crew-self-study-quiz progress\{[^}]*width:100%/);
 assert.match(css,/\.crew-grammar-teacher-action\{display:flex/);
 assert.doesNotMatch(css,/\.crew-grammar-teacher-dock/);
 // Tactile-first grammar: the challenge precedes the explanation; the reference remains before the quiz.
 const challenge=material.indexOf("{grammar&&<GrammarOrderChallenge");
 const rules=material.indexOf("觀念與規則");
 const sample=material.indexOf("crew-sample-answer-note");
 const quiz=material.indexOf("{questions.length>0&&<SelfStudyQuiz");
 assert.ok(challenge>=0&&challenge<rules&&rules<sample&&sample<quiz);
 assert.equal(material.split("{grammar&&<GrammarOrderChallenge").length-1,1);
 assert.equal(ui.split('className="crew-self-study-heading"').length-1,1);
 assert.match(css,/\.crew-grammar-reader \.crew-self-study-quiz \.crew-learning-answer-feedback p[^}]*font-size:13px;line-height:1\.5/);
 assert.match(material,/navigate\(grammarExplainHref\(lesson.id,window.scrollY\)\)/);
});
