const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {execFileSync}=require("node:child_process");
const {stripTypeScriptTypes}=require("node:module");

const root=path.resolve(__dirname,"..");
const BASE="e7fc72cde3a373ebb5b1836ef49fc0e5f2cdb90a";
// Compare real historical source with the working tree, never a copied event
// snapshot. The exact baseline must be available in the Git object database.
function loadBaseSource(){
 const spec=BASE+":crew-live.js";
 const options={cwd:root,encoding:"utf8"};
 try{
  return execFileSync("git",["show",spec],options);
 }catch{
  // GitHub Actions uses a shallow checkout. Fetch only the pinned baseline
  // object, then retry; a second failure must fail this test loudly.
  execFileSync("git",["fetch","--depth=1","origin",BASE],{cwd:root});
  return execFileSync("git",["show",spec],options);
 }
}
const baseSource=loadBaseSource();
const headSource=fs.readFileSync(path.join(root,"crew-live.js"),"utf8");
const policySource=stripTypeScriptTypes(fs.readFileSync(path.join(root,"web-spa/src/live/readingOpeningPolicy.ts"),"utf8"),{mode:"strip"}).replace(/^export /gm,"");
const readingOpeningPolicy=vm.runInNewContext(policySource+"\nreadingOpeningPolicy;");
const pronunciationReadingOpeningPolicy=vm.runInNewContext(policySource+"\npronunciationReadingOpeningPolicy;");

