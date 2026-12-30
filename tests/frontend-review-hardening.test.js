const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

const root=path.resolve(__dirname,"..");
const read=rel=>fs.readFileSync(path.join(root,rel),"utf8");
const stripModule=rel=>stripTypeScriptTypes(read(rel),{mode:"strip"})
 .replace(/^import.*\n/gm,"")
 .replace(/\bexport\s+(?=const|function)/g,"");

function loadTeacherStore(localStorageDescriptor){
 let state;
 const ctx={
  i18n:{language:"zh-TW",on(){}},
  getTeacherProfile:id=>({id,recommendedVoice:"Kore"}),
  nativeFromUiLocale:locale=>locale==="en"?"en":"zh-TW",
  detectNativeLanguage:()=>"zh-TW",
  normalizePinyinAidMode:v=>v,
  persist:(factory,options)=>(set,get)=>options.merge({},factory(set,get)),
  create:()=>factory=>{
   const set=patch=>{state={...state,...patch}};
   const get=()=>state;
   state=factory(set,get);
   return {getState:get,setState:set};
  },
 };
 Object.defineProperty(ctx,"localStorage",localStorageDescriptor);
 const accent=stripModule("web-spa/src/teacher/teacherAccent.ts");
 const store=stripModule("web-spa/src/store/teacherStore.ts");
 vm.runInNewContext(accent+"\n"+store+"\nthis.store=useTeacherStore;",ctx);
 return ctx.store;
}

test("teacherStore initializes and updates state safely when localStorage throws",()=>{
 const blockedMethods={
  value:{
   getItem(){throw new Error("SecurityError: storage denied")},
   setItem(){throw new Error("QuotaExceededError: storage blocked")},
   removeItem(){throw new Error("SecurityError: storage denied")},
  },
 };
 const blockedGetter={
  get(){throw new Error("SecurityError: localStorage unavailable")},
 };
 for(const descriptor of [blockedMethods,blockedGetter]){
  const store=loadTeacherStore(descriptor);
  const s=store.getState;
  assert.equal(s().targetLanguage,"英文");
  assert.equal(s().friendChatMode,"bilingual");
  assert.equal(s().teacherProfile,"emma");
  s().setTargetLanguage("日文");
  s().setLanguageStyle("kansai");
  s().setAccentStrength("subtle");
  s().setCustomAccent("Osaka");
  s().setFriendLanguageStyle("standard");
  s().setFriendAccentStrength("noticeable");
  s().setFriendCustomAccent("Tokyo");
  s().setSpeakingPace("slow");
  s().setFriendSpeakingPace("fast");
  s().setFriendChatMode("immersion");
  s().setLearnerSpeakingLevel("B1");
  s().setNativeLanguage("en");
  s().setConversationMode("scenario");
  s().setGuidance("strict");
  s().setTeachingMode("immersion");
  s().setPronunciationAidMode("off");
  s().setVoice("Puck");
  s().setLiveModel("gemini-3.8-live");
  s().setTeacherProfile("emma");
  assert.equal(s().targetLanguage,"日文");
  assert.equal(s().speakingPace,"slow");
  assert.equal(s().friendSpeakingPace,"fast");
  assert.equal(s().friendChatMode,"immersion");
  assert.equal(s().learnerSpeakingLevel,"B1");
  assert.equal(s().nativeLanguage,"en");
  assert.equal(s().liveModel,"gemini-3.8-live");
 }
});

