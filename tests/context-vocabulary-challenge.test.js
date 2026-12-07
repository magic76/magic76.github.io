const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const clean=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const api={};vm.runInNewContext(clean("selfStudyQuiz.ts")+"\n"+clean("contextVocabulary.ts")+"\nObject.assign(api,{validateQuiz,contextVocabularyQuestions})",{api});
test("context vocabulary uses four CEFR bands, unique questions and unambiguous options",()=>{
 const ids=new Set();
 for(const level of ["A1","A2","B1","B2"]){
  const items=api.contextVocabularyQuestions(level);
  assert.equal(items.length,4);assert.ok(api.validateQuiz(items));
  for(const item of items){assert.ok(item.prompt.includes("___"));assert.ok(!ids.has(item.id));ids.add(item.id);assert.equal(item.options.length,3)}
 }
 assert.equal(ids.size,16);
});
test("context challenge reuses local quiz and only appears in English vocabulary",()=>{
 const page=read("VocabularyPage.tsx"),ui=read("ContextVocabularyChallenge.tsx");
 assert.ok(page.includes('language==="en"&&params.get("mode")==="context"'));
 assert.ok(page.includes("/teacher/vocabulary?mode=context"));
 assert.ok(ui.includes("<SelfStudyQuiz key={level}"));
 assert.doesNotMatch(ui,/useLiveSession|fetch\s*\(|getUserMedia/);
});