async function flush(){for(let i=0;i<100;i++)await Promise.resolve()}
function clock(){
 let now=1000,id=0;const timers=new Map();
 return {
  now:()=>now,
  setTimeout(fn,ms){const key=++id;timers.set(key,{at:now+Math.max(0,ms),fn});return key},
  clearTimeout(key){timers.delete(key)},
  async advance(ms){
   const end=now+ms;
   for(;;){
    const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];
    if(!next)break;
    timers.delete(next[0]);now=next[1].at;next[1].fn();await flush();
   }
   now=end;await flush();
  }
 };
}
function normalize(value){
 return JSON.parse(JSON.stringify(value,(_,v)=>v&&typeof v==="object"&&typeof v.message==="string"&&typeof v.name==="string"?{name:v.name,message:v.message}:v));
}
function replayHarness(source){
 const time=clock(),trace=[];
 const sandbox={setTimeout:time.setTimeout,clearTimeout:time.clearTimeout,clearInterval:()=>{},btoa,atob,TextDecoder,TextEncoder,Error};
 sandbox.window=sandbox;
 vm.runInNewContext(source,sandbox,{filename:"crew-live-replay.js"});
 function make(label,options={}){
  const sockets=[];let session;
  const state=()=>({ready:session.ready,running:session.running,model:session.model,micMuted:session.micMuted});
  const record=(event,...args)=>trace.push(normalize({label,at:time.now(),event,args,state:state()}));
  class Socket{
   constructor(){this.id=sockets.length;this.readyState=0;sockets.push(this);record("socket-created",this.id)}
   open(){this.readyState=1;this.onopen()}
   message(value){this.onmessage({data:JSON.stringify(value)})}
   send(value){record("wire",this.id,JSON.parse(value))}
   close(code,reason){this.readyState=3;record("socket-closed",this.id,code,reason)}
   fail(){this.onerror({})}
  }
  const node=()=>({connect(){},disconnect(){}});
  const deps={
   now:time.now,setTimeout:time.setTimeout,clearTimeout:time.clearTimeout,
   getKey:()=>"fixture-only",WebSocket:Socket,isAndroid:false,mobileLifecycle:false,
   logger:{info(){},warn(){}},
   getUserMedia:async()=>{const track={enabled:true,readyState:"live",stop(){record("track-stopped")}};return {getTracks:()=>[track],getAudioTracks:()=>[track]}},
   createAudioContext:()=>({
    sampleRate:48000,state:"running",destination:{},
    get currentTime(){return time.now()/1000},
    async resume(){},async close(){record("audio-closed")},
    createGain:()=>({...node(),gain:{value:1}}),
    createMediaStreamSource:node,createScriptProcessor:node,
    createBuffer:(_channels,samples,rate)=>({duration:samples/rate,copyToChannel(){}}),
    createBufferSource(){
     return {...node(),start(at){this.timer=time.setTimeout(()=>this.onended?.(),Math.max(0,(at-time.now()/1000+this.buffer.duration)*1000))},
      stop(){time.clearTimeout(this.timer);this.onended?.()}}
    }
   })
  };
  const events=["onStatus","onState","onSpeaking","onOpeningProgress","onOpeningProtectionChange","onReadingPhase","onPassageRequestChange","onTurnComplete","onTerminal","onRecovered","onResumed","onResumptionHandle","onError","onInputTranscript","onOutputTranscript","onTranscriptTurn","onGenerationComplete","onMicMuted","onVolumeChange","onVoiceExchange","onToolDiagnostics","onPromptSetup","onTurnWatchdog"];
  const callbacks=Object.fromEntries(events.map(event=>[event,(...args)=>record(event,...args)]));
  session=new sandbox.CrewLive.Session({
   system:"Fixture",openingPrompt:"",voice:"Kore",volume:100,models:["gemini-4-live","gemini-3.8-live"],
   maxResumeAttempts:2,deps,...callbacks,
   onToolCall:call=>{record("onToolCall",call);return {ok:true,displayed:true}},
   ...options
  });
  return {session,sockets,record,async connect(index=0){
   await flush();
   assert.ok(sockets[index],"socket "+index+" must have been constructed");
   sockets[index].open();sockets[index].message({setupComplete:{}});await flush();
   assert.equal(session.ready,true);
   record("checkpoint","connected",index);
  },async start(){
   const started=session.start();await this.connect();await started;
  },async stop(){await session.stop({reason:"fixture-stop"});record("checkpoint","stopped");assert.equal(session.running,false)}};
 }
 return {time,trace,make};
}
const passage={toolCall:{functionCalls:[{id:"p1",name:"show_reading_passage",args:{text:"A short reading."}}]}};
const audio={serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:"AQACAA=="}}]}}};
const reply={serverContent:{inputTranscription:{text:"Hello"},outputTranscription:{text:"Good work"},turnComplete:true}};
const scenarios={
 async "protected opening"(h,policy){
  const c=h.make("reading",{fastReadingOpening:true,protectOpening:true,openingRequiresQuote:true,requireOpeningAudio:true,
   openingPrompt:"Invite reading",tools:[{functionDeclarations:[{name:"show_reading_passage"}]}],...policy});
  await c.start();
  await h.time.advance(2000);c.sockets[0].message(passage);
  await h.time.advance(10000);await h.time.advance(13000);
  c.record("result","next passage",c.session.requestNextPassage());
  await h.time.advance(15000);
  c.sockets[0].message(passage);c.record("result","skip",c.session.skipFastReadingOpening());
  await h.time.advance(25000);await c.stop();
  const missing=h.make("reading-missing",{fastReadingOpening:true,protectOpening:true,openingRequiresQuote:true,requireOpeningAudio:true,
   openingPrompt:"Invite reading",tools:[{functionDeclarations:[{name:"show_reading_passage"}]}],...policy});
  await missing.start();await h.time.advance(25000);
  missing.record("result","retry article",missing.session.retryOpeningArticle());
  missing.sockets[0].message(passage);
  missing.record("result","skip after retry",missing.session.skipFastReadingOpening());
  await missing.stop();
 },
 async "disconnect recovery"(h){
  const c=h.make("recovery",{openingPrompt:"Hello"});await c.start();
  c.sockets[0].fail();await c.connect(1);
  c.sockets[0].message(reply);
  c.sockets[1].message({sessionResumptionUpdate:{resumable:true,newHandle:"fixture-resume"}});
  c.sockets[1].message({goAway:{timeLeft:"5s"}});await c.connect(2);
  await c.stop();
 },
 async "manual reading"(h,policy){
  const c=h.make("manual",{manualReading:true,...policy});await c.start();
  c.record("result","begin",c.session.beginReading());
  c.record("result","duplicate begin",c.session.beginReading());
  c.record("result","finish",c.session.finishReading());
  c.record("result","duplicate finish",c.session.finishReading());
  c.sockets[0].message(audio);c.sockets[0].message(reply);
  await h.time.advance(300);await c.stop();
 },
 async "main lifecycle"(h){
  const c=h.make("main",{openingPrompt:"Hello"});await c.start();
  c.record("result","mute",c.session.toggleMic());c.record("result","unmute",c.session.toggleMic());
  c.sockets[0].message(audio);c.sockets[0].message(reply);await h.time.advance(300);
  await c.stop();c.sockets[0].message(reply);
 },
 async "auxiliary lifecycle"(h){
  const main=h.make("main",{openingPrompt:"Hello"});await main.start();
  const aux=h.make("aux",{textOnly:true,auxiliaryToolMode:true,models:["gemini-4-live"],maxLiveAttempts:1,
   tools:[{functionDeclarations:[{name:"deliver_translation"}]}]});await aux.start();
  aux.record("result","send",aux.session.sendText("Translate hello"));
  aux.sockets[0].message({toolCall:{functionCalls:[{id:"aux1",name:"deliver_translation",args:{translation:"你好"}}]}});
  aux.sockets[0].message({serverContent:{generationComplete:true,turnComplete:true}});
  await flush();await aux.stop();
  main.record("checkpoint","aux stopped");assert.equal(main.session.ready,true);
  await main.stop();
 }
};
async function replay(source,scenario,policy={}){
 const h=replayHarness(source);await scenario(h,policy);return h.trace;
}
function verifyCoverage(name,trace){
 const events=trace.map(row=>row.event);
 for(const key of ["onState","onStatus","onTerminal","wire"])assert.ok(events.includes(key),name+" missing "+key);
 assert.ok(trace.some(row=>row.event==="onState"&&row.args[0]==="ready"&&row.state.ready&&row.state.running));
 assert.ok(trace.some(row=>row.event==="onTerminal"&&!row.state.running&&!row.state.ready));
 if(name==="protected opening"){
  for(const phase of ["article-waiting","voice-preparing","slow","article-slow","audio-timeout","article-timeout","skipped"])assert.ok(trace.some(row=>row.event==="onOpeningProgress"&&row.args[0]===phase),phase);
  assert.ok(events.includes("onPassageRequestChange"));
  for(const value of [true,false])assert.ok(trace.some(row=>row.event==="onOpeningProtectionChange"&&row.args[0]===value));
  assert.ok(trace.some(row=>row.event==="result"&&row.args[0]==="retry article"&&row.args[1]===true));
  assert.ok(trace.some(row=>row.event==="result"&&row.args[0]==="next passage"&&row.args[1]===true));
 }
 if(name==="disconnect recovery"){assert.ok(events.includes("onRecovered"));assert.ok(events.includes("onResumed"))}
 if(name==="manual reading"){
  for(const phase of ["ready","reading","reviewing"])assert.ok(trace.some(row=>row.event==="onReadingPhase"&&row.args[0]===phase),phase);
  for(const [action,result] of [["begin",true],["duplicate begin",false],["finish",true],["duplicate finish",false]])assert.ok(trace.some(row=>row.event==="result"&&row.args[0]===action&&row.args[1]===result),action);
 }
 if(name==="main lifecycle"){assert.ok(events.includes("onTurnComplete"));assert.ok(events.includes("onMicMuted"))}
 if(name==="auxiliary lifecycle"){
  assert.ok(trace.some(row=>row.label==="aux"&&row.event==="onToolCall"));
  assert.ok(trace.some(row=>row.label==="main"&&row.event==="checkpoint"&&row.args[0]==="aux stopped"&&row.state.ready));
 }
}
for(const [name,scenario] of Object.entries(scenarios)){
 test("voice replay base/head: "+name,{timeout:10000},async()=>{
  const before=await replay(baseSource,scenario),after=await replay(headSource,scenario,{readingOpeningPolicy});
  verifyCoverage(name,before);verifyCoverage(name,after);
  assert.deepEqual(after,before,"ordered callbacks, state checkpoints, wire messages and resource releases");
 });
}


