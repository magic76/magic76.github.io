import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {appendSessionRecallTool, MEMORY_TOOL, recallSessionNotes} from "../web-spa/src/live/sessionRecall.mjs";

const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");

test("production C retrieves only learner evidence, not model guesses",()=>{
 const past=[{index:1,input:"I packed a crimson scarf and the train leaves Monday.",output:"SECRET MODEL GUESS"},{index:2,input:"My deadline is Friday for the Aurora project.",output:"not evidence"},{index:3,input:"I ordered coffee."}];
 assert.deepEqual(recallSessionNotes(past,"train deadline Aurora").map(x=>x.turn),[2,1]);
 assert.deepEqual(recallSessionNotes(past,"secret model guess"),[]);
 assert.deepEqual(recallSessionNotes(past,""),[]);
});

test("shared session recall finds multilingual and late-in-utterance evidence without inventing content",()=>{
 const rows=[{index:1,input:"我星期二坐火車去海邊。"},{index:2,input:"We talked about lunch. ".repeat(20)+"The train leaves Friday."}];
 assert.equal(recallSessionNotes(rows,"火車日期")[0].turn,1);
 assert.match(recallSessionNotes(rows,"train leaves")[0].text,/Friday/);
 assert.ok(recallSessionNotes(rows,"train leaves")[0].text.length<=240);
});

test("production tool is unique and lookup returns at most three bounded excerpts",()=>{
 const tools=appendSessionRecallTool(appendSessionRecallTool([{functionDeclarations:[{name:"existing"}]}]));
 assert.deepEqual(tools.flatMap(g=>g.functionDeclarations.map(t=>t.name)),["existing",MEMORY_TOOL]);
 const rows=Array.from({length:8},(_,i)=>({index:i+1,input:"I took the train. ".repeat(40)}));
 const hits=recallSessionNotes(rows,"train");
 assert.equal(hits.length,3);
 assert.ok(hits.every(x=>x.text.length<=240));
});

test("retired admin context lab cannot be mounted; existing protected inspector stays available",()=>{
 const page=read("web-spa/src/analytics/PromptInspectorPage.tsx");
 assert.match(page,/access==="allowed"\?<Inspector\/>/);
 assert.match(page,/fetch\("\/api\/usage\/admin"/);
 assert.match(page,/依場景 Review/);
 assert.match(page,/單次通話診斷/);
 assert.doesNotMatch(page,/ContextAbLab|setContextLab|contextLab/);
 for(const path of ["web-spa/src/analytics/ContextAbLab.tsx","web-spa/src/analytics/contextAbRunner.mjs","web-spa/src/analytics/contextAbRunner.d.mts","web-spa/src/analytics/contextAbFixture.json","web-spa/public/audio/context-ab-v1.mp3"]){
  assert.equal(fs.existsSync(new URL("../"+path,import.meta.url)),false,path);
 }
});
