import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createCallQualityMonitor} from "../web-spa/src/live/callConnectionQuality.mjs";
const healthy={socketState:1,online:true,bufferedBytes:0,pendingReplyAgoMs:null,lastServerEventAgoMs:null};
test("two degraded samples and three normal samples; recovery is transient",()=>{
 const sample=createCallQualityMonitor(),unstable={...healthy,bufferedBytes:65536};
 assert.equal(sample(unstable,true),"healthy");
 assert.equal(sample(healthy,true),"healthy");
 assert.equal(sample(unstable,true),"healthy");
 assert.equal(sample(unstable,true),"unstable");
 assert.equal(sample(healthy,true),"unstable");
 assert.equal(sample(healthy,true),"unstable");
 assert.equal(sample(healthy,true),"recovered");
 assert.equal(sample(healthy,true),"healthy");
});
test("RTT estimate and send backlog independently flag poor connectivity",()=>{
 for(const [snapshot,rtt] of [[healthy,1500],[{...healthy,bufferedBytes:262144},0]]){
  const sample=createCallQualityMonitor();
  assert.equal(sample(snapshot,true,rtt),"healthy");
  assert.equal(sample(snapshot,true,rtt),"poor");
 }
});
test("initial handshake is quiet; offline and a lost established socket are immediate",()=>{
 const sample=createCallQualityMonitor(),connecting={...healthy,socketState:0};
 assert.equal(sample(connecting,false),"healthy");
 assert.equal(sample(healthy,true),"healthy");
 assert.equal(sample(connecting,false),"disconnected");
 assert.equal(sample({...healthy,online:false},true),"disconnected");
 assert.equal(sample(healthy,false),"disconnected");
 assert.equal(sample(healthy,true),"disconnected");
 assert.equal(sample(healthy,true),"disconnected");
 assert.equal(sample(healthy,true),"recovered");
});
test("idle silence is not a failure and a delayed pending response is not called a network fault",()=>{
 const sample=createCallQualityMonitor();
 assert.equal(sample({...healthy,lastServerEventAgoMs:60000},true),"healthy");
 assert.equal(sample({...healthy,pendingReplyAgoMs:9000,lastServerEventAgoMs:9000},true),"slow");
 assert.equal(sample({...healthy,pendingReplyAgoMs:9000,lastServerEventAgoMs:100},true),"healthy");
 assert.equal(createCallQualityMonitor()(healthy,true),"healthy");
});
test("shared call controls consume one passive monitor and no extra transport is created",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const hook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(hook,/current\.getHealthSnapshot\?\.\(\)/);
 assert.match(hook,/current&&!current\.textOnly&&ticks\+\+%10===0/);
 assert.match(hook,/clearInterval\(id\)/);
 for(const file of ["live/LiveControls.tsx","friends/FriendCallControls.tsx","story/player/StoryPlayerView.tsx"])assert.match(read("web-spa/src/"+file),/<CallConnectionHint hint=\{live\.connectionHint\}/);
 const monitor=read("web-spa/src/live/callConnectionQuality.mjs");
 assert.doesNotMatch(monitor,/fetch\s*\(|new WebSocket|sendControl\s*\(|setInterval\s*\(/);
});
