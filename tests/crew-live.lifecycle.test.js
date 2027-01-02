
const test=require("node:test");
const assert=require("node:assert/strict");

if(typeof globalThis.btoa!=="function"){
  globalThis.btoa=(value)=>Buffer.from(value,"binary").toString("base64");
  globalThis.atob=(value)=>Buffer.from(value,"base64").toString("binary");
}

const CrewLive=require("../crew-live.js");

function wait(ms=0){return new Promise(resolve=>setTimeout(resolve,ms));}

class MockWebSocket{
  static instances=[];
  static OPEN=1;
  constructor(url){
    this.url=url;
    this.readyState=0;
    this.sent=[];
    this.onopen=null;
    this.onmessage=null;
    this.onerror=null;
    this.onclose=null;
    MockWebSocket.instances.push(this);
  }
  send(value){this.sent.push(JSON.parse(value));return true;}
  close(code=1000,reason=""){this.clientClose={code,reason};this.readyState=3;}
  open(){this.readyState=1;if(this.onopen)this.onopen();}
  message(value){if(this.onmessage)this.onmessage({data:JSON.stringify(value)});}
  binaryMessage(value){
    if(!this.onmessage)return;
    const bytes=Buffer.from(JSON.stringify(value),"utf8");
    const arrayBuffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
    this.onmessage({data:arrayBuffer});
  }
  error(){if(this.onerror)this.onerror({});}
  serverClose(code=1000,reason="",wasClean=true){
    this.readyState=3;
    if(this.onclose)this.onclose({code,reason,wasClean});
  }
}

class FakeAudioContext{
  constructor(){
    this.started=Date.now();
    this.sampleRate=48000;
    this.destination={};
  }
  get currentTime(){return (Date.now()-this.started)/1000;}
  async resume(){}
  async close(){}
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createMediaStreamSource(){return {connect(){},disconnect(){}};}
  createScriptProcessor(){
    const processor={onaudioprocess:null,connect(){},disconnect(){}};
    this.processor=processor;
    return processor;
  }
  createBuffer(channels,samples,rate){
    return {duration:samples/rate,copyToChannel(){}};
  }
  createBufferSource(){
    const source={
      buffer:null,
      onended:null,
      connect(){},
      stop(){if(source.onended)source.onended();},
      start(){setTimeout(()=>{if(source.onended)source.onended();},40);}
    };
    return source;
  }
}

function makeDeps(logs){
  const track={enabled:true,stopped:false,stop(){this.stopped=true;}};
  const stream={getTracks(){return [track];},getAudioTracks(){return [track];}};
  return {
    track,
    deps:{
      WebSocket:MockWebSocket,
      getKey:()=>"test-key",
      getUserMedia:async()=>stream,
      createAudioContext:()=>new FakeAudioContext(),
      logger:{info:(label,data)=>logs.push({label,data})}
    }
  };
}

function resetSockets(){MockWebSocket.instances.length=0;}

async function waitForSocket(index){
  for(let i=0;i<40;i++){
    if(MockWebSocket.instances[index])return MockWebSocket.instances[index];
    await wait(2);
  }
  throw new Error("socket "+index+" was not created");
}

for(const [reason,handshake] of [["user-stop","connecting"],["page-leave","open"],["guest-limit","connecting"]]){
  test(reason+" during "+handshake+" setup closes the socket and settles start",async()=>{
    resetSockets();
    const states=[],errors=[];
    const {deps,track}=makeDeps([]);
    const session=new CrewLive.Session({
      models:["m1","m2"],maxLiveAttempts:2,deps,
      guestAccessToken:reason==="guest-limit"?"test-grant":undefined,
      onState:state=>states.push(state),onError:error=>errors.push(error)
    });
    let settled=false;
    const starting=session.start().then(()=>{settled=true});
    const socket=await waitForSocket(0);
    if(handshake==="open")socket.open();
    await session.stop({reason});
    await wait();
    assert.deepEqual(socket.clientClose,{code:1000,reason});
    assert.ok(settled,"cancelled setup settles even without a WebSocket close event");
    await starting;
    assert.ok(track.stopped);
    assert.equal(socket.sent.some(frame=>frame.realtimeInput),false);
    const sentBeforeLateEvents=socket.sent.length;
    socket.onopen();socket.message({setupComplete:{}});socket.error();socket.serverClose(1006);
    await wait();
    assert.equal(socket.sent.length,sentBeforeLateEvents);
    assert.deepEqual(states,["requesting-mic","connecting","stopped"]);
    assert.deepEqual(errors,[]);
    assert.equal(MockWebSocket.instances.length,1);
  });
}

test("leaving during a GoAway resume closes the handshake without recovering again",async()=>{
  resetSockets();
  const resumed=[],errors=[];
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1","m2"],maxLiveAttempts:2,maxResumeAttempts:2,
    deps,onResumed:info=>resumed.push(info),onError:error=>errors.push(error)});
  const starting=session.start();
  const first=await waitForSocket(0);
  first.open();first.message({setupComplete:{}});await starting;
  first.message({sessionResumptionUpdate:{resumable:true,newHandle:"test-resume"}});
  first.message({goAway:{timeLeft:"5s"}});
  const next=await waitForSocket(1);
  await session.stop({reason:"page-leave"});
  assert.deepEqual(next.clientClose,{code:1000,reason:"page-leave"});
  next.onopen();next.message({setupComplete:{}});next.serverClose(1006);
  await wait();
  assert.equal(MockWebSocket.instances.length,2);
  assert.equal(session.ready,false);
  assert.equal(next.sent.length,0);
  assert.deepEqual(resumed,[]);
  assert.deepEqual(errors,[]);
});

test("old socket late close cannot overwrite active fallback socket",async()=>{
  resetSockets();
  const logs=[],errors=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1","m2"],maxLiveAttempts:2,connectTimeoutMs:100,
    deps,onError:e=>errors.push(e.message)
  });

  const starting=session.start();
  const first=await waitForSocket(0);
  first.open();
  first.error();

  const second=await waitForSocket(1);
  second.open();
  second.message({setupComplete:{}});
  await starting;

  assert.equal(session.model,"m2");
  assert.equal(session.ready,true);

  first.serverClose(1000,"late close",true);
  await wait(5);

  assert.equal(session.model,"m2");
  assert.equal(session.ready,true);
  assert.equal(session.ws,second);
  assert.deepEqual(errors,[]);

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("setup error rejects immediately and redacts secrets",async()=>{
  resetSockets();
  const logs=[];
  const {deps,track}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({
    error:{
      code:400,
      status:"INVALID_ARGUMENT",
      message:"bad key AIza1234567890abcdefghijklmnop at wss://example.test/live?key=super-secret"
    }
  });

  await assert.rejects(starting,error=>{
    assert.match(error.message,/INVALID_ARGUMENT/);
    assert.doesNotMatch(error.message,/AIza123/);
    assert.doesNotMatch(error.message,/super-secret/);
    return true;
  });

  assert.equal(session.running,false);
  assert.equal(session.ready,false);
  assert.equal(track.stopped,true);
});

test("setup complete then no reply plus 1000 is not success",async()=>{
  resetSockets();
  const logs=[],errors=[],turns=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    onError:e=>errors.push(e.message),
    onTurnComplete:turn=>turns.push(turn)
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  socket.serverClose(1000,"server ended",true);
  await wait(20);

  assert.equal(turns.length,0);
  assert.equal(errors.length,1);
  assert.match(errors[0],/ended before a valid reply/);
  assert.equal(session.running,false);
  assert.equal(session.ready,false);

  const closeLog=logs.find(x=>x.data&&x.data.classification==="server-early");
  assert.ok(closeLog);
  assert.equal(closeLog.data.code,1000);
});

test("normal voice test succeeds only after valid output and playback drain",async()=>{
  resetSockets();
  const logs=[];
  const {deps,track}=makeDeps(logs);
  let successResolve;
  const success=new Promise(resolve=>{successResolve=resolve;});
  let observedOutput="";
  let session;

  session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,replyTimeoutMs:250,deps,
    openingPrompt:"say test",
    onTurnComplete:async turn=>{
      if(!turn.hasValidOutput)return;
      observedOutput=turn.output;
      await session.waitForPlaybackDrain(1000);
      await session.stop({
        reason:"test-complete",
        silentStatus:true,
        emitTerminal:false,
        emitState:false
      });
      successResolve();
    }
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const pcm=Buffer.alloc(4800).toString("base64");
  socket.message({
    serverContent:{
      outputTranscription:{text:"Live 連線成功"},
      modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},
      turnComplete:true
    }
  });

  await success;

  assert.equal(observedOutput,"Live 連線成功");
  assert.equal(session.running,false);
  assert.equal(track.stopped,true);
});

test("turnComplete does not imply local playback is already drained",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  let pendingAtTurn=false;
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    onTurnComplete:()=>{pendingAtTurn=session.hasPendingPlayback();}
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const pcm=Buffer.alloc(9600).toString("base64");
  socket.message({
    serverContent:{
      modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},
      turnComplete:true
    }
  });

  assert.equal(pendingAtTurn,true);
  await session.waitForPlaybackDrain(1000);
  assert.equal(session.hasPendingPlayback(),false);

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("fallback second socket keeps its own setup timeout",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1","m2"],maxLiveAttempts:2,connectTimeoutMs:100,deps
  });

  const starting=session.start();
  const first=await waitForSocket(0);
  first.open();
  first.serverClose(1006,"first failed",false);

  const second=await waitForSocket(1);
  second.open();

  await assert.rejects(starting,error=>{
    assert.match(error.message,/m2 setup timeout/);
    return true;
  });

  assert.equal(MockWebSocket.instances.length,2);
  assert.equal(session.running,false);
  assert.equal(session.ready,false);
});


test("explicit Gemini 4 Live voice uses v1beta and preserves AUDIO setup",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["gemini-4-live"],maxLiveAttempts:1,connectTimeoutMs:100,deps});
  const starting=session.start();
  const socket=await waitForSocket(0);
  assert.match(socket.url,/v1beta\.GenerativeService\.BidiGenerateContent\?key=/);
  socket.open();
  const setup=socket.sent[0].setup;
  assert.equal(setup.model,"models/gemini-4-live");
  assert.deepEqual(setup.generationConfig.responseModalities,["AUDIO"]);
  assert.equal("thinkingConfig" in setup.generationConfig,false);
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(session.model,"gemini-4-live");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("auxiliary Live 4 uses MINIMAL thinking and silent structured acknowledgements without changing voice calls",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const received=[];
  const tools=[{functionDeclarations:[{name:"deliver_translation",behavior:"NON_BLOCKING",parameters:{type:"OBJECT",properties:{translation:{type:"STRING"}}}}]}];
  const session=new CrewLive.Session({models:["gemini-4-live"],textOnly:true,auxiliaryToolMode:true,tools,maxLiveAttempts:1,connectTimeoutMs:100,deps,onToolCall:call=>{received.push(call.args);return {ok:true}}});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  const setup=socket.sent[0].setup;
  assert.deepEqual(setup.generationConfig.responseModalities,["AUDIO"]);
  assert.deepEqual(setup.generationConfig.thinkingConfig,{thinkingLevel:"MINIMAL"});
  assert.deepEqual(setup.tools,tools);
  assert.equal("inputAudioTranscription" in setup,false);
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(session.sendText("Translate"),true);
  socket.message({toolCall:{functionCalls:[{id:"aux-result",name:"deliver_translation",args:{translation:"你好"}}]}});
  assert.deepEqual(received,[{translation:"你好"}]);
  assert.deepEqual(socket.sent.at(-1),{toolResponse:{functionResponses:[{id:"aux-result",name:"deliver_translation",response:{ok:true},scheduling:"SILENT"}]}});
  socket.message({serverContent:{turnComplete:true}});
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("Live 4 display acknowledgements are silent only for ordinary spoken teacher replies",async()=>{
  for(const [model,options,silent] of [
    ["gemini-4-live",{},true],
    ["gemini-4-live",{manualReading:true},false],
    ["gemini-4-live",{openingRequiresQuote:true},false],
    ["gemini-3.8-live",{},false]
  ]){
    resetSockets();
    const {deps}=makeDeps([]);
    const turns=[];
    const tools=[{functionDeclarations:[{name:"render_reply"},{name:"focus_teaching_board"}]}];
    const session=new CrewLive.Session({models:[model],maxLiveAttempts:1,connectTimeoutMs:100,deps,tools,...options,
      onToolCall:call=>call.name==="render_reply"?{ok:true,displayed:true}:{ok:true,index:0},
      onTranscriptTurn:turn=>turns.push(turn)});
    try{
      const starting=session.start();
      const socket=await waitForSocket(0);
      socket.open();
      socket.message({setupComplete:{}});
      await starting;
      socket.message({toolCall:{functionCalls:[
        {id:"display",name:"render_reply",args:{blocks:[{kind:"paragraph",parts:["One answer."]}]}},
        {id:"focus",name:"focus_teaching_board",args:{index:0}}
      ]}});
      assert.deepEqual(socket.sent.at(-1),{toolResponse:{functionResponses:[
        {id:"display",name:"render_reply",response:{ok:true,displayed:true},...(silent?{scheduling:"SILENT"}:{})},
        {id:"focus",name:"focus_teaching_board",response:{ok:true,index:0}}
      ]}});
      assert.equal(turns.length,0,"tool acknowledgement does not create a transcript turn");
      if(silent){
        socket.message({serverContent:{inputTranscription:{text:"I need work."},outputTranscription:{text:"What are you working on?"},turnComplete:true}});
        assert.equal(turns.length,1);
        assert.equal(turns[0].input,"I need work.");
        assert.equal(turns[0].output,"What are you working on?");
      }
    }finally{
      await session.stop({silentStatus:true,emitTerminal:false});
    }
  }
});

test("default handshake uses Gemini 4 Live v1beta and preserves configuration",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);

  assert.match(socket.url,/google\.ai\.generativelanguage\.v1beta\.GenerativeService\.BidiGenerateContent/);

  socket.open();

  const setup=socket.sent[0].setup;
  assert.equal(setup.model,"models/gemini-4-live");
  assert.deepEqual(setup.generationConfig.responseModalities,["AUDIO"]);
  assert.deepEqual(setup.contextWindowCompression,{slidingWindow:{}});
  assert.deepEqual(setup.sessionResumption,{});
  assert.deepEqual(setup.inputAudioTranscription,{});
  assert.deepEqual(setup.outputAudioTranscription,{});
  assert.equal("realtimeInputConfig" in setup,false);

  socket.message({setupComplete:{}});
  await starting;

  assert.equal(session.model,"gemini-4-live");
  assert.equal(session.ready,true);

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("opted-in Gemini 4 audio sends its explicit compact window without changing setup lifecycle",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({compactContext:true,maxLiveAttempts:1,connectTimeoutMs:100,deps});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  assert.deepEqual(socket.sent[0].setup.contextWindowCompression,
    {triggerTokens:"9500",slidingWindow:{targetTokens:"5500"}});
  assert.deepEqual(socket.sent[0].setup.sessionResumption,{});
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(session.ready,true);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("binary setupComplete frame is decoded instead of timing out",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["gemini-3.1-flash-live-preview"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.binaryMessage({setupComplete:{}});

  await starting;

  assert.equal(session.ready,true);
  assert.equal(session.model,"gemini-3.1-flash-live-preview");

  await session.stop({silentStatus:true,emitTerminal:false});
});


test("GoAway resumes same Live model with session handle",async()=>{
  resetSockets();
  const logs=[],resumed=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["gemini-3.1-flash-live-preview","gemini-3.8-live"],
    maxLiveAttempts:2,
    maxResumeAttempts:2,
    connectTimeoutMs:100,
    deps,
    onResumed:info=>resumed.push(info)
  });

  const starting=session.start();
  const first=await waitForSocket(0);
  first.open();
  first.message({setupComplete:{}});
  await starting;

  first.message({
    sessionResumptionUpdate:{
      resumable:true,
      newHandle:"resume-123"
    }
  });
  first.message({goAway:{timeLeft:"5s"}});

  const second=await waitForSocket(1);
  second.open();

  const setup=second.sent[0].setup;
  assert.equal(setup.model,"models/gemini-3.1-flash-live-preview");
  assert.deepEqual(setup.sessionResumption,{handle:"resume-123"});

  second.message({setupComplete:{}});
  await wait(5);

  assert.equal(session.ready,true);
  assert.equal(session.model,"gemini-3.1-flash-live-preview");
  assert.equal(session.resumeAttempts,1);
  assert.equal(resumed.length,1);

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("mic mute volume interrupt and transcript controls stay inside active Live session",async()=>{
  resetSockets();
  const logs=[];
  const {deps,track}=makeDeps(logs);
  const turns=[];
  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps,
    onTranscriptTurn:turn=>turns.push(turn)
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  assert.equal(session.setVolume(35),35);
  assert.equal(session.outputGain.gain.value,0.35);

  const sentBeforeMute=socket.sent.length;
  assert.equal(session.setMicMuted(true),true);
  assert.equal(track.enabled,true,"muting must keep the capture track active");
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.1)}});
  assert.equal(socket.sent.length,sentBeforeMute,"muted PCM frames are discarded in software");
  assert.equal(session.toggleMic(),false);
  assert.equal(track.enabled,true);
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.1)}});
  assert.equal(socket.sent.length,sentBeforeMute+1,"unmuting resumes PCM without reopening capture");

  const pcm=Buffer.alloc(2400).toString("base64");
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}}});
  assert.equal(session.interrupt(),true);
  const interruptMessage=socket.sent.find(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text?.includes("[INTERRUPT CONTROL]"));
  assert.ok(interruptMessage);
  assert.equal(interruptMessage.clientContent.turnComplete,true);
  socket.message({serverContent:{interrupted:true}});
  socket.message({serverContent:{turnComplete:true}});
  socket.message({serverContent:{inputTranscription:{text:"你好"}}});
  socket.message({serverContent:{
    outputTranscription:{text:"你好，很高興見到你"},
    turnComplete:false
  }});
  socket.message({serverContent:{turnComplete:true}});

  assert.equal(turns.length,1);
  assert.equal(session.getTranscript().length,1);
  assert.equal(session.getTranscript()[0].input,"你好");
  assert.equal(session.getTranscript()[0].output,"你好，很高興見到你");
  assert.ok(session.getDurationMs()>=0);

  await session.stop({silentStatus:true,emitTerminal:false});
});


