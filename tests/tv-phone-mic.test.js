const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const {Session}=require("../crew-live.js");
const source=fs.readFileSync(path.join(__dirname,"../web-spa/src/tv/remoteMic.ts"),"utf8");
const code=stripTypeScriptTypes(source,{mode:"strip"}).replace(/\bexport\s+/g,"");
function bridge({embedded=true,query=true}={}){
 const events={},parent={};
 const nonce="a".repeat(32);
 const window={parent,location:{pathname:"/tv/app/",search:query?"?lgMic="+nonce:""},addEventListener:(name,fn)=>{events[name]=fn}};
 if(!embedded)window.parent=window;
 const context={window,URLSearchParams,ArrayBuffer,DataView,Float32Array};
 const get=vm.runInNewContext(code+"\ngetLgRemoteMic",context);
 const sent=[],port={postMessage:message=>sent.push(message.type),close(){}};
 const handshake=(overrides={})=>events.message?.({source:parent,origin:"null",data:{type:"koolo-lg-mic-v1",nonce},ports:[port],...overrides});
 return {get,handshake,sent,port,events};
}
test("bridge is opt-in, verifies parent/nonce/origin, and never accepts ambient audio",()=>{
 assert.equal(bridge({embedded:false}).get(),undefined);
 assert.equal(bridge({query:false}).get(),undefined);
 const b=bridge();
 assert.throws(b.get,/尚未連線/);
 b.handshake({source:{}});
 b.handshake({origin:"https://other.example"});
 b.handshake({origin:"file://com.example.other"});
 b.handshake({data:{type:"koolo-lg-mic-v1",nonce:"wrong"}});
 assert.deepEqual(b.sent,[]);
 b.handshake();
 assert.deepEqual(b.sent,["bridge_ready"]);
 let frames=0,ends=0,allow=false;
 const stop=b.get().subscribe({start:()=>allow,frame:s=>{frames++;assert.deepEqual(Array.from(s),[-1,0.5]);},end:()=>ends++});
 const deliver=data=>b.port.onmessage({data});
 const buffer=new ArrayBuffer(4),view=new DataView(buffer);
 view.setInt16(0,-32768,true);view.setInt16(2,16384,true);
 deliver({type:"audio_frame",buffer});
 deliver({type:"audio_start"});
 assert.equal(b.sent.at(-1),"audio_error");
 allow=true;deliver({type:"audio_start"});
 assert.equal(b.sent.at(-1),"audio_ready");
 deliver({type:"audio_frame",buffer:new ArrayBuffer(32002)});
 deliver({type:"audio_frame",buffer:new ArrayBuffer(3)});
 deliver({type:"audio_frame",buffer});
 deliver({type:"audio_end"});deliver({type:"audio_frame",buffer});
 assert.equal(frames,1);assert.equal(ends,1);
 stop();assert.equal(b.sent.at(-1),"session_closed");
});
test("exact packaged LG origin is accepted but another app origin is not",()=>{
 const b=bridge();
 b.handshake({origin:"file://com.example.other"});
 assert.deepEqual(b.sent,[]);
 b.handshake({origin:"file://com.example.hellotv"});
 assert.deepEqual(b.sent,["bridge_ready"]);
});
test("external PCM uses existing Live transport without local capture and releases subscription",async()=>{
 let handlers,released=0,localRequests=0,closed=0;
 const sent=[];
 const ctx={currentTime:0,destination:{},createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),resume:async()=>{},close:async()=>{closed++}};
 const session=new Session({remoteMic:{subscribe(value){handlers=value;return()=>{released++}}},deps:{
  getUserMedia(){localRequests++;throw Error("must not request local microphone")},
  createAudioContext:()=>ctx,isAndroid:false
 }});
 session.running=true;
 await session._openMedia();
 assert.equal(localRequests,0);assert.equal(session.captureMode,"remote");
 assert.equal(handlers.start(),false);
 const socket={readyState:1,send(value){sent.push(JSON.parse(value))}};
 session.activeAttempt={id:1,socket,openingProtected:true};
 session.attemptSeq=1;session.ws=socket;session.ready=true;
 assert.equal(handlers.start(),false);
 session.activeAttempt.openingProtected=false;
 session.modelSpeaking=true;assert.equal(handlers.start(),false);
 session.modelSpeaking=false;assert.equal(handlers.start(),true);
 handlers.frame(new Float32Array(640).fill(0.25));
 assert.equal(sent[0].realtimeInput.audio.mimeType,"audio/pcm;rate=16000");
 handlers.end();handlers.end();
 assert.equal(sent.filter(p=>p.realtimeInput.audioStreamEnd).length,1);
 session.stopping=true;await session._cleanupMedia();
 assert.equal(released,1);assert.equal(closed,1);
});
