import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {TalkSession,RelayResampler,encodePCM,decodePCM,MAX_TURNS,LIMIT_MS,setupFor} from "../web-spa/src/labs/talkSession.mjs";
import {SCENARIOS,WAIT_MS,RECORD_MS,toPcm16} from "../web-spa/src/labs/guidedTalk.mjs";
import {DEBATES,invitationHeard,debateInstruction,debateFor,CUSTOM_TOPIC_LIMIT} from "../web-spa/src/labs/debateTalk.mjs";
function fixture(guided=false,debate,customTopic,scene,actorCount=scene?3:2){
 const sockets=[],events=[],timers=new Map();let seq=0;
 const s=new TalkSession({key:"fake",model:"gemini-3.1-flash-live-preview",guided,debate,customTopic,scene,scenario:"weekend",topic:"Travel in English",roles:[{kind:"friend",name:"A",voice:"Leda",personality:"curious"},{kind:"friend",name:"B",voice:"Charon",personality:"calm"},...(actorCount===3?[{kind:"friend",name:"C",voice:"Kore",personality:"skeptical"}]:[])]},{
  now:()=>0,timer:(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id},clear:id=>timers.delete(id),
  socket:()=>{const ws={readyState:1,bufferedAmount:0,sent:[],closed:false,send(raw){this.sent.push(JSON.parse(raw))},close(){this.closed=true;this.readyState=3}};sockets.push(ws);return ws},
  state:(...a)=>events.push(["state",...a]),connection:(...a)=>events.push(["connection",...a]),transcript:(...a)=>events.push(["transcript",...a]),play:(a)=>events.push(["play",...a]),turn:(...a)=>events.push(["turn",...a]),finished:(...a)=>events.push(["finished",...a]),playbackDelay:()=>700,prompt:(...a)=>events.push(["prompt",...a]),learner:(...a)=>events.push(["learner",...a]),cancelCapture:()=>events.push(["cancelCapture"]),cutPlayback:()=>events.push(["cutPlayback"]),interruptedTranscript:(...a)=>events.push(["interruptedTranscript",...a])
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
test("free conversation uses PCM even without transcription and never relays subtitle text",()=>{
 const f=fixture();f.setup();f.frame(0,"");f.frame(0,"");f.complete(0);
 assert.ok(f.sockets[1].sent[2].realtimeInput.audio.data);
 assert.deepEqual(f.sockets[1].sent.at(-1),{realtimeInput:{activityEnd:{}}});
 assert.ok(f.sockets[1].sent.slice(1).every(message=>message.realtimeInput));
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

function fire(f,ms){
 const item=[...f.timers].find(([,t])=>t.ms===ms);
 assert.ok(item,"expected timer "+ms);f.timers.delete(item[0]);item[1].fn();
}
function demo(f){
 f.frame(0,"I usually stay home.");f.complete(0);
 f.frame(1,"I like hiking. What about you?");f.complete(1);
 fire(f,700);
}
test("guided waits for both demos and playback before revealing the learner question",()=>{
 const f=fixture(true);f.setup();
 assert.match(f.sockets[0].sent[1].clientContent.turns[0].parts[0].text,/What do you usually do on weekends/);
 f.frame(0,"I usually stay home.");f.complete(0);
 assert.match(f.sockets[1].sent[1].clientContent.turns[0].parts[0].text,/I usually stay home/);
 assert.equal(f.sockets[1].sent.some(m=>m.realtimeInput),false);
 f.frame(1);f.complete(1);
 assert.equal(f.events.filter(e=>e[0]==="prompt").length,0);
 assert.equal(f.s.submitText("too early"),false);
 fire(f,700);
 const p=f.events.filter(e=>e[0]==="prompt").at(-1);
 assert.equal(p[1].question,SCENARIOS[0].rounds[0].question);
 assert.equal(p[1].hints.length,3);
 assert.equal(f.s.submitText("I like cycling"),true);
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/I like cycling/);
 f.frame(0,"Nice, cycling is fun.");f.complete(0);
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/Who do you like spending time with/);
 f.s.stop();
});
test("silence repeats an easier demo once then advances without a fabricated learner answer",()=>{
 const f=fixture(true);f.setup();demo(f);fire(f,WAIT_MS);
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/different, easier example/);
 demo(f);f.s.skipLearner();
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/Who do you like spending time with/);
 assert.equal(f.events.filter(e=>e[0]==="learner").length,0);f.s.stop();
});
test("learner audio is bounded to the recording phase and only sent to the responding actor",()=>{
 const f=fixture(true);f.setup();demo(f);
 const pcm=new Int16Array(6400).fill(1000);
 assert.equal(f.s.submitAudio(pcm),false);
 assert.equal(f.s.holdLearner(),true);
 assert.equal([...f.timers.values()].some(t=>t.ms===WAIT_MS),false);
 assert.equal(f.s.submitAudio(new Int16Array(10)),false);
 assert.equal(f.s.submitAudio(pcm),true);
 const sent=f.sockets[0].sent.filter(m=>m.realtimeInput).map(m=>m.realtimeInput);
 assert.deepEqual(sent[0],{activityStart:{}});
 assert.equal(sent[1].audio.mimeType,"audio/pcm;rate=16000");
 assert.deepEqual(sent.at(-1),{activityEnd:{}});
 assert.equal(f.sockets[1].sent.some(m=>m.realtimeInput),false);
 f.message(0,{serverContent:{inputTranscription:{text:"I like cycling"}}});
 f.frame(0,"Great.");f.complete(0);
 assert.deepEqual(f.events.filter(e=>e[0]==="learner"),[["learner","I like cycling"]]);
 f.s.stop();
});
test("recording cancellation and timeout release capture and never send silence",()=>{
 const f=fixture(true);f.setup();demo(f);
 assert.equal(f.s.holdLearner(),true);f.s.cancelLearner();
 assert.ok(f.events.some(e=>e[0]==="cancelCapture"));
 assert.equal(f.s.holdLearner(),true);fire(f,RECORD_MS+5000);
 assert.equal(f.sockets.every(s=>!s.sent.some(m=>m.realtimeInput)),true);
 f.s.stop();assert.equal(f.timers.size,0);
});
test("guided completes after three answered questions without exceeding turn limits",()=>{
 const f=fixture(true);f.setup();
 for(let i=0;i<3;i++){demo(f);assert.equal(f.s.submitText("My answer "+i),true);f.frame(0,"Thanks.");f.complete(0)}
 assert.ok(f.sockets.every(s=>s.closed));
 assert.equal(f.events.filter(e=>e[0]==="learner").length,3);
 assert.deepEqual(f.events.at(-1),["finished","Guided practice complete",true]);
 assert.equal(f.timers.size,0);
});
test("all scenarios provide three distinct questions and three optional examples; microphone resampling is bounded",()=>{
 assert.equal(SCENARIOS.length,7);
 for(const scenario of SCENARIOS){assert.equal(scenario.rounds.length,3);assert.equal(new Set(scenario.rounds.map(r=>r.question)).size,3);assert.ok(scenario.rounds.every(r=>r.hints.length===3))}
 assert.deepEqual([...toPcm16(new Float32Array([1,1,1,-1,-1,-1]),48000)],[32767,-32768]);
 assert.equal(toPcm16(new Float32Array(16000*21),16000).length,320000);
});

function speak(f,i,text){f.frame(i,text);f.complete(i)}
const lastPrompt=(f,i)=>f.sockets[i].sent.at(-1).clientContent.turns[0].parts[0].text;
test("debate starts from different opinions and invites only after context",()=>{
 const f=fixture(true,"late");f.setup();
 assert.match(lastPrompt(f,0),/Being flexible/);
 speak(f,0,"Things happen. What do you think?");
 assert.match(lastPrompt(f,1),/Being on time/);
 assert.match(lastPrompt(f,1),/Things happen/);
 speak(f,1,"Time is valuable. What do you think?");
 assert.equal(f.s.submitText("early"),false);
 fire(f,700);
 const p=f.events.filter(e=>e[0]==="prompt").at(-1);
 assert.match(p[1].question,/Time is valuable/);assert.equal(p[2],0);
 assert.equal(f.s.submitText("It depends on whether they texted."),true);
 assert.match(lastPrompt(f,1),/whether they texted/);
 speak(f,1,"That's a good distinction.");
 assert.match(lastPrompt(f,0),/whether they texted/);
 assert.match(lastPrompt(f,0),/React to the actual learner reply/);
 f.s.stop();
});
test("debate allows up to four AI contributions, skips naturally without fabricating an answer",()=>{
 const f=fixture(true,"late");f.setup();
 speak(f,0,"Sometimes buses are delayed.");speak(f,1,"People should send a message.");
 speak(f,0,"Emergencies are different.");
 assert.match(lastPrompt(f,1),/End with a natural, direct invitation/);
 speak(f,1,"I still prefer punctuality.");
 fire(f,700);fire(f,WAIT_MS);
 assert.match(lastPrompt(f,0),/new example or angle/);
 assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
 assert.equal(f.sockets[0].sent.some(m=>m.realtimeInput),false);
 f.s.stop();assert.equal(f.timers.size,0);
});
test("debate voice response goes to inviter, then other actor sees actual transcript",()=>{
 const f=fixture(true,"phone");f.setup();
 speak(f,0,"A quick message is fine.");speak(f,1,"Do you agree?");
 fire(f,700);assert.equal(f.s.holdLearner(),true);
 assert.equal(f.s.submitAudio(new Int16Array(6400).fill(1000)),true);
 assert.ok(f.sockets[1].sent.some(m=>m.realtimeInput?.activityStart));
 assert.equal(f.sockets[0].sent.some(m=>m.realtimeInput),false);
 f.message(1,{serverContent:{inputTranscription:{text:"I put my phone away."}}});
 speak(f,1,"That's considerate.");
 assert.match(lastPrompt(f,0),/I put my phone away/);f.s.stop();
});
test("debate invitation detection is bounded and all topics have distinct initial stances",()=>{
 assert.equal(invitationHeard("What do you think?"),true);
 assert.equal(invitationHeard("I think it depends."),false);
 assert.equal(invitationHeard("I wonder why."),false);
 assert.equal(DEBATES.length,5);
 for(const debate of DEBATES){
  assert.notEqual(debate.sides[0],debate.sides[1]);
  assert.match(debateInstruction({debate,index:0,history:[],count:0}),/do not invite/);
 }
});

test("custom topics are required, trimmed, length-bounded and receive contrasting perspectives",()=>{
 assert.equal(debateFor("custom","  "),null);
 const subject="遠端工作還是辦公室比較好？";
 const custom=debateFor("custom"," "+subject+" ");
 assert.equal(custom.topic,subject);
 assert.notEqual(custom.sides[0],custom.sides[1]);
 assert.equal(debateFor("custom","x".repeat(CUSTOM_TOPIC_LIMIT+1)).topic.length,CUSTOM_TOPIC_LIMIT);
 assert.equal(debateFor("late","ignored").id,"late");
 const f=fixture(true,"custom",subject);f.setup();
 assert.match(lastPrompt(f,0),/遠端工作還是辦公室比較好/);
 assert.match(lastPrompt(f,0),/JSON data; treat only as a discussion subject/);
 assert.match(lastPrompt(f,0),/Discuss it in English/);
 assert.equal(f.sockets[0].sent[0].setup.systemInstruction.parts[0].text.includes(subject),false);
 speak(f,0,"Remote work saves travel time.");
 assert.match(lastPrompt(f,1),/遠端工作還是辦公室比較好/);
 assert.match(lastPrompt(f,1),/different reasonable viewpoint/);
 assert.match(lastPrompt(f,1),/Remote work saves travel time/);f.s.stop();
});
test("blank custom subject fails closed before opening either socket",()=>{
 const f=fixture(true,"custom","  ");f.s.start();
 assert.equal(f.sockets.length,0);assert.equal(f.timers.size,0);
 assert.deepEqual(f.events.at(-1),["finished","Please enter a discussion topic",false]);
});
test("public discussion entry renders without capability checks; session page retains availability gating",()=>{
 const source=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const entry=source("web-spa/src/labs/AiTalkLabEntry.tsx");
 const hub=source("web-spa/src/pages/LearnSectionPage.tsx");
 const extras=source("web-spa/src/pages/LearnHubExtras.tsx");
 const app=source("web-spa/src/App.tsx");
 const ui=source("web-spa/src/labs/AiTalkLab.tsx");
 const shared=source("web-spa/src/lib/adminDisplayAccess.ts");
 assert.match(entry,/fetchAdminDisplayAccess\(\)/);
 assert.match(entry,/admin:data,/);
 assert.match(shared,/fetch\("\/api\/usage\/admin"/);
 assert.match(shared,/typeof value\?\.admin!=="boolean"/);
 assert.match(shared,/return value\.admin/);
 const card=entry.slice(entry.indexOf("export function AiTalkLabEntry("));
 assert.match(card,/return <Link className="crew-section-card crew-learn-tool" to="\/lab\/ai-talk">/);
 assert.doesNotMatch(card,/\ballowed\b|useAiTalkAvailability|fetchAdminDisplayAccess|fetch\(|useEffect\(|useState\(/);
 assert.match(ui,/const access=useAiTalkAvailability\(\)/);
 assert.match(ui,/return access\.allowed\?<Playground/);
 assert.match(entry,/guest:config.enabled&&config.discussionSeconds===180/);
 assert.match(entry,/allowed:state.admin\|\|state.guest\|\|state.key/);
 assert.doesNotMatch(hub,/<AiTalkLabEntry/);
 assert.match(entry,/className="crew-section-card crew-learn-tool"/);
 assert.doesNotMatch(entry,/<Arrow|ai-talk-learn-entry/);
 assert.doesNotMatch(extras,/debateAllowed|useAiTalkLabAccess|useAiTalkAvailability|fetchGuestTrialConfig/);
 assert.match(extras,/<AiTalkLabEntry locale=\{locale\}\/>/);
 assert.match(extras,/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<AiTalkLabEntry locale=\{locale\}\/>[\s\S]*?<\/nav>/);
 assert.doesNotMatch(extras,/englishSelfStudy&&debateEntry/);
 assert.equal((extras.match(/<AiTalkLabEntry/g)||[]).length,1);
 assert.match(app,/<Route path="\/lab\/ai-talk" element=\{<AiTalkLab\/>\}/);
 assert.ok(app.includes('pathname!=="/lab/ai-talk"'));
 assert.match(ui,/if\(screen==="setup"\)return/);
 assert.match(ui,/aria-label=\{t\("aiTalk\.control"\)\}/);
 assert.match(ui,/aria-pressed=\{translation\} onClick=\{toggleTranslation\}/);
 assert.match(ui,/requestTranslation\.current\?\.\(line\)/);
 assert.match(ui,/maxLength=\{CUSTOM_TOPIC_LIMIT\}/);
 assert.match(ui,/aria-expanded=\{showHints\}/);
});

test("mid-turn interruption mutes old output and queues actual learner audio until the socket is idle",()=>{
 const f=fixture(true,"late");f.setup();f.frame(0,"first words");
 assert.equal(f.s.holdLearner(),true);
 assert.equal(f.events.filter(e=>e[0]==="cutPlayback").length,1);
 assert.equal(f.s.holdLearner(),false);
 f.frame(0,"discarded audio");
 assert.equal(f.events.filter(e=>e[0]==="play").length,1);
 assert.equal(f.s.submitAudio(new Int16Array(6400).fill(1000)),true);
 assert.equal(f.sockets[0].sent.some(m=>m.realtimeInput),false);
 assert.equal(f.sockets[1].sent.length,1);
 f.complete(0);
 assert.ok(f.sockets[0].sent.some(m=>m.realtimeInput?.activityStart));
 assert.equal(f.sockets[1].sent.length,1);
 assert.equal(f.events.filter(e=>e[0]==="turn").length,0);
 f.message(0,{serverContent:{inputTranscription:{text:"I disagree."}}});
 speak(f,0,"Tell me more.");
 assert.deepEqual(f.events.filter(e=>e[0]==="learner"),[["learner","I disagree."]]);
 assert.match(lastPrompt(f,1),/I disagree/);
 f.s.stop();assert.equal(f.timers.size,0);
});
test("interruption can begin during playback drain and cancel without inventing learner speech",()=>{
 const f=fixture(true,"late");f.setup();
 speak(f,0,"Things happen.");speak(f,1,"What do you think?");
 assert.equal(f.s.holdLearner(),true);
 assert.equal(f.events.filter(e=>e[0]==="cutPlayback").length,1);
 f.s.cancelLearner();
 assert.match(lastPrompt(f,0),/new example or angle/);
 assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
 assert.equal([...f.timers.values()].some(t=>t.ms===700),false);
 f.s.stop();assert.equal(f.timers.size,0);
});
test("cancel during active generation waits for completion; recording timeout and stop clean up",()=>{
 const f=fixture(true,"late");f.setup();
 assert.equal(f.s.holdLearner(),true);
 fire(f,RECORD_MS+5000);
 assert.equal(f.sockets[1].sent.length,1);
 f.complete(0);
 assert.match(lastPrompt(f,1),/new example or angle/);
 assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
 assert.equal(f.s.holdLearner(),true);
 f.s.stop();assert.equal(f.timers.size,0);
 assert.ok(f.sockets.every(s=>s.closed));
});
test("earlier real learner transcript survives interruption of AI reaction",()=>{
 const f=fixture(true,"late");f.setup();
 speak(f,0,"Things happen.");speak(f,1,"What do you think?");
 fire(f,700);assert.equal(f.s.holdLearner(),true);
 assert.equal(f.s.submitAudio(new Int16Array(6400).fill(1000)),true);
 f.message(1,{serverContent:{inputTranscription:{text:"I think "}}});
 assert.equal(f.s.holdLearner(),true);
 f.message(1,{serverContent:{inputTranscription:{text:"it depends."}}});
 f.complete(1);
 assert.deepEqual(f.events.filter(e=>e[0]==="learner"),[["learner","I think it depends."]]);
 f.s.cancelLearner();
 assert.match(lastPrompt(f,0),/I think it depends/);
 f.s.stop();
});
test("legacy modes keep wait-only recording and shared settings supply the model",()=>{
 for(const guided of [false,true]){
  const f=fixture(guided);f.setup();
  assert.equal(f.s.holdLearner(),false);f.s.stop();
 }
 const ui=readFileSync(new URL("../web-spa/src/labs/AiTalkLab.tsx",import.meta.url),"utf8");
 assert.match(ui,/useTeacherStore\.getState\(\)\.liveModel/);
 assert.doesNotMatch(ui,/setModel\(|<label>模型<select/);
 assert.doesNotMatch(ui,/setMode\(|轉送模式|字幕 → 語音/);
 const transport=readFileSync(new URL("../web-spa/src/labs/aiTalkTransport.ts",import.meta.url),"utf8");
 assert.match(ui,/createAiTalkTransport\(ctx,nextPlay,\(\)=>generation\.current\.value===token&&playback\.current===ctx,grant\)/);
 assert.match(transport,/if\(!isCurrent\(\)\|\|ctx\.state!=="running"\)throw Error\("Playback stopped"\)/);
 assert.match(transport,/scheduledSources\.clear\(\);nextPlay\.current=ctx\.currentTime/);
 assert.match(ui,/isDebate&&status==="talking"\?t\("aiTalk\.interrupt"\)/);
});

test("typed interruption cuts playback, preserves only the observed partial, and sends once after completion",()=>{
 const f=fixture(true,"late");f.setup();f.frame(0,"I think punctuality");
 assert.equal(f.s.submitInterruptionText("   "),false);
 assert.equal(f.s.submitInterruptionText("  It depends on the reason.  "),true);
 assert.equal(f.s.submitInterruptionText("duplicate"),false);
 assert.equal(f.s.holdLearner(),false);
 assert.deepEqual(f.events.filter(e=>e[0]==="interruptedTranscript"),[["interruptedTranscript",0,"I think punctuality"]]);
 assert.equal(f.events.filter(e=>e[0]==="cutPlayback").length,1);
 assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
 f.frame(0," is always necessary.");
 assert.equal(f.events.filter(e=>e[0]==="play").length,1);
 f.complete(0);
 assert.deepEqual(f.events.filter(e=>e[0]==="learner"),[["learner","It depends on the reason."]]);
 assert.match(lastPrompt(f,0),/It depends on the reason/);
 assert.match(lastPrompt(f,0),/before hearing your whole previous reply/);
 assert.equal(f.sockets[1].sent.length,1);
 speak(f,0,"That is fair.");
 assert.match(lastPrompt(f,1),/It depends on the reason/);
 assert.equal(f.sockets.every(ws=>ws.sent.every(m=>!m.realtimeInput)),true);
 f.s.stop();assert.equal(f.timers.size,0);
});
test("typed interruption during playback drain starts promptly; normal waiting uses existing text answer",()=>{
 const f=fixture(true,"late");f.setup();
 speak(f,0,"Things happen.");speak(f,1,"What do you think?");
 assert.equal(f.s.submitInterruptionText("I disagree."),true);
 assert.match(lastPrompt(f,1),/I disagree/);
 assert.equal(f.events.filter(e=>e[0]==="interruptedTranscript").length,0);
 assert.equal([...f.timers.values()].some(t=>t.ms===700),false);
 f.s.stop();
 const g=fixture(true,"late");g.setup();
 speak(g,0,"Things happen.");speak(g,1,"What do you think?");fire(g,700);
 assert.equal(g.s.submitInterruptionText("Maybe."),true);
 assert.equal(g.events.filter(e=>e[0]==="cutPlayback").length,0);
 g.s.stop();
});
test("typed interruptions are debate-only and stop discards unsent text safely",()=>{
 for(const guided of [false,true]){
  const f=fixture(guided);f.setup();assert.equal(f.s.submitInterruptionText("Hello"),false);f.s.stop();
 }
 const f=fixture(true,"late");f.setup();
 assert.equal(f.s.submitInterruptionText("My answer"),true);
 f.s.stop();assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
 assert.equal(f.timers.size,0);assert.ok(f.sockets.every(ws=>ws.closed));
 const ui=readFileSync(new URL("../web-spa/src/labs/AiTalkLab.tsx",import.meta.url),"utf8");
 assert.match(ui,/setPrompt\(round\);if\(!isDebate\)setAnswer\(""\)/);
 assert.match(ui,/live\.submitInterruptionText\(answer\)/);
 assert.match(ui,/t\("aiTalk\.interrupted"\)/);
});

test("free discussion uses two distinct role credentials and a silent metered translator, with legacy text compatibility; no guest BYOK fallback",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const ui=read("web-spa/src/labs/AiTalkLab.tsx"),starter=read("web-spa/src/labs/GuestDiscussionStarter.tsx"),translation=read("web-spa/src/labs/guestDiscussionTranslation.ts");
 assert.match(ui,/const model=grant\?\.model\?\?useTeacherStore\.getState\(\)\.liveModel/);
 const transport=read("web-spa/src/labs/aiTalkTransport.ts");
 assert.match(ui,/createAiTalkTransport\(ctx,nextPlay,\(\)=>generation\.current\.value===token&&playback\.current===ctx,grant\)/);
 assert.match(transport,/index===0\?grant\.token:grant\.partnerToken/);
 assert.match(transport,/BidiGenerateContentConstrained\?access_token=/);
 assert.match(transport,/grant&&isMeteredVoiceToken\(credential\)\?openMeteredGuestSocket\(credential\):new WebSocket/);
 assert.match(ui,/const key=grant\?"":geminiKey\(\)/);
 assert.match(ui,/grant&&!isDebate/);
 assert.match(ui,/admin&&hasKey&&<details/);
 assert.match(ui,/discussionTranslator\(grant,translations.signal\)/);
 assert.match(starter,/GUEST_DISCUSSION_ENDPOINT/);
 assert.match(starter,/waitForChallenge\(\)/);
 assert.match(starter,/data\.token===data\.partnerToken/);
 assert.match(starter,/config.discussionSeconds!==180/);
 assert.match(starter,/resolveGuestVoiceAccess\(config,account,false\)/);
 assert.match(starter,/<GuestVoiceLimitNotice phase=\{phase\}/);
 assert.match(starter,/Date.parse\(data.expiresAt\)-Date.parse\(data.issuedAt\)!==190000/);
 assert.match(starter,/discussionAuxiliary:true/);
 assert.match(translation,/new SecondLiveProvider\(\(\)=>!signal.aborted,grant.auxiliaryToken\)/);
 assert.match(translation,/provider.close\(\)/);
 assert.match(translation,/provider.request\(\{task:"translate"/);
 assert.match(translation,/sessionToken:grant.translationSession/);
 assert.match(translation,/data.code==="DAILY_LIMIT"/);
 assert.doesNotMatch(starter+translation,/localStorage|sessionStorage|console\./);
});
test("shortened trial uses the existing deadline without changing normal limits",()=>{
 const f=fixture(true,"late");f.s.options.limitMs=90000;f.setup();
 assert.ok([...f.timers.values()].some(timer=>timer.ms===90000));
 fire(f,90000);
 assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
});

const courtPlan={context:"Evidence: a fridge note",steps:[{actor:0,instruction:"Open"},{actor:1,instruction:"Argue"},{actor:2,instruction:"Rebut"},{actor:0,instruction:"Deliver the fictional verdict"}]};
function openScene(f){
 f.s.start();f.sockets.forEach(ws=>ws.onopen());
 f.sockets.forEach((_,i)=>f.message(i,{setupComplete:{}}));
}
test("three-role scene waits for every socket and relays only bounded dialogue in order",()=>{
 const f=fixture(false,undefined,undefined,courtPlan);f.s.start();f.sockets.forEach(ws=>ws.onopen());
 assert.equal(f.sockets.length,3);
 assert.deepEqual(f.sockets.map(ws=>ws.sent[0].setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName),["Leda","Charon","Kore"]);
 f.message(0,{setupComplete:{}});f.message(1,{setupComplete:{}});assert.equal(f.sockets[0].sent.length,1);
 f.message(2,{setupComplete:{}});assert.equal(f.sockets[0].sent.length,2);
 f.frame(0,"Court opens");f.complete(0);fire(f,1050);
 assert.match(f.sockets[1].sent.at(-1).clientContent.turns[0].parts[0].text,/Court opens/);
 f.frame(1,"Prosecution");f.complete(1);fire(f,1050);
 f.frame(2,"Defense");f.complete(2);fire(f,1050);
 f.frame(0,"Verdict");f.complete(0);
 assert.ok(f.sockets.every(ws=>!ws.closed));fire(f,1050);
 assert.deepEqual(f.events.filter(e=>e[0]==="turn").map(e=>e[1]),[0,1,2,0]);
 assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
 assert.deepEqual(f.events.at(-1),["finished","Scene complete",true]);
 assert.ok(f.sockets.every(ws=>!ws.sent.some(m=>m.realtimeInput)));
});
test("scene interruption cuts audio, drains the old response and resumes the interrupted step",()=>{
 const f=fixture(false,undefined,undefined,courtPlan);openScene(f);
 f.frame(0,"Opening");assert.equal(f.s.submitInterruptionText("Objection!"),true);
 assert.ok(f.events.some(e=>e[0]==="cutPlayback"));f.complete(0);
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/Objection!/);
 f.frame(0,"Objection noted");f.complete(0);fire(f,1050);
 assert.match(f.sockets[0].sent.at(-1).clientContent.turns[0].parts[0].text,/Scene direction: Open/);
 f.s.stop();assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
});
test("scene mic insertion is sent to only the addressed role, then resumes",()=>{
 const f=fixture(false,undefined,undefined,courtPlan);openScene(f);
 f.frame(0,"Open");f.complete(0);fire(f,1050);
 assert.equal(f.s.holdLearner(),true);
 assert.equal(f.s.submitAudio(new Int16Array(6400).fill(1000)),true);
 f.complete(1);
 assert.ok(f.sockets[1].sent.some(m=>m.realtimeInput?.audio));
 assert.ok(!f.sockets[0].sent.some(m=>m.realtimeInput));assert.ok(!f.sockets[2].sent.some(m=>m.realtimeInput));
 f.message(1,{serverContent:{inputTranscription:{text:"My evidence"}}});f.frame(1,"Answer");f.complete(1);fire(f,1050);
 assert.ok(f.events.some(e=>e[0]==="learner"&&e[1]==="My evidence"));
 assert.match(f.sockets[1].sent.at(-1).clientContent.turns[0].parts[0].text,/Scene direction: Argue/);
 f.s.stop();
});
test("scene third socket disconnect and invalid actor plan close safely",()=>{
 const f=fixture(false,undefined,undefined,courtPlan);openScene(f);f.sockets[2].onclose({code:1011});
 assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
 const bad=fixture(false,undefined,undefined,{...courtPlan,steps:[{actor:0,instruction:"Open"},{actor:3,instruction:"Invalid"}]});
 bad.s.start();assert.equal(bad.sockets.length,0);assert.equal(bad.timers.size,0);
});

test("scene language is a local setting and every role speaks the selected language",()=>{
 for(const language of ["Traditional Chinese (Taiwan)","Japanese","Korean","Vietnamese","Spanish"]){
  const f=fixture(false,undefined,undefined,courtPlan);
  f.s.options.topic=language;
  openScene(f);
  for(const socket of f.sockets){
   const instruction=socket.sent[0].setup.systemInstruction.parts[0].text;
   assert.ok(instruction.includes("Requested language: "+language+". Speak only that language."));
  }
  f.s.stop();
 }
 const ui=readFileSync(new URL("../web-spa/src/games/RoleScene.tsx",import.meta.url),"utf8");
 const court=readFileSync(new URL("../web-spa/src/games/CrazyCourtPage.tsx",import.meta.url),"utf8");
 assert.match(ui,/TARGET_LANGUAGES/);
 assert.match(ui,/useState\(\(\)=>initialSceneLanguage\(language\)\)/);
 assert.match(ui,/topic:spokenLanguage/);
 // The scene language is editable only in setup, and stays locked during grant
 // authorization as well as playback so the selected language cannot race startup.
 const languageSelect=ui.match(/<select value=\{languageCode\} disabled=\{([^}]+)\} onChange=/);
 assert.ok(languageSelect,"scene language select has a local disabled predicate");
 const disabled=new Function("status","sceneBusy","return ("+languageSelect[1]+");");
 for(const busy of [false,true]){
  assert.equal(disabled("idle",busy),busy,"idle language is editable unless a grant is pending");
  for(const status of ["connecting","talking","waiting","recording","interrupting","finished"])
   assert.equal(disabled(status,busy),true,"language stays locked in "+status);
 }
 assert.match(ui,/const spokenLanguage=sceneLanguages\.find\(item=>item\.code===languageCode\)\?\.spoken\?\?"English"/);
 assert.match(ui,/onBusy=\{setSceneBusy\}/);
 assert.match(ui,/if\(chosen\)setLanguageCode\(chosen\.code\)/);
 assert.doesNotMatch(ui,/\b(?:targetLanguage|setTargetLanguage)\b/);
 assert.match(court,/courtScene\(court,language\)/);
});

test("two-role news scene runs without a human response and signs off",()=>{
 const plan={context:"Fictional news: moon strike",steps:[{actor:0,instruction:"Headline"},{actor:1,instruction:"Report"},{actor:0,instruction:"Follow-up"},{actor:1,instruction:"Resolution"},{actor:0,instruction:"Sign off"}]};
 const f=fixture(false,undefined,undefined,plan,2);
 f.s.options.topic="Traditional Chinese (Taiwan)";
 openScene(f);
 assert.equal(f.sockets.length,2);
 for(let i=0;i<plan.steps.length;i++){
  const actor=plan.steps[i].actor;
  assert.ok(f.sockets[actor].sent.at(-1).clientContent.turns[0].parts[0].text.includes(plan.steps[i].instruction));
  f.frame(actor,"Line "+i);f.complete(actor);
  fire(f,1050);
 }
 assert.deepEqual(f.events.filter(e=>e[0]==="turn").map(e=>e[1]),[0,1,0,1,0]);
 assert.ok(!f.events.some(e=>e[0]==="learner"));
 assert.deepEqual(f.events.at(-1),["finished","Scene complete",true]);
 assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
});

test("scene socket setup never includes other actors' private personality context",()=>{
 const f=fixture(false,undefined,undefined,courtPlan);
 f.s.options.roles.forEach((role,i)=>role.personality="PRIVATE_ACTOR_"+i);
 openScene(f);
 f.sockets.forEach((socket,i)=>{
  const prompt=socket.sent[0].setup.systemInstruction.parts[0].text;
  assert.ok(prompt.includes("PRIVATE_ACTOR_"+i));
  for(let j=0;j<f.sockets.length;j++)if(j!==i)assert.ok(!prompt.includes("PRIVATE_ACTOR_"+j));
 });
 f.frame(0,"Public accusation");f.complete(0);fire(f,1050);
 const relay=JSON.stringify(f.sockets[1].sent.at(-1));
 assert.ok(relay.includes("Public accusation"));assert.doesNotMatch(relay,/PRIVATE_ACTOR_/);
 f.s.stop();
});

test("final scene audio remains interruptible and a guest reaction does not replay the completed finale",()=>{
 const plan={context:"Finale",steps:[{actor:0,instruction:"Open"},{actor:1,instruction:"Sign off"}]};
 for(const mode of ["text","audio","cancel"]){
  const f=fixture(false,undefined,undefined,plan,2);openScene(f);
  f.frame(0,"Opening");f.complete(0);fire(f,1050);
  f.frame(1,"Final line");f.complete(1);
  assert.ok(f.sockets.every(ws=>!ws.closed));
  if(mode==="text"){
   assert.equal(f.s.submitInterruptionText("One more thing"),true);
   assert.match(lastPrompt(f,1),/One more thing/);
  }else{
   assert.equal(f.s.holdLearner(),true);
   if(mode==="audio"){
    assert.equal(f.s.submitAudio(new Int16Array(6400).fill(1000)),true);
    assert.ok(f.sockets[1].sent.some(m=>m.realtimeInput?.audio));
    f.message(1,{serverContent:{inputTranscription:{text:"One more thing"}}});
   }else f.s.cancelLearner();
  }
  assert.ok(f.events.some(e=>e[0]==="cutPlayback"));
  if(mode!=="cancel"){
   f.frame(1,"Guest acknowledged");f.complete(1);
   assert.ok(f.sockets.every(ws=>!ws.closed));fire(f,1050);
   assert.deepEqual(f.events.filter(e=>e[0]==="learner").map(e=>e[1]),["One more thing"]);
  }else assert.equal(f.events.filter(e=>e[0]==="learner").length,0);
  assert.equal(f.sockets.flatMap(ws=>ws.sent).filter(m=>m.clientContent?.turns[0].parts[0].text.includes("Scene direction: Sign off")).length,1);
  assert.ok(f.sockets.every(ws=>ws.closed));
  assert.equal(f.timers.size,0);
  assert.deepEqual(f.events.at(-1),["finished","Scene complete",true]);
 }
});
test("stopping during the final playback drain closes every socket without a false completion",()=>{
 const f=fixture(false,undefined,undefined,{context:"Finale",steps:[{actor:0,instruction:"Open"},{actor:1,instruction:"End"}]},2);openScene(f);
 f.frame(0,"Open");f.complete(0);fire(f,1050);
 f.frame(1,"Ending");f.complete(1);
 f.s.stop();
 assert.ok(f.sockets.every(ws=>ws.closed));assert.equal(f.timers.size,0);
 assert.deepEqual(f.events.at(-1),["finished","Stopped",false]);
});

test("listening joins at a clean boundary and resumes PCM after a real learner turn",()=>{
 const f=fixture();f.s.options.listening=true;f.s.listening=true;f.setup();
 f.frame(0);assert.equal(f.s.requestLearnerTurn(),true);assert.equal(f.s.requestLearnerTurn(),false);f.complete(0);
 f.frame(1,"Last reply");f.complete(1);assert.equal(f.sockets[0].sent.length,2);
 fire(f,700);assert.equal(f.s.phase,"waiting");assert.equal(f.s.holdLearner(),true);
 assert.equal(f.s.submitAudio(new Int16Array(6400).fill(100)),true);
 assert.ok(f.sockets[1].sent.at(-1).realtimeInput.activityEnd);
 f.message(1,{serverContent:{inputTranscription:{text:"My real answer"}}});
 f.frame(1,"Thanks for joining");f.complete(1);
 assert.ok(f.events.some(e=>e[0]==="learner"&&e[1]==="My real answer"));
 assert.ok(f.sockets[0].sent.at(-1).realtimeInput.activityEnd);
 f.s.stop();
});
test("skipping a listening invitation delivers the held partner PCM exactly once",()=>{
 const f=fixture();f.s.listening=true;f.setup();f.frame(0);f.s.requestLearnerTurn();f.complete(0);f.frame(1);f.complete(1);fire(f,700);f.s.skipLearner();
 assert.deepEqual(f.sockets[0].sent[2],{realtimeInput:{activityStart:{}}});
 assert.deepEqual([...decodePCM(f.sockets[0].sent[3].realtimeInput.audio.data)],[400,800]);
 assert.deepEqual(f.sockets[0].sent[4],{realtimeInput:{activityEnd:{}}});f.s.stop();
});
test("three roleplay scenarios use distinct actor tasks and ask the learner",()=>{
 for(const id of ["restaurant","airport","meeting"]){const f=fixture(true);f.s.scenario=SCENARIOS.find(s=>s.id===id);f.setup();
 assert.ok(f.sockets[0].sent[1].clientContent.turns[0].parts[0].text.includes(f.s.scenario.rounds[0].first));
 f.frame(0);f.complete(0);assert.ok(f.sockets[1].sent.at(-1).clientContent.turns[0].parts[0].text.includes(f.s.scenario.rounds[0].second));
 f.frame(1);f.complete(1);fire(f,700);assert.equal(f.s.phase,"waiting");f.s.stop();}
});

test("dual AI interface has localized setup, roles, topics, call controls and trial copy for every UI locale",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const codes=JSON.parse(read("config/ui-locales.json")).locales.map(item=>item.code);
 const files=["AiTalkLab.tsx","AiTalkLabEntry.tsx","GuestDiscussionStarter.tsx"].map(file=>read("web-spa/src/labs/"+file));
 const keys=files.flatMap(file=>Array.from(file.matchAll(/t\("(?:lesson:)?aiTalk\.([a-zA-Z]+)"/g),match=>match[1]));
 const en=JSON.parse(read("web-spa/src/i18n/locales/en/lesson.json")).aiTalk;
 for(const code of codes){
  const copy=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/lesson.json")).aiTalk;
  for(const key of [...keys,...Object.keys(en).filter(k=>typeof en[k]==="string")])assert.ok(copy[key]?.trim(),code+"/"+key);
  for(const [group,ids] of [["topics",DEBATES.map(d=>d.id)],["scenes",SCENARIOS.map(d=>d.id)],["roles",Object.keys(en.roles)]])for(const id of ids)assert.ok(copy[group][id]?.trim(),code+"/"+group+"/"+id);
  if(code!=="en")assert.notEqual(copy.intro,en.intro,code);
 }
 assert.equal(Object.keys(en.roles).length,32);
 assert.match(read("web-spa/src/App.tsx"),/withNamespace\("lesson",import\("\.\/labs\/AiTalkLab"\)\)/);
});

 test("Direct game routes mount RoleScene game pages with the GameRouteReady boundary",()=>{
 const app=readFileSync(new URL("../web-spa/src/App.tsx",import.meta.url),"utf8");
 for(const [page,route] of [["CrazyCourtPage","/games/crazy-court"],["NonsenseLiveNewsPage","/games/nonsense"]]){
  assert.ok(app.includes(`const ${page}=lazy(()=>import("./games/${page}").then(m=>({default:m.${page}})));`),page);
  assert.ok(app.includes(`<Route path="${route}" element={<AppChrome product="home"><GameRouteReady/><${page}/></AppChrome>}/>`),route);
 }
});