test("still image and prompt are sent together as the newest Gemini Live realtime input",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const vision=[];
  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps,
    onVisionSent:info=>vision.push(info)
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const ok=session.sendImage(
    {data:"YWJj",mimeType:"image/jpeg"},
    {prompt:"請看這張圖並問我一個問題。"}
  );

  assert.equal(ok,true);

  const message=socket.sent.find(item=>item.realtimeInput&&item.realtimeInput.video&&item.realtimeInput.text);
  assert.ok(message);
  assert.equal(message.realtimeInput.video.data,"YWJj");
  assert.equal(message.realtimeInput.video.mimeType,"image/jpeg");
  assert.match(message.realtimeInput.text,/\[NEW PHOTO 1\]/);
  assert.match(message.realtimeInput.text,/Ignore all earlier photos/);
  assert.match(message.realtimeInput.text,/請看這張圖並問我一個問題。/);
  assert.equal(socket.sent.some(item=>item.clientContent&&JSON.stringify(item.clientContent).includes("請看這張圖並問我一個問題。")),false);
  assert.equal(vision.length,1);
  assert.equal(vision[0].seq,1);
  assert.equal(vision[0].mimeType,"image/jpeg");

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("data URL image input is normalized before Live send",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  assert.equal(session.sendImage("data:image/png;base64,eHl6"),true);
  const videoMessage=socket.sent.find(item=>item.realtimeInput&&item.realtimeInput.video);
  assert.equal(videoMessage.realtimeInput.video.data,"eHl6");
  assert.equal(videoMessage.realtimeInput.video.mimeType,"image/png");

  assert.equal(session.sendImage({data:"abc",mimeType:"application/pdf"}),false);

  await session.stop({silentStatus:true,emitTerminal:false});
});


test("Android-safe startup opens mic before warm output worklet and queues first audio there",async()=>{
  resetSockets();
  const order=[];
  const track={stopped:false,stop(){this.stopped=true;}};
  const stream={getTracks(){return [track];}};
  let context=null,node=null;

  class WarmAudioContext extends FakeAudioContext{
    constructor(){
      super();
      this.bufferSourceCalls=0;
      this.audioWorklet={
        addModule:async url=>{order.push("worklet:"+url);}
      };
    }
    createBufferSource(){
      this.bufferSourceCalls++;
      return super.createBufferSource();
    }
  }

  class FakeWorkletNode{
    constructor(){
      this.connected=false;
      this.messages=[];
      const self=this;
      this.port={
        onmessage:null,
        postMessage(message){
          self.messages.push(message);
          if(message.type==="output"){
            if(self.port.onmessage)self.port.onmessage({data:{type:"queue-state",samples:4800}});
            if(self.port.onmessage)self.port.onmessage({data:{type:"output-started"}});
          }
          if(message.type==="turn-complete"){
            setTimeout(()=>{
              if(self.port.onmessage)self.port.onmessage({data:{type:"output-drained"}});
            },15);
          }
          if(message.type==="clear-output"){
            if(self.port.onmessage)self.port.onmessage({data:{type:"output-drained"}});
          }
        }
      };
    }
    connect(){this.connected=true;}
    disconnect(){this.connected=false;}
  }

  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps:{
      WebSocket:MockWebSocket,
      getKey:()=>"test-key",
      getUserMedia:async()=>{order.push("mic");return stream;},
      createAudioContext:()=>{order.push("audio-context");context=new WarmAudioContext();return context;},
      createAudioWorkletNode:(_ctx,name)=>{const result=new FakeWorkletNode();if(name==="crew-live-output")node=result;return result;},
      logger:{info(){}}
    }
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  assert.equal(order[0],"mic");
  assert.equal(order[1],"audio-context");
  assert.match(order[2],/^worklet:/);
  assert.equal(session.outputWorkletReady,true);
  assert.equal(node.connected,true);

  const pcm=Buffer.alloc(4800).toString("base64");
  socket.message({
    serverContent:{
      modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},
      turnComplete:true
    }
  });

  const output=node.messages.find(message=>message.type==="output");
  assert.ok(output);
  assert.equal(output.sampleRate,24000);
  assert.equal(context.bufferSourceCalls,0);
  assert.equal(session.hasPendingPlayback(),true);

  await session.waitForPlaybackDrain(500);
  assert.equal(session.hasPendingPlayback(),false);

  await session.stop({silentStatus:true,emitTerminal:false});
  assert.equal(track.stopped,true);
});


test("browser Live socket requests ordered ArrayBuffer binary frames",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  assert.equal(socket.binaryType,"arraybuffer");
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("first Gemini PCM resumes a transiently suspended Android output context",async()=>{
  resetSockets();
  const logs=[];
  const track={stopped:false,stop(){this.stopped=true;}};
  const stream={getTracks(){return [track];}};
  let context=null;

  class SuspendedAudioContext extends FakeAudioContext{
    constructor(){
      super();
      this.state="running";
      this.resumeCalls=0;
    }
    async resume(){
      this.resumeCalls++;
      this.state="running";
    }
  }

  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps:{
      WebSocket:MockWebSocket,
      getKey:()=>"test-key",
      getUserMedia:async()=>stream,
      createAudioContext:()=>{context=new SuspendedAudioContext();return context;},
      logger:{info:(label,data)=>logs.push({label,data})}
    }
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const before=context.resumeCalls;
  context.state="suspended";

  const pcm=Buffer.alloc(4800).toString("base64");
  socket.message({
    serverContent:{
      modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}
    }
  });
  await wait(0);

  assert.equal(context.state,"running");
  assert.equal(context.resumeCalls,before+1);

  await session.stop({silentStatus:true,emitTerminal:false});
});

test("output worklet prebuffers 120ms before the first spoken audio",()=>{
  const fs=require("node:fs");
  const path=require("node:path");
  const source=fs.readFileSync(path.resolve(__dirname,"../crew-live-output-worklet.js"),"utf8");
  assert.match(source,/sampleRate\*0\.12/);
});


test("teacher playback ignores mic noise until explicit interrupt button",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],
    maxLiveAttempts:1,
    connectTimeoutMs:100,
    deps
  });

  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const pcm=Buffer.alloc(2400).toString("base64");
  socket.message({
    serverContent:{
      modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}
    }
  });
  assert.equal(session.modelSpeaking,true);

  const beforeNoise=socket.sent.length;
  session.processor.onaudioprocess({
    inputBuffer:{getChannelData(){return new Float32Array(2048).fill(0.2)}}
  });
  assert.equal(socket.sent.length,beforeNoise,"mic frames must be suppressed while teacher audio is playing");

  assert.equal(session.interrupt(),true);
  assert.equal(session.modelSpeaking,false);
  const afterInterrupt=socket.sent.length;

  session.processor.onaudioprocess({
    inputBuffer:{getChannelData(){return new Float32Array(2048).fill(0.2)}}
  });
  assert.equal(socket.sent.length,afterInterrupt+1,"mic frames resume only after explicit interrupt");

  await session.stop({silentStatus:true,emitTerminal:false});
});


test("proactive opening is sent only once across fallback reconnects",async()=>{
  resetSockets();
  const logs=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1","m2"],
    maxLiveAttempts:2,
    connectTimeoutMs:100,
    openingPrompt:"start this session once",
    deps
  });

  const starting=session.start();
  const first=await waitForSocket(0);
  first.open();
  first.message({setupComplete:{}});
  await starting;

  const firstOpenings=first.sent.filter(item=>
    item.clientContent&&
    item.clientContent.turns&&
    item.clientContent.turns[0]?.parts?.[0]?.text==="start this session once"
  );
  assert.equal(firstOpenings.length,1);

  first.message({error:{code:500,status:"INTERNAL",message:"retry another candidate"}});

  const second=await waitForSocket(1);
  second.open();
  second.message({setupComplete:{}});
  await wait(10);

  const secondOpenings=second.sent.filter(item=>
    item.clientContent&&
    item.clientContent.turns&&
    item.clientContent.turns[0]?.parts?.[0]?.text==="start this session once"
  );
  assert.equal(secondOpenings.length,0,"fallback reconnect must not restart the tutor greeting");
  assert.equal(session.openingSent,true);

  await session.stop({silentStatus:true,emitTerminal:false});
});


test("manual interrupt cancels the server turn and rejects late audio until new user speech",async()=>{
  resetSockets();
  const logs=[],speaking=[],outputs=[],completed=[];
  const {deps}=makeDeps(logs);
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    onSpeaking:v=>speaking.push(v),
    onOutputTranscript:v=>outputs.push(v),
    onTurnComplete:t=>completed.push(t)
  });
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;

  const pcm=Buffer.alloc(4800).toString("base64");
  const audio=()=>({modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}});
  socket.message({serverContent:audio()});
  assert.equal(session.modelSpeaking,true);
  assert.equal(session.interrupt(),true);
  assert.equal(session.modelSpeaking,false);
  assert.equal(session.hasPendingPlayback(),false);
  assert.equal(session.interrupt(),true,"repeat tap should not send another control");

  const controls=socket.sent.filter(x=>x.clientContent?.turns?.[0]?.parts?.[0]?.text?.includes("[INTERRUPT CONTROL]"));
  assert.equal(controls.length,1);
  assert.equal(controls[0].clientContent.turnComplete,true);
  assert.equal(socket.sent.filter(x=>x.realtimeInput?.audio).length,0,"do not synthesize silence instead of real interrupt");

  socket.message({serverContent:{...audio(),outputTranscription:{text:"Stale speech"}}});
  assert.equal(session.modelSpeaking,false);
  assert.equal(session.hasPendingPlayback(),false);
  assert.deepEqual(outputs,[]);

  socket.message({serverContent:{interrupted:true}});
  socket.message({serverContent:{...audio(),outputTranscription:{text:"Still stale"}}});
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(session.modelSpeaking,false);
  assert.deepEqual(completed,[],"canceled answer must not enter saved history");
  assert.deepEqual(outputs,[],"canceled transcripts must not be displayed");

  socket.message({serverContent:{inputTranscription:{text:"Tell me about the next period."}}});
  socket.message({serverContent:audio()});
  assert.equal(session.modelSpeaking,true,"new real question must unlock the next response");
  socket.message({serverContent:{outputTranscription:{text:"A fresh answer"},turnComplete:true}});
  assert.deepEqual(outputs,["A fresh answer"]);
  assert.equal(completed.length,1);
  assert.equal(completed[0].output,"A fresh answer");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("Fortune voice prompt avoids leading every reply with conclusion headers",()=>{
 const fs=require("node:fs");
 const path=require("node:path");
 const source=fs.readFileSync(path.resolve(__dirname,"../web-spa/src/fortune/LivePage.tsx"),"utf8");
 assert.ok(!source.includes("先講結論，再補"));
 assert.match(source,/不要以「結論」/);
 assert.match(source,/真人感語音對話/);
 assert.match(source,/\[INTERRUPT CONTROL\]/);
});


test("interrupt also accepts a new explicit preset question without voice transcription",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const spoken=[];
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,onSpeaking:v=>spoken.push(v)});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  const pcm=Buffer.alloc(2400).toString("base64");
  const audio={modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}};
  socket.message({serverContent:audio});
  assert.equal(session.interrupt(),true);
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(session.interruptPending,true);
  assert.equal(session.sendText("請談財運"),true);
  assert.equal(session.interruptInputSeen,true);
  socket.message({serverContent:audio});
  assert.equal(session.interruptPending,false);
  assert.equal(session.modelSpeaking,true);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("late worklet output-started event cannot restart canceled teacher speech",async()=>{
  resetSockets();
  let node=null;
  class Context extends FakeAudioContext{
    constructor(){super();this.audioWorklet={addModule:async()=>{}};}
  }
  class Node{
    constructor(){
      this.port={onmessage:null,postMessage(){}};
    }
    connect(){}
    disconnect(){}
  }
  const {track,deps}=makeDeps([]);
  const spoken=[];
  deps.createAudioContext=()=>new Context();
  deps.createAudioWorkletNode=(_ctx,name)=>{const result=new Node();if(name==="crew-live-output")node=result;return result;};
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,onSpeaking:v=>spoken.push(v)});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  const pcm=Buffer.alloc(2400).toString("base64");
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]}}});
  assert.equal(session.interrupt(),true);
  node.port.onmessage({data:{type:"output-started"}});
  assert.equal(spoken.at(-1),false);
  assert.equal(session.hasPendingPlayback(),false);
  await session.stop({silentStatus:true,emitTerminal:false});
  assert.equal(track.stopped,true);
});


test("teacher Live config tolerates beginner pauses and UI waits without client VAD cutoff",async()=>{
  resetSockets();
  const logs=[],phases=[];
  const {deps}=makeDeps(logs);
  let clock=5000;
  deps.now=()=>clock;
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    turnTiming:{silenceDurationMs:2000,endOfSpeechSensitivity:"END_SENSITIVITY_LOW"},
    onListeningPhase:p=>phases.push(p)
  });
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  assert.deepEqual(socket.sent[0].setup.realtimeInputConfig,{
    automaticActivityDetection:{
      disabled:false,
      endOfSpeechSensitivity:"END_SENSITIVITY_LOW",
      silenceDurationMs:2000
    }
  });
  socket.message({setupComplete:{}});
  await starting;
  const frame=value=>({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(value)}});
  session.processor.onaudioprocess(frame(0.04));
  clock+=180;
  session.processor.onaudioprocess(frame(0));
  assert.deepEqual(phases,["speaking"]);
  clock+=180;
  session.processor.onaudioprocess(frame(0));
  assert.deepEqual(phases,["speaking","waiting"]);
  clock+=70;
  session.processor.onaudioprocess(frame(0.04));
  assert.deepEqual(phases,["speaking","waiting","speaking"]);
  assert.equal(socket.sent.some(msg=>msg.realtimeInput?.activityEnd),false,
    "UI hints must not force client-side turn completion");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("microphone permission hang times out without ever opening a Live socket",async()=>{
  resetSockets();
  let permit;
  const lateStream={track:{stopped:false,stop(){this.stopped=true;}},getTracks(){return [this.track];}};
  const session=new CrewLive.Session({
    models:["m1"],micTimeoutMs:50,
    deps:{getKey:()=>"test-key",getUserMedia:()=>new Promise(resolve=>{permit=resolve;}),
      WebSocket:MockWebSocket,createAudioContext:()=>new FakeAudioContext()}
  });
  await assert.rejects(session.start(),/麥克風啟用逾時/);
  assert.equal(session.running,false);
  assert.equal(MockWebSocket.instances.length,0);
  permit(lateStream);
  await wait(0);
  assert.equal(lateStream.track.stopped,true,"late grant after timeout must release the mic");
});

test("stopping while microphone permission is pending cleans up a late grant",async()=>{
  resetSockets();
  let permit;
  const lateStream={track:{stopped:false,stop(){this.stopped=true;}},getTracks(){return [this.track];}};
  const session=new CrewLive.Session({
    models:["m1"],micTimeoutMs:200,
    deps:{getKey:()=>"test-key",getUserMedia:()=>new Promise(resolve=>{permit=resolve;}),
      WebSocket:MockWebSocket,createAudioContext:()=>new FakeAudioContext()}
  });
  const opening=session.start();
  await wait(0);
  await session.stop({reason:"user-stop",silentStatus:true,emitTerminal:false});
  await opening;
  permit(lateStream);
  await wait(0);
  assert.equal(session.running,false);
  assert.equal(lateStream.track.stopped,true);
  assert.equal(MockWebSocket.instances.length,0);
});

test("denied microphone permission provides a user-actionable error",async()=>{
  resetSockets();
  const session=new CrewLive.Session({
    models:["m1"],
    deps:{getKey:()=>"test-key",getUserMedia:async()=>{const error=new Error("denied");error.name="NotAllowedError";throw error;},
      WebSocket:MockWebSocket,createAudioContext:()=>new FakeAudioContext()}
  });
  await assert.rejects(session.start(),/麥克風權限遭拒/);
  assert.equal(session.running,false);
});

