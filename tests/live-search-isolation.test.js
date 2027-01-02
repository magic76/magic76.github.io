const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");

const read=path=>readFileSync(join(__dirname,"..",path),"utf8");

test("Live session does not attach Google Search to audio WebSocket setup",()=>{
 const live=read("web-spa/src/live/useLiveSession.ts");
 assert.match(live,/const baseTools=grant\?/);
 assert.match(live,/memoryConfig\.tools\?\.filter\(group=>"functionDeclarations" in group\)/);
 assert.match(live,/const configuredTools=feedbackAllowed\?appendLearningFeedbackTool\(baseTools\):baseTools;/);
 assert.match(live,/tools:sessionRecall\?appendSessionRecallTool\(configuredTools\):configuredTools,/);
 const {appendSessionRecallTool}=require("../web-spa/src/live/sessionRecall.mjs");
 assert.deepEqual(appendSessionRecallTool([{googleSearch:{}},{functionDeclarations:[{name:"existing"}]}]).flatMap(g=>Object.keys(g)),["functionDeclarations"]);
 assert.match(live,/filter\(tool=>tool\.name==="save_friend_memory"\)/);
 assert.match(live,/if\(call\.name==="save_friend_memory"\)\{\s*if\(!attempt\.topicMemoryAllowed\|\|!sameMemoryScope\(\)\)return \{ok:false,error:"memory-disabled"\}/);
 assert.match(live,/attempt\.topicMemoryAllowed=Boolean\(guestMemoryAllowed\|\|!grant&&memoryConfig\.guestFriendMemory&&memoryConfig\.tools\?\.some/);
 assert.doesNotMatch(live,/webSearch\s*\?/);
 assert.doesNotMatch(live,/tools:configRef\.current\.webSearch/);
});

test("Teacher and Friends use opt-in separate grounded requests",()=>{
 const action=read("web-spa/src/live/LiveSearchAction.tsx");
 assert.match(action,/searchGroundedText\(/);
 assert.match(action,/live\.sendText\(/);
 assert.match(action,/live\.presentGrounding\(/);
 for(const path of ["web-spa/src/teacher/LivePage.tsx","web-spa/src/friends/FriendLiveConversation.tsx"]){
  const code=read(path);
  assert.match(path.includes("/teacher/")?code+read("web-spa/src/teacher/TeacherLiveQuickActions.tsx"):code,/LiveSearchAction/);
  assert.doesNotMatch(code,/webSearch:/);
 }
});

test("Searched facts have HTTPS-only citations and fail closed for speech injection",()=>{
 const action=read("web-spa/src/live/LiveSearchAction.tsx");
 assert.match(action,/if\(!answer\.sources\.length\)throw/);
 const grounding=read("web-spa/src/live/grounding.ts");
 assert.match(grounding,/url\.protocol==="https:"/);
});