test("voice-input evidence is opt-in, local-only and resets after each completed turn",async()=>{
 const scenario=async(h,options)=>{
  const c=h.make("evidence",{openingPrompt:"",...options});await c.start();
  c.sockets[0].message({serverContent:{outputTranscription:{text:"Welcome"},turnComplete:true}});
  c.sockets[0].message(audio);c.sockets[0].message(reply);await h.time.advance(300);
  assert.equal(c.session.sendText("Typed answer",true),true);
  c.sockets[0].message({serverContent:{outputTranscription:{text:"Typed response"},turnComplete:true}});
  c.sockets[0].message(audio);c.sockets[0].message(reply);await h.time.advance(300);
  await c.stop();
 };
 const ordinary=await replay(headSource,scenario);
 const optedIn=await replay(headSource,scenario,{includeVoiceInputEvidence:true});
 const completions=trace=>trace.filter(row=>row.event==="onTurnComplete").map(row=>row.args[0]);
 assert.equal(completions(ordinary).length,4);
 assert.ok(completions(ordinary).every(turn=>!Object.hasOwn(turn,"hadVoiceInput")));
 assert.deepEqual(completions(optedIn).map(turn=>turn.hadVoiceInput),[false,true,false,true]);
 assert.deepEqual(completions(optedIn).map(turn=>turn.input),["","Hello","Typed answer","Hello"]);
 // The only permitted difference is the opted-in metadata; every wire message,
 // callback ordering, state, and cleanup must still match exactly.
 const withoutEvidence=optedIn.map(row=>{
  if(row.event!=="onTurnComplete")return row;
  const {hadVoiceInput,...turn}=row.args[0];
  return {...row,args:[turn,...row.args.slice(1)]};
 });
 assert.deepEqual(withoutEvidence,ordinary);
});