test("sustained local speech emits one pause candidate without overriding Gemini server VAD",async()=>{
  resetSockets();
  const logs=[],phases=[],candidates=[];
  let now=1000;
  const {deps}=makeDeps(logs);
  deps.now=()=>now;
  const session=new CrewLive.Session({
    models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    onListeningPhase:phase=>phases.push(phase),
    onLocalUtteranceEnd:()=>candidates.push(now)
  });
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});
  await starting;

  const frame=value=>({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(value)}});
  const input=value=>{now+=43;session.processor.onaudioprocess(frame(value));};

  // Two loud packets are too brief to be treated as a spoken utterance.
  input(0.04);input(0.04);now+=360;input(0);
  assert.equal(candidates.length,0);
  for(let i=0;i<9;i++)input(0.04);
  now+=360;input(0);input(0);
  assert.deepEqual(phases,["speaking","waiting","speaking","waiting"]);
  assert.equal(candidates.length,1,"only one sustained pause per utterance");
  assert.equal(socket.sent.some(message=>message.realtimeInput?.activityEnd),false,
    "local activity must never force Gemini turn completion");

  const before=session.getHealthSnapshot();
  assert.equal(before.socketState,1);
  assert.equal(before.lastServerEventAgoMs!==null,true);
  assert.equal(before.lastAudioSentAgoMs,0);
  assert.equal(before.lastTranscriptAgoMs,null);
  assert.equal(JSON.stringify(before).includes("test-key"),false);

  socket.message({serverContent:{inputTranscription:{text:"Hello"}}});
  assert.equal(session.getHealthSnapshot().lastTranscriptAgoMs,0);
  socket.message({serverContent:{outputTranscription:{text:"Hi"},turnComplete:true}});
  assert.equal(session.getHealthSnapshot().lastModelOutputAgoMs,0);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("one WebView warm-up spike does not suppress the AI greeting",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome"});
  const starting=session.start();
  const socket=await waitForSocket(0);
  session.processor.onaudioprocess({
    inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}
  });
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,0,
    "unconfirmed noise must not interrupt the model's greeting");
  assert.equal(socket.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length,1);
  assert.equal(session.getHealthSnapshot().openingDecision,"sent");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("real sustained early microphone speech still takes priority over greeting",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome"});
  const starting=session.start();
  const socket=await waitForSocket(0);
  for(let i=0;i<8;i++)session.processor.onaudioprocess({
    inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}
  });
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,8);
  assert.equal(socket.sent.some(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome"),false);
  assert.equal(session.getHealthSnapshot().openingDecision,"skipped-early-speech");
  assert.equal(session.getMicHealth().captureMode,"script");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("separated short noise spikes do not add up to early speech",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome"});
  const starting=session.start();
  const socket=await waitForSocket(0);
  for(const loud of [true,true,true,false,false,false,true,true,true]){
    session.processor.onaudioprocess({
      inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(loud?0.2:0)}
    });
  }
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,0);
  assert.equal(socket.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length,1);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("health snapshot distinguishes generated audio from output scheduling",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome"});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(session.getHealthSnapshot().firstAudioPlayback,"none");
  const pcm=Buffer.alloc(4800).toString("base64");
  socket.message({serverContent:{modelTurn:{parts:[{
    inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}
  }]}}});
  assert.equal(session.getHealthSnapshot().firstAudioPlayback,"scheduled");
  assert.equal(session.getHealthSnapshot().openingDecision,"sent");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("startup ring buffer stays under two seconds, and mute drops pending audio",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps});
  const starting=session.start();
  const socket=await waitForSocket(0);
  for(let i=0;i<60;i++)session.processor.onaudioprocess({
    inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}
  });
  assert.ok(session.getMicHealth().setupBufferedMs<=2100);
  session.setMicMuted(true);
  assert.equal(session.getMicHealth().setupBufferedMs,0);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  assert.equal(socket.sent.some(item=>item.realtimeInput?.audio),false);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("input Worklet sends 16kHz frames and releases its processor after stop",async()=>{
  resetSockets();
  let inputNode,outputNode;
  class Context extends FakeAudioContext{
    constructor(){super();this.audioWorklet={addModule:async()=>{}};}
  }
  class Node{
    constructor(){this.port={onmessage:null,postMessage(){}};this.disconnected=false;}
    connect(){}
    disconnect(){this.disconnected=true;}
  }
  const {deps}=makeDeps([]);
  deps.createAudioContext=()=>new Context();
  deps.createAudioWorkletNode=(_ctx,name)=>{
    const node=new Node();
    if(name==="crew-live-input")inputNode=node;
    if(name==="crew-live-output")outputNode=node;
    return node;
  };
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps});
  const starting=session.start();
  const socket=await waitForSocket(0);
  assert.ok(inputNode&&outputNode);
  assert.equal(session.getMicHealth().captureMode,"worklet");
  // Startup audio is intentionally held until >=240ms of sustained speech.
  // Six 40ms Worklet frames confirm a real utterance rather than a warm-up spike.
  for(let i=0;i<6;i++)inputNode.port.onmessage({data:{
    type:"mic-frame",samples:new Float32Array(640).fill(0.25).buffer,rms:0.25
  }});
  assert.equal(session.getMicHealth().setupBufferedMs,240);
  assert.equal(socket.sent.some(item=>item.realtimeInput?.audio),false);
  socket.open();
  socket.message({setupComplete:{}});
  await starting;
  const audio=socket.sent.filter(item=>item.realtimeInput?.audio).map(item=>item.realtimeInput.audio);
  assert.equal(audio.length,6);
  assert.ok(audio.every(frame=>frame.mimeType==="audio/pcm;rate=16000"));
  await session.stop({silentStatus:true,emitTerminal:false});
  assert.equal(inputNode.disconnected,true);
  assert.equal(session.getMicHealth().captureMode,"none");
});


test("keyboard-only Gemini 3.8 Live sends text and receives transcript without mic or audio playback",async()=>{
 resetSockets();
 let micRequests=0,audioContexts=0;
 const turns=[],statuses=[];
 const session=new CrewLive.Session({
  textOnly:true,models:["gemini-3.8-live"],maxLiveAttempts:1,
  connectTimeoutMs:150,openingPrompt:"The model must not greet before the user types",
  deps:{
   WebSocket:MockWebSocket,getKey:()=>"test-key",
   getUserMedia:async()=>{micRequests++;throw Error("mic should not be requested")},
   createAudioContext:()=>{audioContexts++;throw Error("audio should not be initialized")},
   logger:{info(){}}
  },
  onStatus:s=>statuses.push(s),onTurnComplete:t=>turns.push(t)
 });
 const starting=session.start();
 const socket=await waitForSocket(0);
 socket.open();
 const setup=socket.sent[0].setup;
 assert.equal(setup.model,"models/gemini-3.8-live");
 assert.match(socket.url,/google\.ai\.generativelanguage\.v1beta\.GenerativeService\.BidiGenerateContent\?key=/);
 assert.deepEqual(setup.generationConfig.responseModalities,["AUDIO"]);
 assert.deepEqual(setup.outputAudioTranscription,{});
 assert.equal("inputAudioTranscription" in setup,false);
 socket.message({setupComplete:{}});
 await starting;
 assert.equal(micRequests,0);assert.equal(audioContexts,0);
 assert.equal(session.captureMode,"none");
 assert.equal(session.ready,true);
 assert.equal(socket.sent.length,1,"no microphone frames or unsolicited greeting");
 assert.match(statuses.at(-1),/文字/);
 assert.equal(session.sendText("Hello Live!"),true);
 assert.deepEqual(socket.sent[1].clientContent.turns,[{role:"user",parts:[{text:"Hello Live!"}]}]);
 const pcm=Buffer.alloc(4800).toString("base64");
 socket.message({serverContent:{
  outputTranscription:{text:"Hello! What would you like to practice?"},
  modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},
  turnComplete:true
 }});
 assert.equal(turns.length,1);
 assert.equal(turns[0].input,"Hello Live!");
 assert.equal(turns[0].output,"Hello! What would you like to practice?");
 assert.equal(session.outputContext,null);
 assert.equal(session.sources.length,0);
 assert.equal(session.completedTurns,1);
 assert.equal(session.sendText("Ask another question"),true);
 socket.message({serverContent:{modelTurn:{parts:[{text:"What did you do today?"}]},turnComplete:true}});
 assert.equal(turns[1].output,"What did you do today?");
 await session.stop({silentStatus:true,emitTerminal:false});
 assert.equal(socket.sent.some(item=>Boolean(item.realtimeInput&&item.realtimeInput.audioStreamEnd)),false);
 assert.equal(micRequests,0);
});


test("text Live output delivers incremental transcript before final turnComplete",async()=>{
 resetSockets();
 let micRequests=0;
 const partials=[],generations=[],turns=[];
 const session=new CrewLive.Session({
  textOnly:true,models:["gemini-3.8-live"],maxLiveAttempts:1,connectTimeoutMs:150,
  deps:{WebSocket:MockWebSocket,getKey:()=>"test-key",
   getUserMedia:async()=>{micRequests++;throw Error("forbidden mic")},
   createAudioContext:()=>{throw Error("forbidden audio")},logger:{info(){}}},
  onOutputTranscript:text=>partials.push(text),
  onGenerationComplete:text=>generations.push(text),
  onTurnComplete:turn=>turns.push(turn)
 });
 const starting=session.start(),socket=await waitForSocket(0);
 socket.open();socket.message({setupComplete:{}});await starting;
 assert.equal(session.sendText("Hello"),true);
 socket.message({serverContent:{outputTranscription:{text:"Hello"}}});
 assert.deepEqual(partials,["Hello"]);
 assert.equal(turns.length,0);
 socket.message({serverContent:{outputTranscription:{text:" there"}}});
 assert.equal(partials.at(-1),"Hello there");
 assert.equal(turns.length,0,"partial text is available before turn completion");
 socket.message({serverContent:{generationComplete:true}});
 assert.deepEqual(generations,["Hello there"]);
 socket.message({serverContent:{turnComplete:true}});
 assert.equal(turns.length,1);
 assert.equal(turns[0].output,"Hello there");
 assert.equal(micRequests,0);
 await session.stop({silentStatus:true,emitTerminal:false});
});

test("protected friend greeting drops ambient speech until playback drains",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const changes=[];
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome",protectOpening:true,onOpeningProtectionChange:v=>changes.push(v)});
  const starting=session.start();
  const socket=await waitForSocket(0);
  const noise=()=>session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}});
  const audioCount=()=>socket.sent.filter(item=>item.realtimeInput?.audio).length;
  for(let i=0;i<20;i++)noise();
  assert.equal(session.getMicHealth().setupBufferedMs,0);
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(socket.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length,1);
  for(let i=0;i<20;i++)noise();
  assert.equal(audioCount(),0);
  const pcm=Buffer.alloc(9600).toString("base64");
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},turnComplete:true}});
  noise();
  assert.equal(audioCount(),0,"turnComplete is not playback completion");
  await session.waitForPlaybackDrain(1000);await wait(50);
  noise();
  assert.equal(audioCount(),1,"only fresh audio after greeting is forwarded");
  assert.deepEqual(changes,[true,false]);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("protected opening can be interrupted before any model audio",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome",protectOpening:true});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.interrupt(),true);
  assert.equal(session.activeAttempt.openingProtected,false);
  assert.equal(session.activeAttempt.openingTimer,null);
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}});
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,1);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("protected opening timeout unlocks microphone",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  let expire;
  deps.setTimeout=(fn,ms)=>{if(ms===15000){expire=fn;return -1;}return setTimeout(fn,ms);};
  deps.clearTimeout=id=>{if(id!==-1)clearTimeout(id);};
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome",protectOpening:true});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(typeof expire,"function");
  expire();
  assert.equal(session.activeAttempt.openingProtected,false);
  assert.equal(session.interruptPending,true);
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}});
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,1);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("protected opening timeout preserves queued audio and later chunks until the greeting drains",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const timers=new Map();let next=-1;
  deps.setTimeout=(fn,ms)=>{if(ms===15000||ms===1000){const id=next--;timers.set(id,{fn,ms});return id;}return setTimeout(fn,ms);};
  deps.clearTimeout=id=>{if(id<0)timers.delete(id);else clearTimeout(id);};
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,
    deps,openingPrompt:"Welcome",protectOpening:true,requireOpeningAudio:true});
  try{
    const starting=session.start();
    const socket=await waitForSocket(0);
    socket.open();socket.message({setupComplete:{}});await starting;
    const expire=[...timers.values()].find(t=>t.ms===15000);
    assert.ok(expire);
    const pcm=Buffer.alloc(9600).toString("base64");
    const audio={inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}};
    socket.message({serverContent:{modelTurn:{parts:[audio]},outputTranscription:{text:"Welcome to your"}}});
    assert.equal(session.hasPendingPlayback(),true);
    const epoch=session.playbackEpoch;
    expire.fn();
    assert.equal(session.activeAttempt.openingProtected,true);
    assert.equal(session.interruptPending,false);
    assert.equal(session.playbackEpoch,epoch);
    assert.equal(session.hasPendingPlayback(),true);
    assert.ok([...timers.values()].some(t=>t.ms===1000));
    socket.message({serverContent:{modelTurn:{parts:[audio]},outputTranscription:{text:" English assessment today"},turnComplete:true}});
    assert.equal(session.turns.at(-1).output,"Welcome to your English assessment today");
    assert.equal(socket.sent.some(m=>m.clientContent?.turns?.[0]?.parts?.[0]?.text?.includes("[INTERRUPT CONTROL]")),false);
    await session.waitForPlaybackDrain(800);await wait(50);
    assert.equal(session.activeAttempt.openingProtected,false);
    assert.equal(session.hasPendingPlayback(),false);
  }finally{await session.stop({silentStatus:true,emitTerminal:false});}
});

test("opt-in Gemini native ASR hints stay on the existing socket and do not change output config",async()=>{
 for(const [model,extra,expected] of [
  ["gemini-3.8-live",{}, {languageCodes:["zh-TW","en-US"]}],
  ["gemini-3.8-live",{guestAccessToken:"ephemeral-test"}, {languageCodes:["zh-TW","en-US"]}],
  ["gemini-3.1-flash-live-preview",{}, {}]
 ]){
  resetSockets();const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:[model],maxLiveAttempts:1,connectTimeoutMs:150,
   inputLanguageCodes:["zh-TW","zh-TW","invalid","en-US","ja-JP"],deps,...extra});
  const starting=session.start(),socket=await waitForSocket(0);socket.open();
  const setup=socket.sent[0].setup;
  assert.deepEqual(setup.inputAudioTranscription,expected);
  assert.deepEqual(setup.outputAudioTranscription,{});
  assert.deepEqual(setup.generationConfig.responseModalities,["AUDIO"]);
  assert.equal("languageCode" in setup.generationConfig.speechConfig,false);
  assert.equal(MockWebSocket.instances.length,1);
  if(extra.guestAccessToken)assert.match(socket.url,/v1beta\.GenerativeService\.BidiGenerateContentConstrained/);
  else assert.match(socket.url,/v1alpha\.GenerativeService\.BidiGenerateContent/);
  socket.message({setupComplete:{}});await starting;
  await session.stop({silentStatus:true,emitTerminal:false});
 }
});


test("teacher protected opening retries one completed silent turn and waits for audio drain",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    openingPrompt:"Welcome",protectOpening:true,requireOpeningAudio:true});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  const openings=()=>socket.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length;
  assert.equal(openings(),1);
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(openings(),2);
  assert.equal(session.activeAttempt.openingProtected,true);
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.2)}});
  assert.equal(socket.sent.filter(item=>item.realtimeInput?.audio).length,0);
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}}]},turnComplete:true}});
  assert.equal(session.openingSettled,true);
  assert.equal(openings(),2);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("teacher silent opening retry is bounded and unlocks after the second empty turn",async()=>{
  resetSockets();const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    openingPrompt:"Welcome",protectOpening:true,requireOpeningAudio:true});
  const starting=session.start();const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  socket.message({serverContent:{turnComplete:true}});
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(socket.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length,2);
  assert.equal(session.activeAttempt.openingProtected,false);
  assert.equal(session.getHealthSnapshot().openingDecision,"no-audio");
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("teacher BYOK recovery retries same selected model once before opening audio",async()=>{
  resetSockets();const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
    openingPrompt:"Welcome",protectOpening:true,requireOpeningAudio:true});
  const starting=session.start();const first=await waitForSocket(0);
  first.open();first.message({setupComplete:{}});await starting;
  first.message({error:{code:500,status:"INTERNAL",message:"retry opening"}});
  const second=await waitForSocket(1);second.open();second.message({setupComplete:{}});await wait(10);
  assert.equal(second.sent.filter(item=>item.clientContent?.turns?.[0]?.parts?.[0]?.text==="Welcome").length,1);
  assert.equal(session.activeAttempt.openingProtected,true);
  assert.equal(session.openingAttempts,2);
  assert.equal(session.interrupt(),true);
  assert.equal(session.openingSettled,true);
  await session.stop({silentStatus:true,emitTerminal:false});
});

test("stream transcript preserves explicit word boundaries and English sentence spacing",()=>{
 const merge=CrewLive.__test.mergeTranscript;
 assert.equal(merge("That's great!","Notice how"),"That's great! Notice how");
 assert.equal(merge("a /t/ sound.","Did you"),"a /t/ sound. Did you");
 assert.equal(merge("I really"," really"),"I really really");
 assert.equal(merge("we worked","during the day"),"we worked during the day");
 assert.equal(merge("Hello","Hello there"),"Hello there");
 assert.equal(merge("你好","世界"),"你好世界");
});


test("native audio keeps LMDX out of streaming captions and completed turns",async()=>{
 resetSockets();const {deps}=makeDeps([]),outputs=[],saved=[],completed=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,onOutputTranscript:v=>outputs.push(v),onTranscriptTurn:t=>saved.push(t),onTurnComplete:t=>completed.push(t)});
 try{
  const starting=session.start();const socket=await waitForSocket(0);socket.open();socket.message({setupComplete:{}});await starting;
  const send=async(text,turnComplete=false)=>{socket.message({serverContent:{outputTranscription:{text},turnComplete}});await wait(0)};
  await send("Balancing<LM");assert.equal(outputs.at(-1),"Balancing");
  await send("DX>### Display");assert.equal(outputs.at(-1),"Balancing");
  await send(" **private layout**</L");assert.equal(outputs.at(-1),"Balancing");
  await send("MDX>UI/UX matters.",true);
  assert.equal(outputs.at(-1),"Balancing UI/UX matters.");
  assert.equal(saved.at(-1).output,"Balancing UI/UX matters.");
  assert.equal(completed.at(-1).output,"Balancing UI/UX matters.");
  assert.ok(outputs.every(text=>!/[<>]|private layout|Display/.test(text)));
  await send("New turn.",true);assert.equal(saved.at(-1).output,"New turn.");
  await send("Before <LMDX>unfinished layout",true);assert.equal(saved.at(-1).output,"Before");
  await send("After reset.",true);assert.equal(saved.at(-1).output,"After reset.");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});
test("caption filter handles cumulative snapshots, repeated blocks and ordinary math",()=>{
 const {mergeTranscript:merge,cleanSpokenTranscript:clean}=CrewLive.__test;
 let raw="";
 for(const chunk of ["Hello <L","Hello <LMDX>hidden","Hello <LMDX>hidden</LMDX> world"]){raw=merge(raw,chunk);assert.doesNotMatch(clean(raw),/LMDX|hidden|</)}
 assert.equal(clean(raw),"Hello  world");
 assert.equal(clean("A<LMDX>one</LMDX>B<LMDX>two</LMDX>C"),"A B C");
 assert.equal(clean("x < 5 and y > 2"),"x < 5 and y > 2");
 assert.equal(clean("你好<LMDX>隱藏</LMDX>世界"),"你好世界");
 assert.equal(clean("**bold**\n- visible"),"**bold**\n- visible");
});

test("explicit mute sends one audioStreamEnd while keeping capture active",async()=>{
 resetSockets();const {deps,track}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps});
 const starting=session.start();const socket=await waitForSocket(0);socket.open();socket.message({setupComplete:{}});await starting;
 session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.1)}});
 session.setMicMuted(true);session.setMicMuted(true);
 assert.equal(socket.sent.filter(x=>x.realtimeInput?.audioStreamEnd).length,1);
 assert.equal(track.enabled,true);assert.equal(track.stopped,false);
 session.setMicMuted(false);
 session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(0.1)}});
 assert.equal(socket.sent.filter(x=>x.realtimeInput?.audio).length,2);
 await session.stop({silentStatus:true,emitTerminal:false});
});
test("stalled voice turn checks at 8s and resumes at 15s without synthetic input",async()=>{
 resetSockets();const {deps,track}=makeDeps([]),timers=new Map(),phases=[];
 deps.setTimeout=(fn,ms)=>{if(ms===8000||ms===7000){const id=Symbol();timers.set(id,{fn,ms});return id}return setTimeout(fn,ms)};
 deps.clearTimeout=id=>{if(typeof id==="symbol")timers.delete(id);else clearTimeout(id)};
 const fire=ms=>{const entry=[...timers].find(([,v])=>v.ms===ms);assert.ok(entry);timers.delete(entry[0]);entry[1].fn()};
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,maxResumeAttempts:2,connectTimeoutMs:100,turnWatchdog:true,deps,onTurnWatchdog:v=>phases.push(v)});
 const starting=session.start();const socket=await waitForSocket(0);socket.open();socket.message({setupComplete:{}});await starting;
 assert.equal(timers.size,0);
 socket.message({sessionResumptionUpdate:{resumable:true,newHandle:"resume-test"}});
 socket.message({serverContent:{inputTranscription:{text:"Hello"}}});
 fire(8000);assert.deepEqual(phases,["checking"]);fire(7000);
 const resumed=await waitForSocket(1);resumed.open();resumed.message({setupComplete:{}});await wait(5);
 assert.equal(resumed.sent[0].setup.sessionResumption.handle,"resume-test");
 assert.equal(track.stopped,false);assert.equal(session.getHealthSnapshot().resumeAttempts,1);
 resumed.message({serverContent:{outputTranscription:{text:"Hi"},turnComplete:true}});
 assert.equal(timers.size,0);assert.equal(session.getTranscript()[0].input,"Hello");
 assert.equal(resumed.sent.some(x=>x.clientContent),false);
 await session.stop({silentStatus:true,emitTerminal:false});
});

