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

test("Next news selects a new topic and starts it only with a valid grant or personal key",()=>{
 const page=read("web-spa/src/games/NonsenseLiveNewsPage.tsx"),ui=read("web-spa/src/games/RoleScene.tsx");
 assert.match(page,/nextNonsenseTopic\(liveTopic,category\)/);
 assert.match(page,/setCategory\(next.category\);setTopic\(next.topic\)/);
 assert.match(page,/return newsScene\(next.topic,language\)/);
 assert.match(page,/nextScene=\{nextBroadcast\}/);
 assert.match(ui,/const playNext=\(\)=>\{if\(run\.current\|\|settlement\.current\|\|sceneBusy\|\|startDisabled\|\|!nextScene\)return;const spec=nextScene\(\);if\(hasKey\)void start\(spec\);else backToSetup\(\)\}/);
 assert.match(ui,/new TalkSession\(\{key,model,topic:spokenLanguage,roles:selectedRoles,scene:spec\.scene,limitMs\}/);
 assert.match(ui,/onClick=\{playNext\}/);
});

test("fictional news card is labelled fiction and shares only the opening AI line after completion",()=>{
 const ui=read("web-spa/src/games/RoleScene.tsx");
 assert.match(ui,/status==="finished"&&completed&&game==="nonsense"&&lines\[0\]\?\.speaker===roles\[0\]\.name/);
 assert.match(ui,/buildNonsenseShareCard\(title,lines\[0\]\.text,zh\)/);
 const source=read("web-spa/src/games/nonsenseShareCard.ts");
 const texts=[],canvas={};
 const ctx={fillText:value=>texts.push(value),fillRect(){}};
 const build=new Function("createShareCanvas","drawWrappedText",stripTypeScriptTypes(source.replace(/^import .*$/gm,"")).replace(/^export /gm,"")+"\nreturn buildNonsenseShareCard;")(()=>({canvas,ctx}),(_ctx,value)=>texts.push(value));
 assert.equal(build("Cats on Mars","A reporter opens the scene.",false),canvas);
 assert.ok(texts.includes("Cats on Mars"));
 assert.ok(texts.includes("A reporter opens the scene."));
 assert.ok(texts.includes("AI-generated fiction, not real news."));
});
