const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const file=fs.readFileSync(path.join(__dirname,"../web-spa/src/lib/guestTrial.ts"),"utf8");
function compile(fetch,clock){
 const ts=file.replace(/^import .*;\s*$/gm,"");
 const js=stripTypeScriptTypes(ts,{mode:"strip"}).replace(/^export /gm,"");
 return new Function("window","isCrewAndroidShell","fetch","Date",js+"\nreturn fetchGuestTrialConfig;")({},()=>false,fetch,clock);
}
const enabled={enabled:true,siteKey:"public-site-key",seconds:300,signinRequired:false,memberMetering:false};
test("Guest config in-flight GET is shared across homepage, onboarding and Live",async()=>{
 let now=1_000,calls=0,release;
 const deferred=new Promise(resolve=>{release=resolve});
 const request=async()=>{calls++;await deferred;return{ok:true,json:async()=>enabled}};
 const get=compile(request,{now:()=>now});
 const first=get(),second=get(),third=get();
 assert.equal(calls,1,"simultaneous views must share the same public GET");
 release();
 assert.deepEqual(await first,enabled);
 assert.deepEqual(await second,enabled);
 assert.deepEqual(await third,enabled);
 await get();assert.equal(calls,1,"fresh enabled config reuses 30s cache");
 now+=30_001;await get();assert.equal(calls,2,"expired config is rechecked");
});
test("Guest config rejects 180-second rollout mismatch, fails closed and retries a disabled response quickly",async()=>{
 let now=0,calls=0;
 const get=compile(async()=>{
  calls++;return{ok:true,json:async()=>({...enabled,seconds:180})};
 },{now:()=>now});
 assert.deepEqual(await get(),{enabled:false});
 now+=4_999;await get();assert.equal(calls,1);
 now+=2;await get();assert.equal(calls,2);
});
test("Guest trial still requires explicit start, mic permission and server grant",()=>{
 const code=fs.readFileSync(path.join(__dirname,"../web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const callback=code.indexOf("callback:token=>");
 const start=code.indexOf("async function begin()");
 assert.ok(callback!==-1&&start>callback);
 assert.match(code.slice(callback,start),/void ensureLive\(\)\.catch/);
 assert.doesNotMatch(code.slice(callback,start),/getUserMedia|GUEST_TOKEN_ENDPOINT.*method:"POST"/);
 assert.match(code.slice(start),/getUserMedia\(\{audio:true\}\)/);
 assert.match(code.slice(start),/method:"POST"/);
});

test("voice access uses account quota, rejects exhausted grants and preserves only single-session resume",()=>{
 const ts=file.replace(/^import .*;\s*$/gm,"");
 const js=stripTypeScriptTypes(ts,{mode:"strip"}).replace(/^export /gm,"");
 const resolve=new Function("window","isCrewAndroidShell","Date",js+"\nreturn resolveGuestVoiceAccess;")({},()=>false,{now:()=>1000});
 const config={...enabled,dailyQuota:true,memberMetering:true,trial:{used:3,limit:3,resumeUntil:2000}};
 const member=trial=>({user:{id:"u"},trial});
 assert.deepEqual(resolve(config,undefined,true),{member:false,remaining:0,limit:3,resumeUntil:2000,phase:"ready"});
 assert.equal(resolve(config,undefined,false).phase,"exhausted");
 assert.equal(resolve({...config,trial:{used:3,limit:3,resumeUntil:1000}},undefined,true).phase,"exhausted");
 assert.equal(resolve({...config,signinRequired:true},undefined,true).phase,"login");
 assert.equal(resolve({...config,signinRequired:true},undefined,true).remaining,null);
 assert.deepEqual(resolve(config,member({used:1,limit:5}),true),{member:true,remaining:4,limit:5,resumeUntil:0,phase:"ready"});
 assert.deepEqual(resolve(config,member(undefined),true),{member:true,remaining:null,limit:null,resumeUntil:0,phase:"unavailable"},"retired account count cannot silently authorize a legacy grant");
 assert.equal(resolve(config,member({used:-1,limit:5}),true).phase,"unavailable");
 assert.equal(resolve(config,member({used:1.5,limit:5}),true).phase,"unavailable");
 assert.equal(resolve(config,member({used:5,limit:5,resumeUntil:2000}),true).phase,"ready");
 assert.equal(resolve(config,member({used:5,limit:5,resumeUntil:2000}),false).phase,"exhausted");
 assert.equal(resolve(config,member({used:6,limit:5}),true).phase,"exhausted");
 assert.equal(resolve(config,member({used:-1,limit:5}),true).remaining,null);
 assert.equal(resolve(config,member({used:1.5,limit:5}),true).remaining,null);
});

test("voice verification policy is explicit, fail-closed for old Workers and independent of member quota",async()=>{
 const ts=file.replace(/^import .*;\s*$/gm,"");
 const js=stripTypeScriptTypes(ts,{mode:"strip"}).replace(/^export /gm,"");
 const requires=new Function("window","isCrewAndroidShell","Date",js+"\nreturn requiresGuestVoiceVerification;")({},()=>false,{now:()=>1000});
 for(const member of [false,true]){
  assert.equal(requires({enabled:true,meteredVoice:true},member),true);
  assert.equal(requires({enabled:true,meteredVoice:true,voiceTurnstileRequired:false},member),false);
  assert.equal(requires({enabled:true,meteredVoice:true,voiceTurnstileRequired:true},member),!member);
  assert.equal(requires({enabled:true,meteredVoice:true,meteredAdmin:true,voiceTurnstileRequired:false},member),true);
  assert.equal(requires({enabled:true,voiceTurnstileRequired:false},member),true);
 }
 for(const flag of [true,false]){
  const get=compile(async()=>Response.json({...enabled,meteredVoice:true,voiceTurnstileRequired:flag}),{now:()=>1000});
  assert.equal((await get()).voiceTurnstileRequired,flag);
 }
});
