import test from "node:test";
import assert from "node:assert/strict";
import {VOICE_SEGMENT_SECONDS,segmentSeconds,segmentElapsed,segmentSettlement,continuationContext,shouldAutoContinue,idleExpired} from "../web-spa/src/live/voiceSegment.mjs";
test("production default and custom rehearsal duration are bounded by balance",()=>{
 assert.equal(VOICE_SEGMENT_SECONDS,600);
 assert.equal(segmentSeconds(800),600);
 assert.equal(segmentSeconds(800,20),20);
 assert.equal(segmentSeconds(3,20),3);
 for(const value of [0,4,601,NaN,15.5])assert.equal(segmentSeconds(800,value),0);
});
test("connecting is free; partial hangup releases reservation; expiry clamps",()=>{
 assert.deepEqual(segmentSettlement(100,20,null,999999),{used:0,remaining:100,released:20});
 assert.deepEqual(segmentSettlement(100,20,1000,8500),{used:7,remaining:93,released:13});
 assert.deepEqual(segmentSettlement(100,20,1000,999999),{used:20,remaining:80,released:0});
 assert.equal(segmentElapsed(5000,1000,20),0);
});
test("continuation uses remaining balance and does not deduct waiting time",()=>{
 const first=segmentSettlement(25,20,1000,21000);
 assert.equal(first.remaining,5);
 const limit=segmentSeconds(first.remaining,20);
 assert.deepEqual(segmentSettlement(first.remaining,limit,1000000,1005000),{used:5,remaining:0,released:0});
});
test("continuation retains only five bounded recent turns as JSON data",()=>{
 const turns=Array.from({length:10},(_,i)=>({input:"turn "+i,output:"x".repeat(2000)}));
 const data=JSON.parse(continuationContext(turns));
 assert.equal(data.length,5);assert.equal(data[0].input,"turn 5");assert.equal(data[4].input,"turn 9");assert.equal(data[4].output.length,1000);
});
test("automatic continuation only follows normal expiry with credit",()=>{
 assert.equal(shouldAutoContinue(true,"limit",1),true);
 for(const reason of ["manual","idle","error"])assert.equal(shouldAutoContinue(true,reason,600),false);
 assert.equal(shouldAutoContinue(false,"limit",600),false);
 assert.equal(shouldAutoContinue(true,"limit",0),false);
});
test("24 hours of segment settlements exclude reconnect gaps and stop at zero",()=>{
 let balance=86400,segments=0,now=0;
 while(balance>0){
  const limit=segmentSeconds(balance);
  const result=segmentSettlement(balance,limit,now,now+limit*1000);
  balance=result.remaining;segments++;
  assert.equal(result.used,600);assert.equal(result.released,0);
  assert.equal(shouldAutoContinue(true,"limit",balance),segments<144);
  now+=limit*1000+3000;
  assert.ok(segments<=144);
 }
 assert.equal(segments,144);assert.equal(balance,0);
});
test("idle timeout is inclusive and resets when activity occurs",()=>{
 assert.equal(idleExpired(1000,300999),false);
 assert.equal(idleExpired(1000,301000),true);
 assert.equal(idleExpired(300000,301000),false);
 assert.equal(idleExpired(1000,301000,false),false);
 assert.equal(idleExpired(1000,301000,true),true);
});
