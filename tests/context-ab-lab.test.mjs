import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {runContextArm,summarizeContextArm,compareContextArms,exportContextSummary} from "../web-spa/src/analytics/contextAbRunner.mjs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const fixture=JSON.parse(read("web-spa/src/analytics/contextAbFixture.json"));
test("one fixed English PCM fixture, 20 turns and explicit recall checkpoints",()=>{
 assert.equal(fixture.sampleRate,16000);
 assert.equal(fixture.turns.length,20);
 assert.equal(fixture.turns.filter(t=>t.expected).length,4);
 for(let i=0;i<fixture.turns.length;i++){
  const t=fixture.turns[i];assert.equal(t.start,i?fixture.turns[i-1].end:0);assert.ok(t.end>t.start);
 }
 assert.ok(fs.statSync(new URL("../web-spa/public/audio/context-ab-v1.mp3",import.meta.url)).size>10000);
});
function harness({drop=false,missing=false,abortDuring=false}={}){
 const instances=[],signal=new AbortController();let time=10;
 class Session{
  constructor(o){this.o=o;this.frames=[];this.model="gemini-4-live";instances.push(this)}
  async start(){this.o.remoteMic.subscribe({start:()=>true,frame:f=>{this.frames.push([...f]);if(abortDuring)signal.abort()},end:()=>{}});this.ready=true;return this}
  beginReading(){return true}
  finishReading(){if(drop)return true;
   this.o.onSpeaking(true);this.o.onContextUsage({counts:{prompt:10,total:13},turnComplete:false});
   if(!missing)this.o.onContextUsage({counts:{prompt:this.o.compactContext?5:10,reply:3,total:this.o.compactContext?8:13},turnComplete:true});
   this.o.onTurnComplete({hasValidOutput:true,hadAudio:true,input:"what color",output:"Blue"});return true
  }
  async stop(){this.stopped=true}
 }
 const clips=[{pcm:Float32Array.from({length:900},(_,i)=>i/1000),expected:"blue"},{pcm:new Float32Array(700),expected:null}];
 const run=arm=>runContextArm({Session,arm,clips,signal:signal.signal,now:()=>time,sleep:async(ms)=>{time+=Math.max(1,ms)},slotMs:100,maxMs:35000});
 return {instances,run};
}
test("both independent arms send identical PCM, only compression differs, final snapshots counted once",async()=>{
 const h=harness(),a=await h.run("A"),b=await h.run("B");
 assert.deepEqual(h.instances[0].frames,h.instances[1].frames);
 assert.equal(h.instances[0].o.compactContext,false);assert.equal(h.instances[1].o.compactContext,true);
 for(const s of h.instances){assert.equal(s.o.guestAccessToken,undefined);assert.ok(s.o.playbackSuppressed);assert.ok(s.stopped)}
 assert.equal(a.state,"complete");assert.equal(b.state,"complete");
 assert.equal(summarizeContextArm(a).total,26);
 assert.equal(summarizeContextArm(b).total,16);
 assert.equal(summarizeContextArm(a).recallPassed,1);
 assert.deepEqual(compareContextArms(a,b,2),{promptSaving:50,totalSaving:38.5,medianDeltaMs:0});
});
test("missing terminal metadata is explicitly distinguished from last observed snapshot",async()=>{
 const h=harness({missing:true}),a=await h.run("A");
 assert.equal(a.state,"complete");assert.equal(summarizeContextArm(a).finalUsage,0);
 assert.equal(summarizeContextArm(a).prompt,20);assert.equal(summarizeContextArm(a).reply,null);
});
test("timeout and cancellation close sessions; incomplete runs cannot claim savings",async()=>{
 for(const flags of [{drop:true},{abortDuring:true}]){
  const h=harness(flags),a=await h.run("A");
  assert.notEqual(a.state,"complete");assert.equal(compareContextArms(a,a,2),null);assert.ok(h.instances[0].stopped);
 }
});
test("admin guard remains in front of lazy lab and usage capture is opt-in",()=>{
 const page=read("web-spa/src/analytics/PromptInspectorPage.tsx"),lab=read("web-spa/src/analytics/ContextAbLab.tsx"),runner=read("web-spa/src/analytics/contextAbRunner.mjs");
 assert.match(page,/access==="allowed"\?<Inspector\/>/);assert.match(page,/const ContextAbLab=lazy/);
 assert.match(lab,/if\(!geminiKey\(\)\)/);assert.match(lab,/visibilitychange/);
 assert.doesNotMatch(runner,/guestAccessToken|localStorage|sessionStorage|fetch\(/);
 assert.match(runner,/onContextUsage/);
});

test("compact copy retains 20-turn metrics, flags recall input hints and stays small",()=>{
 const make=arm=>({arm,state:"complete",reason:"",elapsedMs:590000,rows:fixture.turns.map((t,i)=>({index:i+1,input:t.expected?`${t.expected} ${t.text}`:t.text,output:"Long transcript ".repeat(150),expected:t.expected,recall:t.expected?true:null,counts:{prompt:arm==="A"?10000+i:5500,reply:800,total:10800,cached:arm==="A"?5120:undefined,thoughts:100},finalUsage:true,firstAudioMs:420,replyMs:13000}))});
 const a=make("A"),b=make("B"),compact=exportContextSummary(a,b,20);
 assert.equal(compact.A.rows.length,20);assert.equal(compact.B.rows.length,20);
 assert.deepEqual(compact.comparison,compareContextArms(a,b,20));
 assert.deepEqual(compact.A.summary,summarizeContextArm(a));
 assert.equal(compact.A.recall.length,4);assert.ok(compact.A.recall.every(r=>r.inputContainsExpected.length));
 assert.equal(compact.B.rows[0][4],null); // missing cache metadata remains unknown
 assert.ok(JSON.stringify(compact).length<4000);assert.doesNotMatch(JSON.stringify(compact),/Long transcript/);
 const lab=read("web-spa/src/analytics/ContextAbLab.tsx");
 assert.match(lab,/複製精簡結果/);assert.match(lab,/複製完整 JSON/);
});