test("crew.js survives restricted storage and sends discover() key in x-goog-api-key header",async()=>{
 const blockedStorage={
  getItem(){throw new Error("SecurityError")},
  setItem(){throw new Error("QuotaExceededError")},
  removeItem(){throw new Error("SecurityError")},
 };
 const blockedWindow={};
 vm.runInNewContext(read("crew.js"),{
  window:blockedWindow,
  document:{querySelectorAll:()=>[]},
  localStorage:blockedStorage,
  sessionStorage:blockedStorage,
  fetch:async()=>{throw new Error("unexpected fetch")},
  setTimeout,clearTimeout,WebSocket:{},
 });
 assert.equal(blockedWindow.CrewAI.key(),"");
 assert.doesNotThrow(()=>blockedWindow.CrewAI.saveKey("abc",true));
 assert.doesNotThrow(()=>blockedWindow.CrewAI.clearKey());
 assert.deepEqual(Array.from(blockedWindow.CrewAI.historyGet("teacher")),[]);
 const added=blockedWindow.CrewAI.historyAdd("teacher",{title:"Lesson"});
 assert.equal(added.length,1);
 assert.equal(added[0].title,"Lesson");

 const requests=[];
 const mem=new Map([["crew_gemini_api_key","secret-api-key"]]);
 const workingWindow={};
 vm.runInNewContext(read("crew.js"),{
  window:workingWindow,
  document:{querySelectorAll:()=>[]},
  localStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)},
  sessionStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
  fetch:async(url,options)=>{
   requests.push({url,options});
   if(url.includes("?pageSize="))return{ok:true,json:async()=>({models:[]})};
   return{ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text:"OK"}]}}]})};
  },
  setTimeout,clearTimeout,WebSocket:{},
 });
 const out=await workingWindow.CrewAI.call("Say OK",{preferLive:false});
 assert.equal(out,"OK");
 const discoverReq=requests.find(r=>r.url.includes("?pageSize="));
 assert.ok(discoverReq,"discover() request should run");
 assert.ok(!discoverReq.url.includes("key="),"discover() must not pass API key in URL query string");
 assert.equal(discoverReq.options?.headers?.["x-goog-api-key"],"secret-api-key");
});

test("FriendLiveConversation avoids render-time resolveSessionContext and memoizes homeTopic",()=>{
 const page=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(page,/system:"",openingPrompt:"",resolveSessionContext,languageDirective/);
 assert.doesNotMatch(page,/\.\.\.resolveSessionContext\(\)/);
 assert.match(read("web-spa/src/friends/useHomeFriendStarters.ts"),/const topic=useMemo\(\(\)=>enabled\?getHomeChatTopic\(friendId,language\):undefined,\[enabled,friendId,language\]\)/);
});

