const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const CrewLive=require("../crew-live.js");
const read=path=>fs.readFileSync(path,"utf8");
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function openLiveFixture(textOnly){
 const sockets=[];
 let micRequests=0;
 class Socket{
  constructor(url){this.url=url;this.readyState=0;this.sent=[];sockets.push(this)}
  send(raw){this.sent.push(JSON.parse(raw))}
  open(){this.readyState=1;this.onopen?.()}
  message(raw){this.onmessage?.({data:JSON.stringify(raw)})}
  close(){this.readyState=3}
 }
 class AudioContext{
  constructor(){this.sampleRate=48000;this.destination={};this.currentTime=0}
  async resume(){}
  async close(){}
  createGain(){return {gain:{value:1},connect(){},disconnect(){}}}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
  createScriptProcessor(){return {connect(){},disconnect(){},onaudioprocess:null}}
  createBuffer(){return {duration:0.03,copyToChannel(){}}}
  createBufferSource(){return {connect(){},start(){},stop(){}}}
 }
 const turns=[];
 const live=new CrewLive.Session({
  textOnly,allowMicUpgrade:true,trackTextTurns:textOnly,voice:"Sadaltager",
  models:["gemini-3.8-live"],maxLiveAttempts:1,connectTimeoutMs:1000,
  deps:{
   WebSocket:Socket,getKey:()=>"test",
   getUserMedia:async()=>{
    micRequests++;
    return {getAudioTracks:()=>[{readyState:"live",stop(){}}],getTracks:()=>[{stop(){}}]};
   },
   createAudioContext:()=>new AudioContext(),
   logger:{info(){},warn(){}}
  },
  onTranscriptTurn:turn=>turns.push(turn)
 });
 const beginning=live.start();
 for(let i=0;i<50&&!sockets.length;i++)await wait(1);
 assert.equal(sockets.length,1);
 const socket=sockets[0];
 socket.open();socket.message({setupComplete:{}});
 await beginning;
 return {live,socket,sockets,turns,micRequests:()=>micRequests};
}

test("unified friend keyboard and microphone reuse one Live socket and one transcript",async()=>{
 const {live,socket,sockets,turns,micRequests}=await openLiveFixture(true);
 assert.equal(live.ready,true);
 assert.equal(micRequests(),0,"text-first session must not request microphone");
 assert.equal(live.sendText("Hello from keyboard"),true);
 assert.equal(socket.sent.some(m=>m.clientContent?.turns?.[0]?.parts?.[0]?.text==="Hello from keyboard"),true);
 socket.message({serverContent:{modelTurn:{parts:[{text:"Hi from Zoe"}]},turnComplete:true}});
 assert.equal(turns.at(-1)?.input,"Hello from keyboard");
 assert.equal(turns.at(-1)?.output,"Hi from Zoe");
 await live.enableMicrophone();
 assert.equal(micRequests(),1);
 assert.equal(sockets.length,1,"enable microphone must preserve the Live WS and transcript");
 assert.equal(live.textOnly,false);
 assert.equal(live.sendText("Second typed message"),true);
 socket.message({serverContent:{outputTranscription:{text:"Another reply"},turnComplete:true}});
 assert.equal(turns.length,2);
 assert.equal(turns[0].input,"Hello from keyboard");
 assert.equal(turns[1].input,"Second typed message");
 assert.equal(live.getTranscript().length,2);
 await live.stop();
});

test("voice-first Fortune uses the same socket for PCM, typed questions while muted, and resumed speech",async()=>{
 const {live,socket,sockets,turns,micRequests}=await openLiveFixture(false);
 try{
  assert.equal(live.ready,true);assert.equal(micRequests(),1);
  const audio=()=>live.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.15)}});
  audio();
  assert.ok(socket.sent.some(m=>m.realtimeInput?.audio?.mimeType==="audio/pcm;rate=16000"));
  socket.message({serverContent:{inputTranscription:{text:"我的事業如何？"},outputTranscription:{text:"先看命盤。"},turnComplete:true}});
  assert.equal(turns.at(-1)?.input,"我的事業如何？");
  live.setMicMuted(true);
  const before=socket.sent.filter(m=>m.realtimeInput?.audio).length;
  audio();assert.equal(socket.sent.filter(m=>m.realtimeInput?.audio).length,before);
  assert.equal(live.sendText("請繼續解釋",true),true);
  assert.ok(socket.sent.some(m=>m.clientContent?.turns?.[0]?.parts?.[0]?.text==="請繼續解釋"));
  socket.message({serverContent:{outputTranscription:{text:"再說明下一項。"},turnComplete:true}});
  assert.equal(turns.at(-1)?.input,"請繼續解釋");
  live.setMicMuted(false);audio();
  assert.ok(socket.sent.filter(m=>m.realtimeInput?.audio).length>before);
  socket.message({serverContent:{inputTranscription:{text:"那家庭呢？"},outputTranscription:{text:"看家庭面向。"},turnComplete:true}});
  assert.deepEqual(turns.map(t=>t.input),["我的事業如何？","請繼續解釋","那家庭呢？"]);
  assert.equal(sockets.length,1);assert.equal(micRequests(),1);
 }finally{await live.stop()}
});

