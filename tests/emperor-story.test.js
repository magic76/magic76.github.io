const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");
const code=stripTypeScriptTypes(read("teacher/emperorStory.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
function fixture(){
 const api={},data=new Map();
 vm.runInNewContext(code+"\nObject.assign(api,{emperorChapters,normalizeEmperorProgress,readEmperorProgress,saveEmperorProgress,advanceEmperor,markEmperorExchange,emperorContext,emperorPolicy})",{api,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
 return {api,data};
}
test("emperor story only advances after actual learner exchange and explicit valid decree",()=>{
 const {api:a,data}=fixture();let p=a.readEmperorProgress();
 assert.equal(a.advanceEmperor(p,0),p);
 a.markEmperorExchange(p,[{output:"Welcome"}]);assert.equal(a.readEmperorProgress().ready,false);
 a.markEmperorExchange(p,[{input:"你好",output:"Hello"}]);assert.equal(a.readEmperorProgress().ready,false);
 a.markEmperorExchange(p,[{input:"Why?",output:"Because the treasury is empty."}]);
 p=a.readEmperorProgress();assert.equal(p.ready,true);
 assert.equal(a.advanceEmperor(p,2),p);
 const left=a.advanceEmperor(p,0),right=a.advanceEmperor(p,1);
 assert.notEqual(a.emperorContext(left).history,a.emperorContext(right).history);
 assert.equal(left.ready,false);
 a.saveEmperorProgress(left);a.markEmperorExchange(p,[{input:"Why?",output:"Yes"}]);assert.equal(a.readEmperorProgress().ready,false);
 assert.doesNotMatch([...data.values()].join(""),/treasury|Why/);
 for(let i=1;i<3;i++){p=a.readEmperorProgress();a.markEmperorExchange(p,[{input:"Tell me more",output:"Of course"}]);a.saveEmperorProgress(a.advanceEmperor(a.readEmperorProgress(),1))}
 assert.equal(a.emperorContext(a.readEmperorProgress()),null);
 assert.equal(a.normalizeEmperorProgress({choices:[9],ready:true}).choices.length,0);
});
test("emperor entry preserves existing scenarios and reuses teacher Live without saving transcript history",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),adventure=read("pages/AdventurePage.tsx"),page=read("teacher/EnglishScenariosPage.tsx"),live=read("teacher/LivePage.tsx");
 assert.match(adventure,/\/teacher\/scenarios\?story=emperor/);
 assert.match(hub,/to="\/chat"/);
 assert.match(hub,/to="\/teacher\/scenarios"/);
 assert.match(page,/EmperorStoryPage/);
 assert.match(live,/emperor\.policy\(effectiveLevel\)/);
 assert.match(live,/persistHistory:!emperor/);
 assert.match(live,/emperor\?\.mark\(live.turns\)/);
 assert.match(live,/navigate\(emperor.url\)/);
});