test("manual reading holds one activity through pauses and submits only on explicit finish",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),phases=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualReading:true,deps,onReadingPhase:p=>phases.push(p)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();
  assert.deepEqual(socket.sent[0].setup.realtimeInputConfig,{automaticActivityDetection:{disabled:true}});
  socket.message({setupComplete:{}});await starting;
  const voiced=new Float32Array(960).fill(.05),silence=new Float32Array(960);
  session._handleMicFrame(voiced,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,0);
  assert.equal(session.beginReading(),true);
  assert.equal(session.beginReading(),false);
  session._handleMicFrame(voiced,48000,.05);
  session.lastLearnerVoiceAt=Date.now()-5000;
  session._handleMicFrame(silence,48000,0);
  session.setMicMuted(true);
  session.setMicMuted(false);
  session._handleMicFrame(voiced,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.activityStart).length,1);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.activityEnd||m.realtimeInput?.audioStreamEnd).length,0);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,3);
  assert.equal(session.sendControl("next"),false);
  assert.equal(session.finishReading(),true);
  assert.equal(session.finishReading(),false);
  assert.equal(session.beginReading(),false);
  session._handleMicFrame(voiced,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,3);
  assert.deepEqual(socket.sent.at(-1),{realtimeInput:{activityEnd:{}}});
  socket.message({serverContent:{turnComplete:true}});
  await wait(15);
  assert.equal(session.beginReading(),false,"tool-only completion must not reopen microphone");
  socket.message({serverContent:{outputTranscription:{text:"Try the word again."},turnComplete:true}});
  await wait(30);
  assert.deepEqual(phases,["ready","reading","reviewing","ready"]);
  assert.equal(session.sendControl("Next passage"),true);
  assert.equal(socket.sent.at(-1).clientContent.turnComplete,true);
  assert.equal(session.beginReading(),false);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual teacher speech gates audio across pauses and serializes keyboard turns",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),phases=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,turnWatchdog:true,deps,onReadingPhase:p=>phases.push(p)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();
  assert.deepEqual(socket.sent[0].setup.realtimeInputConfig,{automaticActivityDetection:{disabled:true},activityHandling:"START_OF_ACTIVITY_INTERRUPTS"});
  socket.message({setupComplete:{}});await starting;
  const voiced=new Float32Array(960).fill(.05),silence=new Float32Array(960);
  session._handleMicFrame(voiced,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,0);
  assert.equal(session.beginReading(),true);
  assert.equal(session.beginReading(),false);
  session._handleMicFrame(voiced,48000,.05);
  session.lastLearnerVoiceAt=Date.now()-5000;
  session._handleMicFrame(silence,48000,0);
  assert.equal(session.sendText("typing during speech",true),false);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.activityEnd||m.realtimeInput?.audioStreamEnd).length,0);
  assert.equal(session.finishReading(),true);
  assert.equal(session.finishReading(),false);
  assert.equal(session.beginReading(),false);
  session._handleMicFrame(voiced,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,2);
  assert.equal(session.sendText("typing during reply",true),false);
  assert.equal(session.activeAttempt.readingPending,true,"the explicit reply owns the turn until completion or interruption");
  assert.deepEqual(socket.sent.at(-1),{realtimeInput:{activityEnd:{}}});
  socket.message({serverContent:{outputTranscription:{text:"Keep going."},turnComplete:true}});
  await wait(30);
  assert.deepEqual(phases,["ready","reading","reviewing","ready"]);
  assert.equal(session.sendText("Thank you",true),true);
  assert.equal(session.beginReading(),false);
  assert.equal(session.sendText("Duplicate",true),false);
  socket.message({serverContent:{outputTranscription:{text:"You are welcome."},turnComplete:true}});
  await wait(30);
  assert.equal(session.beginReading(),true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual teacher display acknowledgement stays silent and a completed turn cannot speak again",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[],outputs=[],tools=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],maxLiveAttempts:1,manualSpeaking:true,turnWatchdog:true,deps,
  onToolCall:call=>{tools.push(call.id);return {ok:true,displayed:true}},
  onTranscriptTurn:turn=>turns.push(turn),onOutputTranscript:text=>outputs.push(text)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(session.finishReading(),true);
  socket.message({serverContent:{inputTranscription:{text:"Maybe forest."}}});
  socket.message({toolCall:{functionCalls:[{id:"board",name:"render_reply",args:{}}]},serverContent:{turnComplete:true}});
  assert.equal(socket.sent.at(-1).toolResponse.functionResponses[0].scheduling,"SILENT");
  assert.equal(turns.length,0,"a board-only event does not consume the spoken reply");
  assert.equal(session.beginReading(),false);
  socket.message({serverContent:{outputTranscription:{text:"Let's walk in the forest."},turnComplete:true}});
  const lateAudio={inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}};
  socket.message({toolCall:{functionCalls:[{id:"stale",name:"render_reply",args:{}}]}});
  assert.deepEqual(tools,["board"]);
  socket.message({serverContent:{outputTranscription:{text:"Unsolicited second answer"},modelTurn:{parts:[lateAudio]},turnComplete:true}});
  assert.deepEqual(outputs,["Let's walk in the forest."]);
  assert.equal(turns.length,1);
  assert.equal(turns[0].input,"Maybe forest.");
  assert.equal(session.hasPendingPlayback(),false);
  await wait(30);
  assert.equal(session.beginReading(),true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual teacher opening pre-audio render_reply is not silenced and retries when no audio follows",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[],tools=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],maxLiveAttempts:1,manualSpeaking:true,
  protectOpening:true,requireOpeningAudio:true,openingPrompt:"Welcome the learner.",deps,
  onToolCall:call=>{tools.push(call.id);return {ok:true,displayed:true}},
  onTranscriptTurn:turn=>turns.push(turn)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(socket.sent.filter(m=>m.clientContent).length,1);
  assert.equal(session.beginReading(),false);
  socket.message({toolCall:{functionCalls:[{id:"opening-board",name:"render_reply",args:{}}]},serverContent:{turnComplete:true}});
  const toolResp=socket.sent.find(m=>m.toolResponse);
  assert.ok(toolResp);
  assert.equal(toolResp.toolResponse.functionResponses[0].scheduling,undefined,"pre-audio opening render_reply must not use SILENT scheduling");
  assert.equal(socket.sent.filter(m=>m.clientContent).length,2,"tool-only opening turnComplete must trigger opening audio retry");
  const pcm=Buffer.alloc(2400).toString("base64");
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},outputTranscription:{text:"Hi! Let's talk about how you relax."},turnComplete:true}});
  await session.waitForPlaybackDrain(1000);await wait(30);
  assert.deepEqual(tools,["opening-board"]);
  assert.equal(turns.length,1);
  assert.equal(session.beginReading(),true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual teacher interruption opens one real activity and discards canceled audio before the next explicit reply",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),phases=[],turns=[],outputs=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,turnWatchdog:true,deps,
  onReadingPhase:p=>phases.push(p),onTranscriptTurn:t=>turns.push(t),onOutputTranscript:t=>outputs.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("First question",true),true);
  assert.equal(session.interrupt(),true,"also interrupt while waiting before any PCM arrives");
  assert.equal(session.interrupt(),true,"repeated interrupt cannot open another activity");
  assert.equal(phases.at(-1),"reading");
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.activityStart).length,1);
  assert.equal(socket.sent.filter(m=>m.clientContent?.turns?.[0]?.parts?.[0]?.text?.includes("[INTERRUPT CONTROL]")).length,0);
  const audio={inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}};
  socket.message({serverContent:{modelTurn:{parts:[audio]},outputTranscription:{text:"Canceled"}}});
  socket.message({serverContent:{interrupted:true}});
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,1);
  socket.message({serverContent:{inputTranscription:{text:"New question"}}});
  assert.equal(session.finishReading(),true);
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(turns.length,0,"old turn boundary must not consume the new utterance");
  socket.message({serverContent:{outputTranscription:{text:"Fresh answer"},turnComplete:true}});
  assert.deepEqual(outputs,["Fresh answer"]);
  assert.equal(turns.length,1);
  assert.equal(turns[0].input,"New question");
  await wait(30);
  assert.equal(phases.at(-1),"ready");
  assert.equal(session.beginReading(),true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual teacher can interrupt already-completed generation while its audio is still queued",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[],phases=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,turnWatchdog:true,deps,
  onTranscriptTurn:t=>turns.push(t),onReadingPhase:p=>phases.push(p)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("First",true),true);
  const audio={inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(24000).toString("base64")}};
  socket.message({serverContent:{modelTurn:{parts:[audio]},outputTranscription:{text:"First answer"},turnComplete:true}});
  assert.equal(session.hasPendingPlayback(),true);
  assert.equal(session.interrupt(),true);
  assert.equal(session.hasPendingPlayback(),false);
  assert.equal(phases.at(-1),"reading");
  socket.message({serverContent:{inputTranscription:{text:"Next question"}}});
  assert.equal(session.finishReading(),true);
  // No second cancellation acknowledgement is expected for an already ended turn.
  socket.message({serverContent:{outputTranscription:{text:"Next answer"},turnComplete:true}});
  assert.deepEqual(turns.map(t=>t.output),["First answer","Next answer"]);
  await wait(30);
  assert.equal(phases.at(-1),"ready");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("reading review allows a full analysis deadline and preserves input through board tool-only completion",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),timers=new Map(),turns=[];
 deps.setTimeout=(fn,ms)=>{if([8000,7000,45000].includes(ms)){const id=Symbol();timers.set(id,{fn,ms});return id}return setTimeout(fn,ms)};
 deps.clearTimeout=id=>{if(typeof id==="symbol")timers.delete(id);else clearTimeout(id)};
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualReading:true,turnWatchdog:true,deps,onToolCall:()=>({ok:true}),onTurnComplete:t=>turns.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(session.finishReading(),true);
  assert.deepEqual([...timers.values()].map(t=>t.ms),[45000]);
  socket.message({serverContent:{inputTranscription:{text:"I read the whole paragraph."}}});
  socket.message({toolCall:{functionCalls:[{id:"board",name:"render_reply",args:{}}]},serverContent:{turnComplete:true}});
  assert.equal(turns.length,0);
  assert.equal(session.beginReading(),false);
  assert.deepEqual([...timers.values()].map(t=>t.ms),[45000]);
  socket.message({serverContent:{outputTranscription:{text:"Try the last word."},turnComplete:true}});
  await wait(20);
  assert.equal(turns.length,1);
  assert.equal(turns[0].input,"I read the whole paragraph.");
  assert.equal(timers.size,0);
  assert.equal(session.beginReading(),true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});
test("reading opening tool completion does not send a second welcome",async()=>{
 resetSockets();
 const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualReading:true,protectOpening:true,requireOpeningAudio:true,openingPrompt:"Welcome and create a paragraph",deps,onToolCall:()=>({ok:true})});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.beginReading(),false);
  socket.message({toolCall:{functionCalls:[{id:"opening",name:"render_reply",args:{}}]},serverContent:{turnComplete:true}});
  assert.equal(socket.sent.filter(m=>m.clientContent).length,1);
  assert.equal(session.beginReading(),false);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("AI reading opening keeps microphone protected until an accepted article and welcome",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
  openingPrompt:"Welcome and generate an article",protectOpening:true,requireOpeningAudio:true,openingRequiresQuote:true,
  tools:[{functionDeclarations:[{name:"render_reply",description:"Display article",parameters:{type:"OBJECT",properties:{}}}]}],
  onToolCall:()=>({ok:true,displayed:true})});
 const starting=session.start(),socket=await waitForSocket(0);
 const noise=()=>session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
 const openings=()=>socket.sent.filter(m=>m.clientContent);
 const audio=()=>socket.sent.filter(m=>m.realtimeInput?.audio);
 const pcm=Buffer.alloc(2400).toString("base64");
 const spoken=()=>socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},turnComplete:true}});
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  noise();assert.equal(audio().length,0);
  spoken();await session.waitForPlaybackDrain(1000);await wait(50);
  assert.equal(openings().length,2,"a welcome alone is not a complete reading opening");
  assert.match(openings()[1].clientContent.turns[0].parts[0].text,/initial reading article has not been displayed/);
  noise();assert.equal(audio().length,0);
  socket.message({toolCall:{functionCalls:[{id:"article",name:"render_reply",args:{blocks:[{kind:"quote",parts:["A fresh paragraph."]}]}}]},serverContent:{turnComplete:true}});
  assert.equal(openings().length,2);
  assert.equal(session.activeAttempt.openingProtected,true);
  noise();assert.equal(audio().length,0);
  spoken();await session.waitForPlaybackDrain(1000);await wait(50);
  assert.equal(session.activeAttempt.openingProtected,false);
  noise();assert.equal(audio().length,1);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("AI reading opening timeout never tells the teacher to wait silently for learner speech",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 let expire;
 deps.setTimeout=(fn,ms)=>{if(ms===30000){expire=fn;return -1;}return setTimeout(fn,ms);};
 deps.clearTimeout=id=>{if(id!==-1)clearTimeout(id);};
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
  openingPrompt:"Generate article",protectOpening:true,requireOpeningAudio:true,openingRequiresQuote:true,
  tools:[{functionDeclarations:[{name:"render_reply",description:"Display article",parameters:{type:"OBJECT",properties:{}}}]}]});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(typeof expire,"function");expire();
  assert.equal(session.activeAttempt.openingProtected,false);
  assert.equal(session.interruptPending,false);
  assert.equal(session.getHealthSnapshot().openingDecision,"article-timeout");
  assert.equal(socket.sent.filter(m=>m.clientContent).length,1);
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,0,"timeout must not expose the microphone before a passage");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("AI reading never sends microphone frames without a quote and can retry in the same session",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
  openingPrompt:"Generate an article",protectOpening:true,requireOpeningAudio:true,openingRequiresQuote:true,
  tools:[{functionDeclarations:[{name:"render_reply",description:"Display article",parameters:{type:"OBJECT",properties:{}}}]}],
  onToolCall:call=>({ok:true,displayed:call.args.blocks[0].kind==="quote"})});
 const starting=session.start(),socket=await waitForSocket(0);
 const openings=()=>socket.sent.filter(m=>m.clientContent);
 const noise=()=>session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
 const audio=()=>socket.sent.filter(m=>m.realtimeInput?.audio);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  for(let i=0;i<3;i++){
   socket.message({serverContent:{turnComplete:true}});await wait(10);
  }
  assert.equal(openings().length,3,"bounded automatic retry after completed empty turns");
  assert.equal(session.activeAttempt.openingProtected,false,"explicit retry remains available");
  assert.equal(session.getHealthSnapshot().openingDecision,"article-missing");
  noise();assert.equal(audio().length,0);
  assert.equal(session.retryOpeningArticle(),true);
  assert.equal(session.retryOpeningArticle(),false,"do not overlap retry turns");
  assert.equal(openings().length,4);
  assert.equal(session.activeAttempt.openingProtected,true);
  socket.message({toolCall:{functionCalls:[{id:"article",name:"render_reply",args:{blocks:[{kind:"quote",parts:["A fresh paragraph."]}]}}]},serverContent:{turnComplete:true}});
  await wait(10);noise();assert.equal(audio().length,0,"wait for the spoken invitation too");
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}}]},turnComplete:true}});
  await session.waitForPlaybackDrain(1000);await wait(50);
  assert.equal(session.activeAttempt.openingProtected,false);
  noise();assert.equal(audio().length,1);
  assert.equal(MockWebSocket.instances.length,1,"no additional session or guest grant");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("dedicated reading tool gates opening and serializes next passage with completion feedback",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const states=[],passages=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
  openingPrompt:"Generate an article",protectOpening:true,requireOpeningAudio:true,openingRequiresQuote:true,
  tools:[{functionDeclarations:[{name:"render_reply"},{name:"show_reading_passage"}]}],
  onPassageRequestChange:state=>states.push(state),
  onToolCall:call=>{
   if(call.name==="show_reading_passage"&&typeof call.args?.text==="string"&&call.args.text.trim()){
    passages.push(call.args.text);return {ok:true,displayed:true};
   }
   return {ok:true,displayed:true};
  }});
 const starting=session.start(),socket=await waitForSocket(0);
 const requests=()=>socket.sent.filter(m=>m.clientContent);
 const noise=()=>session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
 const audio=()=>socket.sent.filter(m=>m.realtimeInput?.audio);
 const spoken=async()=>{socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}}]},turnComplete:true}});await session.waitForPlaybackDrain(1000);await wait(50);};
 const tool=(name,args)=>socket.message({toolCall:{functionCalls:[{id:"article-"+requests().length,name,args}]}});
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  tool("render_reply",{blocks:[{kind:"quote",parts:["Not a reading assignment"]}]});
  await spoken();assert.equal(requests().length,2);
  assert.match(requests()[1].clientContent.turns[0].parts[0].text,/show_reading_passage/);
  noise();assert.equal(audio().length,0,"generic feedback cannot unlock first passage");
  tool("show_reading_passage",{text:"First actual passage."});
  await spoken();assert.equal(session.activeAttempt.openingProtected,false);
  assert.equal(session.requestNextPassage(),true);
  assert.equal(session.requestNextPassage(),false,"no duplicate request");
  assert.equal(states.at(-1),"pending");assert.equal(requests().length,3);
  const before=audio().length;noise();assert.equal(audio().length,before);
  socket.message({serverContent:{turnComplete:true}});await wait(20);
  assert.equal(requests().length,4,"a completed empty next-passage turn retries once");
  tool("show_reading_passage",{text:"Second actual passage."});
  await spoken();assert.deepEqual(passages,["First actual passage.","Second actual passage."]);
  assert.deepEqual(states,["pending","ready"]);
  assert.equal(session.requestNextPassage(),true);
  socket.message({serverContent:{turnComplete:true}});await wait(20);
  socket.message({serverContent:{turnComplete:true}});await wait(20);
  assert.equal(states.at(-1),"failed");
  assert.equal(session.activeAttempt.openingProtected,false);
  noise();assert.equal(audio().length,before+1,"the previous passage remains readable after a failed replacement");
  assert.equal(MockWebSocket.instances.length,1);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("reading debug observes capture and only successfully sent PCM without modifying the socket payload",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const events=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,
  onReadingDebug:event=>{events.push(event);if(event.kind==="capture")throw Error("observer failure must not disrupt audio")}});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
  const frame=socket.sent.find(m=>m.realtimeInput?.audio)?.realtimeInput.audio;
  assert.ok(frame);
  const sent=events.find(e=>e.kind==="sent");
  assert.equal(sent.pcm,frame.data);
  assert.equal(sent.ms,Buffer.from(frame.data,"base64").length/32);
  assert.ok(events.find(e=>e.kind==="capture").ms>0);
  assert.equal(events.filter(e=>e.kind==="setup").length,1);
  const count=events.length;
  session.toggleMic();
  session.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.2)}});
  assert.equal(events.slice(count).filter(e=>e.kind==="capture"||e.kind==="sent").length,0,"muted frames not retained");
  socket.message({serverContent:{inputTranscription:{text:"desk and plant"},outputTranscription:{text:"Retry plant"},turnComplete:true}});
  await wait(20);
  const turn=events.find(e=>e.kind==="server-turn");
  assert.equal(turn.input,"desk and plant");
  assert.equal(turn.output,"Retry plant");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("continuous translation uses its own audio-only setup and keeps sending microphone frames during playback",async()=>{
  resetSockets();
  const {deps,track}=makeDeps([]),input=[],output=[];
  const session=new CrewLive.Session({models:["gemini-4-live-translate"],translationTargetLanguage:"zh-Hant",voice:"Leda",maxLiveAttempts:1,maxResumeAttempts:0,manualInterruptOnly:true,openingPrompt:"",deps,onInputTranscript:v=>input.push(v),onOutputTranscript:v=>output.push(v)});
  try{
    const starting=session.start(),socket=await waitForSocket(0);
    socket.open();
    assert.match(socket.url,/v1beta\.GenerativeService\.BidiGenerateContent/);
    assert.deepEqual(socket.sent[0],{setup:{model:"models/gemini-4-live-translate",inputAudioTranscription:{},outputAudioTranscription:{},generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:"Leda"}}},translationConfig:{targetLanguageCode:"zh-Hant",echoTargetLanguage:false}}}});
    socket.message({setupComplete:{}});await starting;
    const audio={inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(480).toString("base64")}};
    socket.message({serverContent:{inputTranscription:{text:"Hello"},outputTranscription:{text:"你好"},modelTurn:{parts:[audio]}}});
    assert.equal(session.modelSpeaking,true);
    const before=socket.sent.length;
    session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);
    assert.equal(socket.sent.length,before+1);
    assert.equal(socket.sent.at(-1).realtimeInput.audio.mimeType,"audio/pcm;rate=16000");
    socket.message({serverContent:{inputTranscription:{text:" everyone"},outputTranscription:{text:"，各位"}}});
    assert.equal(input.at(-1),"Hello everyone");
    assert.equal(output.at(-1),"你好，各位");
    assert.equal(session.interrupt(),false);
    assert.equal(session.sendText("unsupported"),false);
    assert.equal(session.sendControl("unsupported"),false);
    assert.equal(socket.sent.length,before+1);
  }finally{await session.stop({reason:"user-stop"});}
  assert.equal(track.stopped,true);
});


