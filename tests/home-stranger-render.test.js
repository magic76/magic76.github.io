const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const Module=require("node:module");
const path=require("node:path");
const React=require("react");
const {renderToStaticMarkup}=require("react-dom/server");
const ts=require("typescript");

function loadMessage(){
 const file=path.resolve("web-spa/src/pages/HomeStrangerMessage.tsx");
 const source=readFileSync(file,"utf8");
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const loaded=new Module(file,module);
 loaded.filename=file;
 loaded.paths=Module._nodeModulePaths(path.dirname(file));
 const original=loaded.require.bind(loaded);
 loaded.require=name=>name==="react-router-dom"
  ?{Link:({to,onClick,children})=>React.createElement("a",{href:to,onClick},children)}
  :original(name);
 loaded._compile(compiled,file);
 return loaded.exports.HomeStrangerMessage;
}
function storage(entries=[]){
 const data=new Map(entries);
 return {get length(){return data.size},key:index=>[...data.keys()][index]??null,
  getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
}

test("new visitor renders stranger message when only default teacher persist key exists",()=>{
 const localStorage=storage([["crew_teacher_spa_state","{}"]]);
 const sessionStorage=storage();
 const source=ts.transpileModule(readFileSync("web-spa/src/lib/previousCrewActivity.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const context={localStorage,sessionStorage,exports:{}};
 new Function("exports","localStorage","sessionStorage",source+"\nreturn exports.hasPreviousCrewActivity;")(context.exports,localStorage,sessionStorage);
 assert.equal(context.exports.hasPreviousCrewActivity(),false);
 const Message=loadMessage();
 const html=renderToStaticMarkup(React.createElement(Message,{title:"A first line starts here",description:"Try one short sentence with a tutor.",cta:"Find my first line",onClick:()=>{}}));
 assert.match(html,/<h2>A first line starts here<\/h2>/);
 assert.match(html,/href="\/start\?utm_source=home_stranger"/);
 assert.match(html,/>Find my first line<\/a>/);
});

test("real teacher activity still suppresses the stranger message",()=>{
 const localStorage=storage([["crew_teacher_spa_state","{}"],["crew_teacher_custom_profile","{}"]]);
 const sessionStorage=storage();
 const source=ts.transpileModule(readFileSync("web-spa/src/lib/previousCrewActivity.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};
 new Function("exports","localStorage","sessionStorage",source+"\nreturn exports.hasPreviousCrewActivity;")(exports,localStorage,sessionStorage);
 assert.equal(exports.hasPreviousCrewActivity(),true);
});
