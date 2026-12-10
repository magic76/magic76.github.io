const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

// Reuse the project's node:vm hook-test pattern: mock React hooks and the
// transport while exercising the actual TypeScript persistence/closure code.
const strip=code=>stripTypeScriptTypes(code,{mode:"strip"});
function mountCall({failWrites=false,withTurn=true}={}){
 const data=new Map(),listeners=new Map(),cleanups=[];
 let writeAttempts=0,stopCalls=0,lastSession,startStatus;
 const storage={
  getItem:key=>data.get(key)||null,
  setItem:(key,value)=>{
   writeAttempts++;
   if(failWrites)throw new Error("QuotaExceededError");
   data.set(key,String(value));
  }
 };
 const runtime=fs.readFileSync("web-spa/src/lib/runtime.ts","utf8");
 const persistSource=runtime.slice(runtime.indexOf("export function history("),runtime.indexOf("export function vocabularyLevel(")).replace(/\bexport\s+/g,"");
 const persist=vm.runInNewContext("(function(){"+strip(persistSource)+";return {saveLive,addHistory};})()",{localStorage:storage});
 class Session{
  constructor(options){this.options=options;this.running=false;this.ready=false;lastSession=this}
  async start(){this.running=true;this.ready=true}
  async stop(){stopCalls++;this.running=false}
  getDurationMs(){return 1200}
  setVolume(){}
 }
 const window={
  localStorage:storage,
  CrewLive:{Session},
  setInterval:()=>1,setTimeout:()=>1,
  clearInterval:()=>{},clearTimeout:()=>{},
  addEventListener:(event,handler)=>{
   const entries=listeners.get(event)||new Set();entries.add(handler);listeners.set(event,entries);
  },
  removeEventListener:(event,handler)=>listeners.get(event)?.delete(handler)
 };
 const hooks={
  useRef:initial=>({current:initial}),
  useState:initial=>[typeof initial==="function"?initial():initial,value=>{if(typeof value==="string")startStatus=value}],
  useMemo:factory=>factory(),
  useSyncExternalStore:(_subscribe,getSnapshot)=>getSnapshot(),
  useCallback:callback=>callback,
  useEffect:effect=>{const cleanup=effect();if(typeof cleanup==="function")cleanups.push(cleanup)}
 };
 const source=fs.readFileSync("web-spa/src/live/useLiveSession.ts","utf8")
  .replace(/^import[^\n]*\n/gm,"")
  .replace(/\bexport\s+(?=(?:type|function|const)\b)/g,"");
 const scope={
  ...hooks,window,localStorage:storage,
  fetchAccountSession:async()=>({user:null}),getAssessmentMemberId:()=>null,subscribeAssessmentMember:()=>()=>{},
  setTimeout:()=>1,clearTimeout:()=>{},clearInterval:()=>{},
  performance:{now:()=>1000},
  ensureLive:async()=>{},geminiKey:()=>"test-only",Error,
  // This fixture exercises BYOK only; the relay must not be opened.
  isMeteredVoiceToken:token=>{assert.equal(token,undefined);return false},
  meteredGuestOptions:token=>{assert.equal(token,undefined);return {}},
  saveLive:persist.saveLive,setGeminiVerified:()=>{},
  createLearningFeedbackQueue:()=>({clear(){},complete(){return null}}),
  ConversationFlowState:class{observe(){}},
  useTeacherStore:{getState:()=>({liveModel:"test-model",targetLanguage:"English",learnerSpeakingLevel:"A2"})},
  effectiveSpeakingLevel:()=>"A2",personalMemoryEnabled:()=>false,
  getPersonalMemoryEpoch:()=>0,turnTimingForLevel:()=>({}),
  getLgRemoteMic:()=>null,trackUsageEvent:()=>{},promptSetupObserver:()=>undefined
 };
 const hook=vm.runInNewContext("(function(){"+strip(source)+";return useLiveSession;})()",scope)({
  pageKey:"test-call",title:"Test call",system:"",openingPrompt:"",voice:"test"
 });
 return {
  hook,
  async start(){
   await hook.start();
   assert.ok(lastSession,"session must start: "+startStatus);
   if(withTurn){
    const turn={input:"example",output:"reply"};
    lastSession.options.onTranscriptTurn(turn,[turn]);
   }
  },
  unmount:()=>{for(const cleanup of cleanups.slice().reverse())cleanup()},
  pagehide:()=>{for(const handler of [...(listeners.get("pagehide")||[])])handler()},
  get stopCalls(){return stopCalls},
  get writeAttempts(){return writeAttempts},
  get data(){return data}
 };
}
for(const operation of ["hangup","unmount","pagehide"]){
 for(const failWrites of [false,true]){
  for(const withTurn of [false,true]){
   test("live "+operation+" stops once (storage "+(failWrites?"throws":"works")+", "+(withTurn?"one turn":"no turns")+")",async()=>{
    const call=mountCall({failWrites,withTurn});
    await call.start();
    if(operation==="hangup")await call.hook.stop(true);
    else if(operation==="unmount")call.unmount();
    else call.pagehide();
    assert.equal(call.stopCalls,1,"must release the transport exactly once");
    // The close mechanism is idempotent when navigation and hangup overlap.
    call.pagehide();
    call.unmount();
    await call.hook.stop(true);
    assert.equal(call.stopCalls,1,"a second close must not call stop again");
    assert.equal(call.writeAttempts,withTurn?2:0,"save last transcript and history independently");
    if(!failWrites&&withTurn){
     assert.ok(call.data.has("crew_live_last_test-call"));
     assert.ok(call.data.has("crew_history_test-call"));
    }
   });
  }
 }
}