test("caption-only continuous translation receives microphone transcripts without playing generated PCM",async()=>{
  resetSockets();
  const {deps,track}=makeDeps([]),input=[],speaking=[];
  const session=new CrewLive.Session({models:["gemini-4-live-translate"],translationTargetLanguage:"zh-Hant",translationCaptionsOnly:true,openingPrompt:"",deps,onInputTranscript:v=>input.push(v),onSpeaking:v=>speaking.push(v)});
  try{
    const starting=session.start(),socket=await waitForSocket(0);
    socket.open();socket.message({setupComplete:{}});await starting;
    socket.message({serverContent:{inputTranscription:{text:"Hello"},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(480).toString("base64")}}]}}});
    assert.equal(session.modelSpeaking,false);
    assert.equal(session.sources.length,0);
    assert.ok(!speaking.includes(true));
    const before=socket.sent.length;
    session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);
    assert.equal(socket.sent.length,before+1);
    socket.message({serverContent:{inputTranscription:{text:" everyone"}}});
    assert.equal(input.at(-1),"Hello everyone");
  }finally{await session.stop({reason:"user-stop"});}
  assert.equal(track.stopped,true);
});

test("dedicated transcribe receives replacement interim and final segments without a conversational turn",async()=>{
 resetSockets();
 const {deps,track}=makeDeps([]),input=[],finals=[],speaking=[];
 const session=new CrewLive.Session({models:["gemini-3.5-transcribe-live"],transcriptionOnly:true,deps,onInputTranscript:v=>input.push(v),onTranscriptTurn:turn=>finals.push(turn.input),onSpeaking:v=>speaking.push(v)});
 try{
  const starting=session.start(),socket=await waitForSocket(0);
  socket.open();
  assert.match(socket.url,/v1beta\.GenerativeService\.BidiGenerateContent/);
  assert.deepEqual(socket.sent[0],{setup:{model:"models/gemini-3.5-transcribe-live",generationConfig:{responseModalities:["TEXT"]},inputAudioTranscription:{languageCodes:[],mode:"VERBATIM"}}});
  socket.message({setupComplete:{}});await starting;
  session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);
  assert.equal(socket.sent.at(-1).realtimeInput.audio.mimeType,"audio/pcm;rate=16000");
  socket.message({serverContent:{interimInputTranscription:{text:"I go"}}});
  socket.message({serverContent:{interimInputTranscription:{text:"I went to Japan"}}});
  assert.deepEqual(input,["I go","I went to Japan"]);
  socket.message({serverContent:{inputTranscription:{text:"I went to Japan."}}});
  socket.message({serverContent:{interim_input_transcription:{text:"Last year"}}});
  socket.message({serverContent:{input_transcription:{text:"Last year."}}});
  assert.deepEqual(finals,["I went to Japan.","Last year."]);
  assert.equal(session.modelSpeaking,false);
  assert.ok(!speaking.includes(true));
  assert.equal(session.sendText("ignored"),false);
 }finally{await session.stop({reason:"user-stop"})}
 assert.equal(track.stopped,true);
});

test("single-model rolling captions resend the full block, queue audio while translating, and never play PCM",async()=>{
 resetSockets();
 const {deps,track}=makeDeps([]),captions=[],speaking=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],rollingCaptionAudio:true,manualInterruptOnly:false,maxLiveAttempts:1,maxResumeAttempts:0,deps,onRollingCaption:v=>captions.push(v),onSpeaking:v=>speaking.push(v)});
 try{
  const starting=session.start(),socket=await waitForSocket(0);
  socket.open();
  assert.equal(socket.sent[0].setup.model,"models/gemini-4-live");
  assert.deepEqual(socket.sent[0].setup.realtimeInputConfig,{automaticActivityDetection:{disabled:true},activityHandling:"NO_INTERRUPTION"});
  socket.message({setupComplete:{}});await starting;
  const mic=v=>session._handleMicFrame(new Float32Array(16000).fill(v),16000,Math.abs(v));
  mic(.1);mic(.2);
  const first=socket.sent.filter(v=>v.realtimeInput?.audio).map(v=>v.realtimeInput.audio.data);
  assert.equal(first.length,2);
  const count=socket.sent.length;
  mic(.3);mic(.4);
  assert.equal(socket.sent.length,count,"capture is queued until the previous turn completes");
  socket.message({serverContent:{inputTranscription:{text:"I went"},outputTranscription:{text:"我去了"},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(480).toString("base64")}}]},turnComplete:true}});
  assert.ok(captions.some(c=>c.source==="I went"&&c.translation==="我去了"));
  const replay=socket.sent.slice(count).filter(v=>v.realtimeInput?.audio).map(v=>v.realtimeInput.audio.data);
  assert.equal(replay.length,4);
  assert.deepEqual(replay.slice(0,2),first);
  assert.notEqual(replay[2],first[0]);
  socket.message({serverContent:{inputTranscription:{text:"I went to Japan"},outputTranscription:{text:"我去了日本"},turnComplete:true}});
  assert.deepEqual(captions.at(-1),{source:"I went to Japan",translation:"我去了日本",pending:false});
  assert.equal(session.modelSpeaking,false);assert.ok(!speaking.includes(true));assert.equal(session.sources.length,0);
  for(let i=0;i<3;i++){
   mic(.1);mic(.2);
   socket.message({serverContent:{inputTranscription:{text:"complete block "+i},outputTranscription:{text:"完整段落 "+i},turnComplete:true}});
  }
  assert.equal(session.activeAttempt.caption.frames.length,0,"the ten-second block is finalized");
  const next=socket.sent.length;mic(.3);mic(.4);
  assert.equal(socket.sent.slice(next).filter(v=>v.realtimeInput?.audio).length,2,"a new block never replays finalized audio");
  socket.message({serverContent:{inputTranscription:{text:"Next paragraph"},outputTranscription:{text:"下一段"},turnComplete:true}});
  assert.equal(captions.at(-1).translation,"完整段落 2\n\n下一段");
 }finally{await session.stop({reason:"user-stop"})}
 assert.equal(track.stopped,true);
});

test("ordinary Friend VAD and local watchdog cannot emit manual caption activities",async()=>{
 resetSockets();
 let now=1000,localPauses=0;
 const {deps,track}=makeDeps([]);
 const timing={silenceDurationMs:1200,endOfSpeechSensitivity:"END_SENSITIVITY_LOW"};
 const session=new CrewLive.Session({models:["gemini-4-live"],turnTiming:timing,turnWatchdog:true,openingPrompt:"",deps:{...deps,now:()=>now},onLocalUtteranceEnd:()=>{localPauses++}});
 try{
  const starting=session.start(),socket=await waitForSocket(0);
  socket.open();
  assert.deepEqual(socket.sent[0].setup.realtimeInputConfig,{automaticActivityDetection:{disabled:false,...timing}});
  socket.message({setupComplete:{}});await starting;
  for(let i=0;i<8;i++){now+=100;session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);}
  now+=400;session._handleMicFrame(new Float32Array(1600),16000,0);
  assert.equal(localPauses,1,"ordinary friend local pause observer remains active");
  assert.equal(socket.sent.filter(v=>v.realtimeInput?.audio).length,9);
  // Even direct accidental calls to caption helpers may not change Friend VAD.
  const attempt=session.activeAttempt;
  session._queueCaptionFrame(attempt,{audio:"AAAA",samples:32000,voiced:true});
  assert.equal(attempt.caption,undefined);
  attempt.caption={pending:false,queue:[{audio:"AAAA",samples:32000,voiced:true}],queuedSamples:32000,frames:[],samples:0,quiet:0};
  session._flushCaptionAudio(attempt,true);
  delete attempt.caption;
  assert.ok(!socket.sent.some(v=>v.realtimeInput?.activityStart||v.realtimeInput?.activityEnd),"no manual activity on ordinary Friend socket");
  socket.message({serverContent:{inputTranscription:{text:"Hello"},outputTranscription:{text:"Hi"},turnComplete:true}});
  assert.equal(session.turns.at(-1).output,"Hi");
 }finally{await session.stop({reason:"user-stop"})}
 assert.equal(track.stopped,true);
});

test("native continuous caption interpreter streams original and translated captions with source context and no replay",async()=>{
 resetSockets();
 const {deps,track}=makeDeps([]),original=[],translated=[],turns=[],speaking=[];
 const system="The other speaker speaks English and the listener understands Traditional Chinese.";
 const session=new CrewLive.Session({models:["gemini-4-live-translate"],translationTargetLanguage:"zh-Hant",translationCaptionsOnly:true,system,openingPrompt:"",deps,onInputTranscript:v=>original.push(v),onOutputTranscript:v=>translated.push(v),onTranscriptTurn:v=>turns.push(v),onSpeaking:v=>speaking.push(v)});
 try{
  const starting=session.start(),socket=await waitForSocket(0);
  socket.open();assert.deepEqual(socket.sent[0].setup.systemInstruction,{parts:[{text:system}]});
  assert.equal(socket.sent[0].setup.generationConfig.translationConfig.targetLanguageCode,"zh-Hant");
  socket.message({setupComplete:{}});await starting;
  const mic=()=>session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);
  mic();mic();
  socket.message({serverContent:{inputTranscription:{text:"Where shall"},outputTranscription:{text:"我們要"},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(480).toString("base64")}}]}}});
  assert.equal(original.at(-1),"Where shall");assert.equal(translated.at(-1),"我們要");assert.equal(turns.length,0);
  mic();socket.message({serverContent:{inputTranscription:{text:" we meet?"},outputTranscription:{text:"在哪裡見面？"}}});
  assert.equal(original.at(-1),"Where shall we meet?");assert.equal(translated.at(-1),"我們要在哪裡見面？");
  assert.equal(socket.sent.filter(v=>v.realtimeInput?.audio).length,3);
  assert.ok(!socket.sent.some(v=>v.realtimeInput?.activityEnd||v.realtimeInput?.activityStart));
  assert.equal(session.modelSpeaking,false);assert.ok(!speaking.includes(true));
  socket.message({serverContent:{turnComplete:true}});
  assert.equal(turns.at(-1).output,"我們要在哪裡見面？");
 }finally{await session.stop({reason:"user-stop"})}
 assert.equal(track.stopped,true);
});

test("interpreter direction switches both ways on the same capture graph and ignores old socket frames",async()=>{
 resetSockets();
 let micRequests=0;
 const {deps,track}=makeDeps([]),input=[],output=[],speaking=[];
 const getUserMedia=deps.getUserMedia;
 const session=new CrewLive.Session({models:["gemini-4-live-translate"],interpreterSwitchable:true,translationTargetLanguage:"zh-Hant",translationCaptionsOnly:true,maxLiveAttempts:1,maxResumeAttempts:0,system:"English to Chinese",voice:"Kore",openingPrompt:"",deps:{...deps,getUserMedia:async c=>{micRequests++;return getUserMedia(c)}},onInputTranscript:v=>input.push(v),onOutputTranscript:v=>output.push(v),onSpeaking:v=>speaking.push(v)});
 try{
  const starting=session.start(),first=await waitForSocket(0);
  first.open();first.message({setupComplete:{}});await starting;
  const stream=session.mediaStream,ctx=session.inputContext,processor=session.processor;
  const mic=()=>session._handleMicFrame(new Float32Array(1600).fill(.1),16000,.1);
  mic();first.message({serverContent:{inputTranscription:{text:"Hello"},outputTranscription:{text:"你好"}}});
  assert.equal(output.at(-1),"你好");
  const switching=session.switchInterpreter({system:"Chinese to English",voice:Promise.resolve("Kore")});
  const second=await waitForSocket(1);
  assert.equal(first.clientClose.reason,"interpreter-switch");
  const before=output.length;
  first.message({serverContent:{outputTranscription:{text:"stale"}}});
  assert.equal(output.length,before);
  second.open();
  assert.equal(second.sent[0].setup.model,"models/gemini-4-live");
  assert.equal(second.sent[0].setup.systemInstruction.parts[0].text,"Chinese to English");
  assert.equal(second.sent[0].setup.realtimeInputConfig.automaticActivityDetection.silenceDurationMs,2000);
  second.message({setupComplete:{}});assert.equal(await switching,true);
  assert.equal(session.mediaStream,stream);assert.equal(session.inputContext,ctx);assert.equal(session.processor,processor);
  mic();assert.equal(second.sent.filter(v=>v.realtimeInput?.audio).length,1);
  second.message({serverContent:{inputTranscription:{text:"你好"},outputTranscription:{text:"Hello"},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(480).toString("base64")}}]},turnComplete:true}});
  assert.equal(output.at(-1),"Hello");assert.ok(speaking.includes(true)||session.modelSpeaking);
  const reverse=session.switchInterpreter({system:"English to Chinese",voice:"Kore",translationTargetLanguage:"zh-Hant"});
  const third=await waitForSocket(2);third.open();
  assert.equal(third.sent[0].setup.model,"models/gemini-4-live-translate");
  third.message({setupComplete:{}});assert.equal(await reverse,true);
  assert.equal(session.mediaStream,stream);assert.equal(session.inputContext,ctx);assert.equal(session.processor,processor);
  mic();third.message({serverContent:{inputTranscription:{text:"Goodbye"},outputTranscription:{text:"再見"}}});
  assert.equal(output.at(-1),"再見");assert.equal(session.modelSpeaking,false);
  assert.equal(micRequests,1);assert.equal(track.stopped,false);
 }finally{await session.stop({reason:"user-stop"})}
 assert.equal(track.stopped,true);
});

test("canonical voice exchange requires server microphone transcription and completed audio response",async()=>{
  resetSockets();
  let exchanges=0;
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],deps,onVoiceExchange:()=>exchanges++});
  const starting=session.start();
  const socket=await waitForSocket(0);socket.open();socket.message({setupComplete:{}});await starting;
  const audio={modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(4800).toString("base64")}}]}};
  const complete=()=>socket.message({serverContent:{...audio,outputTranscription:{text:"Reply"},turnComplete:true}});
  try{
    complete();assert.equal(exchanges,0,"AI-only greeting");
    assert.equal(session.sendText("Typed input",true),true);
    complete();assert.equal(exchanges,0,"keyboard input");
    socket.message({serverContent:{inputTranscription:{text:"Spoken input"}}});
    complete();assert.equal(exchanges,1,"completed microphone exchange");
    complete();assert.equal(exchanges,1,"no stale microphone source");
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("mobile background stops capture, playback and socket rather than leaving a one-way call",async()=>{
  resetSockets();
  const {deps,track}=makeDeps([]),doc=new EventTarget(),win=new EventTarget(),terminals=[];
  doc.hidden=false;
  const session=new CrewLive.Session({models:["m1"],deps:{...deps,lifecycleDocument:doc,lifecycleWindow:win,mobileLifecycle:true},onTerminal:info=>terminals.push(info)});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));
  await wait();
  assert.equal(track.stopped,true);
  assert.equal(session.running,false);
  assert.equal(session.inputContext,null);
  assert.equal(session.outputContext,null);
  assert.deepEqual(socket.clientClose,{code:1000,reason:"background-hidden"});
  assert.equal(terminals.length,1);
  assert.equal(terminals[0].status,"background-hidden");
  doc.hidden=false;doc.dispatchEvent(new Event("visibilitychange"));win.dispatchEvent(new Event("focus"));
  assert.equal(MockWebSocket.instances.length,1,"returning never reopens the microphone");
});

