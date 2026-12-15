const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const clean=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const api={};vm.runInNewContext(clean("grammarOrder.ts")+"\nObject.assign(api,{grammarOrderItem,shuffledGrammarChunks})",{api});
test("twelve lesson-aligned ordering exercises have complete, unique chunks and non-solved initial order",()=>{
 const ids=["grammar_a1_be","grammar_a1_questions","grammar_a1_there-be","grammar_a2_past","grammar_a2_perfect","grammar_a2_compare","grammar_b1_passive","grammar_b1_indirect-questions","grammar_b1_used-to","grammar_b2_inversion","grammar_b2_wish","grammar_b2_causative"];
 for(const id of ids){
  const item=api.grammarOrderItem(id);assert.ok(item,id);
  assert.equal(item.chunks.join(" "),item.answer);
  assert.equal(new Set(item.chunks).size,item.chunks.length);
  const order=api.shuffledGrammarChunks(item.chunks);
  assert.equal(new Set(order).size,item.chunks.length);
  assert.notEqual(order.map(i=>item.chunks[i]).join(" "),item.answer);
  assert.ok(item.explanationZh&&item.explanationEn);
 }
 assert.equal(api.grammarOrderItem("unknown"),null);
});
test("ordering stays inside the existing grammar lesson and saves local results",()=>{
 const page=read("TopicCourseMaterial.tsx"),ui=read("GrammarOrderChallenge.tsx");
 assert.ok(page.includes("grammar&&<GrammarOrderChallenge"));
 assert.ok(ui.includes("saveCurrentStudyAnswer"));
 assert.ok(ui.includes("submitted.current"));
 assert.doesNotMatch(ui,/useLiveSession|fetch\s*\(|getUserMedia/);
});

test("sentence order provides an empty workspace, reversible chunks and a reset without recording an attempt",()=>{
 const ui=read("GrammarOrderChallenge.tsx"),css=read("learningFlow.css");
 assert.match(ui,/className="crew-order-answer"[\s\S]*?!selected.length/);
 assert.match(ui,/setSelected\(previous=>previous.filter/);
 assert.match(ui,/onClick=\{\(\)=>setSelected\(\[\]\)\}/);
 assert.match(ui,/disabled=\{selected.length!==item.chunks.length\} onClick=\{check\}/);
 assert.match(css,/\.crew-order-answer\{min-height:56px/);
 assert.match(css,/\.crew-order-answer \.btn,\.crew-order-bank \.btn,\.crew-order-reset,\.crew-order-check\{min-height:44px/);
});

test("grammar starts with a tactile challenge before the reference and keeps reversible chunks",()=>{
 const page=read("TopicCourseMaterial.tsx"),ui=read("GrammarOrderChallenge.tsx"),css=read("tactileStudy.css");
 assert.ok(page.indexOf("grammar&&<GrammarOrderChallenge")<page.indexOf("觀念與規則"));
 assert.match(ui,/crew-tactile-progress/);
 assert.match(ui,/crew-tactile-tile crew-tactile-placed/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/focus-visible/);
});
