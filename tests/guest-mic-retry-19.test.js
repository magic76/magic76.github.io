const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

const source=readFileSync(path.resolve(__dirname,"../web-spa/src/live/guestMicRetry.ts"),"utf8");
const code=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^export /gm,"");
const api={};
vm.runInNewContext(code+"\nObject.assign(this,{canRetryGuestMicrophone,isGuestVoiceVerificationExpired,prepareGuestRuntime})",api);

test("a denied microphone reuses the live verification token without verifying again",()=>{
 for(const valid of ["unused-challenge","still-valid"]){
  assert.equal(api.canRetryGuestMicrophone("error",true,valid),true);
 }
 for(const state of [["ready",true,"token"],["error",false,"token"],["error",true,""]]){
  assert.equal(api.canRetryGuestMicrophone(...state),false);
 }
});

test("only an explicit rejected/expired verification grant triggers new verification",()=>{
 const expired=[
  [403,{error:"Verification failed"}],
  [400,{error:"Verification required"}],
  [403,{code:"VERIFY_FAILED"}],
  [401,{code:"VERIFY_REQUIRED"}],
 ];
 for(const [status,payload] of expired)assert.equal(api.isGuestVoiceVerificationExpired(status,payload),true);
 const unrelated=[
  [403,{error:"Origin rejected"}],
  [503,{error:"Verification temporarily unavailable"}],
  [429,{code:"DAILY_LIMIT"}],
  [401,{code:"SIGNIN_REQUIRED"}],
  [403,{}],
  [200,{}],
 ];
 for(const [status,payload] of unrelated)assert.equal(api.isGuestVoiceVerificationExpired(status,payload),false);
});


test("runtime preparation can finish while microphone permission is still pending",async()=>{
 let resolveMic,resolveRuntime,started=false;
 const mic=new Promise(resolve=>{resolveMic=resolve});
 const runtime=api.prepareGuestRuntime(()=>{started=true;return new Promise(resolve=>{resolveRuntime=resolve})});
 await Promise.resolve();
 assert.equal(started,true);
 resolveRuntime("ready");
 assert.equal((await runtime).value,"ready");
 resolveMic("mic");
 assert.equal(await mic,"mic");
});

test("early runtime failures are captured rather than rejected",async()=>{
 const failure=new Error("runtime failed");
 const outcome=await api.prepareGuestRuntime(()=>Promise.reject(failure));
 assert.equal(outcome.ok,false);
 assert.equal(outcome.error,failure);
 const sync=await api.prepareGuestRuntime(()=>{throw failure});
 assert.equal(sync.ok,false);
 assert.equal(sync.error,failure);
});

test("both startup prerequisites remain ahead of free and paid grants",()=>{
 const starter=readFileSync(path.resolve(__dirname,"../web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const begin=starter.indexOf("async function begin()");
 const mic=starter.indexOf("const microphone=guestStartDeadline",begin);
 const runtime=starter.indexOf("const runtime=prepareGuestRuntime",mic);
 const waitMic=starter.indexOf("const mic=await microphone",runtime);
 const waitRuntime=starter.indexOf("const loaded=await runtime",waitMic);
 const gate=starter.indexOf("if(!loaded.ok)throw loaded.error",waitRuntime);
 const paid=starter.indexOf("await requestPaidVoiceGrant(",gate);
 const ticket=starter.indexOf("fetch(meteredAdmin?",paid);
 const token=starter.indexOf("fetch(GUEST_TOKEN_ENDPOINT",ticket);
 assert.ok(begin>=0&&mic>begin&&runtime>mic&&waitMic>runtime&&waitRuntime>waitMic&&gate>waitRuntime&&paid>gate&&ticket>paid&&token>ticket);
});

test("microphone retry needs no synthetic challenge when voice verification is disabled",()=>{
 assert.equal(api.canRetryGuestMicrophone("error",true,"",false),true);
 assert.equal(api.canRetryGuestMicrophone("error",true,"",true),false);
 assert.equal(api.canRetryGuestMicrophone("ready",true,"",false),false);
 assert.equal(api.canRetryGuestMicrophone("error",false,"",false),false);
});