test("desktop focus changes retain healthy capture; suspended context resumes without a new socket",async()=>{
  resetSockets();
  const {deps,track}=makeDeps([]),doc=new EventTarget(),win=new EventTarget();
  doc.hidden=false;let time=1000,resumes=0;
  const session=new CrewLive.Session({models:["m1"],deps:{...deps,now:()=>time,lifecycleDocument:doc,lifecycleWindow:win,mobileLifecycle:false}});
  const starting=session.start();
  const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  const ctx=session.inputContext;ctx.state="running";ctx.resume=async()=>{resumes++;ctx.state="running"};
  doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(session.running,true);
  assert.equal(track.stopped,false);
  ctx.state="suspended";time=2000;
  win.dispatchEvent(new Event("focus"));await wait();
  assert.equal(resumes,1);
  session._handleMicFrame(new Float32Array(320),16000,0);
  time=5000;win.dispatchEvent(new Event("focus"));
  assert.equal(session.running,true);
  assert.equal(MockWebSocket.instances.length,1);
  await session.stop();
});

test("desktop stalled PCM fails closed even with a live socket and running AudioContext",async()=>{
  resetSockets();
  const {deps,track}=makeDeps([]),doc=new EventTarget(),win=new EventTarget(),terminals=[];
  doc.hidden=false;let time=1000;
  const session=new CrewLive.Session({models:["m1"],deps:{...deps,now:()=>time,lifecycleDocument:doc,lifecycleWindow:win,mobileLifecycle:false},onTerminal:info=>terminals.push(info)});
  const starting=session.start();const socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  session.inputContext.state="running";
  time=5500;win.dispatchEvent(new Event("focus"));
  assert.equal(session.running,true);
  time=11500;win.dispatchEvent(new Event("focus"));await wait();
  assert.equal(track.stopped,true);
  assert.equal(session.running,false);
  assert.equal(terminals[0].state,"error");
  assert.match(terminals[0].status,/麥克風收音中斷/);
});


test("ordinary teacher switches automatic local VAD and manual turns on the same guest socket",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),phases=[];
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:false,turnWatchdog:true,deps,onReadingPhase:p=>phases.push(p)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const voiced=new Float32Array(960).fill(.05),quiet=new Float32Array(960);
  const feed=(n,samples,rms)=>{for(let i=0;i<n;i++)session._handleMicFrame(samples,48000,rms)};
  const count=kind=>socket.sent.filter(m=>m.realtimeInput?.[kind]).length;
  feed(10,voiced,.05);assert.equal(count("activityStart"),0);
  assert.equal(session.setAutomaticSpeaking(true),true);
  feed(5,voiced,.05);assert.equal(count("activityStart"),0,"short noise cannot start a turn");
  feed(1,quiet,0);feed(6,voiced,.05);assert.equal(count("activityStart"),1);
  assert.ok(count("audio")>=6,"preroll preserves speech");
  feed(44,quiet,0);assert.equal(count("activityEnd"),0);
  feed(1,quiet,0);assert.equal(count("activityEnd"),1);
  feed(20,voiced,.05);assert.equal(count("activityStart"),1,"no overlap while reply is pending");
  assert.equal(session.setAutomaticSpeaking(false),true,"may switch while teacher replies");
  socket.message({serverContent:{outputTranscription:{text:"Good."},turnComplete:true}});
  await wait(30);
  feed(10,voiced,.05);assert.equal(count("activityStart"),1);
  assert.equal(session.beginReading(),true);feed(10,voiced,.05);feed(60,quiet,0);assert.equal(count("activityEnd"),1,"manual pauses do not finish");
  assert.equal(session.setAutomaticSpeaking(true),true,"switch does not discard the open turn");
  feed(45,quiet,0);assert.equal(count("activityEnd"),2);
  assert.equal(MockWebSocket.instances.length,1);assert.equal(session.activeAttempt.socket,socket);
  assert.deepEqual(phases,["ready","reading","reviewing","ready","reading","reviewing"]);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("ordinary BYOK teacher refresh replaces only the socket and preserves conversation, mode and clock",async()=>{
 resetSockets();const {deps,track}=makeDeps([]),recovered=[];
 let now=1000;deps.now=()=>now;
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,automaticSpeaking:false,turnWatchdog:true,conversationReconnectDirective:()=>"English only",system:"Teacher policy",deps,onRecovered:e=>recovered.push(e)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("First question",true),true);
  socket.message({serverContent:{outputTranscription:{text:"First answer"},turnComplete:true}});
  await wait(30);
  assert.equal(session.setAutomaticSpeaking(true),true);
  assert.equal(session.sendText("Pending question",true),true);
  now=250000;
  assert.equal(session.refreshConnection(),true);
  assert.equal(session.refreshConnection(),false,"no parallel reconnect");
  assert.equal(session.ready,false);
  assert.equal(socket.clientClose.reason,"conversation-refresh");
  socket.message({serverContent:{outputTranscription:{text:"Stale answer"},turnComplete:true}});
  const next=await waitForSocket(1);next.open();
  assert.match(next.sent[0].setup.systemInstruction.parts[0].text,/First question.*First answer/);
  assert.doesNotMatch(next.sent[0].setup.systemInstruction.parts[0].text,/Pending question/,"no interrupted text in fresh setup");
  assert.match(next.sent[0].setup.systemInstruction.parts[0].text,/English only/);
  assert.deepEqual(next.sent[0].setup.sessionResumption,{});
  next.message({setupComplete:{}});await wait(5);
  assert.equal(session.ready,true);
  assert.equal(session.options.automaticSpeaking,true);
  assert.equal(track.stopped,false);
  assert.equal(session.getDurationMs(),249000);
  assert.equal(session.getTranscript().length,1);
  assert.deepEqual(recovered,[{model:"m1",resumed:false,refreshed:true}]);
  assert.equal(next.sent.some(m=>m.clientContent),false,"never replay draft or greet");
  assert.equal(session.sendText("Continue",true),true);
  next.message({serverContent:{outputTranscription:{text:"New answer"},turnComplete:true}});
  assert.deepEqual(session.getTranscript().map(t=>t.output),["First answer","New answer"]);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("ordinary BYOK teacher recovers a stalled or partial response once at 15 seconds",async()=>{
 resetSockets();const {deps,track}=makeDeps([]),timers=new Map(),terminals=[],recovered=[];
 deps.setTimeout=(fn,ms)=>{if(ms===15000){const id=Symbol();timers.set(id,fn);return id}return setTimeout(fn,ms)};
 deps.clearTimeout=id=>{if(typeof id==="symbol")timers.delete(id);else clearTimeout(id)};
 const fire=()=>{assert.equal(timers.size,1);const [id,fn]=[...timers][0];timers.delete(id);fn()};
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,turnWatchdog:true,conversationReconnectDirective:()=>"English",deps,onRecovered:e=>recovered.push(e),onTerminal:e=>terminals.push(e)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("Question",true),true);
  socket.message({serverContent:{outputTranscription:{text:"Partial"}}});
  fire();
  const next=await waitForSocket(1);next.open();next.message({setupComplete:{}});await wait(5);
  assert.equal(session.ready,true);assert.equal(track.stopped,false);
  assert.deepEqual(recovered,[{model:"m1",resumed:false,refreshed:true,automatic:true}]);
  assert.equal(session.sendText("Retry question",true),true);
  fire();await wait(10);
  assert.equal(MockWebSocket.instances.length,2);
  assert.equal(terminals[0]?.state,"error");
  assert.equal(track.stopped,true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("ordinary BYOK friend reconnects once after a network close during unsaved speech",async()=>{
 resetSockets();const {deps,track}=makeDeps([]),events=[],terminals=[];
 const session=new CrewLive.Session({models:["m1","m2"],maxLiveAttempts:2,manualSpeaking:true,automaticSpeaking:false,turnWatchdog:true,
  conversationReconnectDirective:()=>"Keep bilingual mode.",system:"Stay as Yuna.",deps,onRecovered:e=>events.push(e),onTerminal:e=>terminals.push(e)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("Completed question",true),true);
  socket.message({serverContent:{outputTranscription:{text:"Completed answer"},turnComplete:true}});
  await wait(30);
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  socket.message({serverContent:{inputTranscription:{text:"Never replay this draft"}}});
  assert.equal(session.finishReading(),true);
  socket.message({sessionResumptionUpdate:{resumable:true,newHandle:"old-fixture-handle"}});
  socket.serverClose(1006,"",false);
  const next=await waitForSocket(1);next.open();
  const system=next.sent[0].setup.systemInstruction.parts[0].text;
  assert.match(system,/Stay as Yuna/);assert.match(system,/Keep bilingual mode/);
  assert.match(system,/Completed question.*Completed answer/);
  assert.doesNotMatch(system,/Never replay this draft/);
  assert.deepEqual(next.sent[0].setup.sessionResumption,{});
  next.message({setupComplete:{}});await wait(5);
  assert.equal(session.ready,true);assert.equal(track.stopped,false);
  assert.deepEqual(session.getTranscript().map(t=>t.output),["Completed answer"]);
  assert.deepEqual(events,[{model:"m1",resumed:false,refreshed:true,automatic:true}]);
  assert.equal(next.sent.some(m=>m.clientContent||m.realtimeInput),false,"no beginning, synthetic message, or PCM replay");
  next.message({sessionResumptionUpdate:{resumable:true,newHandle:"new-fixture-handle"}});
  next.serverClose(1006,"",false);await wait(10);
  assert.equal(MockWebSocket.instances.length,2,"no second automatic recovery before a successful turn");
  assert.equal(terminals.at(-1)?.state,"error");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("rejected render_reply never sends SILENT scheduling on gemini-4-live",async()=>{
 resetSockets();
 const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["gemini-4-live"],maxLiveAttempts:1,manualSpeaking:true,deps,
  onToolCall:()=>({ok:false,error:"invalid-card"})});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("Show pronunciation",true),true);
  socket.message({toolCall:{functionCalls:[{id:"bad-card",name:"render_reply",args:{}}]}});
  assert.equal(socket.sent.at(-1).toolResponse.functionResponses[0].scheduling,undefined);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("3x consecutive phrase loop trims transcript and cuts off looped audio without affecting short drills",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[],outputs=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],maxLiveAttempts:1,deps,
  onTranscriptTurn:t=>turns.push(t),onOutputTranscript:t=>outputs.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 const pcm=Buffer.alloc(2400).toString("base64");
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},outputTranscription:{text:"Socks are definitely important for keeping your feet cozy!"}}});
  socket.message({serverContent:{outputTranscription:{text:" important for keeping your feet cozy!"}}});
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},outputTranscription:{text:" important for keeping your feet cozy!"}}});
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:pcm}}]},outputTranscription:{text:" important for keeping your feet cozy!"},turnComplete:true}});
  assert.equal(turns.length,1);
  assert.equal(turns[0].output,"Socks are definitely important for keeping your feet cozy!");
  assert.equal(session.hasPendingPlayback(),false);
  socket.message({serverContent:{outputTranscription:{text:"Repeat after me: apple, apple, apple."},turnComplete:true}});
  assert.equal(turns.length,2);
  assert.equal(turns[1].output,"Repeat after me: apple, apple, apple.");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("teacher refresh cannot reuse a metered credential",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,conversationReconnectDirective:()=>"English",deps});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.refreshConnection(),false);
  assert.equal(session.refreshConnection(true),false);
  assert.equal(MockWebSocket.instances.length,1);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});


test("teacher staged still image stays local until a voice, typed or photo-only activity",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),phases=[],sent=[],inputs=[],turns=[],voiceEnds=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,automaticSpeaking:false,turnWatchdog:true,deps,onReadingPhase:p=>phases.push(p),onVisionSent:v=>sent.push(v),onInputTranscript:v=>inputs.push(v),onTranscriptTurn:t=>turns.push(t),onVoiceActivityEnd:()=>voiceEnds.push(true)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const image={data:"YWJj",mimeType:"image/jpeg"};
  const wire=()=>socket.sent.filter(m=>m.realtimeInput?.activityStart||m.realtimeInput?.activityEnd||m.realtimeInput?.video||m.realtimeInput?.audio);
  const settle=async(text)=>{socket.message({serverContent:{outputTranscription:{text},turnComplete:true}});await wait(30);assert.equal(session.activeAttempt.readingPending,false)};
  assert.equal(session.sendImage(image,{stage:true}),true);
  assert.equal(wire().length,0);assert.equal(sent.length,0);
  assert.equal(session.sendImage(null,{clear:true}),true);
  assert.equal(session.sendImage(null,{usePending:true,prompt:"Describe"}),false);
  assert.equal(session.sendImage(image,{stage:true}),true);
  const replacement={data:"eHl6",mimeType:"image/jpeg"};
  assert.equal(session.sendImage(replacement,{stage:true}),true);
  assert.equal(wire().length,0,"repeated attachment replaces locally without sending");
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.ok(wire()[0].realtimeInput.activityStart);
  assert.equal(wire()[1].realtimeInput.video.data,replacement.data);
  assert.equal(wire()[1].realtimeInput.text,undefined);
  assert.ok(wire()[2].realtimeInput.audio,"the latest still precedes the first PCM frame");
  assert.equal(sent.length,1,"attachment is consumed before speech ends");
  assert.equal(session.sendImage(image,{stage:true}),false,"a late tap cannot replace the already-started voice turn");
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(session.finishReading(),true);
  assert.equal(voiceEnds.length,1);
  assert.equal(wire().filter(m=>m.realtimeInput.video).length,1);
  assert.ok(wire().at(-2).realtimeInput.audio);
  assert.deepEqual(wire().at(-1),{realtimeInput:{activityEnd:{}}});
  assert.equal(sent.length,1);assert.equal(sent[0].staged,true);
  assert.equal(session.beginReading(),false);assert.equal(session.sendImage(null,{usePending:true}),false);
  socket.message({serverContent:{inputTranscription:{text:"What is this?"}}});
  await settle("This is soup.");
  assert.equal(turns.at(-1).input,"What is this?");
  const nextTurnOffset=wire().length;
  assert.equal(session.sendImage(image,{stage:true}),true);
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(session.finishReading(),true);
  const nextTurn=wire().slice(nextTurnOffset).map(m=>m.realtimeInput);
  assert.ok(nextTurn[0].activityStart);
  assert.equal(nextTurn[1].video.data,image.data,"second turn uses photo B, never photo A");
  assert.ok(nextTurn[2].audio);
  assert.equal(nextTurn.filter(m=>m.video).length,1);
  assert.ok(nextTurn.at(-1).activityEnd);
  await settle("Second photo.");
  assert.equal(session.sendText("Next question without a photo",true),true);
  assert.equal(wire().filter(m=>m.realtimeInput.video).length,2,"no implicit reuse of the prior image");
  await settle("Next answer.");
  assert.equal(session.sendImage(image,{stage:true}),true);
  assert.equal(session.sendText("What is the price?",true),true);
  const checkPhotoTurn=prompt=>{
    const content=socket.sent.at(-1).clientContent;
    assert.equal(content.turnComplete,true);
    assert.equal(content.turns.length,1);
    const [{role,parts}]=content.turns;
    assert.equal(role,"user");
    assert.equal(parts.length,2);
    assert.deepEqual(parts[0].inlineData,{data:image.data,mimeType:image.mimeType});
    assert.ok(parts[1].text.endsWith(prompt));
  };
  checkPhotoTurn("What is the price?");
  assert.equal(inputs.at(-1),"What is the price?");
  assert.equal(session.beginReading(),false);await settle("It costs ten dollars.");
  assert.equal(turns.at(-1).input,"What is the price?");
  assert.equal(session.sendImage(image,{stage:true}),true);
  const beforePhoto=socket.sent.length;
  assert.equal(session.sendImage(null,{usePending:true,prompt:"Describe this photo"}),true);
  assert.equal(socket.sent.length,beforePhoto+1);
  checkPhotoTurn("Describe this photo");
  assert.equal(session.beginReading(),false);
  assert.equal(session.sendImage(null,{usePending:true}),false);
  assert.equal(voiceEnds.length,2,"photo-only and typed activities do not invent voice recognition");
  await settle("A bowl of soup.");
  assert.equal(turns.at(-1).input,"");assert.equal(sent.length,4);
  assert.equal(session.setAutomaticSpeaking(true),true);
  const autoOffset=wire().length;
  assert.equal(session.sendImage(image,{stage:true}),true);
  const voiced=new Float32Array(960).fill(.05),quiet=new Float32Array(960);
  for(let i=0;i<6;i++)session._handleMicFrame(voiced,48000,.05);
  for(let i=0;i<45;i++)session._handleMicFrame(quiet,48000,0);
  const autoTurn=wire().slice(autoOffset).map(m=>m.realtimeInput);
  assert.ok(autoTurn[0].activityStart);
  assert.equal(autoTurn[1].video.data,image.data,"automatic VAD attaches before the audio preroll");
  assert.equal(autoTurn[1].text,undefined);
  assert.ok(autoTurn[2].audio);
  assert.equal(autoTurn.filter(m=>m.video).length,1);
  assert.deepEqual(wire().at(-1),{realtimeInput:{activityEnd:{}}});
  assert.equal(voiceEnds.length,3);assert.equal(sent.length,5);
  await settle("Another photo.");
  assert.equal(MockWebSocket.instances.length,1);
  assert.equal(session.setAutomaticSpeaking(false),true);
  assert.equal(session.beginReading(),true);assert.equal(phases.at(-1),"reading");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("microphone observer uses gated PCM and worklet RMS without changing the manual turn",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),levels=[];
 const session=new CrewLive.Session({models:["m1"],manualSpeaking:true,automaticSpeaking:false,deps});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const off=session.observeInputLevel(value=>levels.push(value));
  const samples=new Float32Array(960).fill(.05);
  session._handleMicFrame(samples,48000);
  assert.deepEqual(levels,[],"closed mic stays quiet");
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(samples,48000);
  session._handleMicFrame(samples,48000,.004);
  session._handleMicFrame(samples,48000,.5);
  assert.ok(levels[0]>0&&levels[0]<1);
  assert.deepEqual(levels.slice(1),[0,1]);
  off();
  const detach=session.observeInputLevel(()=>{throw new Error("observer")});
  session._handleMicFrame(samples,48000,.05);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,4);
  assert.equal(levels.length,3);
  detach();
  session.observeInputLevel(value=>levels.push(value));
  assert.equal(session.finishReading(),true);
  assert.equal(levels.at(-1),0);
  levels.length=0;
  session.setMicMuted(true);
  session._handleMicFrame(samples,48000,.5);
  assert.deepEqual(levels,[0]);
  assert.equal(MockWebSocket.instances.length,1);
  levels.length=0;
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
 assert.deepEqual(levels,[0]);
});

