const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const clean=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const api={};vm.runInNewContext(clean("selfStudyQuiz.ts")+"\n"+clean("selfStudyHistory.ts")+"\nObject.assign(api,{emptyStudyHistory,recordStudyAnswer,dueStudyAnswers,unresolvedStudyAnswers,answerQuiz,createQuizState,decodeStudyHistory})",{api});
const q={id:"grammar_order_test",prompt:"Choose",options:["yes","no"],correctIndex:0,explanationZh:"正確",explanationEn:"Correct"};
const DAY=86400000;
function answer(history,choice,now){return api.recordStudyAnswer(history,q,choice,"",now,[q],api.answerQuiz(api.createQuizState(),[q],q.id,choice))}
test("wrong answers are due immediately; successful reviews progress through 1,3,7,14,30 days",()=>{
 let now=1000,h=answer(api.emptyStudyHistory(),1,now);
 assert.equal(api.dueStudyAnswers(h,now).length,1);
 for(const days of [1,3,7,14,30,30]){
  h=answer(h,0,now);assert.equal(h.answers[0].nextReviewAt,now+days*DAY);
  assert.equal(api.unresolvedStudyAnswers(h).length,0);
  assert.equal(api.dueStudyAnswers(h,now+days*DAY-1).length,0);
  assert.equal(api.dueStudyAnswers(h,now+days*DAY).length,1);
  now+=days*DAY;
 }
 h=answer(h,1,now);assert.equal(h.answers[0].reviewStage,0);assert.equal(api.dueStudyAnswers(h,now).length,1);
});
test("early correct retries cannot accelerate review; old records still decode and become due",()=>{
 let h=answer(api.emptyStudyHistory(),1,1000);h=answer(h,0,1001);
 const next=h.answers[0].nextReviewAt;h=answer(h,0,1002);
 assert.equal(h.answers[0].nextReviewAt,next);assert.equal(h.answers[0].reviewStage,1);
 delete h.answers[0].nextReviewAt;delete h.answers[0].reviewStage;
 const legacy=api.decodeStudyHistory(JSON.stringify(h));assert.equal(api.dueStudyAnswers(legacy,1002+DAY).length,1);
});
test("local feedback corrections deduplicate without resetting existing reviews",()=>{
 const data=new Map(),localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const deck={};vm.runInNewContext(clean("learningDeck.ts")+"\nObject.assign(api,{rememberLearningCorrection,reviewDeckItem,learningDeck})",{api:deck,localStorage});
 const input={originalText:"I really like it.",notes:"I very like it.",language:"en"};
 deck.rememberLearningCorrection(input);
 const id=deck.learningDeck()[0].id;deck.reviewDeckItem(id);
 deck.rememberLearningCorrection(input);
 assert.equal(deck.learningDeck().length,1);assert.equal(deck.learningDeck()[0].reviewCount,1);
 deck.rememberLearningCorrection({...input,language:"ja"});
 assert.equal(deck.learningDeck().length,2);
});