test("friend route renders one composer and one shared caption timeline",()=>{
 const route=read("web-spa/src/friends/FriendLivePage.tsx");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const composer=read("web-spa/src/live/LiveComposer.tsx");
 const bubble=read("web-spa/src/friends/FriendCallBubbleList.tsx");
 const style=read("web-spa/src/live/liveComposer.css");
 assert.match(route,/FriendLiveConversation/);
 assert.doesNotMatch(friend,/TextChatPanel|crew-chat-mode-switch/);
 assert.match(friend,/FriendCallCaptions inlineLearning name=\{friend\.name\} guestAuxiliary=\{Boolean\(guestAuxiliaryToken\)\} turns=\{live\.captionTurns\}/);
 assert.equal((friend.match(/<FriendCallCaptions\b/g)||[]).length,1,"one shared caption timeline");
 assert.equal((friend.match(/\buseLiveSession\(/g)||[]).length,1,"one primary conversation session");
 assert.equal((friend.match(/<LiveComposer\b/g)||[]).length,1,"one shared composer");
 assert.match(friend,/<LiveComposer live=\{live\}/);
 assert.doesNotMatch(friend,/focusOnMount=|textFirst|onTextGrant/);
 assert.match(friend,/onGrant=\{async grant=>\{setGuestStarted\(true\);resetGuestHints\(\);setGuestAuxiliaryToken\(grant\.auxiliaryToken\);await live\.start\(grant\)\}\}/);
 assert.match(friend,/useAuxiliaryLiveSession\(active,false,guestAuxiliaryToken\)/);
 assert.doesNotMatch(composer,/live\.start\(/);
 assert.match(composer,/live\.sendText\(text,true\)/);
 assert.match(composer,/!connected\|\|!live\.micEnabled/);
 assert.match(bubble,/friend-bubble-user/);
 assert.match(bubble,/friend-bubble-ai/);
 assert.match(bubble,/\{renderTranslation\(turn\.output\?\.trim\(\)\|\|"",/);
 assert.match(bubble,/\{!inlineLearning&&renderFloatingSuggestions\(latestAiKey\)\}/);
 assert.match(bubble,/\{inlineLearning&&renderFloatingSuggestions\(turn.index\)\}/);
 const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
 assert.match(captions,/FriendCallCaptions\(\{inlineLearning=false,/);
 assert.match(captions,/<FriendCallBubbleList inlineLearning=\{inlineLearning\}/);
 assert.match(bubble,/FriendCallBubbleList\(\{inlineLearning=false,/);
 assert.match(friend,/<FriendCallCaptions inlineLearning name=\{friend\.name\}/,"AI Friend uses the teacher-style inline translation and reply hints");
 assert.match(style,/min-height:44px/);
 assert.match(style,/--crew-friend-viewport-height/);
 assert.match(style,/overflow-y:auto/);
 assert.match(style,/min-width:0/);
 for(const p of [
  "web-spa/src/friends/FriendLivePage.tsx",
  "web-spa/src/friends/FriendLiveConversation.tsx",
  "web-spa/src/live/LiveComposer.tsx",
 ])assert.ok(Buffer.byteLength(read(p))<26000,p);
});

test("last AI friend tracks verified Live exchanges, including guest and text-first",()=>{
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const live=read("web-spa/src/live/useLiveSession.ts");
 const history=read("web-spa/src/live/sessionTranscript.ts");
 const callback=friend.match(/onObservedExchange:\(\)=>\{([\s\S]*?)\n  \},/);
 assert.ok(callback,"friend conversation must observe real completed exchanges");
 assert.match(callback[1],/recordFriendActivity\(sessionId,"voice"\)/);
 assert.match(live,/if\(turn\.hasValidOutput&&turn\.input\?\.trim\(\)&&turn\.output\?\.trim\(\)&&observed\)\{/);
 assert.match(live,/configRef\.current\.onObservedExchange\?\.\(observed,attempt\.assessmentMemberId,feedback\?\.turn===observed\?feedback\.type:undefined\)/);
 assert.match(live,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete/);
 assert.match(history,/const LAST_FRIEND_KEY="crew_friend_last_exchange_v1"/);
});

// Legacy transport compatibility is tested separately; the public guest route now starts voice only.
test("guest 300 seconds require microphone permission before the one-use voice grant",()=>{
 const starter=read("web-spa/src/live/GuestLiveStarter.tsx");
 const hook=read("web-spa/src/live/useLiveSession.ts");
 const transport=read("crew-live.js");
 const microphone=starter.indexOf("navigator.mediaDevices.getUserMedia({audio:true})");
 const token=starter.indexOf("fetch(GUEST_TOKEN_ENDPOINT");
 assert.doesNotMatch(starter,/textOnly|onTextGrant|begin\(true\)/);
 assert.ok(microphone>=0&&token>microphone,"microphone permission must precede trial-token issuance");
 assert.match(starter,/await onGrant\(data\)/);
 assert.match(starter,/data\.seconds>300/);
 assert.match(hook,/guestDeadlineRef\.current=performance\.now\(\)\+ms/);
 assert.match(hook,/Math\.min\(300000,/);
 assert.match(transport,/LiveSession\.prototype\.enableMicrophone/);
});
