const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const source=relative=>fs.readFileSync(path.join(root,relative),"utf8");
const CrewLive=require("../crew-live.js");

test("a saved zero AI volume remains muted when a Live session starts",()=>{
  const session=new CrewLive.Session({volume:0,models:["mock"]});
  assert.equal(session.volume,0,"zero is intentional, not missing");
  session.outputGain={gain:{value:1}};
  assert.equal(session.setVolume(50),50);
  assert.equal(session.outputGain.gain.value,0.5);
  assert.equal(session.setVolume(0),0);
  assert.equal(session.outputGain.gain.value,0);
  assert.equal(session.setVolume(250),250);
  assert.equal(session.outputGain.gain.value,2.5);
  assert.equal(session.setVolume(350),300,"prevent unbounded amplification");
  assert.equal(session.outputGain.gain.value,3);
  assert.equal(new CrewLive.Session({volume:200,models:["mock"]}).volume,200);
  assert.equal(new CrewLive.Session({models:["mock"]}).volume,100);
});

test("friend and teacher calls remember playback gain without changing the shared call controls",()=>{
 const controls=source("web-spa/src/live/LiveControls.tsx");
 const friendControls=source("web-spa/src/friends/FriendCallControls.tsx");
 const settings=source("web-spa/src/pages/GeminiConnectionPanel.tsx");
 const hook=source("web-spa/src/live/useLiveSession.ts");
 const teacher=source("web-spa/src/teacher/LivePage.tsx");
 const friend=source("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.doesNotMatch(controls,/live-audio-settings|friend-phone-volume|live-volume-quick|type="range"|setVolume\(/);
 assert.doesNotMatch(friendControls,/type="range"|live\.setVolume/);
 assert.doesNotMatch(settings,/crew-live-volume|crew_live_volume/);
 assert.match(hook,/const DEFAULT_CALL_VOLUME=40;/);
 assert.match(hook,/useState\(\(\)=>config\.rememberPlaybackVolume\?readCallVolume\(\):DEFAULT_CALL_VOLUME\)/);
 // Execute the real setter: the new opt-out must not change normal saved volume behavior.
 const setter=hook.match(/const setVolume=useCallback\(\(value:number,persist=true\)=>\{([\s\S]*?)\n \},\[\]\);/);
 assert.ok(setter,"shared playback setter");
 const makeSetter=Function("configRef","volumeRef","setPlaybackVolume","sessionRef","saveCallVolume","return (value,persist=true)=>{"+setter[1]+"}");
 for(const remember of [true,false]){
  const saved=[],displayed=[],played=[],volumeRef={current:40};
  const set=makeSetter({current:{rememberPlaybackVolume:remember}},volumeRef,value=>displayed.push(value),{current:{setVolume:value=>played.push(value)}},value=>saved.push(value));
  set(65);
  assert.equal(volumeRef.current,65);
  assert.deepEqual(saved,remember?[65]:[]);
  set(0,false);
  assert.equal(volumeRef.current,0);
  assert.deepEqual(saved,remember?[65]:[],"temporary text mute never persists");
  set(65,false);
  assert.equal(volumeRef.current,65);
  assert.deepEqual(saved,remember?[65]:[],"restore is also temporary");
  set(0);
  set(350);
  set(NaN);
  const max=remember?100:300;
  assert.equal(volumeRef.current,max);
  assert.deepEqual(displayed,[65,0,65,0,max]);
  assert.deepEqual(played,displayed);
  assert.deepEqual(saved,remember?[65,0,100]:[],"ordinary calls still persist intentional zero and clamped gain");
 }
 assert.match(hook,/volume:volumeRef\.current/);
 assert.match(friend,/rememberPlaybackVolume:true/);
 assert.match(teacher,/rememberPlaybackVolume:true/);
 assert.doesNotMatch(friend,/showPlaybackVolume|playbackVolumeStorageKey/);
 assert.doesNotMatch(teacher,/showPlaybackVolume|playbackVolumeStorageKey/);
 assert.match(teacher,/const retry=autoStart\.retry\(setGranted\);/);
 assert.match(teacher,/<LiveControls live=\{live\.paidVoice\?\{\.\.\.live,start:retry\}:live\}/);
 assert.match(friend,/<LiveControls live=\{live\}/);
});

test("AI playback boost is peak-limited and does not alter the microphone path",async()=>{
  const routing=[];
  const destination={name:"speaker"};
  const limiter={
    threshold:{value:0},knee:{value:0},ratio:{value:0},
    attack:{value:0},release:{value:0},
    connect:target=>routing.push(["limiter",target]),disconnect(){}
  };
  const gain={gain:{value:1},connect:target=>routing.push(["gain",target]),disconnect(){}};
  const track={stopped:false,stop(){this.stopped=true;}};
  const events=[];
  const context={
    destination,
    createGain:()=>gain,
    createDynamicsCompressor:()=>limiter,
    async resume(){},
    async close(){}
  };
  const session=new CrewLive.Session({
    volume:225,models:["mock"],
    deps:{
      getUserMedia:async()=>{
        events.push("microphone");
        return{getTracks:()=>[track]};
      },
      createAudioContext:()=>{
        events.push("playback");
        return context;
      }
    }
  });
  // Internal _openMedia is exercised as part of an active Live start.
  session.running=true;
  await session._openMedia();
  assert.deepEqual(events,["microphone","playback"]);
  assert.equal(gain.gain.value,2.25);
  assert.equal(limiter.threshold.value,-3);
  assert.equal(limiter.ratio.value,20);
  assert.equal(session.outputLimiter,limiter);
  assert.deepEqual(routing,[["limiter",destination],["gain",limiter]]);
  assert.equal(track.stopped,false);
  assert.equal(session.setVolume(300),300);
  assert.equal(gain.gain.value,3);
  await session._cleanupMedia();
  assert.equal(track.stopped,true);
  assert.equal(session.outputLimiter,null);
});

// Regression: every shared Web Live surface must honor the same 0–300% setting.
test("settings and voice auditions use fixed gain while Story and legacy retain their range",()=>{
 const settings=source("web-spa/src/pages/GeminiConnectionPanel.tsx");
 const story=source("web-spa/src/story/player/StoryPlayerView.tsx");
 const legacy=source("crew-live-ui.js");
 const audition=source("web-spa/src/teacher/teacherVoicePreview.ts");
 assert.doesNotMatch(settings,/crew-live-volume|crew_live_volume|type="range"/);
 assert.match(settings,/volume:100/);
 assert.match(story,/type="range" min="0" max="300" step="5" value=\{live.volume\}/);
 assert.match(legacy,/volume.max="300"/);
 assert.match(legacy,/Math\.min\(300,Number\(volume.value\)/);
 assert.doesNotMatch(audition,/crew_live_volume/);
 assert.match(audition,/gain.gain.value=1/);
 assert.match(audition,/node.connect\(playbackGain\|\|ctx.destination\)/);
 assert.match(audition,/limiter.threshold.value=-3/);
});

// Regression: the deployed React bundle and dynamically loaded voice core must share a cache key.
test("Live core is loaded with the current app build ID",()=>{
 const runtime=source("web-spa/src/lib/runtime.ts");
 assert.match(runtime,/crew-live\.js\?v=/);
 assert.match(runtime,/currentBuild\.buildId/);
});

test("an avatar can meter an ongoing call and detach without interrupting playback",t=>{
 const edges=new Set(),destination={},levels=[];
 const gain={gain:{value:1},connect:target=>edges.add(target),disconnect:target=>edges.delete(target)};
 const ctx={
  destination,createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),
  createAnalyser:()=>({connect(){},disconnect(){},getByteTimeDomainData:samples=>samples.fill(136)})
 };
 let tick;
 t.mock.method(global,"setInterval",fn=>{tick=fn;return 1});
 t.mock.method(global,"clearInterval",()=>{tick=null});
 const session=new CrewLive.Session();
 session.running=true;
 session.outputContext=ctx;
 session.outputGain=gain;
 gain.connect(destination);
 assert.equal(session.outputMeter,null);
 const detach=session.observeOutputLevel(level=>levels.push(level));
 assert.equal(edges.size,2);
 tick();
 assert.ok(levels[0]>0&&levels[0]<1);
 assert.equal(session.observeOutputLevel(()=>{}),undefined);
 detach();
 assert.equal(tick,null);
 assert.deepEqual([...edges],[destination]);
 const detachAgain=session.observeOutputLevel(()=>{});
 detach();
 assert.ok(session.outputMeter);
 detachAgain();
 assert.equal(session.outputMeter,null);
});

test("shared output envelope never samples retired mouth-shape frequencies and resets to zero in silence",t=>{
 let tick,silent=false,reads=0;
 t.mock.method(global,"setInterval",fn=>{tick=fn;return 1});
 t.mock.method(global,"clearInterval",()=>{tick=null});
 const node=()=>({gain:{value:1},connect(){},disconnect(){}});
 const session=new CrewLive.Session();
 session.running=true;
 session.outputGain=node();
 session.outputContext={
  sampleRate:48000,destination:{},createGain:node,
  createAnalyser:()=>({...node(),frequencyBinCount:256,
   getByteTimeDomainData:samples=>samples.fill(silent?128:136),
   getFloatFrequencyData:()=>{reads++}
  })
 };
 const watched=[];
 session._startOutputMeter((...args)=>watched.push(args),session.outputContext.destination);
 tick();
 assert.equal(reads,0);
 assert.equal(watched[0].length,1);
 session._stopOutputMeter();
 const detach=session.observeOutputLevel((...args)=>watched.push(args));
 tick();
 silent=true;
 tick();
 assert.equal(reads,0);
 assert.deepEqual(watched.slice(1),[[watched[0][0]],[0]]);
 detach();
 assert.equal(tick,null);
});

test("remaining call photo previews stay static and admin-only; teacher camera remains",()=>{
 const preview=source("web-spa/src/live/CallPhotoPreview.tsx");
 assert.match(preview,/fetchAdminDisplayAccess\(\)/);
 assert.match(preview,/if\(!allowed\)return null/);
 assert.match(preview,/eligible&&opened===identity/);
 assert.match(preview,/src=\{photo\}/);
 assert.doesNotMatch(preview,/observeOutputLevel|CallPhotoAvatar|photoCalibration|<canvas|<video|setMode\(/);
 assert.match(preview,/photo&&!failed\?<img/);
 assert.match(preview,/onError=\{\(\)=>setFailed\(true\)\}/);
 assert.match(preview,/name\.slice\(0,1\)/);
 assert.match(preview,/const \{id,name,avatar:photo\}=profile/);
 assert.match(preview,/const character=\{role,id,name,photo\}/);
 for(const [file,wiring] of [
  ["friends/FriendLiveConversation.tsx",'usePhotoPreview(voiceConnected&&!shortsPost&&!canvasEnabled,locale.language.startsWith("zh"),setShowCallOptions,"friend",friend)'],
  ["souls/CustomFriendCallView.tsx",'usePhotoPreview(connected,!en,setMenu,"custom",{id:soul.id,name:soul.name,avatar:soul.photos[0]?.image||""})']
 ]){
  const call=source("web-spa/src/"+file);
  assert.ok(call.includes(wiring),file+" keeps the original character and eligibility");
  assert.ok(call.includes("photo.button")&&call.includes("photo.portrait"));
 }
 const teacher=source("web-spa/src/teacher/LivePage.tsx");
 assert.doesNotMatch(teacher,/usePhotoPreview|photo\.button|photo\.portrait/);
 assert.match(teacher,/inputDock\(/);
 for(const file of ["EmmaAvatar.tsx","EmmaCallPreview.tsx","emmaMesh.ts","emmaMotion.ts","emmaIdle.mp4","emma.webp","CallPhotoAvatar.tsx","callPhotoCalibration.ts","photoMesh.ts","emmaLips.webp"]){
  assert.equal(fs.existsSync(path.join(root,"web-spa/src/live",file)),false,file);
 }
 assert.match(source("web-spa/src/live/callPhotoPreview.css"),/width:min\(100%,28dvh,300px\)/);
});

test("local text playback suppression preserves server turn boundaries and captions",async()=>{
 const sent=[],spoken=[],captions=[],completed=[],worklet=[];
 const session=new CrewLive.Session({manualSpeaking:true,onSpeaking:value=>spoken.push(value),onOutputTranscript:value=>captions.push(value),onTranscriptTurn:turn=>completed.push(turn)});
 const socket={send:data=>sent.push(JSON.parse(data))};
 const attempt={id:1,socket,manualReplyOpen:true,readingPending:false};
 Object.assign(session,{ready:true,running:true,ws:socket,activeAttempt:attempt,attemptSeq:1,model:"mock",modelSpeaking:true,nextPlayTime:10,outputWorkletPending:true,outputWorkletQueuedMs:9000});
 let stopped=0,decoded=0;
 session.sources=[{stop:()=>stopped++}];
 session.outputContext={currentTime:1,createBuffer:()=>{decoded++;throw Error("silent PCM was decoded")}};
 session.outputWorkletNode={port:{postMessage:message=>worklet.push(message.type)}};
 const epoch=session.playbackEpoch;
 session.setPlaybackSuppressed(true);
 assert.equal(stopped,1);assert.deepEqual(worklet,["clear-output"]);
 assert.equal(session.hasPendingPlayback(),false);
 assert.equal(session.modelSpeaking,true,"local queue clear does not end the server reply");
 assert.equal(session.playbackEpoch,epoch,"pending server completion callback remains valid");
 session.setPlaybackSuppressed(true);assert.equal(stopped,1,"idempotent");
 assert.equal(session.sendText("too early",true),false);
 session.modelSpeaking=false;
 assert.equal(session.sendText("opening still pending",true),false,"even before PCM, an open server reply blocks text");
 const pcm={inlineData:{mimeType:"audio/pcm;rate=24000",data:"AAAA"}};
 session._handleServer({outputTranscription:{text:"Hi"},modelTurn:{parts:[pcm]}},attempt);
 assert.equal(decoded,0);assert.equal(session.hasPendingPlayback(),false);
 assert.equal(captions.at(-1),"Hi");assert.equal(session.currentTurnHadAudio,true);
 session._handleServer({generationComplete:true},attempt);
 assert.equal(session.sendText("still early",true),false,"generationComplete is not turnComplete");
 session._handleServer({outputTranscription:{text:" there"},turnComplete:true},attempt);
 await Promise.resolve();
 assert.equal(completed.length,1);assert.equal(completed[0].output,"Hi there");
 assert.equal(session.modelSpeaking,false);assert.equal(spoken.at(-1),false);
 assert.equal(session.sendText("next",true),true);assert.equal(sent.length,1);
 assert.equal(session.sendText("duplicate",true),false);
 session.setPlaybackSuppressed(false);
 assert.equal(session.playbackSuppressed,false);assert.equal(session.ws,socket);
 // Switching back schedules newly arriving audio, without replaying discarded PCM.
 session.outputWorkletReady=true;
 session._handleServer({modelTurn:{parts:[pcm]}},attempt);
 assert.equal(session.hasPendingPlayback(),true);
 assert.equal(worklet.at(-1),"output");
 assert.ok(session.outputWorkletQueuedMs>0);
 const normal=new CrewLive.Session({volume:0});
 assert.equal(normal.playbackSuppressed,false,"zero-volume ordinary voice calls retain their original behavior");
 assert.equal(new CrewLive.Session({playbackSuppressed:true}).playbackSuppressed,true);
});

test("switching to text during an already completed voice reply releases its existing drain callback",async()=>{
 const timers=[],spoken=[];
 const session=new CrewLive.Session({manualSpeaking:true,onSpeaking:value=>spoken.push(value),deps:{setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{}}});
 const socket={send:()=>{}},attempt={id:1,socket,manualReplyOpen:true,readingPending:true};
 Object.assign(session,{ready:true,running:true,ws:socket,activeAttempt:attempt,attemptSeq:1,model:"mock",modelSpeaking:true,currentTurnHadValidOutput:true,currentTurnHadAudio:true,outputTurn:"complete",inputTurn:"question",nextPlayTime:10,outputContext:{currentTime:1}});
 session._handleServer({turnComplete:true},attempt);
 assert.equal(session.modelSpeaking,true);assert.equal(attempt.readingPending,true);
 assert.equal(timers.length,1);
 session.setPlaybackSuppressed(true);
 assert.equal(session.hasPendingPlayback(),false);
 timers.shift()();
 await Promise.resolve();
 assert.equal(session.modelSpeaking,false);assert.equal(attempt.readingPending,false);
 assert.equal(spoken.at(-1),false);
 assert.equal(session.sendText("next",true),true);
});
