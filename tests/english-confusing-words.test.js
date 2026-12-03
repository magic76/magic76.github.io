const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");
function load(name,exports){
 const source=stripTypeScriptTypes(read("teacher/"+name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api;
}
const bank=load("confusingWords.ts","CONFUSING_WORDS_TOPICS,confusingWordsTopic");
const quiz=load("selfStudyQuiz.ts","validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult");
test("all thirty confusing-word lessons contain distinct bilingual examples and five validated questions",()=>{
 const expected=["say-tell","speak-talk","borrow-lend","bring-take","look-see-watch","make-do","affect-effect","since-for","much-many","job-work","accept-except","advice-advise","lose-loose","quiet-quite","weather-whether","personal-personnel","principal-principle","dessert-desert","rise-raise","lie-lay","hear-listen","fun-funny","hope-wish","remember-remind","travel-trip","learn-teach","win-beat","wear-put-on","another-other","fewer-less"];
 assert.deepEqual(Array.from(bank.CONFUSING_WORDS_TOPICS,t=>t.slug),expected);
 const ids=new Set(),prompts=new Set(),examples=new Set();
 for(const topic of bank.CONFUSING_WORDS_TOPICS){
  assert.equal(bank.confusingWordsTopic(topic.slug),topic);
  assert.match(topic.level,/^(A1|A2|B1|B2)$/);
  assert.ok(topic.summaryZh&&topic.summaryEn);
  assert.ok(topic.words.length>=2);
  let count=0;
  for(const word of topic.words){
   assert.equal(word.length,4);
   assert.ok(word.slice(0,3).every(s=>typeof s==="string"&&s.trim()));
   assert.ok(Array.isArray(word[3])&&word[3].length>=2);
   for(const pair of word[3]){
    assert.equal(pair.length,2);
    assert.ok(pair.every(s=>typeof s==="string"&&s.trim()));
    assert.ok(!examples.has(pair[0]),pair[0]);examples.add(pair[0]);count++;
   }
  }
  assert.ok(count>=4);
  assert.equal(topic.questions.length,5);assert.ok(quiz.validateQuiz(topic.questions),topic.slug);
  let state=quiz.createQuizState();
  for(const q of topic.questions){
   assert.ok(!ids.has(q.id)&&!prompts.has(q.prompt),q.id);
   ids.add(q.id);prompts.add(q.prompt);
   state=quiz.answerQuiz(state,topic.questions,q.id,q.correctIndex);
   state=quiz.advanceQuiz(state,topic.questions,q.id);
  }
  assert.equal(quiz.quizResult(state,topic.questions).correct,5);
 }
 assert.equal(ids.size,150);assert.equal(examples.size,122);
 for(const missing of ["","unknown","constructor","__proto__"])assert.equal(bank.confusingWordsTopic(missing),undefined);
});
test("confusing words has English discovery, stable direct routes, navigation and offline quiz integration",()=>{
 const app=read("App.tsx"),hub=read("pages/LearnHubExtras.tsx"),page=read("teacher/ConfusingWordsPage.tsx");
 assert.match(app,/path="confusing-words" element=\{<ConfusingWordsPage\/>\}/);
 assert.match(app,/path="confusing-words\/:slug" element=\{<ConfusingWordsPage\/>\}/);
 assert.doesNotMatch(hub,/to="\/teacher\/confusing-words\/"/);assert.match(read("teacher/VocabularyPage.tsx"),/to="\/teacher\/confusing-words\/"/);
 assert.match(page,/confusingWordsTopic\(slug\)/);
 assert.match(page,/slug&&!topic/);
 assert.match(page,/to=\{root\+"\/"\+item.slug\+"\/"\}/);
 assert.match(page,/<SelfStudyQuiz key=\{topic.slug\} questions=\{topic.questions\}/);
 assert.match(page,/window.scrollTo\(0,0\)/);
 for(const name of ["confusingWords.ts","ConfusingWordsPage.tsx"]){
  assert.doesNotMatch(read("teacher/"+name),/CrewAI|ensureCore|fetch\s*\(|useLiveSession|geminiKey|saveLessonProgress|useTeacherStore|localStorage|mediaDevices/);
 }
});
