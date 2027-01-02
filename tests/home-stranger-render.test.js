const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const React=require("react");
const {renderToStaticMarkup}=require("react-dom/server");

function loadActivity(localStorage,sessionStorage){
 const source=stripTypeScriptTypes(readFileSync("web-spa/src/lib/previousCrewActivity.ts","utf8"),{mode:"strip"}).replace(/^export /gm,"");
 return new Function("localStorage","sessionStorage",source+"\nreturn hasPreviousCrewActivity;")(localStorage,sessionStorage);
}
function loadMessage(){
 const source=readFileSync("web-spa/src/pages/HomeStrangerIntro.tsx","utf8");
 const start=source.indexOf("export function HomeStrangerMessage");
 const end=source.indexOf("\n}\n\nexport function HomeStrangerIntro",start);
 assert.ok(start>=0&&end>start,"production stranger message component exists");
 const stripped=stripTypeScriptTypes(source.slice(start,end+2),{mode:"strip"}).replace("export function","function");
 const Link=({to,onClick,children})=>React.createElement("a",{href:to,onClick},children);
 return new Function("createElement","Link",stripped+"\nreturn HomeStrangerMessage;")(React.createElement,Link);
}
function storage(entries=[]){
 const data=new Map(entries);
 return {get length(){return data.size},key:index=>[...data.keys()][index]??null,
  getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
}

test("default teacher persist key does not count as previous activity",()=>{
 const localStorage=storage([["crew_teacher_spa_state","{}"]]);
 const sessionStorage=storage();
 const isReturning=loadActivity(localStorage,sessionStorage)();
 console.log("home stranger fresh eligibility",isReturning);
 assert.equal(isReturning,false);

});

test("new visitor renders the production stranger message",()=>{
 const Message=loadMessage();
 const html=renderToStaticMarkup(React.createElement(Message,{title:"A first line starts here",description:"Try one short sentence with a tutor.",cta:"Find my first line",onClick:()=>{}}));
 assert.match(html,/<h2>A first line starts here<\\/h2>/);
 assert.match(html,/href="\\/start\\?utm_source=home_stranger"/);
 assert.match(html,/>Find my first line<\\/a>/);
});

test("real teacher activity still suppresses the stranger message",()=>{
 const localStorage=storage([["crew_teacher_spa_state","{}"],["crew_teacher_custom_profile","{}"]]);
 assert.equal(loadActivity(localStorage,storage())(),true);
});
