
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
  assert.equal(before.lastServerEventAgo…78902 tokens truncated…alhos de conversa",
    "setMode": "Definir modo conversa / cenário",
    "newTopic": "Outro assunto",
    "correctMe": "Me corrija",
    "slower": "Mais devagar",
    "youSaid": "Você disse",
    "report": {
      "kicker": "Revisão",
      "title": "Relatório da sessão",
      "fluency": "Fluência",
      "vocab": "Vocabulário",
      "grammar": "Gramática"
    },
    "evaluating": "Avaliando as tarefas do cenário…",
    "evaluatingBody": "Com base no que você realmente disse, não só em palavras-chave.",
    "evalPending": "A avaliação ainda não terminou",
    "reevaluate": "Avaliar de novo",
    "backToMap": "Voltar ao mapa do curso",
    "course": {
      "kicker": "Progresso do curso",
      "tasks": "Tarefas",
      "score": "Pontuação",
      "stars": "Estrelas",
      "done": "Aula concluída! Volte ao mapa do curso para a próxima.",
      "notDone": "Você não concluiu tarefas suficientes. Pode praticar de novo; a aula continua aberta.",
      "map": "Mapa do curso",
      "next": "Próxima aula →"
    },
    "tools": {
      "more": "Mais opções",
      "switchLater": "Você pode trocar quando a prática terminar",
      "switchNow": "Toque para trocar",
      "chatMode": "Modo de conversa",
      "scenarioChat": "Conversa de cenário",
      "practiceChat": "Conversa de prática",
      "level": "Meu nível de fala",
      "levelAuto": "Automático · se adapta à sua fala ao longo do tempo",
      "levelNote": "Orientação de longo prazo: hoje perto de {{level}} (não é teste oficial; vale na próxima conversa)",
      "teachingMode": "Modo de ensino",
      "nextNote": "Estas configurações valem na próxima conversa; a atual não muda no meio.",
      "showImage": "Mostre uma imagem para {{name}}",
      "imageExamples": "Livro · exercício · cardápio · placa",
      "sending": "Enviando…",
      "takePhoto": "Tirar foto",
      "fromGallery": "Escolher da galeria",
      "latestAlt": "Última foto enviada",
      "sentTo": "Enviada para {{name}}",
      "latest": "Foto mais recente"
    }
  },
  "textbook": {
    "loading": "Preparando as ferramentas…",
    "kicker": "Estude com seu material",
    "title": "Transforme seu material em uma aula",
    "intro": "Abra a câmera para o professor ensinar enquanto vê, ou adicione fotos para uma aula página a página.",
    "modeLabel": "Modo de material",
    "modeCamera": "Estudo com câmera ao vivo",
    "modePhotos": "Preparar com fotos",
    "resume": "Continuar o último material",
    "myMaterial": "Meu material",
    "pageOf": "Página {{page}} / {{total}}",
    "continue": "Continuar →",
    "materials": "Material de hoje",
    "targetLanguage": "Idioma-alvo",
    "level": "Nível",
    "pickImages": "Escolher imagens",
    "pickImagesAria": "Escolher fotos do material",
    "materialN": "Material {{n}}",
    "empty": "Adicione de 1 a 4 páginas ou fotos.",
    "preparing": "A IA está preparando a aula…",
    "prepare": "Deixar o professor preparar",
    "ready": "Aula pronta",
    "repick": "Escolher outro material",
    "prev": "Página anterior",
    "next": "Próxima página",
    "finish": "Concluir material",
    "focus": "Pontos-chave",
    "focusFallback": "Comece observando a imagem.",
    "keywords": "Palavras-chave",
    "keywordsFallback": "Conforme a imagem",
    "question": "O professor vai perguntar",
    "practice": "Prática",
    "liveTitle": "{{name}} · Professor de estudo",
    "you": "Você",
    "camera": {
      "errSecure": "A câmera precisa de HTTPS ou localhost. Abra a página em um site seguro.",
      "errUnsupported": "Este navegador não suporta a câmera ao vivo.",
      "errDenied": "A permissão da câmera foi negada. Permita a câmera nas permissões do app ou nas configurações do site no navegador e tente de novo.",
      "errNotFound": "Nenhuma câmera encontrada.",
      "errBusy": "Outro app está usando a câmera. Feche-o e tente de novo.",
      "errGeneric": "Não foi possível abrir a câmera. Verifique as permissões e tente de novo.",
      "errFrame": "A imagem ainda não está pronta",
      "errStartVoice": "Primeiro inicie a conversa por voz e depois use “Ver esta página”.",
      "intro": "O professor vê seu material e pratica com você. A câmera só liga quando você abrir.",
      "locked": "Página fixada",
      "paused": "Vídeo pausado",
      "on": "Câmera ligada",
      "off": "Desligada",
      "restoreView": "Restaurar a visão da câmera",
      "enlargeView": "Ampliar a visão da câmera",
      "previewAria": "Prévia da câmera ao vivo",
      "lockedAlt": "Página do material fixada",
      "placeholderTitle": "Transforme seu material em uma sala de aula",
      "placeholderCopy": "Abra a câmera e o professor vai ver e praticar com você",
      "starting": "Iniciando a câmera…",
      "open": "Abrir câmera",
      "consent": "A câmera só é usada depois que você a liga",
      "lookPage": "Ver esta página",
      "captured": "Foto tirada",
      "autoNotice": "Toque no botão ou use o gesto de captura para guardar uma foto até você falar. Virar a página não tira uma foto.",
      "tapAttach": "Toque na prévia para anexar",
      "attached": "Foto anexada",
      "unlock": "Desbloquear",
      "lock": "Fixar esta página",
      "resumeSync": "Retomar sincronização",
      "pauseSync": "Pausar sincronização",
      "close": "Fechar câmera",
      "restore": "Restaurar visão",
      "enlarge": "Ampliar visão",
      "lookTogether": "Ver junto com o professor",
      "transcriptAria": "Transcrição da aula",
      "inputPlaceholder": "Quando a voz começar, pergunte ao professor sobre o material à sua frente.",
      "teacher": "Professor",
      "outputPlaceholder": "As respostas do professor aparecem aqui.",
      "gesturesEnable": "Ativar gestos da câmera",
      "gesturesDisable": "Desativar gestos da câmera",
      "gesturesHint": "Cubra a lente por cerca de 1 segundo para falar.",
      "gesturePrivacy": "A detecção de obstrução acontece neste dispositivo.",
      "gestureSpeak": "Agora é sua vez de falar.",
      "gestureLook": "Foto pronta para enviar quando você falar",
      "gestureAmbiguous": "Cubra a lente por cerca de 1 segundo para falar.",      "handPointerEnable": "Ativar ponteiro de dedo",
      "handPointerDisable": "Desativar ponteiro de dedo",
      "handPointerHint": "Aponte para um alvo, aguarde um instante e faça o gesto de pinça para confirmar. O processamento é local.",
      "handPointerLoading": "Carregando o rastreamento das mãos…",
      "handPointerNoHand": "Mostre o indicador para a câmera.",
      "handPointerReady": "Dedo detectado. Aponte para um alvo e faça o gesto de pinça.",
      "handPointerError": "Não foi possível iniciar o rastreamento das mãos. Tente novamente.",
      "handTargets": "Controles por gestos",
      "handLook": "Olhar aqui / tirar foto",
      "handSpeak": "Quero falar",

      "zoomControls": "Controles de zoom da câmera",
      "zoomOut": "Diminuir zoom",
      "zoomIn": "Aumentar zoom"
    }
  },
  "learnToday": {
    "heading": "Hoje",
    "loading": "Preparando seu próximo passo…",
    "loadingNote": "Verificando seu progresso de aprendizado.",
    "loadingButton": "Carregando…",
    "start": "Começar a praticar",
    "changeTeacher": "Trocar professor",
    "resumeTextbook": "Continuar o material anterior",
    "due": "Revisar {{count}} palavras pendentes",
    "due_one": "Revise {{count}} palavra pendente",
    "due_other": "Revise {{count}} palavras pendentes",
    "vocabulary": "Prática de vocabulário",
    "lesson": "Lição {{number}}: {{name}}",
    "conversation": "Conversa livre com {{name}}",
    "vocabularyNote": "Comece com exercícios gratuitos de vocabulário.",
    "courseNote": "Continue com a próxima lição desbloqueada.",
    "conversationNote": "Comece a conversar diretamente com o professor.",
    "threeMinute": "Conversação de 3 minutos",
    "threeMinuteDesc": "Uma conversa breve e descontraída com um amigo.",
    "more": "Outras formas de aprender",
    "records": "Histórico de estudos",
    "settings": "Configurações de aprendizagem",
    "teachersCourses": "Professores e cursos",
    "teacherIntro": "Escolha um professor, continue o curso ou pratique uma habilidade.",
    "backToLearn": "Voltar ao aprendizado",
    "courseTracks": "Cursos disponíveis",
    "trackProgress": "{{done}} de {{total}} lições concluídas",
    "reviewTitle": "Pratique uma expressão que precisa melhorar",
    "reviewFallback": "Pratique uma situação do dia a dia. Seu professor adaptará a dificuldade à sua resposta.",
    "reviewLink": "Revisar um ponto de melhoria",
    "retryLesson": "Tentar esta lição novamente",
    "goalLabel": "Minha meta"
  }
}
