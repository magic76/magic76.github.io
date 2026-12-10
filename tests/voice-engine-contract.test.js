const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const root=path.resolve(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const declarations=read("web-spa/src/lib/runtime.ts");
const engine=require("../crew-live.js");

// Read the actual TS declarations, not a second hand-maintained list of methods.
// Keep these contract interfaces one member per line. Reject unrecognized syntax
// rather than silently ignoring a declaration (including index signatures).
function declared(name,source=declarations){
 const block=source.match(new RegExp("export interface "+name+"\\s*\\{\\n([\\s\\S]*?)\\n\\}"));
 assert.ok(block,"missing interface "+name);
 const members=new Map();
 for(const line of block[1].split("\n").map(value=>value.trim())){
  if(!line||line.startsWith("//"))continue;
  const match=line.match(/^([A-Za-z]\w*)(\?)?\s*(\(|:)(.*);$/);
  assert.ok(match,"unrecognized "+name+" member: "+line);
  const [,key,optional,separator,type]=match;
  assert.ok(!optional,name+"."+key+" is guaranteed by the runtime; do not mark it optional");
  assert.ok(!members.has(key),"duplicate "+name+"."+key);
  assert.doesNotMatch(type,/\bany\b/);
  members.set(key,separator==="("? "function":type.trim().startsWith("new(")?"constructor":type.trim());
 }
 assert.ok(members.size,name+" must not be empty");
 return members;
}
function checkKind(value,type,label){
 if(type==="constructor"){
  assert.equal(typeof value,"function",label);
  // Check constructibility without invoking the target.
  assert.doesNotThrow(()=>Reflect.construct(Object,[],value),label);
 }else if(type==="string[]"){
  assert.ok(Array.isArray(value)&&value.every(item=>typeof item==="string"),label);
 }else if(type==="function"||type==="object"){
  assert.equal(typeof value,type,label);
  if(type==="object")assert.ok(value,label);
 }else{
  const valid=type.split("|").some(part=>{
   if(part==="null")return value===null;
   if(/^"[^"]+"$/.test(part))return value===JSON.parse(part);
   if(["string","boolean","number"].includes(part))return typeof value===part;
   return false;
  });
  assert.ok(valid,label+" expected "+type+", got "+String(value));
 }
}
function assertSurface(value,members,publicKeys,label,exceptions={}){
 for(const [key,type] of members){
  assert.ok(key in value,label+" missing declared "+key);
  checkKind(value[key],type,label+"."+key);
 }
 for(const key of publicKeys){
  if(members.has(key))continue;
  assert.ok(Object.hasOwn(exceptions,key),label+" undeclared public "+key);
  const {kind,reason}=exceptions[key];
  assert.ok(reason,label+" exception needs a reason: "+key);
  checkKind(value[key],kind,label+"."+key);
 }
 for(const key of Object.keys(exceptions)){
  assert.ok(publicKeys.includes(key),label+" stale allowlist entry "+key);
  assert.ok(!members.has(key),label+" redundant allowlist entry "+key);
 }
}
const testOnly={
 __test:{kind:"object",reason:"Node-only test helper namespace, not a React or legacy product API"}
};
const legacyUIOnly={
 bind:{kind:"function",reason:"Legacy DOM page/session controller; React owns its own lifecycle"},
 last:{kind:"function",reason:"Legacy localStorage snapshot reader; React uses runtime.lastLive"},
 patchSession:{kind:"function",reason:"Legacy stored-session updater; React owns its persistence"},
 durationText:{kind:"function",reason:"Legacy timer formatter; React has its own clock presentation"},
 transcriptText:{kind:"function",reason:"Legacy DOM transcript formatter; React renders its own transcript"}
};
function minimalSession(api){
 return new api.Session({
  system:"Contract test",openingPrompt:"",voice:"Kore",volume:100,textOnly:true,
  deps:{
   getKey:()=>"",
   WebSocket:class{constructor(){throw Error("contract test must not connect")}},
   getUserMedia:async()=>{throw Error("contract test must not capture audio")},
   createAudioContext:()=>{throw Error("contract test must not open audio")}
  }
 });
}
function assertEngine(api,members=declared("LiveSession")){
 assertSurface(api,declared("CrewLiveExports"),Object.getOwnPropertyNames(api),"CrewLive",testOnly);
 const session=minimalSession(api);
 const prototype=Object.getPrototypeOf(session);
 // Non-underscore prototype members are public. Also catch future public
 // functions installed directly by the constructor. Non-function own fields
 // are implementation state except the observable fields declared in TS.
 const publicKeys=[...new Set([
  ...Object.getOwnPropertyNames(prototype).filter(key=>key!=="constructor"&&!key.startsWith("_")),
  ...Object.keys(session).filter(key=>!key.startsWith("_")&&typeof session[key]==="function")
 ])];
 assertSurface(session,members,publicKeys,"LiveSession");
 return session;
}
function browserGlobals(){
 // Real classic scripts, minimal browser globals only. No keys, network, DOM
 // page bindings, microphone or websocket connection.
 const context=vm.createContext({
  CrewLive:engine,
  document:{
   querySelectorAll:()=>[],
   createElement:tag=>{
    assert.equal(tag,"canvas");
    return {
     getContext:()=>({fillRect(){},drawImage(){}}),
     toBlob:callback=>callback(new Blob([Uint8Array.of(1,2,3)],{type:"image/jpeg"}))
    };
   }
  },
  createImageBitmap:async()=>({width:200,height:100,close(){}}),
  localStorage:{getItem:()=>null},sessionStorage:{getItem:()=>null},
  setTimeout,clearTimeout
 });
 context.window=context;
 vm.runInContext(read("crew.js"),context,{filename:"crew.js"});
 vm.runInContext(read("crew-live-ui.js"),context,{filename:"crew-live-ui.js"});
 return context;
}

test("actual legacy voice exports and Session public prototype match the TS contract in both directions",async()=>{
 for(const [name,type] of [["CrewLive","CrewLiveExports"],["CrewLiveUI","CrewLiveUIExports"],["CrewAI","CrewAIExports"]]){
  assert.match(declarations,new RegExp("\\b"+name+"\\?\\s*:\\s*"+type+"\\s*;"),name+" Window binding");
 }
 const session=assertEngine(engine);
 assert.equal(session.ready,false);
 assert.equal(session.running,false);
 assert.equal(session.textOnly,true);
 assert.equal(session.getDurationMs(),0);
 assert.deepEqual(session.getTranscript(),[]);
 assert.equal(session.getPlaybackRemainingMs(),0);
 assert.equal(session.hasPendingPlayback(),false);
 assert.equal(session.setVolume(350),300);
 assert.equal(session.setMicMuted(true),true);
 assert.equal(session.toggleMic(),false);
 assert.equal(session.beginReading(),false);
 assert.equal(session.finishReading(),false);
 assert.equal(session.requestNextPassage(),false);
 assert.equal(session.retryOpeningArticle(),false);
 assert.equal(session.retryFastReadingOpening(),false);
 assert.equal(session.skipFastReadingOpening(),false);
 assert.equal(await session.switchInterpreter({system:"",voice:"Kore"}),false);
 await assert.rejects(session.enableMicrophone(),/尚未連線/);
 await session.waitForPlaybackDrain();
 for(const [name,value] of [["LiveMicHealth",session.getMicHealth()],["LiveHealthSnapshot",session.getHealthSnapshot()]]){
  assertSurface(value,declared(name),Object.keys(value),name);
 }
 assert.equal(engine.sanitizeDetail("  sample   detail  "),"sample detail");
 assert.equal(engine.bytesToBase64(Uint8Array.of(1,2,3)),"AQID");
 // start() returns the Session when already running, without opening devices.
 session.running=true;
 assert.equal(await session.start(),session);
 session.running=false;
});

test("actual CrewAI and CrewLiveUI globals match declarations and explicit legacy-only allowlist",async()=>{
 const {CrewAI,CrewLiveUI}=browserGlobals();
 assertSurface(CrewAI,declared("CrewAIExports"),Object.getOwnPropertyNames(CrewAI),"CrewAI");
 assertSurface(CrewLiveUI,declared("CrewLiveUIExports"),Object.getOwnPropertyNames(CrewLiveUI),"CrewLiveUI",legacyUIOnly);
 assert.equal(CrewAI.lastModel(),"");
 const image=await CrewLiveUI.prepareImage(new File(["input"],"sample.png",{type:"image/png"}),{maxSide:480,quality:.8});
 assertSurface(image,declared("PreparedLiveImage"),Object.keys(image),"PreparedLiveImage");
 assert.equal(image.data,"AQID");
 assert.equal(image.preview,"data:image/jpeg;base64,AQID");
 assert.equal(image.name,"sample.png");
 assert.equal(image.bytes,3);
 assert.equal(image.width,200);
 assert.equal(image.height,100);
 await assert.rejects(CrewLiveUI.prepareImage(new Blob(["not an image"])),/圖片/);
});

test("negative controls: renamed runtime method, new public method and missing declaration are rejected",()=>{
 const source=read("crew-live.js");
 const old="LiveSession.prototype.getTranscript=";
 assert.ok(source.includes(old),"mutation anchor");
 const context=vm.createContext({setTimeout,clearTimeout});
 vm.runInContext(source.replace(old,"LiveSession.prototype.renamedTranscript="),context,{filename:"crew-live.mutant.js"});
 assert.throws(()=>assertEngine(context.CrewLive),/LiveSession missing declared getTranscript/);
 // Exercise reverse drift against an actual loaded engine, without editing disk.
 vm.runInContext(source,context,{filename:"crew-live.js"});
 context.CrewLive.Session.prototype.futurePublicMethod=function(){};
 assert.throws(()=>assertEngine(context.CrewLive),/LiveSession undeclared public futurePublicMethod/);
 const missing=declared("LiveSession");
 assert.ok(missing.delete("getTranscript"));
 assert.throws(()=>assertEngine(engine,missing),/LiveSession undeclared public getTranscript/);
 const wrong=declared("LiveSession");
 wrong.set("ready","string");
 assert.throws(()=>assertEngine(engine,wrong),/LiveSession.ready expected string/);
});
