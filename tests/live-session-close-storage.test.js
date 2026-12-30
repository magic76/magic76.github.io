const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

// Reuse the project's node:vm hook-test pattern: mock React hooks and the
// transport while exercising the actual TypeScript persistence/closure code.
const strip=code=>stripTypeScriptTypes(code,{mode:"strip"});
function mountCall({failWrites=false,withTurn=true,checkpointEnabled=false,failCheckpointWrites=false}={}){
 const data=new Map(),checkpointData=new Map(),listeners=new Map(),cleanups=[];
 let checkpointWrites=0,adminModelRequests=0;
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
  location:{search:""},
  sessionStorage:{getItem:key=>checkpointData.get(key)??null,setItem:(key,value)=>{checkpointWrites++;if(failCheckpointWrites)throw new Error("QuotaExceededError");checkpointData.set(key,String(value))},removeItem:key=>checkpointData.delete(key)},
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
  .replace(/^export\s+type\s+\{[^}]*\};?\s*$/gm,"")
  // Match the existing lifecycle VM harness: stub only admin-model I/O.
  .replace('import("./adminLiveModel")', 'Promise.resolve(require("./adminLiveModel"))')
  .replace(/\bexport\s+(?=(?:type|function|const)\b)/g,"");
 const scope={
  ...hooks,window,localStorage:storage,
  require:name=>{assert.equal(name,"./adminLiveModel");return {resolveAdminLiveModel:async()=>{adminModelRequests++;return null}}},
  fetchAccountSession:async()=>({enabled:true,user:null}),getAssessmentMemberId:()=>null,subscribeAssessmentMember:()=>()=>{},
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
 // Load the real checkpoint hook and its pure storage helpers rather than
 // mocking away the new lifecycle dependency after stripping imports.
 const checkpoint=require("../web-spa/src/live/callCheckpoint.mjs");
 const checkpointSource=fs.readFileSync("web-spa/src/live/useCallCheckpoint.ts","utf8")
  .replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+(?=function\b)/g,"");
 Object.assign(scope,checkpoint);
 const helperSource=fs.readFileSync("web-spa/src/live/liveSessionHelpers.ts","utf8")
  .replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+(?=const|function|type\b)/g,"");
 Object.assign(scope,vm.runInNewContext("(function(){"+strip(helperSource)+";return {CALL_VOLUME_KEY,DEFAULT_CALL_VOLUME,readCallVolume,saveCallVolume,resumeReply,uiMessage,classifyError};})()",scope));
 scope.useCallCheckpoint=vm.runInNewContext("(function(){"+strip(checkpointSource)+";return useCallCheckpoint;})()",scope);
 const hook=vm.runInNewContext("(function(){"+strip(source)+";return useLiveSession;})()",scope)({
  pageKey:checkpointEnabled?"friend-noah":"test-call",title:"Test call",system:"",openingPrompt:"",voice:"test",
  ...(checkpointEnabled?{sessionKind:"friend",manualSpeaking:true,recoveryCaptionScope:"noah-en",checkpointEpoch:()=>"1",persistHistory:false}:{})
 });
 return {
  hook,
  async start(){
   await hook.start();
   assert.ok(lastSession,"session must start: "+startStatus);
   assert.equal(adminModelRequests,checkpointEnabled?1:0,"ordinary BYOK model selection must run once");
   assert.ok(lastSession.running&&lastSession.ready,"transport must actually be ready");
   if(checkpointEnabled)assert.equal(lastSession.options.manualSpeaking,true);
   if(withTurn){
    const turn={input:"example",output:"reply"};
    lastSession.options.onTranscriptTurn(turn,[turn]);
    if(checkpointEnabled)lastSession.options.onTurnComplete({...turn,hasValidOutput:true});
   }
  },
  unmount:()=>{for(const cleanup of cleanups.slice().reverse())cleanup()},
  pagehide:()=>{for(const handler of [...(listeners.get("pagehide")||[])])handler()},
  get stopCalls(){return stopCalls},
  get writeAttempts(){return writeAttempts},
  get data(){return data},
  get checkpointWrites(){return checkpointWrites},
  get checkpointData(){return checkpointData}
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

 // Exercise the real, enabled checkpoint independently of the original history
 // storage. A failed optional write must not change transport ownership.
 for(const operation of ["hangup","unmount","pagehide"]){
  for(const failCheckpointWrites of [false,true]){
   for(const withTurn of [false,true]){
    test("checkpoint "+operation+" stops once (storage "+(failCheckpointWrites?"throws":"works")+", "+(withTurn?"one turn":"no turns")+")",async()=>{
     const call=mountCall({checkpointEnabled:true,failCheckpointWrites,withTurn});
     await call.start();
     assert.equal(call.checkpointWrites,withTurn?1:0,"one confirmed exchange produces one optional checkpoint write");
     if(operation==="hangup")await call.hook.stop(true);
     else if(operation==="unmount")call.unmount();
     else call.pagehide();
     assert.equal(call.stopCalls,1);
     call.pagehide();call.unmount();
     // Assert preservation before explicit stop; that stop intentionally discards.
     assert.equal(call.checkpointData.size,operation==="hangup"||failCheckpointWrites||!withTurn?0:1);
     await call.hook.stop(true);
     assert.equal(call.stopCalls,1);
     assert.equal(call.checkpointWrites,withTurn?1:0,"close must never replay or rewrite an exchange");
     assert.equal(call.checkpointData.size,0);
     assert.equal(call.writeAttempts,0,"ordinary friend checkpoint does not enable history persistence");
    });
   }
  }
 }
