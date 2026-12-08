const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=file=>fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");

function loadTopics(){
 const source=read("web-spa/src/games/nonsenseTopics.ts");
 const code=stripTypeScriptTypes(source).replace(/^export /gm,"");
 const scope={};
 new Function("scope",code+"\nObject.assign(scope,{nonsenseTopics,customNonsenseTopic,nextNonsenseTopic});")(scope);
 return scope;
}

test("next broadcast always picks a different news story within the chosen category",()=>{
 const {nonsenseTopics,nextNonsenseTopic}=loadTopics();
 const current=nonsenseTopics.find(topic=>topic.category==="animals");
 const result=nextNonsenseTopic(current,"animals",()=>0);
 assert.equal(result.category,"animals");
 assert.equal(result.topic.category,"animals");
 assert.notEqual(result.topic.id,current.id);
 assert.equal(nonsenseTopics.length,150);
});

test("after a custom topic the next news story comes from the full 150-topic library",()=>{
 const {nextNonsenseTopic,customNonsenseTopic,nonsenseTopics}=loadTopics();
 const custom=customNonsenseTopic("今天所有電梯罷工");
 const result=nextNonsenseTopic(custom,"custom",()=>0);
 assert.equal(result.category,"all");
 assert.ok(nonsenseTopics.some(topic=>topic.id===result.topic.id));
 assert.notEqual(result.topic.id,custom.id);
});

test("next news launches the selected new scene directly in the user gesture, not stale props",()=>{
 const page=read("web-spa/src/games/NonsenseLiveNewsPage.tsx");
 const ui=read("web-spa/src/games/RoleScene.tsx");
 assert.match(page,/nextNonsenseTopic\(liveTopic,category\)/);
 assert.match(page,/setCategory\(next.category\);setTopic\(next.topic\)/);
 assert.match(page,/return newsScene\(next.topic,language\)/);
 assert.match(page,/nextScene=\{nextBroadcast\}/);
 assert.match(ui,/const playNext=\(\)=>\{if\(run\.current\|\|settlement\.current\|\|sceneBusy\|\|startDisabled\|\|!nextScene\)return;const spec=nextScene\(\);if\(hasKey\)void start\(spec\);else backToSetup\(\)\}/);
 assert.match(ui,/async function start\(spec:RoleSceneSpec=/);
 assert.match(ui,/const selectedRoles=await Promise\.all\(spec\.roles\.map\(async\(role,index\)=>\(\{\.\.\.role,voice:await resolveCharacterVoice/);
 assert.match(ui,/new TalkSession\(\{key,model,topic:spokenLanguage,roles:selectedRoles,scene:spec\.scene,limitMs\}/);
 assert.match(ui,/onClick=\{playNext\}/);
});