test("pronunciation policy is actually invoked by head and a timing mutation changes the replay",{timeout:10000},async()=>{
 const before=await replay(baseSource,scenarios["protected opening"]);
 const calls=[];
 const observedPolicy={...readingOpeningPolicy,hasPassage(...args){calls.push("hasPassage");return readingOpeningPolicy.hasPassage(...args)},retryPrompt(...args){calls.push("retryPrompt");return readingOpeningPolicy.retryPrompt(...args)},timeout(...args){calls.push("timeout");return readingOpeningPolicy.timeout(...args)}};
 const after=await replay(headSource,scenarios["protected opening"],{readingOpeningPolicy:observedPolicy});
 assert.deepEqual(after,before);
 assert.ok(calls.includes("hasPassage"));assert.ok(calls.includes("retryPrompt"));assert.ok(calls.includes("timeout"));
 const changed=await replay(headSource,scenarios["protected opening"],{readingOpeningPolicy:{...readingOpeningPolicy,voiceStage:{...readingOpeningPolicy.voiceStage,retryMs:9000}}});
 assert.notDeepEqual(changed,before,"a changed policy deadline must alter the actual trace");
});

test("web next passage accepts tool-only completion without speech or a second opening",async()=>{
 const h=replayHarness(headSource),c=h.make("silent-next",{fastReadingOpening:true,protectOpening:true,openingRequiresQuote:true,requireOpeningAudio:true,openingPrompt:"Invite reading",tools:[{functionDeclarations:[{name:"show_reading_passage"}]}],readingOpeningPolicy:pronunciationReadingOpeningPolicy});
 await c.start();c.sockets[0].message(passage);c.sockets[0].message(audio);c.sockets[0].message({serverContent:{turnComplete:true}});await h.time.advance(25000);
 assert.equal(c.session.requestNextPassage(),true);
 assert.equal(c.session.requestNextPassage(),false);
 const start=h.trace.length;
 c.sockets[0].message({toolCall:{functionCalls:[{id:"p2",name:"show_reading_passage",args:{text:"Another reading."}}]}});
 assert.equal(c.session.activeAttempt.openingProtected,true,"mic is gated until the server completes");
 c.sockets[0].message(audio);
 c.sockets[0].message({serverContent:{outputTranscription:{text:"Please read."},turnComplete:true}});
 await h.time.advance(25000);
 const trace=h.trace.slice(start);
 assert.equal(c.session.activeAttempt.openingProtected,false);
 assert.ok(trace.some(row=>row.event==="onPassageRequestChange"&&row.args[0]==="ready"));
 assert.ok(!trace.some(row=>row.event==="onSpeaking"&&row.args[0]===true));
 assert.ok(!trace.some(row=>row.event==="onOutputTranscript"||row.event==="onVoiceExchange"));
 assert.ok(!trace.some(row=>row.event==="wire"&&row.args[1]?.clientContent),"no voice retry");
 assert.equal(c.sockets.length,1);
 await c.stop();
});

test("member relay waits for abnormal close after socket error and emits one reconnect signal", async()=>{
 const h=replayHarness(headSource),c=h.make("member",{recoverMemberTransport:true,guestAccessToken:"fixture-only",models:["gemini-4-live"]});
 await c.start();
 c.sockets[0].fail();
 assert.ok(!h.trace.some(row=>row.event==="onTerminal"));
 c.sockets[0].readyState=3;
 c.sockets[0].onclose({code:1006,reason:""});
 await flush();
 const events=h.trace.filter(row=>row.event==="onTerminal");
 assert.equal(events.length,1);assert.equal(events[0].args[0].reason,"transport-lost");
 assert.equal(c.sockets.length,1,"the engine must not reuse the spent relay grant");
});