test("useLiveSession only runs its 500ms ticker while a session is active",async()=>{
 const source=stripTypeScriptTypes(read("web-spa/src/live/useLiveSession.ts"))
  .replace(/\bimport\s*(\{[^}]*\})\s*from\s*("[^"]+");/g,"const $1 = require($2);")
  .replace('import("./adminLiveModel")','Promise.resolve(require("./adminLiveModel"))')
  .replace("export function useLiveSession","exports.useLiveSession = function useLiveSession");
 const slots=[],effects=[],intervals=new Set();
 let cursor=0,effectIndex=0,nextId=1,intervalStarts=0;
 const react={
  useRef(value){return slots[cursor++]??={current:value}},
  useState(initial){
   const i=cursor++;
   if(!(i in slots))slots[i]=typeof initial==="function"?initial():initial;
   return [slots[i],v=>{slots[i]=typeof v==="function"?v(slots[i]):v}];
  },
  useCallback(fn,deps){
   const i=cursor++,prev=slots[i];
   if(deps&&prev&&prev.deps&&deps.length===prev.deps.length&&deps.every((v,k)=>Object.is(v,prev.deps[k])))return prev.fn;
   slots[i]={fn,deps};return fn;
  },
  useMemo(fn){return fn()},
  useSyncExternalStore(_subscribe,getSnapshot){return getSnapshot()},
  useEffect(fn,deps){
   const i=effectIndex++,prev=effects[i];
   const changed=!prev||!deps||!prev.deps||deps.length!==prev.deps.length||deps.some((v,k)=>!Object.is(v,prev.deps[k]));
   if(changed){
    prev?.cleanup?.();
    effects[i]={deps,cleanup:fn()};
   }
  },
 };
 class Session{
  constructor(options){this.options=options}
  async start(){this.running=this.ready=true;this.options.onState("ready")}
  async stop(){this.running=this.ready=false}
  setVolume(){}
  getDurationMs(){return 500}
 }
 const events=new EventTarget();
 const window={
  addEventListener:events.addEventListener.bind(events),
  removeEventListener:events.removeEventListener.bind(events),
  dispatchEvent:events.dispatchEvent.bind(events),
  CrewLive:{Session},location:{host:"koolo.app"},
  localStorage:{getItem:()=>null,setItem:()=>{}},
  setInterval:()=>{intervalStarts++;const id=nextId++;intervals.add(id);return id},
  setTimeout:()=>0,clearTimeout:()=>{},
 };
 const exports={};
 const checkpoint={resumePending:false,pending:()=>false,choose:async()=>{},offer:()=>{},clear:()=>{},prepare:()=>null,write:()=>{}};
 const deps={
  react,
  "../store/teacherStore":{useTeacherStore:{getState:()=>({})}},
  "../analytics/usage":{trackUsageEvent:()=>{}},
  "../teacher/studentMemory":{getPersonalMemoryEpoch:()=>0,reportMemoryContext:()=>[],ingestStudentReport:()=>{},personalMemoryEnabled:()=>false},
  "../lib/accountSession":{fetchAccountSession:async()=>({user:null}),getAssessmentMemberId:()=>null,subscribeAssessmentMember:()=>()=>{}},
  "../teacher/speakingLevelMemory":{effectiveSpeakingLevel:()=>"beginner"},
  "./englishAssessment.mjs":{ASSESSMENT_TOOL_NAME:"record_english_assessment"},
  "./assessmentMeta.mjs":{ASSESSMENT_TOOL_NAME:"record_english_assessment"},
  "./inputTranscriptionLanguageCodes":{inputTranscriptionLanguageCodes:()=>undefined},
  "./promptInspection":{promptSetupObserver:()=>undefined},
  "./secondLiveProvider":{correctWithProvider:async()=>[]},
  "./useCallCheckpoint":{useCallCheckpoint:()=>checkpoint},
  "./callCheckpoint.mjs":require("../web-spa/src/live/callCheckpoint.mjs"),
  "./reconnectMemberVoice":{reconnectMemberVoice:async()=>null},
  "../lib/guestTrial":{fetchGuestTrialConfig:async()=>({enabled:false})},
  "./adminLiveModel":{resolveAdminLiveModel:async()=>null},
  "./characterVoices":{resolveCharacterVoice:async(_r,v)=>v},
  "./turnTiming":{turnTimingForLevel:()=>undefined},
  "../lib/runtime":{geminiKey:()=>"test-key",ensureLive:async()=>{},ensureTeacherServices:async()=>{},saveLive:()=>{},setGeminiVerified:()=>{}},
  "../lib/meteredGuestVoice":{isMeteredVoiceToken:()=>false,meteredGuestOptions:()=>({})},
  "../lib/paidVoice":{requestPaidVoiceGrant:async()=>null},
  "./paidVoiceContinuation.mjs":require("../web-spa/src/live/paidVoiceContinuation.mjs"),
  "./callConnectionQuality.mjs":require("../web-spa/src/live/callConnectionQuality.mjs"),
  "./conversationFlow":{ConversationFlowState:class{observe(){}}},
  "./grounding":{},
  "./learningFeedback.mjs":require("../web-spa/src/live/learningFeedback.mjs"),
  "./liveSessionHelpers":{DEFAULT_CALL_VOLUME:40,readCallVolume:()=>40,saveCallVolume:()=>{},resumeReply:()=>"",uiMessage:v=>String(v||""),classifyError:()=>"generic"},
  "../tv/remoteMic":{getLgRemoteMic:()=>undefined},
 };
 vm.runInNewContext(source,{
  exports,window,performance,AbortSignal,Event,
  require:name=>deps[name],
  clearInterval:id=>{intervals.delete(id)},
 });
 const render=()=>{cursor=0;effectIndex=0;return exports.useLiveSession({pageKey:"friend-zoe",title:"Zoe",system:"",openingPrompt:"",voice:"Zoe"})};
 const idle=render();
 assert.equal(idle.state,"idle");
 assert.equal(intervals.size,0,"idle hook must not start a 500ms interval");
 await idle.start();
 const active=render();
 assert.equal(active.state,"listening");
 assert.equal(intervals.size,1,"active session must run the 500ms ticker");
 assert.equal(intervalStarts,1);
 await active.stop();
 const ended=render();
 assert.equal(ended.state,"ended");
 assert.equal(intervals.size,0,"ended session must clear the 500ms ticker");
});

test("App.tsx removes unused TutorPage lazy declaration",()=>{
 const app=read("web-spa/src/App.tsx");
 assert.doesNotMatch(app,/\bTutorPage\b/);
});
