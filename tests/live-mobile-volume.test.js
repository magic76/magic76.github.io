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
 assert.match(hook,/if\(remember\)saveCallVolume\(next\)/);
 assert.match(hook,/volume:volumeRef\.current/);
 assert.match(friend,/rememberPlaybackVolume:true/);
 assert.match(teacher,/rememberPlaybackVolume:true/);
 assert.doesNotMatch(friend,/showPlaybackVolume|playbackVolumeStorageKey/);
 assert.doesNotMatch(teacher,/showPlaybackVolume|playbackVolumeStorageKey/);
 assert.match(teacher,/<LiveControls live=\{live\.paidVoice\?\{\.\.\.live,start:async\(\)=>setGranted\(false\)\}:live\}/);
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

test("only a live portrait samples speech resonances and silence resets to neutral",t=>{
 let tick,bin=8,silent=false,reads=0;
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
   getFloatFrequencyData:bands=>{reads++;bands.fill(-Infinity);bands[bin]=-32}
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
 bin=26;
 tick();
 silent=true;
 tick();
 assert.equal(reads,2);
 assert.deepEqual(watched.slice(1),[[watched[0][0],0],[watched[0][0],1],[0,0.5]]);
 detach();
 assert.equal(tick,null);
});

test("call photo mode keeps calibrated mouths isolated and retires video and art",()=>{
 const calibration=source("web-spa/src/live/callPhotoCalibration.ts");
 const preview=source("web-spa/src/live/CallPhotoPreview.tsx");
 const avatar=source("web-spa/src/live/CallPhotoAvatar.tsx");
 const mesh=source("web-spa/src/live/photoMesh.ts");
 assert.match(calibration,/role === 'teacher' && id === 'emma' && photo === emmaPhoto/);
 assert.match(calibration,/return undefined/);
 assert.match(preview,/fetchAdminDisplayAccess\(\)/);
 assert.match(preview,/if\(!allowed\)return null/);
 assert.match(preview,/eligible&&opened===identity/);
 assert.match(preview,/calibration&&!failed&&<OptionalWidgetBoundary>/);
 assert.match(preview,/src=\{photo\}/);
 assert.match(avatar,/visibility:active\?'visible':'hidden'/);
 assert.doesNotMatch(avatar+mesh,/HTMLVideoElement|emmaIdle|emmaMotion|Show stylized|setMode\(/);
 assert.match(preview,/const \{id,name,avatar:photo\}=profile/);
 assert.match(preview,/const character=\{role,id,name,photo\}/);
 for(const [file,wiring] of [
  ["teacher/LivePage.tsx",'usePhotoPreview(live,voiceConnected&&!endingCourse&&sp.available&&!material,zh,setCallOptions,"teacher",profile)'],
  ["friends/FriendLiveConversation.tsx",'usePhotoPreview(live,voiceConnected&&!shortsPost&&!canvasEnabled,locale.language.startsWith("zh"),setShowCallOptions,"friend",friend)'],
  ["souls/CustomFriendCallView.tsx",'usePhotoPreview(live,connected,!en,setMenu,"custom",{id:soul.id,name:soul.name,avatar:soul.photos[0]?.image||""})']
 ]){
  const call=source("web-spa/src/"+file);
  assert.ok(call.includes(wiring),file+" keeps the original character and eligibility");
  assert.ok(call.includes("photo.button")&&call.includes("photo.portrait"));
 }
 for(const file of ["EmmaAvatar.tsx","EmmaCallPreview.tsx","emmaMesh.ts","emmaMotion.ts","emmaIdle.mp4","emma.webp"]){
  assert.equal(fs.existsSync(path.join(root,"web-spa/src/live",file)),false,file);
 }
 assert.match(source("web-spa/src/live/callPhotoPreview.css"),/width:min\(100%,28dvh,300px\)/);
});
