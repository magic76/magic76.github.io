const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const clean=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const api={};vm.runInNewContext(clean("selfStudyQuiz.ts")+"\n"+clean("selfStudyHistory.ts")+"\nObject.assign(api,{SELF_STUDY_HISTORY_KEY,emptyStudyHistory,readStudyHistory,persistStudyAnswer,clearStudyHistory,studyHistorySummary,unresolvedStudyAnswers,contextReviewHref,createQuizState,answerQuiz,advanceQuiz})",{api});
const q=(id)=>({id,prompt:"Choose the answer for "+id,options:["first","second","third"],correctIndex:1,explanationZh:"第二個選項正確。",explanationEn:"The second choice is correct."});
function storage(){const map=new Map([["crew_teacher_learning_deck_v1","keep"],["crew_teacher_vocab_progress_v1","keep"],["crew_course_progress","keep"]]);return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
test("shared study history survives reload, classifies unresolved mistakes and tracks completed sets",()=>{
 const s=storage(),questions=[q("grammar_a1_be-1"),q("reading-lost-key-2")];let state=api.createQuizState();
 state=api.answerQuiz(state,questions,questions[0].id,0);
 assert.ok(api.persistStudyAnswer(s,questions[0],0,"/teacher/course",100,questions,state));
 state=api.advanceQuiz(state,questions,questions[0].id);
 state=api.answerQuiz(state,questions,questions[1].id,0);
 assert.ok(api.persistStudyAnswer(s,questions[1],0,"/teacher/reading-library",200,questions,state));
 const restored=api.readStudyHistory(s);assert.ok(restored.available);
 assert.equal(api.studyHistorySummary(restored.history).wrong,2);
 assert.equal(api.studyHistorySummary(restored.history).completed,1);
 assert.equal(api.contextReviewHref(api.unresolvedStudyAnswers(restored.history)[0]),"/teacher/reading-library?study=reading-lost-key");
 const retry=[questions[0]],correct=api.answerQuiz(api.createQuizState(),retry,retry[0].id,1);
 assert.ok(api.persistStudyAnswer(s,retry[0],1,"/teacher/phrasebook",300,retry,correct));
 const next=api.readStudyHistory(s).history;
 assert.equal(api.studyHistorySummary(next).wrong,1);
 assert.equal(next.answers.find(a=>a.question.id===retry[0].id).wrong,1);
 assert.equal(next.answers.find(a=>a.question.id===retry[0].id).category,"grammar");
 s.setItem("koolo_focus_practice_v1","saved progress");
 assert.ok(api.clearStudyHistory(s));
 assert.equal(s.getItem("koolo_focus_practice_v1"),null);
 assert.equal(api.studyHistorySummary(api.readStudyHistory(s).history).answered,0);
 assert.equal(s.map.get("crew_teacher_learning_deck_v1"),"keep");assert.equal(s.map.get("crew_teacher_vocab_progress_v1"),"keep");assert.equal(s.map.get("crew_course_progress"),"keep");
});
test("corrupt storage is preserved and failures do not claim saved answers",()=>{
 const s=storage(),item=q("grammar_a1_be-1"),questions=[item],state=api.answerQuiz(api.createQuizState(),questions,item.id,1);
 s.setItem(api.SELF_STUDY_HISTORY_KEY,"{bad");
 assert.equal(api.readStudyHistory(s).available,false);
 assert.equal(api.persistStudyAnswer(s,item,1,"",100,questions,state),false);
 assert.equal(s.getItem(api.SELF_STUDY_HISTORY_KEY),"{bad");
 assert.equal(api.persistStudyAnswer({...s,getItem:()=>null,setItem:()=>{throw Error("quota")}},item,1,"",100,questions,state),false);
});
test("quiz accepts one answer before recording and review retains existing saved deck",()=>{
 const ui=read("SelfStudyQuiz.tsx"),page=read("PhrasebookPage.tsx"),panel=read("SelfStudyHistoryPanel.tsx");
 assert.match(ui,/if\(next===before\)return/);
 assert.match(ui,/saveCurrentStudyAnswer\(item,index,questions,next\)/);
 assert.match(ui,/\{answerContext\}/);
 assert.match(page,/view==="review"&&code==="en"&&<SelfStudyHistoryPanel/);
 assert.match(page,/readLearningDeck/);
 assert.match(panel,/<SaveStudyItem/);assert.match(panel,/contextReviewHref\(item\)/);
 assert.doesNotMatch(panel,/CrewAI|geminiKey|useLiveSession|fetch\s*\(|mediaDevices|getUserMedia/);
});
