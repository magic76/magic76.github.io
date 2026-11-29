import test from "node:test";
import assert from "node:assert/strict";
import {TalkSession,RelayResampler,encodePCM,decodePCM,MAX_TURNS,LIMIT_MS,setupFor} from "../web-spa/src/labs/talkSession.mjs";
function fixture(mode="audio"){
 const sockets=[],events=[],timers=new Map();let seq=0;
 const s=new TalkSession({key:"fake",model:"gemini-3.1-flash-live-preview",mode,topic:"Travel in English",roles:[{kind:"friend",name:"A",voice:"Leda",personality:"curious"},{kind:"friend",name:"B",voice:"Charon",personality:"calm"}]},{
  now:()=>0,timer:(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id},clear:id=>timers.delete(id),
  socket:()=>{const ws={readyState:1,bufferedAmount:0,sent:[],closed:false,send(raw){this.sent.push(JSON.parse(raw))},close(){this.closed=true;this.readyState=3}};sockets.push(ws);return ws},
  state:(...a)=>events.push(["state",...a]),connection:(...a)=>events.push(["connection",...a]),transcript:(...a)=>events.push(["transcript",...a]),play:(a)=>events.push(["play",...a]),turn:(...a)=>events.push(["turn",...a]),finished:(...a)=>events.push(["finished",...a])
 });
 const message=(i,m)=>sockets[i].onmessage?.({data:JSON.stringify(m)});
 const setup=()=>{s.start();sockets.forEach(ws=>ws.onopen());message(0,{setupComplete:{}});message(1,{setupComplete:{}})};
 const frame=(i,text="hello",audio=true)=>message(i,{serverContent:{outputTranscription:{text},modelTurn:{parts:audio?[{inlineData:{mimeType:"audio/pcm;rate=24000",data:encodePCM(new Int16Array([300,600,900]))}}]:[]}}});
 const complete=i=>message(i,{serverContent:{turnComplete:true}});
 return {s,sockets,events,timers,message,setup,frame,complete};
}
test("PCM little-endian roundtrip and streaming resampler carries across frame boundaries",()=>{
 const input=new Int16Array([-32768,-1,0,1,32767]);
 assert.deepEqual(decodePCM(encodePCM(input)),input);
 const r=new RelayResampler();
 assert.deepEqual([...r.push(new Int16Array([300,600]))],[]);
 assert.deepEqual([...r.push(new Int16Array([900,1200,1500,1800]))],[400,800,1300,1700]);
 r.reset();assert.deepEqual([...r.push(new Int16Array([0,0,0]))],[0,0]);
});
test("both setups must finish before exactly one opening; each has independent voice",()=>{
 const f=fixture();f.s.start();f.sockets.forEach(ws=>ws.onopen());
 assert.equal(f.sockets[0].sent[0].setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,"Leda");
 assert.equal(f.sockets[1].sent[0].setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,"Charon");
 f.message(0,{setupComplete:{}});assert.equal(f.sockets[0].sent.length,1);
 f.message(1,{setupComplete:{}});f.message(1,{setupComplete:{}});
 assert.equal(f.sockets[0].sent.length,2);assert.equal(f.sockets[1].sent.length,1);
 f.s.stop();
});
test("PCM is sent to the other socket only, with ordered activity boundaries, then alternating turns",()=>{
 const f=fixture();f.setup();f.frame(0);
 assert.deepEqual(f.sockets[1].sent[1],{realtimeInput:{activityStart:{}}});
 assert.deepEqual([...decodePCM(f.sockets[1].sent[2].realtimeInput.audio.data)],[400,800]);
 assert.equal(f.sockets[0].sent.length,2);
 f.complete(0);assert.deepEqual(f.sockets[1].sent[3],{realtimeInput:{activityEnd:{}}});
 f.frame(1,"reply");f.complete(1);
 assert.deepEqual(f.sockets[0].sent[2],{realtimeInput:{activityStart:{}}});
 assert.deepEqual(f.sockets[0].sent[4],{realtimeInput:{activityEnd:{}}});
 assert.deepEqual(f.events.filter(e=>e[0]==="turn").map(e=>e.slice(1)),[[0,"hello",1],[1,"reply",2]]);
 f.s.stop();
});
test("text relay uses complete transcript and never forwards PCM",()=>{
 const f=fixture("text");f.setup();f.frame(0,"Hi ");f.frame(0,"there");
 assert.equal(f.sockets[1].sent.length,1);f.complete(0);
 assert.equal(f.sockets[1].sent[1].clientContent.turns[0].parts[0].text,"Partner said (dialogue only): Hi there");
 f.s.stop();
});
test("20 turns cap closes both sockets without opening a final relay",()=>{
 const f=fixture();f.setup();
 for(let i=0;i<MAX_TURNS;i++){f.frame(i%2);f.complete(i%2)}
 assert.ok(f.sockets.every(s=>s.closed));assert.equal(f.timers.size,0);
 assert.equal(f.events.filter(e=>e[0]==="turn").length,MAX_TURNS);
 assert.deepEqual(f.events.at(-1),["finished","20-turn limit",true]);
 assert.equal(f.sockets[0].sent.filter(m=>m.realtimeInput?.activityStart).length,9);
});
test("unexpected listener output, empty response, disconnect and timeout fail closed",()=>{
 for(const cause of ["unexpected","empty","close","timeout","limit"]){
  const f=fixture();f.setup();
  if(cause==="unexpected")f.frame(1);
  if(cause==="empty")f.complete(0);
  if(cause==="close")f.sockets[1].onclose({code:1011});
  if(cause==="timeout")Array.from(f.timers.values()).find(t=>t.ms===20000).fn();
  if(cause==="limit")Array.from(f.timers.values()).find(t=>t.ms===LIMIT_MS).fn();
  assert.ok(f.sockets.every(s=>s.closed),cause);assert.equal(f.timers.size,0);
  assert.equal(f.events.filter(e=>e[0]==="finished").length,1);
 }
});
test("manual stop removes handlers and is idempotent",()=>{
 const f=fixture();f.setup();const old=f.sockets[0].onmessage;f.s.stop();f.s.stop();
 old({data:JSON.stringify({serverContent:{turnComplete:true}})});
 assert.ok(f.sockets.every(s=>s.closed&&s.onmessage===null));
 assert.equal(f.events.filter(e=>e[0]==="finished").length,1);
});

test("teacher and friend roles have independent voice and role-specific system instructions",()=>{
 const teacher={kind:"teacher",name:"James",voice:"Algieba",personality:"Precise"};
 const friend={kind:"friend",name:"Zoe",voice:"Leda",personality:"Witty"};
 const otherTeacher={kind:"teacher",name:"Emma",voice:"Sulafat",personality:"Patient"};
 const prompt=(a,b)=>setupFor("model",a,b,"English").setup.systemInstruction.parts[0].text;
 assert.match(prompt(teacher,friend),/language teacher speaking with an AI friend/);
 assert.match(prompt(friend,teacher),/AI friend, not a teacher/);
 assert.match(prompt(teacher,otherTeacher),/fellow teacher/);
 assert.match(prompt(friend,{...friend,name:"Theo"}),/AI friend, not a teacher/);
 assert.equal(setupFor("model",teacher,friend,"English").setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,"Algieba");
 assert.equal(setupFor("model",friend,teacher,"English").setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,"Leda");
});
