const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");

const read=relative=>fs.readFileSync(path.resolve(__dirname,"..",relative),"utf8");
function loadTs(relative,exports){
 const source=read(relative).replace(/^import .*$/gm,"");
 const stripped=stripTypeScriptTypes(source).replace(/^export /gm,"");
 const scope={exports:{}};
 new Function("module","exports",stripped+"\nObject.assign(exports,{"+exports.join(",")+"});")(scope,scope.exports);
 return scope.exports;
}
const topics=loadTs("web-spa/src/games/nonsenseTopics.ts",["nonsenseTopics","nonsenseCategories","pickNonsenseTopic"]);

test("the first release contains 150 unique bilingual topics across six categories",()=>{
 assert.equal(topics.nonsenseCategories.length,6);
 assert.equal(topics.nonsenseTopics.length,150);
 assert.equal(new Set(topics.nonsenseTopics.map(topic=>topic.id)).size,150);
 assert.equal(new Set(topics.nonsenseTopics.map(topic=>topic.zh)).size,150);
 assert.equal(new Set(topics.nonsenseTopics.map(topic=>topic.en)).size,150);
 for(const category of topics.nonsenseCategories){
  assert.equal(topics.nonsenseTopics.filter(t=>t.category===category.id).length,25);
 }
 assert.ok(topics.nonsenseTopics.every(t=>t.zh.trim().length>4&&t.en.trim().length>9));
});

test("drawing respects category and excludes the previous topic",()=>{
 const first=topics.pickNonsenseTopic("science",undefined,()=>0);
 const second=topics.pickNonsenseTopic("science",first.id,()=>0);
 assert.notEqual(first.id,second.id);
 assert.equal(first.category,"science");
 assert.equal(second.category,"science");
 assert.equal(topics.pickNonsenseTopic("all",first.id,()=>0).id,topics.nonsenseTopics[1].id);
});