test("consecutive photos recover a silent second turn once without resending media",async()=>{
  resetSockets();
  const {deps}=makeDeps([]),timers=new Map(),sent=[],turns=[];
  deps.setTimeout=(fn,ms)=>{
    if(ms!==8000&&ms!==20000)return setTimeout(fn,ms);
    const id=Symbol();timers.set(id,{fn:()=>{timers.delete(id);fn()},ms});return id;
  };
  deps.clearTimeout=id=>{if(typeof id==="symbol")timers.delete(id);else clearTimeout(id)};
  const session=new CrewLive.Session({models:["m1"],manualSpeaking:true,turnWatchdog:true,deps,
    onVisionSent:event=>sent.push(event),onTranscriptTurn:turn=>turns.push(turn)});
  const starting=session.start(),socket=await waitForSocket(0);
  const send=data=>{
    assert.ok(session.sendImage({data,mimeType:"image/jpeg"},{stage:true}));
    assert.ok(session.sendImage(null,{usePending:true,prompt:"Describe"}));
    return timers.get(session.activeAttempt.photoReplyTimer).fn;
  };
  const respond=async text=>{
    socket.message({serverContent:{outputTranscription:{text},turnComplete:true}});
    await wait(30);
    assert.equal(session.activeAttempt.readingPending,false);
    assert.equal(timers.size,0);
  };
  try{
    socket.open();socket.message({setupComplete:{}});await starting;
    const stale=send("YWJj");
    await respond("Soup");
    const retry=send("eHl6"),before=socket.sent.length;
    assert.equal(socket.sent.at(-1).clientContent.turns[0].parts[0].inlineData.data,"eHl6");
    socket.message({serverContent:{turnComplete:true}});
    await wait(20);
    stale();assert.equal(socket.sent.length,before);
    retry();retry();
    assert.equal(socket.sent.length,before+1);
    const {turns:requests,turnComplete}=socket.sent.at(-1).clientContent;
    assert.ok(turnComplete);
    assert.deepEqual(Object.keys(requests[0].parts[0]),["text"]);
    assert.match(requests[0].parts[0].text,/NEW PHOTO 2/);
    assert.equal(sent.length,2);
    await respond("Noodles");
    assert.deepEqual(turns.map(t=>t.output),["Soup","Noodles"]);
    const canceled=send("YWJj");
    assert.ok(session.interrupt());
    const count=socket.sent.length;canceled();assert.equal(socket.sent.length,count);
    assert.equal(MockWebSocket.instances.length,1);
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("camera-shutter draft only accompanies real speech, once per turn in manual and automatic modes",async()=>{
 for(const automaticSpeaking of [false,true]){
  resetSockets();
  const {deps}=makeDeps([]),seen=[];
  const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,manualSpeaking:true,automaticSpeaking,deps,onVisionSent:photo=>seen.push(photo)});
  const starting=session.start(),socket=await waitForSocket(0);
  try{
   socket.open();socket.message({setupComplete:{}});await starting;
   const photo=data=>({data,mimeType:"image/jpeg"});
   const stage=data=>session.sendImage(photo(data),{stage:true,voiceOnly:true});
   const photos=()=>socket.sent.filter(m=>m.realtimeInput?.video).map(m=>m.realtimeInput.video.data);
   const settle=async()=>{socket.message({serverContent:{outputTranscription:{text:"Okay."},turnComplete:true}});await wait(30)};
   const quiet=new Float32Array(960),voiced=new Float32Array(960).fill(.05);
   assert.equal(stage("YQ=="),true);assert.equal(stage("Yg=="),true);
   assert.equal(session.sendImage(null,{usePending:true}),false);
   assert.equal(session.sendText("Typed without a photo",true),true);
   assert.equal(socket.sent.at(-1).clientContent.turns[0].parts.length,1);
   await settle();
   if(!automaticSpeaking)assert.equal(session.beginReading(),true);
   for(let i=0;i<7;i++)session._handleMicFrame(quiet,48000,0);
   assert.deepEqual(photos(),[]);assert.equal(seen.length,0);
   if(!automaticSpeaking){assert.equal(session.finishReading(),true);await settle();assert.equal(session.beginReading(),true)}
   const index=socket.sent.length;
   for(let i=0;i<6;i++)session._handleMicFrame(voiced,48000,.05);
   assert.deepEqual(photos(),["Yg=="]);
   const output=socket.sent.slice(index);
   const still=output.findIndex(m=>m.realtimeInput?.video);
   assert.equal(output[still].realtimeInput.text,undefined);
   assert.ok(output[still+1].realtimeInput.audio);
   assert.equal(stage("Yw=="),true,"a shot during speech waits for the next turn");
   for(let i=0;i<6;i++)session._handleMicFrame(voiced,48000,.05);
   assert.deepEqual(photos(),["Yg=="]);
   if(automaticSpeaking){for(let i=0;i<48;i++)session._handleMicFrame(quiet,48000,0)}
   else assert.equal(session.finishReading(),true);
   assert.deepEqual(photos(),["Yg=="]);await settle();
   if(!automaticSpeaking)assert.equal(session.beginReading(),true);
   for(let i=0;i<6;i++)session._handleMicFrame(voiced,48000,.05);
   assert.deepEqual(photos(),["Yg==","Yw=="]);assert.equal(seen.length,2);
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
 }
});

test("teacher can retry two untranscribed voice turns without reloading or losing a late reply",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),events=[],turns=[];
 let retry=false;
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:true,
  turnWatchdog:true,deps,onVoiceActivityEnd:()=>{retry=false},canRetrySpeech:()=>retry,onTurnWatchdog:p=>events.push(p),onTranscriptTurn:t=>turns.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const voiced=new Float32Array(960).fill(.05),quiet=new Float32Array(960);
  const feed=(n,frame)=>{for(let i=0;i<n;i++)session._handleMicFrame(frame,48000,frame[0])};
  const speak=()=>{feed(8,voiced);feed(46,quiet)};
  const starts=()=>socket.sent.filter(m=>m.realtimeInput?.activityStart).length;
  speak();assert.equal(starts(),1);
  socket.message({serverContent:{turnComplete:true}});await wait(25);
  assert.equal(session.activeAttempt.readingPending,false);assert.deepEqual(events,["no-transcript"]);
  speak();feed(10,voiced);assert.equal(starts(),2);
  retry=true; // The existing 8s UI timer has offered a retry.
  assert.equal(turns.length,0);assert.equal(starts(),2);
  feed(8,voiced);assert.equal(starts(),3);
  socket.message({serverContent:{interrupted:true,turnComplete:true}});
  feed(46,quiet);
  socket.message({serverContent:{inputTranscription:{text:"Again"}}});
  retry=true;feed(10,voiced);assert.equal(starts(),3,"real input blocks a stale retry hint");
  socket.message({serverContent:{outputTranscription:{text:"Yes"},turnComplete:true}});await wait(25);
  assert.equal(turns[0]?.input,"Again");assert.equal(turns[0]?.output,"Yes");
  speak();retry=true;
  socket.message({serverContent:{outputTranscription:{text:"Late"},turnComplete:true}});await wait(25);
  assert.equal(turns[1]?.output,"Late");assert.equal(starts(),4);
  assert.equal(MockWebSocket.instances.length,1);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("teacher recovers recognized unanswered speech, stalled output and input-only completion on one metered socket",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),events=[],timers=new Map(),turns=[];
 let now=100;
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:true,
  turnWatchdog:true,deps:{...deps,now:()=>now},onVoiceActivityEnd:()=>{},onTurnWatchdog:p=>events.push(p),onTranscriptTurn:t=>turns.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const original=session._deps.setTimeout,clear=session._deps.clearTimeout;
  session._deps.setTimeout=(fn,ms)=>{if(ms>10000)return original(fn,ms);const id=Symbol();timers.set(id,{fn,ms});return id};
  session._deps.clearTimeout=id=>{if(!timers.delete(id))clear(id)};
  const tick=ms=>{const id=session.activeAttempt.progressTimer,t=timers.get(id);assert.equal(t?.ms,ms);timers.delete(id);now+=ms;t.fn()};
  const feed=(n,rms)=>{const frame=new Float32Array(960).fill(rms);for(let i=0;i<n;i++)session._handleMicFrame(frame,48000,rms)};
  const starts=()=>socket.sent.filter(m=>m.realtimeInput?.activityStart).length;
  const send=serverContent=>socket.message({serverContent});
  feed(8,.05);feed(46,0);send({inputTranscription:{text:"Question"}});
  feed(8,.05);assert.equal(starts(),1);
  tick(10000);assert.deepEqual(events,["no-reply"]);assert.equal(starts(),1);
  feed(8,.05);assert.equal(starts(),2);
  send({interrupted:true,turnComplete:true});feed(46,0);
  send({inputTranscription:{text:"Retry"}});
  send({outputTranscription:{text:"Part"}});
  session.modelSpeaking=true;session.outputWorkletPending=true;
  tick(10000);assert.equal(events.length,1,"never interrupt queued playback");
  session.outputWorkletPending=false;tick(1000);
  assert.equal(session.modelSpeaking,false);assert.deepEqual(events,["no-reply","no-reply"]);
  send({outputTranscription:{text:" two"},turnComplete:true});await wait(25);
  assert.equal(turns[0].input,"Retry");assert.match(turns[0].output,/two/);
  feed(8,.05);send({inputTranscription:{text:"Third"}});feed(46,0);send({turnComplete:true});
  assert.equal(session.activeAttempt.readingPending,false);
  assert.equal(session.activeAttempt.progressTimer,null);
  assert.equal(events.length,3);assert.equal(turns[1].input,"Third");
  feed(8,.05);assert.equal(starts(),4);assert.equal(MockWebSocket.instances.length,1);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("teacher diagnostics retain boundaries across retries without text, audio, credentials or close reasons",async()=>{
 resetSockets();
 const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"private-ticket",manualSpeaking:true,
  turnWatchdog:true,deps,onVoiceActivityEnd:()=>{}});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const send=serverContent=>socket.message({serverContent});
  const speak=()=>{
   assert.ok(session.beginReading());
   session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
   assert.ok(session.finishReading());
   send({inputTranscription:{text:"private-question"}});
   send({inputTranscription:{text:"private-followup"}});
  };
  speak();send({generationComplete:true,turnComplete:true});
  await wait(20);
  assert.equal(CrewLive.hasVoiceLog(),true);
  assert.match(CrewLive.getVoiceLog(),/speech-end attempt=1 ws=1[^\n]*sentMs=20 voicedMs=20\n[^\n]+input-transcript attempt=1\n[^\n]+generation-complete attempt=1\n[^\n]+turn-complete attempt=1\n[^\n]+empty-turn attempt=1/);
  speak();
  const data=Buffer.alloc(4800,7).toString("base64");
  send({outputTranscription:{text:"private-reply"},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data}}]},turnComplete:true});
  await wait(20);
  const log=CrewLive.getVoiceLog().split(" start ").pop();
  assert.equal(log.match(/input-transcript/g).length,2);
  assert.match(log,/output-transcript[\s\S]+audio-received[\s\S]+playback-scheduled/);
  socket.serverClose(1006,"private-reason",false);
  await wait(15);
  assert.match(CrewLive.getVoiceLog(),/socket-close 1006/);
  assert.doesNotMatch(CrewLive.getVoiceLog(),/private-|BwcHBwcH/);
  for(let i=0;i<245;i++)session._state("connecting");
  assert.equal(CrewLive.getVoiceLog().split("\n").length,241);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

for(const toolOnly of [true,false])test("teacher speech retry accepts fresh audio without another canceled turn boundary after "+(toolOnly?"tool-only completion":"two untranscribed turns"),async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[],phases=[],outputs=[];
 let retry=false,now=100;
 const session=new CrewLive.Session({models:["gemini-4-live"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:true,
  turnWatchdog:true,deps:{...deps,now:()=>now},onVoiceActivityEnd:()=>{retry=false},canRetrySpeech:()=>retry,
  onTurnWatchdog:p=>phases.push(p),onToolCall:()=>({ok:true,displayed:true}),onTranscriptTurn:t=>turns.push(t),onOutputTranscript:t=>outputs.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const send=serverContent=>socket.message({serverContent});
  const feed=(n,rms)=>{const frame=new Float32Array(960).fill(rms);for(let i=0;i<n;i++)session._handleMicFrame(frame,48000,rms)};
  const speak=()=>{feed(8,.05);feed(46,0)};
  const audio={parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(2400).toString("base64")}}]};
  speak();
  if(toolOnly){
   const original=session._deps.setTimeout;
   let tick;
   session._deps.setTimeout=(fn,ms)=>{if(ms!==10000)return original(fn,ms);tick=fn;return 123};
   send({inputTranscription:{text:"First"}});
   socket.message({toolCall:{functionCalls:[{id:"display",name:"render_reply",args:{}}]}});
   send({generationComplete:true,turnComplete:true});
   now+=10000;tick();session._deps.setTimeout=original;
   assert.deepEqual(phases,["no-reply"]);
  }else{
   retry=true;speak();retry=true;
  }
  feed(8,.05);
  send({outputTranscription:{text:"Canceled"},modelTurn:audio});
  feed(46,0);
  send({outputTranscription:{text:"Still canceled"},modelTurn:audio});
  assert.equal(session.hasPendingPlayback(),false);
  assert.deepEqual(outputs,[]);
  assert.match(CrewLive.getVoiceLog().split(" start ").pop(),/output-suppress-reason reason=[^\n]*interrupt/);
  send({inputTranscription:{text:"Fresh speech"}});
  send({outputTranscription:{text:"Answer"},modelTurn:audio});
  assert.deepEqual(outputs,["Answer"]);
  assert.equal(session.currentTurnHadAudio,true);
  socket.message({toolCall:{functionCalls:[{id:"after",name:"render_reply",args:{}}]}});
  assert.equal(socket.sent.at(-1).toolResponse.functionResponses[0].scheduling,"SILENT");
  send({generationComplete:true,turnComplete:true});
  assert.deepEqual(turns.map(t=>[t.input,t.output]),[["Fresh speech","Answer"]]);
  assert.equal(MockWebSocket.instances.length,1);
  assert.equal(socket.sent.filter(m=>m.realtimeInput?.activityStart).length,toolOnly?2:3);
  assert.equal(socket.sent.some(m=>m.clientContent),false);
  if(toolOnly)assert.notEqual(socket.sent.find(m=>m.toolResponse).toolResponse.functionResponses[0].scheduling,"SILENT");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("a late canceled completion cannot claim a newly recognized teacher retry",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[];
 let retry=false;
 const session=new CrewLive.Session({models:["m1"],manualSpeaking:true,turnWatchdog:true,deps,
  onVoiceActivityEnd:()=>{retry=false},canRetrySpeech:()=>retry,onTranscriptTurn:t=>turns.push(t),continuationKind:"time"});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const finish=()=>{session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);assert.ok(session.finishReading())};
  assert.ok(session.beginReading());finish();
  retry=true;assert.ok(session.interrupt());finish();
  const send=serverContent=>socket.message({serverContent});
  send({inputTranscription:{text:"Second"}});
  send({outputTranscription:{text:"Stale"},turnComplete:true});
  assert.equal(turns.length,0);
  send({outputTranscription:{text:"New"},turnComplete:true});
  assert.equal(turns.length,1);
  assert.equal(turns[0].input,"Second");assert.equal(turns[0].output,"New");
  assert.match(CrewLive.getVoiceLog().split(" start ").pop(),/time-continuation/);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("confirmed teacher time cutoff drains queued sound and ignores a drain after hangup",async()=>{
 for(const cancel of [false,true]){
  resetSockets();
  const {deps}=makeDeps([]),ends=[];
  const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,
   deps,drainAtCutoff:()=>true,onVoiceActivityEnd:()=>{},onTerminal:e=>ends.push(e)});
  const starting=session.start(),socket=await waitForSocket(0);
  socket.open();socket.message({setupComplete:{}});await starting;
  assert.equal(session.sendText("Question",true),true);
  socket.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(4800).toString("base64")}}]}}});
  assert.ok(session.hasPendingPlayback());
  let drain;
  session.waitForPlaybackDrain=ms=>{assert.equal(ms,2500);return new Promise(resolve=>{drain=resolve})};
  socket.serverClose(1000);
  assert.equal(session.ready,false);assert.equal(ends.length,0);
  if(cancel)await session.stop({emitTerminal:false});
  drain();await wait(20);
  assert.equal(ends.length,cancel?0:1);assert.equal(session.running,false);
 }
 CrewLive.logVoiceHandoff("private data",50);
 CrewLive.logVoiceHandoff("ready",129.6);
 assert.match(CrewLive.getVoiceLog(),/handoff \+130ms ready/);
 assert.doesNotMatch(CrewLive.getVoiceLog(),/private data/);
});

