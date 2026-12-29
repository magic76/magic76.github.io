const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=path=>fs.readFileSync("web-spa/src/"+path,"utf8");

function mountAdvance(){
 const timers=new Map(),effects=[],refs=[];
 let nextId=0,ri=0,ei=0,pending=[],now=0;
 const code=stripTypeScriptTypes(read("teacher/useCorrectAnswerAdvance.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const useCorrectAnswerAdvance=vm.runInNewContext(code+";useCorrectAnswerAdvance",{
  useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial})},
  useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((x,j)=>!Object.is(x,old.deps[j]))){pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}})}},
  setTimeout(fn,delay){const id=++nextId;timers.set(id,{fn,at:now+delay});return id},
  clearTimeout(id){timers.delete(id)}
 });
 function AdvanceHarness({correct,key,advance}){useCorrectAnswerAdvance(correct,key,advance)}
 function render(correct,key,advance){ri=ei=0;pending=[];AdvanceHarness({correct,key,advance});for(const effect of pending)effect()}
 function tick(ms){now+=ms;for(const [id,timer] of [...timers]){if(timer.at<=now&&timers.delete(id))timer.fn()}}
 function unmount(){for(const effect of effects)effect?.cleanup?.()}
 return {render,tick,unmount,pending:()=>timers.size};
}
test("wrong answers remain until manual navigation; correct answers advance exactly once after 500ms",()=>{
 const h=mountAdvance();let count=0;const advance=()=>count++;
 h.render(false,"q1",advance);h.tick(2000);assert.equal(count,0);
 h.render(true,"q1",advance);assert.equal(h.pending(),1);
 h.tick(499);assert.equal(count,0);h.tick(1);assert.equal(count,1);
 h.render(true,"q1",advance);h.tick(2000);assert.equal(count,1);
 h.render(false,"q2",advance);h.tick(1000);assert.equal(count,1);
 h.render(true,"q2",advance);h.tick(500);assert.equal(count,2);
});
test("navigation, reset, pausing for audio, and unmount cancel pending advances",()=>{
 const h=mountAdvance();let count=0;const advance=()=>count++;
 h.render(true,"old",advance);h.tick(200);
 h.render(false,"new",advance);h.tick(1000);assert.equal(count,0);
 h.render(true,"new",advance);h.render(false,"new",advance);h.tick(1000);assert.equal(count,0);
 h.render(true,"a",advance);h.tick(200);h.render(true,"b",advance);h.tick(300);assert.equal(count,0);h.tick(200);assert.equal(count,1);
 h.render(true,"c",advance);h.unmount();h.tick(1000);assert.equal(count,1);assert.equal(h.pending(),0);
});
test("parent rerenders use latest callback without postponing the success feedback",()=>{
 const h=mountAdvance();let result="";
 h.render(true,"q1",()=>{result="stale"});h.tick(300);
 h.render(true,"q1",()=>{result="latest"});h.tick(200);assert.equal(result,"latest");
});
test("shared quiz persists answers and only wrong answers expose manual next; final completion is guarded",()=>{
 const ui=read("teacher/SelfStudyQuiz.tsx");
 assert.match(ui,/useCorrectAnswerAdvance\(correct,/);
 assert.match(ui,/\{!correct&&<button[^>]*onClick=\{\(\)=>advance\(question.id\)\}/);
 assert.match(ui,/function advance\(id:string\)\{\s*const before=currentState.current,next=advanceQuiz\(before,questions,id\);\s*if\(next===before\)return;/);
 const completion=ui.slice(ui.indexOf("if(next.index===questions.length)"),ui.indexOf("}else{",ui.indexOf("if(next.index===questions.length)")));
 assert.match(completion,/trackUsageEvent\("self_study_completed"\)/);
 assert.match(completion,/onComplete\?\.\(finalRes\)/);
 assert.match(ui,/saveCurrentStudyAnswer\(item,index,questions,next\)/);
});
test("independent quizzes share the same scheduler and preserve explicit wrong-answer navigation and audio review",()=>{
 for(const path of ["teacher/PhrasebookPage.tsx","teacher/EnglishSelfStudyGamesPage.tsx","guides/TravelEnglishQuiz.tsx","guides/EdEndingQuiz.tsx"])assert.match(read(path),/useCorrectAnswerAdvance\(/,path);
 assert.match(read("teacher/EnglishSelfStudyGamesPage.tsx"),/result===true&&!reviewPaused/);
 assert.match(read("guides/EdEndingQuiz.tsx"),/correct&&!reviewPaused/);
 assert.match(read("guides/TravelEnglishQuiz.tsx"),/\{!correct&&<div className="crew-ed-quiz-actions"/);
});
