import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ASSESSMENT_TOPICS,selectAssessmentTopics,readAssessmentTopicHistory,rememberAssessmentTopics,assessmentTopicPrompts} from "../web-spa/src/teacher/englishAssessmentTopics.mjs";
const ids=topics=>topics.map(t=>t.id);
const storage=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}};
test("12 distinct accessible topic families cover four consecutive nonoverlapping rounds",()=>{
 assert.equal(ASSESSMENT_TOPICS.length,12);
 assert.equal(new Set(ASSESSMENT_TOPICS.map(t=>t.opening)).size,12);
 let history=[];
 for(let round=0;round<12;round++){
  const current=ids(selectAssessmentTopics(history,()=>0));
  assert.equal(current.length,3);
  assert.equal(new Set(current).size,3);
  assert.ok(current.every(id=>!history.flat().includes(id)));
  history=[...history,current].slice(-3);
 }
});
test("random selection changes the opening and never selects duplicate topics",()=>{
 const a=selectAssessmentTopics([],()=>0),b=selectAssessmentTopics([],()=>0.99);
 assert.notEqual(assessmentTopicPrompts(a).opening,assessmentTopicPrompts(b).opening);
 assert.equal(new Set(ids(b)).size,3);
 assert.match(assessmentTopicPrompts(a).policy,/same assessment criteria/);
 assert.match(assessmentTopicPrompts(a).policy,/never overrides final-question or final-assessment controls/);
});
test("topic history is scoped to the account, epoch and last three rounds",()=>{
 const s=storage();
 for(let i=0;i<5;i++){
  const history=readAssessmentTopicHistory(s,"a",1);
  rememberAssessmentTopics(s,"a",1,selectAssessmentTopics(history,()=>0));
 }
 assert.equal(readAssessmentTopicHistory(s,"a",1).length,3);
 assert.deepEqual(readAssessmentTopicHistory(s,"b",1),[]);
 assert.deepEqual(readAssessmentTopicHistory(s,"a",2),[]);
 assert.deepEqual(readAssessmentTopicHistory(null,"a",1),[]);
 assert.deepEqual(readAssessmentTopicHistory({getItem:()=>"{bad"},"a",1),[]);
 assert.equal(selectAssessmentTopics([["invalid"],null,{}],()=>0).length,3);
});
test("topic selection is stable per page, only records after connection with memory consent, and feeds the existing Live session",()=>{
 const page=readFileSync(new URL("../web-spa/src/teacher/EnglishAssessmentPage.tsx",import.meta.url),"utf8");
 assert.match(page,/const \[topicPlan\]=useState\(/);
 assert.match(page,/enabled\?readAssessmentTopicHistory\(localStorage,accountId,epoch\):\[\]/);
 assert.match(page,/openingPrompt:topicPrompts.opening/);
 assert.match(page,/languageDirective:POLICY\+"\\n"\+topicPrompts.policy/);
 assert.match(page,/if\(!ready\|\|topicHistoryRecorded.current\)return/);
 assert.match(page,/personalMemoryEnabled\(\)&&getPersonalMemoryEpoch\(\)===topicPlan.epoch/);
 assert.match(page,/rememberAssessmentTopics\(localStorage,accountId,topicPlan.epoch,topicPlan.topics\)/);
 assert.equal((page.match(/useLiveSession\(\{/g)||[]).length,1);
 assert.doesNotMatch(page,/CrewAI|generateContent|new WebSocket/);
});