for(const outcome of ["missing","manual-after-retry","short","short-manual","recognized","answered","muted","busy","long","stopped","replaced","tool","late","photo","disabled"]){
 test("teacher bounded speech retry: "+outcome,async()=>{
  resetSockets();
  const {deps}=makeDeps([]),timers=[],turns=[],phases=[];
  let now=100;
  const session=new CrewLive.Session({models:["gemini-4-live"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:true,
   turnWatchdog:true,retryUnheardSpeech:outcome!=="disabled",onVoiceActivityEnd:()=>{},onTranscriptTurn:t=>turns.push(t),onTurnWatchdog:p=>phases.push(p),
   deps:{...deps,now:()=>now,setTimeout(fn,ms){if(ms!==4000)return setTimeout(fn,ms);timers.push(fn);return 12345}}});
  const starting=session.start(),socket=await waitForSocket(0);
  try{
   socket.open();socket.message({setupComplete:{}});await starting;
   const feed=(n,rms)=>{const frame=new Float32Array(960).fill(rms);for(let i=0;i<n;i++)session._handleMicFrame(frame,48000,rms)};
   const send=serverContent=>socket.message({serverContent});
   const attempt=session.activeAttempt;
   feed(outcome==="long"?310:outcome.startsWith("short")?18:51,.05);feed(46,0);
   const audio=messages=>messages.filter(m=>m.realtimeInput?.audio).map(m=>m.realtimeInput.audio.data);
   const original=audio(socket.sent);
   assert.ok(original.length>45);
   if(outcome==="recognized")send({inputTranscription:{text:"one coffee"}});
   if(outcome==="answered")send({outputTranscription:{text:"Already answered"}});
   if(outcome==="muted"){session.setMicMuted(true);session.setMicMuted(false)}
   if(outcome==="busy")socket.bufferedAmount=987;
   if(outcome==="stopped")await session.stop({silentStatus:true,emitTerminal:false});
   if(outcome==="replaced")assert.ok(session.interrupt());
   if(outcome==="tool")socket.message({toolCall:{functionCalls:[{name:"render_reply",id:"a",args:{}}]}});
   if(outcome==="photo")assert.ok(session.sendVideoFrame({data:"AAAA",mimeType:"image/jpeg"}));
   const before=socket.sent.length;
   now+=outcome==="late"?9000:4000;
   for(const tick of timers.slice()){tick();tick()}
   assert.ok(!attempt.unheard);
   if(outcome.startsWith("short")){
    assert.equal(socket.sent.length,before,"do not replay short unrecognized speech");
    assert.deepEqual(phases,["no-transcript"]);
    assert.equal(attempt.turnWatchdogTimer,null);
    if(outcome==="short-manual"){
      assert.ok(session.retryVoiceTurn());
      feed(18,.05);
      if(attempt.readingOpen)assert.ok(session.finishReading());
    }
    send({inputTranscription:{text:"yes"}});
    send({outputTranscription:{text:"Great!"}});
    send({turnComplete:true});
    assert.equal(turns.length,1);
    assert.equal(turns[0].output,"Great!");
    assert.doesNotMatch(CrewLive.getVoiceLog().split(" start ").pop(),/speech-resubmitted/);
    return;
   }
   if(outcome!=="missing"&&outcome!=="manual-after-retry"){
    assert.equal(socket.sent.length,before);
    const reason={busy:"buffered",late:"expired"}[outcome];
    if(reason)assert.match(CrewLive.getVoiceLog().split(" start ").pop(),new RegExp("speech-retry-blocked reason=[^\\n]*"+reason));
    return;
   }
   const replay=socket.sent.slice(before);
   assert.equal(timers.length,1);
   assert.ok(replay[0].realtimeInput.activityStart);
   assert.deepEqual(audio(replay),original);
   assert.ok(replay.at(-1).realtimeInput.activityEnd);
   if(outcome==="manual-after-retry"){
    assert.ok(session.interrupt());
    feed(12,.05);
    if(attempt.readingOpen)assert.ok(session.finishReading());
   }
   send({inputTranscription:{text:"one coffee"}});
   send({outputTranscription:{text:"What size?"}});
   send({turnComplete:true});
   assert.equal(turns.length,1);
   assert.equal(turns[0].input,"one coffee");
   assert.equal(turns[0].output,"What size?");
   const log=CrewLive.getVoiceLog();
   assert.match(log,/speech-resubmitted/);
   assert.ok(!log.includes(original[0])&&!log.includes("one coffee"));
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
 });
}

test("teacher caption hints affect only input transcription and respect constrained Live 4 setup",async()=>{
 for(const [model,extra,enabled] of [
  ["gemini-4-live",{},true],["gemini-3.8-live",{},true],
  ["gemini-4-live",{guestAccessToken:"ephemeral-test"},false],
  ["gemini-3.1-flash-live-preview",{},false]
 ]){
  resetSockets();const {deps}=makeDeps([]);
  const teacherCaptionLanguages=["zh-TW","en-US"];
  const session=new CrewLive.Session({models:[model],teacherCaptionLanguages,deps,...extra});
  const starting=session.start(),socket=await waitForSocket(0);socket.open();
  const setup=socket.sent[0].setup;
  assert.deepEqual(setup.inputAudioTranscription,enabled?{languageCodes:teacherCaptionLanguages}:{});
  assert.deepEqual(setup.outputAudioTranscription,{});
  assert.equal("languageCode" in setup.generationConfig.speechConfig,false);
  socket.message({setupComplete:{}});await starting;
  await session.stop({silentStatus:true,emitTerminal:false});
 }
});

test("rejected teacher ASR hints retry once without changing model or removing tools",async()=>{
 resetSockets();const {deps}=makeDeps([]);
 const session=new CrewLive.Session({models:["gemini-4-live"],teacherCaptionLanguages:["zh-TW","en-US"],
  tools:[{googleSearch:{}}],maxLiveAttempts:1,deps});
 const starting=session.start(),first=await waitForSocket(0);first.open();
 first.message({error:{code:400,status:"INVALID_ARGUMENT",message:"unsupported languageCodes"}});
 const retry=await waitForSocket(1);retry.open();
 assert.deepEqual(retry.sent[0].setup,{...first.sent[0].setup,inputAudioTranscription:{}});
 retry.message({setupComplete:{}});await starting;
 assert.equal(MockWebSocket.instances.length,2);
 await session.stop({silentStatus:true,emitTerminal:false});
});

test("copyable teacher diagnostics distinguish configured compression from provider usage",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({
    models:["gemini-4-live"],guestAccessToken:"private-grant-test",
    system:"private-system-test",compactContext:true,
    manualSpeaking:true,automaticSpeaking:true,onVoiceActivityEnd:()=>{},deps,
  });
  const starting=session.start(),socket=await waitForSocket(0);
  try{
    socket.open();
    assert.deepEqual(socket.sent[0].setup.contextWindowCompression,{triggerTokens:"9500",slidingWindow:{targetTokens:"5500"}});
    socket.message({setupComplete:{}});
    await starting;
    socket.message({usageMetadata:{promptTokenCount:9600,candidatesTokenCount:64,cachedContentTokenCount:0,totalTokenCount:9664}});
    socket.message({usageMetadata:{promptTokenCount:9600,candidatesTokenCount:64,cachedContentTokenCount:0,totalTokenCount:9664}});
    socket.message({usage_metadata:{prompt_token_count:5501,response_token_count:8,total_token_count:-1,thoughts_token_count:"private-field-test"}});
    socket.message({sessionResumptionUpdate:{resumable:true,newHandle:"private-handle-test"}});
    socket.message({serverContent:{waitingForInput:true,outputTranscription:{text:"private-transcript-test"}}});
    const log=CrewLive.getVoiceLog();
    assert.match(log,/Koolo teacher voice v3/);
    assert.match(log,/context-config mode=bounded trigger=9500 target=5500 attempt=1/);
    assert.equal(log.match(/context-usage prompt=9600 reply=64 total=9664 cached=0 contextProfile=bounded source=grant attempt=1/g)?.length,1);
    assert.match(log,/context-usage prompt=5501 reply=8 promptDelta=-4099 contextProfile=bounded source=grant attempt=1/);
    assert.match(log,/server-waiting-for-input/);
    assert.match(log,/resumption-resumable=true/);
    assert.doesNotMatch(log,/private-(grant|system|field|handle|transcript)-test|total=-1|compact-(started|completed)/);
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("compression logging leaves provider defaults and speech path unchanged",async()=>{
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["gemini-4-live"],manualSpeaking:true,automaticSpeaking:true,onVoiceActivityEnd:()=>{},deps});
  const starting=session.start(),socket=await waitForSocket(0);
  try{
    socket.open();
    assert.deepEqual(socket.sent[0].setup.contextWindowCompression,{slidingWindow:{}});
    socket.message({setupComplete:{}});
    await starting;
    const frame=new Float32Array(960).fill(.06);
    for(let i=0;i<20;i++)session._handleMicFrame(frame,48000,.06);
    assert.ok(session.finishReading());
    const log=CrewLive.getVoiceLog();
    assert.match(log,/context-config mode=provider-default attempt=1/);
    assert.match(log,/speech-end .*sentMs=[1-9][0-9]* voicedMs=[1-9][0-9]*/);
    assert.doesNotMatch(log,/context-config mode=provider-default trigger=/);
    socket.message({usageMetadata:{promptTokenCount:12345}});
    assert.match(CrewLive.getVoiceLog(),/context-usage prompt=12345 contextProfile=provider-default source=byok attempt=1/);
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("ordinary automatic calls keep beginner pauses open without changing default or explicit push-to-talk",async()=>{
 for(const [autoSilenceDurationMs,endAfter,automaticSpeaking] of [[undefined,45,true],[2000,100,true],[1400,70,true],[2000,100,false]]){
  resetSockets();
  const {deps}=makeDeps([]);
  const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking,autoSilenceDurationMs,deps});
  const starting=session.start(),socket=await waitForSocket(0);
  try{
   socket.open();socket.message({setupComplete:{}});await starting;
   const voiced=new Float32Array(960).fill(.05),quiet=new Float32Array(960);
   const feed=(n,frame)=>{for(let i=0;i<n;i++)session._handleMicFrame(frame,48000,frame[0])};
   const boundaries=()=>socket.sent.filter(m=>m.realtimeInput?.activityEnd).length;
   if(!automaticSpeaking)assert.equal(session.beginReading(),true);
   feed(8,voiced);feed(endAfter-1,quiet);
   assert.equal(boundaries(),0);
   if(automaticSpeaking){
    feed(3,voiced);feed(endAfter-1,quiet);assert.equal(boundaries(),0,"resumed speech resets the pause");
    feed(1,quiet);assert.equal(boundaries(),1);
   }else{
    feed(150,quiet);assert.equal(boundaries(),0);
    assert.equal(session.finishReading(),true);assert.equal(boundaries(),1);
   }
  }finally{await session.stop({silentStatus:true,emitTerminal:false})}
 }
});

test("explicit say-again opens one fresh metered voice activity, with no resend or reconnect",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[];
 let canRetry=false;
 const session=new CrewLive.Session({models:["m1"],guestAccessToken:"test-grant",manualSpeaking:true,automaticSpeaking:false,
  turnWatchdog:true,deps,canRetrySpeech:()=>canRetry,onVoiceActivityEnd:()=>{},onTranscriptTurn:t=>turns.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const feed=()=>{for(let i=0;i<12;i++)session._handleMicFrame(new Float32Array(960).fill(.06),48000,.06)};
  assert.equal(session.beginReading(),true);feed();assert.equal(session.finishReading(),true);
  const before=socket.sent.length;
  assert.equal(session.retryVoiceTurn(),false,"ordinary reply wait remains untouched");
  canRetry=true;
  session.activeAttempt.readingToolPending=true;
  assert.equal(session.retryVoiceTurn(),false);
  session.activeAttempt.readingToolPending=false;
  session.modelSpeaking=true;
  assert.equal(session.retryVoiceTurn(),false,"a late reply takes priority over a stale button");
  session.modelSpeaking=false;
  assert.equal(session.retryVoiceTurn(),true);
  assert.equal(session.retryVoiceTurn(),false,"double tap must not open a second activity");
  assert.deepEqual(socket.sent.slice(before),[{realtimeInput:{activityStart:{}}}]);
  socket.message({serverContent:{interrupted:true,turnComplete:true}});
  feed();assert.equal(session.finishReading(),true);
  socket.message({serverContent:{inputTranscription:{text:"A new recording"}}});
  socket.message({serverContent:{outputTranscription:{text:"I heard you"}}});
  socket.message({serverContent:{turnComplete:true}});
  await wait(25);
  assert.equal(MockWebSocket.instances.length,1);
  assert.equal(turns.length,1);
  assert.equal(turns[0].input,"A new recording");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("manual controls never become learner transcripts, including partial and cumulative echoes",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),inputs=[],turns=[],results=[],exchanges=[];
 const session=new CrewLive.Session({models:["m1"],manualSpeaking:true,trackTextTurns:true,turnWatchdog:true,deps,
  includeVoiceInputEvidence:true,onInputTranscript:t=>inputs.push(t),onTranscriptTurn:t=>turns.push(t),
  onTurnComplete:r=>results.push(r),onVoiceExchange:()=>exchanges.push(true)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const friend="[FRIEND LANGUAGE CONTROL — FULL IMMERSION, silent instruction] Speak in English.\nKeep the pace slow.";
  const teacher="[TEACHER RECONNECT MODE] Continue the lesson.";
  for(const [control,chunks] of [[friend,[friend]],[friend,[friend.slice(0,4),friend.slice(4,19),friend.slice(0,55),friend.slice(55)]],
    [teacher,["[TEACHER RE","CONNECT MODE]"]],[friend,["Keep the pace slow."]]]){
   assert.equal(session.sendControl(control),true);
   assert.deepEqual(socket.sent.at(-1).clientContent,{turns:[{role:"user",parts:[{text:control}]}],turnComplete:true});
   for(const text of chunks)socket.message({serverContent:{inputTranscription:{text}}});
   socket.message({serverContent:{outputTranscription:{text:"Ready."},turnComplete:true}});
   await wait(30);
   assert.deepEqual(inputs,[]);
   assert.equal(results.at(-1).input,"");
   assert.equal(results.at(-1).hadVoiceInput,false);
   assert.equal(turns.at(-1).input,"");
   assert.equal(session.activeAttempt.readingPending,false);
   assert.equal(session.activeAttempt.manualReplyOpen,false);
  }
  assert.deepEqual(exchanges,[]);
  assert.ok(session.turns.every(t=>!t.input));
  assert.equal(session.beginReading(),true);
  session._handleMicFrame(new Float32Array(960).fill(.05),48000,.05);
  assert.equal(session.finishReading(),true);
  const speech="Speak in English.";
  socket.message({serverContent:{inputTranscription:{text:speech},outputTranscription:{text:"Okay."},turnComplete:true}});
  await wait(30);
  assert.equal(results.at(-1).hadVoiceInput,true);
  assert.equal(turns.at(-1).input,speech);
  assert.equal(session.sendText(teacher,true),true);
  socket.message({serverContent:{outputTranscription:{text:"Sure."},turnComplete:true}});
  await wait(30);
  assert.deepEqual(inputs,[speech,teacher]);
  assert.equal(turns.at(-1).input,teacher);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("realtime controls preserve adjacent ASR and never save echo-only turns",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),inputs=[];
 const session=new CrewLive.Session({models:["m1"],deps,onInputTranscript:t=>inputs.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  const control="Continue without greeting.";
  assert.equal(session.sendControl(control),true);
  socket.message({serverContent:{input_transcription:{text:control},turn_complete:true}});
  await wait(20);
  assert.deepEqual(inputs,[]);
  assert.deepEqual(session.turns,[]);
  session._handleServer({inputTranscription:{text:"Please"}},session.activeAttempt);
  assert.equal(session.sendControl(control),true);
  session._handleServer({inputTranscription:{text:"Continue with"}},session.activeAttempt);
  session._handleServer({inputTranscription:{text:"out greeting. help me"},turnComplete:true},session.activeAttempt);
  assert.deepEqual(inputs,["Please","Please help me"]);
  assert.equal(session.turns[0].input,"Please help me");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("spoken render_reply protocol text is removed from output captions",async()=>{
 resetSockets();
 const {deps}=makeDeps([]),turns=[];
 const session=new CrewLive.Session({models:["m1"],maxLiveAttempts:1,connectTimeoutMs:100,deps,onTurnComplete:turn=>turns.push(turn)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{
  socket.open();socket.message({setupComplete:{}});await starting;
  socket.message({serverContent:{outputTranscription:{text:'To warm up, tell me about a hobby. render_reply({"blocks":[{"kind":"question","parts":["What is your favorite way to relax, and why?"]}]})'},turnComplete:true}});
  assert.equal(turns.length,1);
  assert.equal(turns[0].output,"To warm up, tell me about a hobby.");
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("opt-in context usage observer receives only validated counters and completion evidence",async()=>{
 resetSockets();const {deps}=makeDeps([]),events=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],compactContext:true,onContextUsage:u=>events.push(u),deps});
 const starting=session.start(),socket=await waitForSocket(0);socket.open();
 socket.message({setupComplete:{}});await starting;
 try{
  socket.message({usageMetadata:{promptTokenCount:121,candidatesTokenCount:9,cachedContentTokenCount:0,thoughtsTokenCount:-1,ignored:"private"}});
  socket.message({usage_metadata:{prompt_token_count:125,total_token_count:138,response_token_count:13},server_content:{turn_complete:true}});
  assert.deepEqual(events,[{counts:{prompt:121,reply:9,cached:0},turnComplete:false},{counts:{prompt:125,reply:13,total:138},turnComplete:true}]);
  assert.doesNotMatch(JSON.stringify(events),/private/);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});

test("session recall tool-only boundary keeps the current learner input until spoken response",async()=>{
 resetSockets();const {deps}=makeDeps([]),turns=[];
 const session=new CrewLive.Session({models:["gemini-4-live"],compactContext:true,maxLiveAttempts:1,deps,tools:[{functionDeclarations:[{name:"recall_session_notes"}]}],onToolCall:()=>({ok:true,excerpts:[{turn:1,text:"Tuesday"}]}),onTurnComplete:t=>turns.push(t)});
 const starting=session.start(),socket=await waitForSocket(0);
 try{socket.open();socket.message({setupComplete:{}});await starting;
  socket.message({serverContent:{inputTranscription:{text:"When was my train?"}}});
  socket.message({toolCall:{functionCalls:[{id:"recall",name:"recall_session_notes",args:{query:"train"}}]},serverContent:{turnComplete:true}});
  assert.equal(turns.length,0);assert.equal(socket.sent.at(-1).toolResponse.functionResponses[0].response.excerpts[0].text,"Tuesday");
  socket.message({serverContent:{outputTranscription:{text:"Tuesday."},modelTurn:{parts:[{inlineData:{mimeType:"audio/pcm;rate=24000",data:Buffer.alloc(4800).toString("base64")}}]},turnComplete:true}});
  assert.equal(turns.length,1);assert.equal(turns[0].input,"When was my train?");assert.equal(turns[0].output,"Tuesday.");assert.equal(turns[0].hadAudio,true);
 }finally{await session.stop({silentStatus:true,emitTerminal:false})}
});
