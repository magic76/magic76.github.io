const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {webcrypto}=require("node:crypto");
globalThis.crypto ||= webcrypto;
const root=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(root,"functions/api/guest/token.js"),"utf8");
// Preserve all legacy direct-grant/rollback tests, with an explicit server-only mode.
const backend=import("../functions/api/guest/token.js").then(m=>({...m,onRequestGet:ctx=>m.onRequestGet({...ctx,publicEnabled:false}),onRequestPost:ctx=>m.onRequestPost({...ctx,publicEnabled:false})}));
const transport=require("../crew-live.js");
async function loadStandaloneWorker(){return (await import("../workers/guest-trial/worker.mjs")).createGuestTrialWorker(false);}

function fakeDb(){
 const claims=new Map(),quotas=new Map();
 return {claims,quotas,prepare(sql){
  return {bind(...v){return {async run(){
   if(sql.startsWith("DELETE FROM guest_trial_claims WHERE expires_at")){
    for(const [key,item] of claims)if(item.expires<=v[0])claims.delete(key);
    return {meta:{changes:0}};
   }
   if(sql.startsWith("INSERT OR IGNORE INTO guest_trial_claims")){
    if(claims.has(v[0]))return {meta:{changes:0}};
    claims.set(v[0],{expires:v[2]});return {meta:{changes:1}};
   }
   if(sql.startsWith("DELETE FROM guest_trial_claims WHERE fingerprint")){
    const had=claims.delete(v[0]);return {meta:{changes:had?1:0}};
   }
   if(sql.startsWith("INSERT OR IGNORE INTO guest_daily_quota")){
    if(!quotas.has(v[0]))quotas.set(v[0],0);
    return {meta:{changes:1}};
   }
   if(sql.startsWith("UPDATE guest_daily_quota SET used=used+1")){
    const current=quotas.get(v[0])||0;
    if(current>=v[1])return {meta:{changes:0}};
    quotas.set(v[0],current+1);return {meta:{changes:1}};
   }
   if(sql.startsWith("UPDATE guest_daily_quota SET used=MAX")){
    quotas.set(v[0],Math.max(0,(quotas.get(v[0])||0)-1));
    return {meta:{changes:1}};
   }
   throw new Error("Unexpected D1 SQL: "+sql);
  }}}};
 }};
}
function env(db,overrides={}){
 return {GUEST_DB:db,GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEY:"server-secret-never-in-client",
 GUEST_TURNSTILE_SITE_KEY:"public-site-key",GUEST_TURNSTILE_SECRET:"server-turnstile-secret",
 GUEST_HASH_SALT:"unit-test-long-random-salt",GUEST_DAILY_SESSION_LIMIT:"1",...overrides};
}
function req(ip="203.0.113.9",origin="https://www.3sssi.com",token="turnstile-valid-test-token"){
 return new Request("https://www.3sssi.com/api/guest/token",{
  method:"POST",headers:{"origin":origin,"content-type":"application/json","user-agent":"Crew-Test/1.0","cf-connecting-ip":ip},
  body:JSON.stringify({challengeToken:token})
 });
}
function mockedServices(options={}){
 let minted=0,captcha=0;const usedKeys=[];
 const old=globalThis.fetch;
 globalThis.fetch=async (url,init)=>{
  if(String(url).includes("siteverify")){
   captcha++;
   return Response.json({success:options.badCaptcha!==true,
    hostname:options.badHostname?"evil.example":options.hostname||"www.3sssi.com",
    action:options.badAction?"unexpected-action":options.action|| (options.hostname?"crew-guest-qa":"crew-guest-trial")});
  }
  if(String(url).includes("/v1beta/auth_tokens")){
   minted++;
   if(options.failMint)return new Response("unavailable",{status:503});
   const body=JSON.parse(init.body);
   usedKeys.push(init.headers["x-goog-api-key"]);
   if(options.allowedKeys)assert.ok(options.allowedKeys.includes(init.headers["x-goog-api-key"]));
   else assert.equal(init.headers["x-goog-api-key"],"server-secret-never-in-client");
   assert.equal(body.uses,1);
   assert.equal(body.bidiGenerateContentSetup.model,"models/gemini-4-live");
   assert.deepEqual(body.bidiGenerateContentSetup.generationConfig.responseModalities,["AUDIO"]);
   assert.deepEqual(body.bidiGenerateContentSetup.tools,[...(options.friendMemory?(await backend).GUEST_FRIEND_MEMORY_TOOLS:[]),...(await backend).guestTeacherVisualTools(options.teacherVisual)]);
   assert.equal(body.fieldMask,"model,generationConfig.responseModalities,tools");
   assert.equal(body.liveConnectConstraints,undefined);
   const expiry=Date.parse(body.expireTime)-Date.now();
   assert.ok(expiry>=300000&&expiry<=310000);
   assert.equal(body.uses,1);
   assert.ok(Date.parse(body.newSessionExpireTime)-Date.now()<=30000);
   return Response.json({name:"ephemeral-test-one-use-token"});
  }
  throw Error("Unexpected fetch "+url);
 };
 return {counts:()=>({minted,captcha,usedKeys:[...usedKeys]}),restore:()=>{globalThis.fetch=old}};
}

test("disabled or unbound preview does not expose a trial",async()=>{
 const {onRequestGet,onRequestPost}=await backend;
 const db=fakeDb();
 let r=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:env(db,{GUEST_TRIAL_ENABLED:"0"})});
 assert.deepEqual(await r.json(),{enabled:false});
 r=await onRequestPost({request:req(),env:env(db,{GUEST_TRIAL_ENABLED:"0"})});
 assert.equal(r.status,503);
 r=await onRequestGet({request:new Request("https://random.pages.dev/api/guest/token"),env:env(db)});
 assert.equal((await r.json()).enabled,false);
});

test("strict origin, Turnstile and bounded body gate provisioning",async()=>{
 const {onRequestPost}=await backend;
 const services=mockedServices();
 try{
  const db=fakeDb();
  assert.equal((await onRequestPost({request:req("203.0.113.1","https://evil.example"),env:env(db)})).status,403);
  assert.equal((await onRequestPost({request:req("203.0.113.1","https://www.3sssi.com","short"),env:env(db)})).status,400);
  assert.equal(services.counts().minted,0);
 }finally{services.restore()}
 const bad=mockedServices({badHostname:true});
 try{
  const r=await onRequestPost({request:req(),env:env(fakeDb())});
  assert.equal(r.status,403);
  assert.equal(bad.counts().minted,0);
 }finally{bad.restore()}
});

test("one-use fingerprint and server daily reservations block repeat/overflow",async()=>{
 const {onRequestPost}=await backend;
 const services=mockedServices();
 try{
  const db=fakeDb(),bindings=env(db);
  const first=await onRequestPost({request:req(),env:bindings});
  assert.equal(first.status,200);
  const body=await first.json();
  assert.equal(body.token,"ephemeral-test-one-use-token");
  assert.equal(body.seconds,300);
  assert.equal(body.model,"gemini-4-live");
  assert.match(first.headers.get("cache-control"),/no-store/);
  const repeat=await onRequestPost({request:req(),env:bindings});
  assert.equal(repeat.status,429);
  assert.equal((await repeat.json()).code,"ALREADY_USED");
  const overflow=await onRequestPost({request:req("203.0.113.10"),env:bindings});
  assert.equal(overflow.status,429);
  assert.equal((await overflow.json()).code,"DAILY_LIMIT");
  assert.equal(services.counts().minted,1);
  assert.equal(db.claims.size,1);
 }finally{services.restore()}
});

test("failed Gemini issuance refunds the claim and daily slot",async()=>{
 const {onRequestPost}=await backend;
 const db=fakeDb(),bindings=env(db);
 const down=mockedServices({failMint:true});
 try{
  const r=await onRequestPost({request:req(),env:bindings});
  assert.equal(r.status,503);
  assert.equal(db.claims.size,0);
  assert.equal([...db.quotas.values()][0],0);
 }finally{down.restore()}
 const up=mockedServices();
 try{
  const retry=await onRequestPost({request:req(),env:bindings});
  assert.equal(retry.status,200);
 }finally{up.restore()}
});

test("guest transport cannot reuse normal BYOK credential or reconnect one-use tokens",()=>{
 const guest=new transport.Session({guestAccessToken:"ephemeral-demo-token",models:["gemini-3.8-live"]});
 assert.equal(guest.guestMode,true);
 assert.equal(guest._deps.getKey(),"ephemeral-demo-token");
 assert.equal(guest.maxLiveAttempts,1);
 assert.equal(guest.maxResumeAttempts,0);
 assert.match(fs.readFileSync(path.join(root,"crew-live.js"),"utf8"),/BidiGenerateContentConstrained\?access_token=/);
 const byok=new transport.Session({models:["gemini-3.8-live"]});
 assert.equal(byok.guestMode,false);
 const source=fs.readFileSync(path.join(root,"crew-live.js"),"utf8");
 assert.match(source,/self\.textOnly\|\|model==="gemini-4-live"\?"v1beta":"v1alpha"/);
 assert.match(source,/\.GenerativeService\.BidiGenerateContent\?key=/);
 const keyboard=new transport.Session({textOnly:true,models:["gemini-3.8-live"]});
 assert.equal(keyboard.guestMode,false);
 assert.equal(keyboard.textOnly,true);
});

test("standalone Worker rejects unexpected origins and provides strict CORS preflight",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 const bindings=env(fakeDb(),{GUEST_TURNSTILE_SECRET:undefined,TURNSTILE_SECRET_KEY:"server-turnstile-secret"});
 const evil=await worker.fetch(new Request(url,{method:"OPTIONS",headers:{"Origin":"https://evil.example","access-control-request-method":"POST"}}),bindings);
 assert.equal(evil.status,403);
 assert.equal(evil.headers.get("access-control-allow-origin"),null);
 const pre=await worker.fetch(new Request(url,{method:"OPTIONS",headers:{"Origin":"https://www.3sssi.com","access-control-request-method":"POST"}}),bindings);
 assert.equal(pre.status,204);
 assert.equal(pre.headers.get("access-control-allow-origin"),"https://www.3sssi.com");
 const get=await worker.fetch(new Request(url,{headers:{"Origin":"https://www.3sssi.com"}}),bindings);
 assert.equal(get.status,200);
 assert.equal((await get.json()).enabled,true);
 const off=await worker.fetch(new Request(url,{headers:{"Origin":"https://www.3sssi.com"}}),env(fakeDb(),{GUEST_TRIAL_ENABLED:"0"}));
 assert.equal((await off.json()).enabled,false);
});

test("standalone Worker POST consumes one verified grant and blocks repeat without BYOK",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 const bindings=env(fakeDb(),{GUEST_TURNSTILE_SECRET:undefined,TURNSTILE_SECRET_KEY:"server-turnstile-secret"});
 const post=()=>new Request(url,{
  method:"POST",headers:{"Origin":"https://www.3sssi.com","content-type":"application/json",
   "cf-connecting-ip":"203.0.113.9","user-agent":"Crew-Worker-Test"},
  body:JSON.stringify({challengeToken:"turnstile-valid-test-token"})
 });
 const mocked=mockedServices();
 try{
  const first=await worker.fetch(post(),bindings);
  assert.equal(first.status,200);
  assert.equal(first.headers.get("access-control-allow-origin"),"https://www.3sssi.com");
  assert.equal((await first.json()).token,"ephemeral-test-one-use-token");
  const again=await worker.fetch(post(),bindings);
  assert.equal(again.status,429);
  assert.equal((await again.json()).code,"ALREADY_USED");
  assert.equal(mocked.counts().minted,1);
 }finally{mocked.restore()}
});

test("Turnstile action mismatch blocks minted credentials",async()=>{
 const {onRequestPost}=await backend;
 const fake=mockedServices({badAction:true});
 try{
  assert.equal((await onRequestPost({request:req(),env:env(fakeDb())})).status,403);
  assert.equal(fake.counts().minted,0);
 }finally{fake.restore()}
});

test("guest UI copy is localized in all 11 UI locale catalogs",()=>{
 const locales=JSON.parse(fs.readFileSync(path.join(root,"config/ui-locales.json"),"utf8")).locales.map(x=>x.code);
 const base=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales/en/common.json"),"utf8")).guestTrial;
 for(const locale of locales){
  const c=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",locale,"common.json"),"utf8")).guestTrial;
  assert.deepEqual(Object.keys(c).sort(),Object.keys(base).sort(),locale);
  for(const [k,v] of Object.entries(c))assert.ok(typeof v==="string"&&v.trim(),locale+" "+k);
 }
});


// Production-origin QA is deliberately opt-in independently of the public trial.
// A changed Origin header alone must never bypass the private access token or CAPTCHA.

test("Phase 1 public guest requires Turnstile and the Worker limiter (no D1)",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 let allow=true;
 const settings={GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEY:"server-secret-never-in-client",
  TURNSTILE_SECRET_KEY:"server-turnstile-secret",GUEST_TURNSTILE_SITE_KEY:"public-site-key",
  GUEST_TRIAL_RATE_LIMITER:{limit:async ({key})=>{assert.equal(key,"crew-public-guest");return {success:allow}}}};
 const post=()=>new Request(url,{method:"POST",headers:{Origin:"https://www.3sssi.com",
  "content-type":"application/json","cf-connecting-ip":"203.0.113.9","user-agent":"Crew-Guest-Test"},
  body:JSON.stringify({challengeToken:"turnstile-valid-test-token"})});
 const mock=mockedServices();
 try{
  let r=await worker.fetch(new Request(url,{headers:{Origin:"https://www.3sssi.com"}}),settings);
  assert.equal((await r.json()).seconds,300);
  r=await worker.fetch(post(),{...settings,GUEST_TRIAL_RATE_LIMITER:undefined});
  assert.equal(r.status,503);
  assert.equal(mock.counts().minted,0);
  r=await worker.fetch(post(),settings);
  assert.equal(r.status,200);
  const grant=await r.json();
  assert.equal(grant.seconds,300);
  assert.equal(Date.parse(grant.expiresAt)-Date.parse(grant.issuedAt),310000);
  assert.equal(mock.counts().minted,1);
  allow=false;
  r=await worker.fetch(post(),settings);
  assert.equal(r.status,429);
  assert.equal(mock.counts().minted,1);
 }finally{mock.restore()}
});
test("public voice uses original Teacher and Friend UI; QA endpoint is gone",async()=>{
 const worker=await loadStandaloneWorker(),origin="https://www.3sssi.com";
 const qa=await worker.fetch(new Request("https://crew-guest-trial.shanliyoung.workers.dev/api/guest/qa",{headers:{Origin:origin}}),{});
 assert.equal(qa.status,404);
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const friend=fs.readFileSync(path.join(root,"web-spa/src/friends/FriendLiveConversation.tsx"),"utf8");
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 assert.match(starter,/crew-guest-trial/);
 assert.match(hook,/guestAccessToken:grant\?\.token/);
 assert.match(hook,/\.\.\.\(grant\?\{models:\[grant\.model\],maxLiveAttempts:1,maxResumeAttempts:0\}/);
 assert.match(hook,/!guestModeRef\.current/);
 assert.match(hook,/guestDeadlineRef\.current=performance\.now\(\)\+ms/);
 assert.match(teacher,/GuestLiveStarter/);
 assert.match(friend,/GuestLiveStarter/);
 assert.doesNotMatch(app,/GuestTrialPage/);
 assert.doesNotMatch(home,/to="\/try"/);
 assert.equal(fs.existsSync(path.join(root,"web-spa/src/pages/GuestTrialPage.tsx")),false);
});

test("Guest mode skips BYOK-only teacher grading and friend reconnect",()=>{
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const friend=fs.readFileSync(path.join(root,"web-spa/src/friends/FriendLiveConversation.tsx"),"utf8");
 assert.match(teacher,/if\(live\.state!=="ended"/);
 assert.match(teacher,/if\(guest\|\|course\?\.specialty==="writing"\)\{try\{await live\.stop\(true,preserve\)\}finally\{course\?navigate\("\/learn"\):finishPostCall\(preserve\)\}/);
 assert.match(friend,/live\.voicePhase==="no-reply"&&!guestStarted/);
});

// Tests verify that Secret values never become a browser-visible API response.
test("multiple Gemini keys work as one JSON Secret; single-key installations still work",async()=>{
 const {onRequestGet,onRequestPost}=await backend;
 const allowed=["server-key-alpha-at-least-12","server-key-beta-at-least-12"];
 const cloudflareEnv=env(undefined,{
  GEMINI_GUEST_API_KEYS:JSON.stringify([...allowed,allowed[0]]),
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}
 });
 const mock=mockedServices({allowedKeys:allowed});
 try{
  const config=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:cloudflareEnv});
  assert.equal((await config.json()).enabled,true);
  const result=await onRequestPost({request:req(),env:cloudflareEnv});
  assert.equal(result.status,200);
  const body=await result.json();
  assert.equal(body.seconds,300);
  assert.equal(mock.counts().minted,1);
  assert.equal(mock.counts().usedKeys.length,1);
  assert.ok(allowed.includes(mock.counts().usedKeys[0]));
  assert.ok(!JSON.stringify(body).includes("server-key-"));
 }finally{mock.restore()}
});
test("invalid Gemini multi-key Secret fails closed, without falling back to legacy key",async()=>{
 const {onRequestGet,onRequestPost}=await backend;
 const base=env(undefined,{GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}});
 for(const value of ['{"keys":["key"]}','[]','["too-short"]','["valid-server-key",1]','one-valid-key,,two-valid-key',',one-valid-key','one-valid-key,','one-valid-key, not a key','[malformed-json]','a,b,c',Array.from({length:21},(_,i)=>"valid-gemini-key-"+i).join(",")]){
  const envBad={...base,GEMINI_GUEST_API_KEYS:value};
  const r=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:envBad});
  assert.deepEqual(await r.json(),{enabled:false});
  const post=await onRequestPost({request:req(),env:envBad});
  assert.equal(post.status,503);
 }
});
test("comma-separated Gemini API keys work without JSON and accept trimmed entries",async()=>{
 const {onRequestGet,onRequestPost}=await backend;
 const keys=["server-key-alpha-at-least-12","server-key-beta-at-least-12","server-key-gamma-at-least-12"];
 const settings=env(undefined,{
  GEMINI_GUEST_API_KEYS:" "+keys.join(" , ")+" ",
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}
 });
 const mock=mockedServices({allowedKeys:keys});
 try{
  const config=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:settings});
  assert.deepEqual((await config.json()).seconds,300);
  const response=await onRequestPost({request:req(),env:settings});
  assert.equal(response.status,200);
  const token=await response.json();
  assert.ok(token.token);
  assert.equal(mock.counts().minted,1);
  assert.ok(keys.includes(mock.counts().usedKeys[0]));
  assert.ok(!JSON.stringify(token).includes("server-key-"));
 }finally{mock.restore()}
});

test("public GET reports private non-sensitive diagnostics when guest config is unavailable",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 const base={GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEYS:"server-key-alpha-at-least-12",
  TURNSTILE_SECRET_KEY:"sensitive-turnstile-secret",GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}};
 const cases=[
  [{...base,GUEST_TRIAL_ENABLED:"0"},"trial_disabled"],
  [{...base,GEMINI_GUEST_API_KEYS:"a,b,c"},"gemini_keys_invalid","invalid_key_entry"],
  [{...base,GEMINI_GUEST_API_KEYS:undefined},"gemini_keys_invalid","unsupported_type"],
  [{GUEST_TRIAL_ENABLED:"1",TURNSTILE_SECRET_KEY:"sensitive-turnstile-secret",
   GUEST_TRIAL_RATE_LIMITER:base.GUEST_TRIAL_RATE_LIMITER},"gemini_key_missing"],
  [{...base,TURNSTILE_SECRET_KEY:undefined},"turnstile_secret_missing"],
  [{...base,GUEST_TRIAL_RATE_LIMITER:undefined},"rate_limiter_binding_missing"],
  [{...base,GUEST_DB:{}},"d1_hash_salt_missing"],
  [{...base,GUEST_DB:{},GUEST_HASH_SALT:"present",GUEST_DAILY_SESSION_LIMIT:"0"},"d1_daily_limit_invalid"]
 ];
 const warnings=[],originalWarn=console.warn;
 console.warn=(...args)=>warnings.push(args);
 try{
  for(const [settings,reason,detail] of cases){
   const r=await worker.fetch(new Request(url,{headers:{Origin:"https://www.3sssi.com"}}),settings);
   assert.equal(r.status,200);
   assert.deepEqual(await r.json(),{enabled:false});
   assert.deepEqual(warnings.at(-1),["crew_guest_trial_configuration",{state:"unavailable",reason,...(detail?{detail}:{})}]);
  }
  assert.equal(warnings.length,cases.length);
  const ok=await worker.fetch(new Request(url,{headers:{Origin:"https://www.3sssi.com"}}),base);
  assert.equal((await ok.json()).enabled,true);
  assert.equal(warnings.length,cases.length);
  assert.doesNotMatch(JSON.stringify(warnings),/sensitive-turnstile-secret|server-key-alpha-at-least-12/);
 }finally{console.warn=originalWarn}
});

test("multi-key binding accepts CSV, newline, quoted JSON, JSON arrays and strict objects",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 const first="server-key-alpha-at-least-12",second="server-key-beta-at-least-12";
 const formats=[
  first, first+","+second, first+"\n"+second,
  JSON.stringify([first,second]),JSON.stringify({keys:[first,second]}),
  JSON.stringify(JSON.stringify([first,second])),[first,second],{keys:[first,second]}
 ];
 for(const setting of formats){
  const bindings={GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEYS:setting,
   TURNSTILE_SECRET_KEY:"server-turnstile-secret",
   GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}};
  const r=await worker.fetch(new Request(url,{headers:{Origin:"https://www.3sssi.com"}}),bindings);
  assert.equal(r.status,200);
  assert.equal((await r.json()).enabled,true);
 }
});
test("multi-key diagnostics classify malformed formats without exposing credentials",async()=>{
 const worker=await loadStandaloneWorker();
 const url="https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
 const key="secret-server-key-at-least-12";
 const invalid=[
  [undefined,"unsupported_type"],[42,"unsupported_type"],
  [{keys:[key],other:"unexpected"},"unsupported_shape"],
  ["{not-json","malformed_json"],
  ["","empty"],["a,b,c","invalid_key_entry"],
  [key+",","invalid_key_entry"],
  [Array.from({length:21},(_,i)=>key+i),"invalid_count"]
 ];
 const original=console.warn,warnings=[];
 console.warn=(...args)=>warnings.push(args);
 try{
  for(const [setting,detail] of invalid){
   const r=await worker.fetch(new Request(url,{headers:{Origin:"https://www.3sssi.com"}}),{
    GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEYS:setting,
    GEMINI_GUEST_API_KEY:key,TURNSTILE_SECRET_KEY:"server-turnstile-secret",
    GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}
   });
   assert.deepEqual(await r.json(),{enabled:false});
   assert.deepEqual(warnings.at(-1),["crew_guest_trial_configuration",{
    state:"unavailable",reason:"gemini_keys_invalid",detail
   }]);
  }
  assert.doesNotMatch(JSON.stringify(warnings),/secret-server-key-at-least-12/);
 }finally{console.warn=original}
});

test("single and multi-key secrets accept identical credential characters",async()=>{
 const {onRequestGet,onRequestPost}=await backend;
 const first="AQ.example_credential-123456789012",second="AQ.other.credential:abcdef123456";
 const limiter={limit:async()=>({success:true})};
 const common={GUEST_TRIAL_ENABLED:"1",GUEST_TURNSTILE_SITE_KEY:"public-site-key",
  GUEST_TURNSTILE_SECRET:"server-turnstile-secret",GUEST_TRIAL_RATE_LIMITER:limiter};
 const single={...common,GEMINI_GUEST_API_KEY:first};
 const multi={...common,GEMINI_GUEST_API_KEYS:first+","+second};
 for(const settings of [single,multi]){
  const response=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:settings});
  assert.equal((await response.json()).enabled,true);
 }
 const mock=mockedServices({allowedKeys:[first,second]});
 try{
  const grant=await onRequestPost({request:req(),env:multi});
  assert.equal(grant.status,200);
  assert.ok((await grant.json()).token);
  assert.equal(mock.counts().minted,1);
  assert.ok([first,second].includes(mock.counts().usedKeys[0]));
 }finally{mock.restore()}
});

test("multi-key parser retains structural validation without character allowlist",async()=>{
 const {onRequestGet}=await backend;
 const base=env(undefined,{GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}});
 const valid="AQ.period:plus+and=equals123456";
 const accepted=[valid,JSON.stringify([valid]),{keys:[valid]}];
 for(const value of accepted){
  const response=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),
   env:{...base,GEMINI_GUEST_API_KEYS:value}});
  assert.equal((await response.json()).enabled,true);
 }
 const invalid=[",AQ.valid.part.123456","AQ.valid.part.123456,",
  "short",JSON.stringify([valid,"short"])];
 for(const value of invalid){
  const response=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),
   env:{...base,GEMINI_GUEST_API_KEYS:value}});
  assert.deepEqual(await response.json(),{enabled:false});
 }
});

test("guest trial 10-second guidance and completion UX preserve hard stop",()=>{
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const component=fs.readFileSync(path.join(root,"web-spa/src/live/GuestTrialExperience.tsx"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const friend=fs.readFileSync(path.join(root,"web-spa/src/friends/FriendLiveConversation.tsx"),"utf8");
 const css=fs.readFileSync(path.join(root,"web-spa/src/live/guestTrialExperience.css"),"utf8");
 assert.match(hook,/Math\.min\(300000/);
 assert.match(hook,/guestWrapUpSentRef\.current=true/);
 assert.match(hook,/left>0&&left<=10/);
 assert.match(hook,/setGuestExpired\(true\)/);
 assert.match(hook,/closeSession\(session,"guest-limit"\)/);
 assert.match(component,/secondsLeft<=10/);
 assert.match(component,/role="timer"/);
 assert.match(component,/role="status"/);
 assert.doesNotMatch(component,/settings-gemini/);
 assert.doesNotMatch(component,/voice:friendLive.useText|textFallback|onUseText/);
 for(const destination of ["/games?mode=friend","/teacher/vocabulary","/fortune"])assert.ok(component.includes('to="'+destination+'"'));
 assert.match(teacher,/<Finish live=\{live\} profile=\{profile\}/);
 assert.match(fs.readFileSync(path.join(root,"web-spa/src/live/GuestTrialExperience.tsx"),"utf8"),/<GuestTrialFinish expired=\{live\.guestExpired\} failed=\{live\.state==="error"\} name=\{profile\.name\}/);
 assert.match(friend,/<GuestTrialFinish expired=\{live\.guestExpired\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 const locales=JSON.parse(fs.readFileSync(path.join(root,"config/ui-locales.json"),"utf8")).locales.map(x=>x.code);
 for(const locale of locales){
  const entry=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",locale,"common.json"),"utf8")).guestTrial;
  assert.equal(entry.free1a2b,undefined,locale+" obsolete game key");
  assert.equal(entry.freeStory,undefined,locale+" obsolete story key");
  for(const key of ["timeLeft","almostDone","completeTitle","completeBody","continueKey","freeGames","freeVocabulary","freeFortune","interruptedBody","usedUpTitle","usedMember","usedMemberNoCount","limit","aiFriend"])
   assert.equal(typeof entry[key],"string",locale+":"+key);
 }
});

test("five-minute trial stays consistent across Worker grants and client hard deadline",()=>{
 const backend=fs.readFileSync(path.join(root,"functions/api/guest/token.js"),"utf8");
 const worker=fs.readFileSync(path.join(root,"workers/guest-trial/worker.mjs"),"utf8");
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const usage=fs.readFileSync(path.join(root,"web-spa/src/analytics/usage.ts"),"utf8");
 const config=fs.readFileSync(path.join(root,"web-spa/src/lib/guestTrial.ts"),"utf8");
 assert.match(backend,/const SESSION_SECONDS=300;/);
 assert.match(backend,/const MEMBER_TRIAL_LIMIT=5;/);
 assert.match(backend,/expireTime:deadline\?new Date\(deadline\+10000\)\.toISOString\(\):discussion\?new Date\(now\+DISCUSSION_SECONDS\*1000\+10000\)\.toISOString\(\):new Date\(now\+310000\)/);
 assert.match(backend,/newSessionExpireTime:deadline\?new Date\(Math\.min\(now\+30000,deadline\)\)\.toISOString\(\):new Date\(now\+30000\)/);
 assert.match(worker,/five-minute Guest Trial Worker/);
 assert.match(starter,/data\.seconds>300/);
 assert.match(hook,/Math\.min\(300000/);
 assert.match(hook,/Math\.min\(300,grant\.seconds\|\|300\)/);
 assert.match(hook,/left>0&&left<=10/);
 assert.match(usage,/from_120_to_180s/);
 assert.match(usage,/from_180_to_300s/);
 assert.match(config,/Number\(value\.seconds\)===300/);
});

test("member mode rejects replayed tickets and enforces five trials per Taipei day",async()=>{
 const {createGuestTicket}=await import("../server/crew-guest-ticket.mjs");
 const {onRequestGet,onRequestPost}=await backend;
 const secret="testing-only-account-guest-secret-at-least-32-bytes";
 const users=new Map(),days=new Map(),claims=new Set();
 const db={prepare(sql){return {bind(...v){return {async run(){
  if(sql.startsWith("INSERT OR IGNORE INTO crew_guest_ticket_claims")){
   if(claims.has(v[0]))return{meta:{changes:0}};
   claims.add(v[0]);return{meta:{changes:1}};
  }
  if(sql.startsWith("INSERT OR IGNORE INTO crew_guest_usage")){
   if(!users.has(v[0])){users.set(v[0],0);days.set(v[0],v[1])}
   return{meta:{changes:1}};
  }
  if(sql.startsWith("UPDATE crew_guest_usage SET used=CASE WHEN updated_at<")){
   const [dayStart,now,uid,,limit]=v;
   const fresh=days.get(uid)<dayStart,value=users.get(uid)||0;
   if(!fresh&&value>=limit)return{meta:{changes:0}};
   users.set(uid,fresh?1:value+1);days.set(uid,now);return{meta:{changes:1}};
  }
  if(sql.startsWith("UPDATE crew_guest_usage SET used=MAX")){
   if(days.get(v[0])>=v[1]&&days.get(v[0])<v[2])users.set(v[0],Math.max(0,(users.get(v[0])||0)-1));
   return{meta:{changes:1}};
  }
  throw Error("Unexpected member SQL "+sql);
 }}}}}};
 const settings=env(undefined,{GUEST_REQUIRE_SIGNIN:"1",CREW_AUTH_DB:db,CREW_GUEST_TICKET_SECRET:secret,
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}});
 const config=await onRequestGet({request:req().method==="POST"?new Request("https://www.3sssi.com/api/guest/token"):req(),env:settings});
 assert.equal((await config.json()).signinRequired,true);
 const request=ticket=>new Request("https://www.3sssi.com/api/guest/token",{
  method:"POST",headers:{"origin":"https://www.3sssi.com","content-type":"application/json",
   "cf-connecting-ip":"203.0.113.9","user-agent":"Crew-Test/1.0"},
  body:JSON.stringify({challengeToken:"turnstile-valid-test-token",...(ticket?{authTicket:ticket}:{})})
 });
 const mock=mockedServices(),originalNow=Date.now;
 let clock=Date.parse("2026-11-07T15:59:59.000Z"); // Taipei 23:59:59
 Date.now=()=>clock;
 try{
  assert.equal((await onRequestPost({request:request(),env:settings})).status,401);
  const uid="123e4567-e89b-42d3-a456-426614174000";
  const ticket=await createGuestTicket(uid,secret);
  assert.equal((await onRequestPost({request:request(ticket+"tampered"),env:settings})).status,401);
  const first=await onRequestPost({request:request(ticket),env:settings});
  assert.equal(first.status,200);
  assert.equal((await first.json()).seconds,300);
  assert.equal((await onRequestPost({request:request(ticket),env:settings})).status,429);
  for(let attempt=2;attempt<=5;attempt++){
   const next=await createGuestTicket(uid,secret);
   assert.equal((await onRequestPost({request:request(next),env:settings})).status,200,
    "account must allow trial "+attempt);
   assert.equal(users.get(uid),attempt);
  }
  const exhaustedTicket=await createGuestTicket(uid,secret);
  const exhausted=await onRequestPost({request:request(exhaustedTicket),env:settings});
  assert.equal(exhausted.status,429);
  assert.equal((await exhausted.json()).code,"ALREADY_USED");
  assert.equal(mock.counts().minted,5);
  assert.equal(users.get(uid),5);
  clock=Date.parse("2026-11-07T16:00:01.000Z"); // Taipei 00:00:01
  const tomorrow=await createGuestTicket(uid,secret);
  assert.equal((await onRequestPost({request:request(tomorrow),env:settings})).status,200);
  assert.equal(users.get(uid),1,"a new Taipei calendar day resets member quota");
  assert.equal(mock.counts().minted,6);
 }finally{Date.now=originalNow;mock.restore()}
});
test("member trial requires a secure database and shared signing secret",async()=>{
 const {onRequestGet}=await backend;
 const base={GUEST_TRIAL_ENABLED:"1",GEMINI_GUEST_API_KEY:"server-secret-never-in-client",
  GUEST_TURNSTILE_SITE_KEY:"public-site-key",GUEST_TURNSTILE_SECRET:"server-turnstile-secret",
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}};
 const r=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),
  env:{...base,GUEST_REQUIRE_SIGNIN:"1"}});
 assert.deepEqual(await r.json(),{enabled:false});
 const bad=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),
  env:{...base,GUEST_REQUIRE_SIGNIN:"true"}});
 assert.deepEqual(await bad.json(),{enabled:false});
});


function fakeMemberQuotaDb(){
 const used=new Map(),days=new Map(),nonces=new Set();
 return {used,days,nonces,prepare(sql){return {bind(...v){return {async run(){
  if(sql.startsWith("INSERT OR IGNORE INTO crew_guest_ticket_claims")){
   if(nonces.has(v[0]))return {meta:{changes:0}};
   nonces.add(v[0]);return {meta:{changes:1}};
  }
  if(sql.startsWith("INSERT OR IGNORE INTO crew_guest_usage")){
   if(!used.has(v[0])){used.set(v[0],0);days.set(v[0],v[1])}
   return {meta:{changes:1}};
  }
  if(sql.startsWith("UPDATE crew_guest_usage SET used=CASE WHEN updated_at<")){
   const [dayStart,now,uid,,limit]=v;
   const count=used.get(uid)||0,fresh=days.get(uid)<dayStart;
   if(!fresh&&count>=limit)return {meta:{changes:0}};
   used.set(uid,fresh?1:count+1);days.set(uid,now);return {meta:{changes:1}};
  }
  if(sql.startsWith("UPDATE crew_guest_usage SET used=MAX")){
   if(days.get(v[0])>=v[1]&&days.get(v[0])<v[2])used.set(v[0],Math.max(0,(used.get(v[0])||0)-1));
   return {meta:{changes:1}};
  }
  throw new Error("Unexpected member SQL: "+sql);
 }}}}}};
}
const memberRequest=authTicket=>new Request("https://www.3sssi.com/api/guest/token",{
 method:"POST",headers:{"Origin":"https://www.3sssi.com","content-type":"application/json",
  "cf-connecting-ip":"203.0.113.10","user-agent":"Crew-Test/Member"},
 body:JSON.stringify({challengeToken:"turnstile-valid-test-token",
  ...(authTicket===undefined?{}:{authTicket})})
});
test("optional member metering counts signed-in accounts without blocking anonymous trials",async()=>{
 const {createGuestTicket}=await import("../server/crew-guest-ticket.mjs");
 const {onRequestGet,onRequestPost}=await backend;
 const signing="test-member-secret-at-least-thirty-two-bytes";
 const db=fakeMemberQuotaDb();
 const settings=env(undefined,{
  CREW_AUTH_DB:db,CREW_GUEST_TICKET_SECRET:signing,
  GUEST_ACCOUNT_METER_ENABLED:"1",GUEST_REQUIRE_SIGNIN:"0",
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}
 });
 const config=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:settings});
 const available=await config.json();
 assert.equal(available.enabled,true);
 assert.equal(available.seconds,300);
 assert.equal(available.memberMetering,true);
 assert.equal(available.signinRequired,undefined);
 const services=mockedServices();
 try{
  const anon=await onRequestPost({request:memberRequest(),env:settings});
  assert.equal(anon.status,200);
  assert.equal((await anon.json()).seconds,300);
  assert.equal(db.used.size,0,"unsigned visitors retain anonymous flow without member counters");
  const accountA="123e4567-e89b-42d3-a456-426614174001",accountB="123e4567-e89b-42d3-a456-426614174002";
  const forged=await onRequestPost({request:memberRequest("forged"),env:settings});
  assert.equal(forged.status,401,"supplied invalid assertion cannot fall back to anonymous");
  const wrongType=await onRequestPost({request:memberRequest(42),env:settings});
  assert.equal(wrongType.status,401,"malformed ticket cannot switch to anonymous");
  const ticketA=await createGuestTicket(accountA,signing);
  const first=await onRequestPost({request:memberRequest(ticketA),env:settings});
  assert.equal(first.status,200);
  const firstData=await first.json();
  assert.equal(firstData.seconds,300);
  assert.equal(Date.parse(firstData.expiresAt)-Date.parse(firstData.issuedAt),310000);
  assert.equal(db.used.get(accountA),1);
  assert.equal((await onRequestPost({request:memberRequest(ticketA),env:settings})).status,429);
  const newA=await createGuestTicket(accountA,signing);
  assert.equal((await onRequestPost({request:memberRequest(newA),env:settings})).status,200);
  assert.equal(db.used.get(accountA),2);
  const ticketB=await createGuestTicket(accountB,signing);
  assert.equal((await onRequestPost({request:memberRequest(ticketB),env:settings})).status,200);
  assert.equal(db.used.get(accountB),1);
  assert.equal((await onRequestPost({request:memberRequest(),env:settings})).status,200);
  assert.equal(services.counts().minted,5,"two anonymous, two for account A, one for account B");
 }finally{services.restore()}
});

test("failed Gemini provisioning refunds member trial without reusing a nonce",async()=>{
 const {createGuestTicket}=await import("../server/crew-guest-ticket.mjs");
 const {onRequestPost}=await backend;
 const signing="test-member-secret-at-least-thirty-two-bytes",db=fakeMemberQuotaDb();
 const account="123e4567-e89b-42d3-a456-426614174003";
 const settings=env(undefined,{CREW_AUTH_DB:db,CREW_GUEST_TICKET_SECRET:signing,
  GUEST_ACCOUNT_METER_ENABLED:"1",GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}});
 const ticket1=await createGuestTicket(account,signing),failed=mockedServices({failMint:true});
 try{
  const bad=await onRequestPost({request:memberRequest(ticket1),env:settings});
  assert.equal(bad.status,503);
  assert.equal(db.used.get(account),0);
  assert.equal(db.nonces.size,1);
 }finally{failed.restore()}
 const success=mockedServices();
 try{
  assert.equal((await onRequestPost({request:memberRequest(ticket1),env:settings})).status,429,
   "same assertion remains claimed on a failed mint");
  const ticket2=await createGuestTicket(account,signing);
  assert.equal((await onRequestPost({request:memberRequest(ticket2),env:settings})).status,200);
  assert.equal(db.used.get(account),1);
 }finally{success.restore()}
});
test("member metering fails closed when shared D1, signing secret, or config flag is invalid",async()=>{
 const {onRequestGet}=await backend,valid=env(undefined,{
  GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})},
  GUEST_ACCOUNT_METER_ENABLED:"1"
 });
 for(const settings of [valid,{...valid,CREW_AUTH_DB:fakeMemberQuotaDb()},
  {...valid,GUEST_ACCOUNT_METER_ENABLED:"yes"}, {...valid,GUEST_REQUIRE_SIGNIN:"yes"}]){
  const response=await onRequestGet({request:new Request("https://www.3sssi.com/api/guest/token"),env:settings});
  assert.deepEqual(await response.json(),{enabled:false});
 }
});


test("optional member metering checks exhausted quota before Turnstile or ticket issuance",()=>{
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const account=fs.readFileSync(path.join(root,"web-spa/src/pages/AccountPage.tsx"),"utf8");
 const policy=fs.readFileSync(path.join(root,"web-spa/src/lib/guestTrial.ts"),"utf8");
 const {stripTypeScriptTypes}=require("node:module");
 const js=stripTypeScriptTypes(policy.replace(/^import .*;\s*$/gm,""),{mode:"strip"}).replace(/^export /gm,"");
 const resolve=new Function("window","isCrewAndroidShell","Date",js+"\nreturn resolveGuestVoiceAccess;")({},()=>false,{now:()=>1000});
 const config={enabled:true,memberMetering:true,dailyQuota:true,meteredVoice:true,voiceTime:{status:"ready",dailySeconds:180,usedSeconds:0,reservedSeconds:0,availableSeconds:180}};
 const member=(used,reserved,available)=>({user:{id:"member"},freeVoiceTime:{status:"ready",dailySeconds:300,usedSeconds:used,reservedSeconds:reserved,availableSeconds:available}});
 for(const allowResume of [true,false]){
  assert.deepEqual(resolve(config,member(300,0,0),allowResume),{member:true,remaining:0,limit:300,resumeUntil:0,phase:"exhausted"},"member exhaustion must not borrow the anonymous 180 seconds");
  assert.deepEqual(resolve(config,member(299,0,1),allowResume),{member:true,remaining:1,limit:300,resumeUntil:0,phase:"ready"});
  assert.equal(resolve(config,{user:{id:"member"}},allowResume).phase,"unavailable","missing seconds must fail closed");
  assert.equal(resolve(config,member(299,0,2),allowResume).phase,"unavailable","inconsistent balance must fail closed");
  assert.equal(resolve(config,member(270,30,0),allowResume).phase,"ready","a reservation is not consumption; server must be able to recover an unclaimed lease");
 }
 const boosted=(dailySeconds,usedSeconds,reservedSeconds,availableSeconds)=>({user:{id:"member"},freeVoiceTime:{status:"ready",dailySeconds,usedSeconds,reservedSeconds,availableSeconds}});
 assert.deepEqual(resolve(config,boosted(3000,0,0,3000),true),{member:true,remaining:3000,limit:3000,resumeUntil:0,phase:"ready"});
 assert.equal(resolve(config,boosted(3300,300,300,2700),true).phase,"ready");
 assert.equal(resolve(config,boosted(3001,0,0,3001),true).phase,"unavailable");
 assert.equal(resolve({...config,voiceTime:boosted(3000,0,0,3000).freeVoiceTime},undefined,true).phase,"unavailable");
 const legacy={...config,meteredVoice:false};
 assert.equal(resolve(legacy,member(300,0,0),true).phase,"unavailable","mixed deployment cannot use a retired count");
 assert.equal(resolve(legacy,{user:{id:"member"},trial:{used:5,limit:5}},true).phase,"exhausted","existing legacy count gate remains enforced");
 assert.match(starter,/resolveGuestVoiceAccess\(config,account,true\)/);
 assert.match(starter,/const config=memberOnly&&!originalConfig.signinRequired\?\{\.\.\.originalConfig,signinRequired:true\}:originalConfig/);
 assert.equal(resolve({...config,signinRequired:true},null,false).phase,"login");
 assert.match(starter,/const initial=quotaRefresh===0\?preparedAccess:undefined/);
 assert.match(starter,/const accountRequest=initial\?Promise.resolve\(initial.account\):allowPaid\?fetchAccountSession\(\)\.catch\(\(\)=>undefined\):null/);
 assert.match(starter,/const paidRequest=initial\?Promise.resolve\(initial.paid\):accountRequest\?\.then\(account=>account\?\.user\?fetchPaidVoiceStatus\(\):null\)/);
 assert.match(starter,/void \(initial\?Promise.resolve\(initial.config\):fetchGuestTrialConfig\(\)\).then\(async originalConfig=>\{/);
 assert.match(starter,/const paid=allowPaid&&config\.meteredVoice&&access\.member\?await paidRequest:null/);
 const configLookup=starter.indexOf("void (initial?Promise.resolve(initial.config):fetchGuestTrialConfig()).then");
 assert.ok(configLookup>=0&&starter.indexOf("const paidRequest=")>=0&&starter.indexOf("const paidRequest=")<configLookup,"paid lookup must not wait for free config");
 assert.match(starter,/setPaidStart\(access.phase==="exhausted"&&paid\?\.canStart===true\)/);
 assert.match(starter,/if\(access.phase==="exhausted"&&paid\?\.canStart!==true\)\{[^}]*setPhase\("exhausted"\);return\}/);
 const check=starter.indexOf("const access=resolveGuestVoiceAccess(config,account,true)");
 const exhausted=starter.indexOf('if(access.phase==="exhausted"&&paid?.canStart!==true)',check);
 const ready=starter.indexOf('setSiteKey(requiresGuestVoiceVerification(config,access.member)?config.siteKey:"");setPhase("ready")',check);
 const verify=starter.indexOf('if(!siteKey||phase!=="ready"||paidStart)return;',ready);
 const render=starter.indexOf('api.render(host.current',verify);
 const begin=starter.indexOf("async function begin()",render);
 const ticket=starter.indexOf('fetch(meteredAdmin?',begin);
 assert.ok(check>=0&&exhausted>check&&ready>exhausted&&verify>ready&&render>verify&&begin>render&&ticket>begin,"quota decision must precede challenge setup and ticket issuance");
 assert.match(starter.slice(begin,ticket),/if\(busy\.current\|\|\(!paidStart&&verificationRequired&&!challenge\)\|\|\(phase!=="ready"&&!\(paidStart&&phase==="error"&&micUnavailable\)&&!canRetryGuestMicrophone\(phase,micUnavailable,challenge,verificationRequired\)\)\)return/);
 const paidBranch=starter.indexOf("if(paidStart){",begin);
 const paidRequest=starter.indexOf("await requestPaidVoiceGrant(",paidBranch);
 assert.ok(paidBranch>begin&&paidRequest>paidBranch&&paidRequest<ticket,"authorized paid path must not issue a free ticket");
 assert.match(starter.slice(paidRequest,ticket),/if\(!data\)\{[^}]*setPhase\("error"\);return\}[\s\S]*await onGrant\(data\);return;/);
 assert.match(starter,/phase==="exhausted"/);
 assert.match(starter,/phase==="login"/);
 assert.doesNotMatch(account,/state\.trial|auth\.trialCount/);
 assert.doesNotMatch(account,/freeVoiceTime|guestTrial\.dailyReset/);
 assert.match(starter,/setPhase\("exhausted"\)/);
});


test("authorized paid call starts without a second click, but not while hidden or after an error",()=>{
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const start=starter.indexOf(' useEffect(()=>{\n  if(phase!=="ready"||!paidStart||wordGame||confirmStart)return;');
 const end=starter.indexOf('\n if(allowPaid&&(phase==="checking"',start);
 assert.ok(start>=0&&end>start);
 const run=new Function("useEffect","phase","paidStart","document","begin","wordGame","confirmStart",starter.slice(start,end));
 function check(phase,paidStart,visibilityState,wordGame,confirmStart=false){
  let starts=0,cleanup;
  const listeners=new Map();
  const document={visibilityState,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
  run(effect=>{cleanup=effect()},phase,paidStart,document,()=>{starts++},wordGame,confirmStart);
  return {get starts(){return starts},listeners,reveal(){document.visibilityState="visible";listeners.get("visibilitychange")?.()},cleanup};
 }
 const paid=check("ready",true,"visible");assert.equal(paid.starts,1);paid.cleanup();assert.equal(paid.listeners.size,0);
 const resumed=check("ready",true,"visible",undefined,true);assert.equal(resumed.starts,0);assert.equal(resumed.listeners.size,0);
 const hidden=check("ready",true,"hidden");assert.equal(hidden.starts,0);hidden.reveal();assert.equal(hidden.starts,1);hidden.cleanup();hidden.reveal();assert.equal(hidden.starts,1);
 for(const phase of ["ready","checking","starting","error","exhausted","full","login","unavailable"]){
  const free=check(phase,false,"visible");assert.equal(free.starts,0);assert.equal(free.listeners.size,0);
  if(phase!=="ready"){const blocked=check(phase,true,"visible");assert.equal(blocked.starts,0);assert.equal(blocked.listeners.size,0)}
 }
 for(const game of ["twenty-questions","mystery"]){
  const entry=check("ready",true,"visible",game);assert.equal(entry.starts,0);assert.equal(entry.listeners.size,0);
 }
 const render=starter.slice(end);
 assert.doesNotMatch(render,/開始付費通話|Start paid call/);
 assert.match(render,/if\(allowPaid&&\(phase==="checking"\|\|paidStart&&\(!confirmStart\|\|phase==="starting"\)&&\(!wordGame\|\|phase==="starting"\)&&\(phase==="ready"\|\|phase==="starting"\)\)\)return <p className="guest-call-connecting" role="status" aria-live="polite">\{t\("guestTrial.connecting"\)\}/);
 assert.match(render,/\{paidStart&&!wordGame&&!confirmStart\?<p role="status"/);
 assert.match(render,/\{!paidStart&&remaining!==null/);
 const manual=render.match(/disabled=\{(!paidStart&&verificationRequired&&!challenge)\} onClick=\{(\(\)=>void begin\(\))\}/);
 assert.ok(manual,"manual start retains verification and invokes begin");
 const disabled=new Function("paidStart","verificationRequired","challenge","return "+manual[1]);
 for(const [paid,verify,proof,expected] of [[false,true,"",true],[false,true,"verified",false],[true,true,"",false],[false,false,"",false]])assert.equal(disabled(paid,verify,proof),expected);
 let starts=0;
 new Function("begin","return "+manual[2])(()=>{starts++})();
 assert.equal(starts,1,"manual start invokes begin exactly once");
 const explicitStart=starter.indexOf(' useEffect(()=>{\n  if(phase!=="ready"||wordGame||!autoStart||paidStart||confirmStart)return;');
 assert.ok(explicitStart>=0&&explicitStart<start);
 const explicit=new Function("useEffect","phase","wordGame","autoStart","paidStart","verificationRequired","challenge","document","busy","begin","confirmStart","teacherDirect","autoEntry","setAutoEntry",starter.slice(explicitStart,starter.indexOf("\n // Only the dedicated paid",explicitStart)));
 for(const [phase,paid,verify,proof,hidden,busy,expected] of [["ready",false,true,"",false,false,0],["ready",false,true,"verified",false,false,1],["ready",false,false,"",true,false,0],["error",false,false,"",false,false,0],["ready",true,false,"",false,false,0],["ready",false,false,"",false,true,0]]){
  let calls=0,claims=0;
  const doc={visibilityState:hidden?"hidden":"visible",addEventListener(){},removeEventListener(){}};
  explicit(fn=>fn(),phase,false,()=>{claims++;return true},paid,verify,proof,doc,{current:busy},()=>{calls++},false);
  assert.equal(calls,expected);assert.equal(claims,expected);
 }
 let resumedFreeCalls=0;
 explicit(fn=>fn(),"ready",false,()=>true,false,false,"",{visibilityState:"visible"},{current:false},()=>{resumedFreeCalls++},true);
 assert.equal(resumedFreeCalls,0);
 let freshLaunches=0;
 for(const fresh of [false,true])explicit(fn=>fn(),"ready",false,()=>true,false,false,"",{visibilityState:"visible",addEventListener(){},removeEventListener(){}},{current:false},()=>{freshLaunches++},false,true,fresh,()=>{});
 assert.equal(freshLaunches,1,"free direct calls only auto-launch on a fresh explicit intent");
 assert.match(render,/canRetryGuestMicrophone\(phase,micUnavailable,challenge,verificationRequired\)\|\|paidStart&&micUnavailable/);
 const paidBranch=starter.indexOf("if(paidStart){",starter.indexOf("async function begin()"));
 const grant=starter.indexOf("await requestPaidVoiceGrant(",paidBranch);
 assert.ok(starter.indexOf("getUserMedia({audio:true})",starter.indexOf("async function begin()"))<grant);
 const beforeGrant=starter.slice(paidBranch,grant);
 const readVisibility=beforeGrant.match(/const isPageHidden=\(\):boolean=>([^;\n]+);/);
 assert.ok(readVisibility,"visibility must be read anew before and after the awaited grant");
 const document={visibilityState:"visible"};
 const isPageHidden=new Function("document","return ()=>"+readVisibility[1])(document);
 assert.equal(isPageHidden(),false);
 document.visibilityState="hidden";
 assert.equal(isPageHidden(),true);
 document.visibilityState="visible";
 assert.equal(isPageHidden(),false);
 assert.match(beforeGrant,/if\(isPageHidden\(\)\)\{setPhase\("ready"\);return\}/);
 assert.match(starter.slice(grant,start),/if\(!active\.current\)return;[\s\S]*if\(isPageHidden\(\)\)\{setPhase\("ready"\);return\}/);
});

test("teacher reconnect after a spent course intent starts once, only after foreground and verification",()=>{
 const read=file=>fs.readFileSync(path.join(root,"web-spa/src",file),"utf8");
 const source=read("live/useVoiceEntryStart.ts"),starter=read("live/GuestLiveStarter.tsx"),page=read("teacher/LivePage.tsx");
 const hook=new Function("useLocation","useNavigationType","useRef","useCallback","useEffect","useMemo","geminiKey","state","resumePending","start","legacy","prepare",
  source.slice(source.indexOf(" const location=useLocation()"),source.lastIndexOf("\n}")).replace(":(granted:boolean)=>void",""));
 const claim=hook(()=>({state:{startVoice:true}}),()=>"PUSH",current=>({current}),fn=>fn,()=>{},fn=>fn(),()=>"");
 assert.match(page,/const retry=autoStart\.retry\(setGranted\)/);
 const retry=claim.retry(v=>{granted=v});
 assert.match(page,/retry=\{retry\}/);
 assert.match(page,/paidVoice\?\{\.\.\.live,start:retry\}/);
 const effect=new Function("useEffect","phase","wordGame","autoStart","paidStart","verificationRequired","challenge","document","busy","begin","confirmStart","teacherDirect","autoEntry","setAutoEntry",
  starter.slice(starter.indexOf(' useEffect(()=>{\n  if(phase!=="ready"||wordGame||!autoStart'),starter.indexOf("\n // Only the dedicated paid")));
 let starts=0,auto=true,granted=true;
 const doc={visibilityState:"visible",addEventListener(){},removeEventListener(){}};
 const mount=(proof="ok",direct=false)=>effect(fn=>fn(),"ready",false,claim,false,true,proof,doc,{current:false},()=>starts++,false,direct,auto,v=>{auto=v});
 mount();assert.equal(starts,1);
 auto=true;mount();assert.equal(starts,1);assert.equal(auto,false,"spent route must expose the start button");
 for(const direct of [false,true]){
  const before=starts;
  granted=true;retry();assert.equal(granted,false);
  auto=true;mount("",direct);doc.visibilityState="hidden";mount("ok",direct);
  assert.equal(starts,before);
  doc.visibilityState="visible";mount("ok",direct);mount("ok",direct);
  assert.equal(starts,before+1);assert.equal(claim(),false);
 }
});

test("signed-in normal free voice entry renders inline, including course and purchased-balance starts",async()=>{
 const {transformWithOxc}=await import("vite");
 const file=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const guard=file.match(/if\((!precall&&!wordGame&&memberSignedIn[^\n]+)\)return <FreeDirectVoiceEntry/)[1];
 const route=new Function("precall","wordGame","memberSignedIn","paidStart","phase","verificationFailed","confirmStart","return "+guard);
 for(const phase of ["login","error","full","exhausted","unavailable"])assert.equal(route(false,false,true,false,phase,false,false),false);
 assert.equal(route(false,false,true,false,"ready",true,false),false);
 assert.equal(route(false,false,false,false,"ready",false,false),false);
 assert.equal(route(false,false,true,true,"ready",false,false),false);
 assert.equal(route(false,false,true,false,"ready",false,true),false);
 assert.equal(route(true,false,true,false,"ready",false,false),false);
 assert.equal(route(false,true,true,false,"ready",false,false),false);
 assert.equal(route(false,false,true,false,"ready",false,false),true);
 assert.equal(route(false,false,true,false,"starting",false,false),true);
 assert.doesNotMatch(guard,/teacherDirect|paidSeconds/);
 const component=fs.readFileSync(path.join(root,"web-spa/src/live/FreeDirectVoiceEntry.tsx"),"utf8");
 const {code}=await transformWithOxc(component.replace(/^import .*\n/gm,"").replace("export function ","function "),"entry.tsx",{jsx:{runtime:"classic"}});
 const exports={};
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 exports.FreeDirectVoiceEntry=new Function("React","useTranslation",code+"\nreturn FreeDirectVoiceEntry;")(React,()=>({t:key=>key}));
 let starts=0;
 const view=(props={})=>exports.FreeDirectVoiceEntry({starting:false,auto:false,verify:false,proof:"",start:()=>{starts++},...props});
 assert.match(renderToStaticMarkup(view({starting:true})),/role="status".*guestTrial.connecting/);
 assert.match(renderToStaticMarkup(view({auto:true})),/role="status".*guestTrial.connecting/);
 assert.doesNotMatch(renderToStaticMarkup(view({auto:true})),/button|dialog|notice/);
 React.Children.toArray(view().props.children).find(el=>el.type==="button").props.onClick();
 assert.equal(starts,1);
 const verify=renderToStaticMarkup(view({verify:true}));
 assert.match(verify,/Turnstile verification/);
 assert.match(verify,/button[^>]*disabled/);
});

test("daily 3/10-minute offer is localized without changing lesson practice duration",()=>{
 const locales=JSON.parse(fs.readFileSync(path.join(root,"config/ui-locales.json"),"utf8")).locales.map(x=>x.code);
 const markers={"zh-CN":/分钟/,"zh-TW":/分鐘/,"en":/minute/i,"ja":/分/,"es":/minuto/i,"pt-BR":/minuto/i,"id":/menit/i,"fr":/minute/i,"de":/minuten/i,"ko":/분/,"vi":/phút/i,"th":/นาที/};
 for(const locale of locales){
  const common=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",locale,"common.json"),"utf8"));
  const home=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",locale,"home.json"),"utf8"));
  const voice=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",locale,"voice.json"),"utf8"));
  const g=common.guestTrial;
  for(const key of ["description","homeDesc"]){assert.match(g[key],/3/);assert.match(g[key],/10/);assert.match(g[key],markers[locale],locale+":"+key)}
  assert.ok(g.signInToTry.trim(),locale+":signInToTry");
  assert.match(g.onboardingCTA,/3/);assert.match(g.onboardingCTA,markers[locale]);
  assert.match(home.world.chatSubtitle,/3/);assert.match(home.world.chatSubtitle,markers[locale]);
  assert.match(g.dailyReset,/00|0時/);assert.ok(g.dailyTime.trim());
  assert.match(g.completeTitle,/\{\{name\}\}/);assert.doesNotMatch(g.completeTitle,/5/);
  assert.match(voice.guestText.memberUpgrade,/50/);assert.match(voice.guestText.memberUpgrade,/10/);assert.match(voice.guestText.memberUpgrade,markers[locale]);
 }
 const generator=fs.readFileSync(path.join(root,"scripts/generate-seo.mjs"),"utf8");
 const zhHome=fs.readFileSync(path.join(root,"index.html"),"utf8");
 const enHome=fs.readFileSync(path.join(root,"en/index.html"),"utf8");
 assert.match(generator,/Koolo 酷囉｜拍一張，AI 老師陪你用英文說出來/);
 assert.match(zhHome,/<title>Koolo 酷囉｜拍一張，AI 老師陪你用英文說出來/);
 assert.match(generator,/Koolo \| Snap It, Say It in English with Your AI Tutor/);
 assert.match(enHome,/<title>Koolo \| Snap It, Say It in English with Your AI Tutor/);
 for(const [locale,html] of [["zh-TW",zhHome],["en",enHome]]){
  const head=html.split(/<\/head>/i,1)[0];
  assert.doesNotMatch(head,/\bGemini\b|\bKey\b/i,locale+": homepage head must not mention Gemini or Key");
 }
 const lesson=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales/zh-TW/teacher.json"),"utf8"));
 assert.match(lesson.learn.threeMinute,/3 分鐘/);
});



test("guest conversation memory is a fixed opt-in tool; client declarations cannot expand the locked set",async()=>{
 const {onRequestPost,GUEST_FRIEND_MEMORY_TOOLS}=await backend;
 assert.deepEqual(GUEST_FRIEND_MEMORY_TOOLS.map(group=>group.functionDeclarations.map(d=>d.name)),[["save_friend_memory"]]);
 const memorySource=fs.readFileSync(path.join(root,"web-spa/src/teacher/studentMemory.ts"),"utf8");
 assert.match(fs.readFileSync(path.join(root,"web-spa/src/friends/friendMemory.ts"),"utf8"),/FRIEND_MEMORY_TOOL,FRIEND_MEMORY_TOOLS\}from"\.\.\/teacher\/studentMemory"/);
 const declaration=memorySource.match(/export const FRIEND_MEMORY_TOOLS=(\[\{functionDeclarations:[\s\S]*?\}\]\}\]);/);
 assert.ok(declaration);
 const browserTools=new Function("FRIEND_MEMORY_TOOL","return "+declaration[1])("save_friend_memory");
 const shape=groups=>groups.map(group=>group.functionDeclarations.map(({name,parameters})=>({name,parameters})));
 assert.deepEqual(shape(browserTools),shape(GUEST_FRIEND_MEMORY_TOOLS));
 const make=(role,friendMemory)=>new Request("https://www.3sssi.com/api/guest/token",{
  method:"POST",headers:{"origin":"https://www.3sssi.com","content-type":"application/json","user-agent":"Crew-Test/1.0","cf-connecting-ip":"203.0.113.9"},
  body:JSON.stringify({challengeToken:"turnstile-valid-test-token",role,friendMemory,tools:[{googleSearch:{}}]})
 });
 for(const [role,memory,enabled,expected] of [["friend",true,true,true],["teacher",true,true,true],["friend",false,true,false],["friend",true,false,false]]){
  const services=mockedServices({friendMemory:expected});
  try{
   const result=await onRequestPost({request:make(role,memory),env:env(fakeDb(),enabled?{}:{GUEST_FRIEND_MEMORY_ENABLED:"0"})});
   assert.equal(result.status,200);
   assert.equal((await result.json()).friendMemory===true,expected);
   assert.equal(services.counts().minted,1);
  }finally{services.restore()}
 }
});
test("guest teacher and friend Live route only the fixed memory call and never enables general page completion callbacks",()=>{
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 assert.match(hook,/grant\?\.friendMemory===true&&\(memoryConfig\.sessionKind==="friend"\|\|memoryConfig\.pageKey==="teacher"\)&&memoryConfig\.guestFriendMemory/);
 assert.match(hook,/if\(call\.name==="save_friend_memory"\)\{\s*if\(!attempt\.topicMemoryAllowed\|\|!sameMemoryScope\(\)\)return \{ok:false,error:"memory-disabled"\}/);
 assert.match(hook,/attempt\.topicMemoryAllowed=Boolean\(guestMemoryAllowed\|\|!grant&&memoryConfig\.guestFriendMemory&&memoryConfig\.tools\?\.some/);
 assert.match(hook,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete/);
 assert.match(hook,/attempt\.topicMemoryComplete\?\.\(turnsRef\.current\.slice\(\)\)/);
});

test("guest Teacher visual tool set matches the web and cannot be expanded by the client",async()=>{
 const {onRequestPost,guestTeacherVisualTools}=await backend;
 const read=p=>fs.readFileSync(path.join(root,"web-spa/src/teacher",p),"utf8");
 const layout=read("liveReplyLayout.ts"),gate=read("inlineBoardGate.ts"),course=read("liveCourseGuide.ts");
 const kinds=JSON.parse(layout.match(/export const REPLY_KINDS=(\[[\s\S]*?\]) as const;/)[1]);
 const render=new Function("RENDER_REPLY_FUNCTION","REPLY_KINDS","return "+layout.match(/export const RENDER_REPLY_DECLARATION=(\{[\s\S]*?\n\});/)[1])("render_reply",kinds);
 const focus=new Function("INLINE_FOCUS_FUNCTION","inlineString","return "+gate.match(/\{name:INLINE_FOCUS_FUNCTION,description:[^\n]+?(?=\]\}\];)/)[0])("focus_teaching_board",{type:"STRING"});
 const stage=new Function("COURSE_STAGE_FUNCTION","COURSE_STAGES","return "+course.match(/export const COURSE_STAGE_TOOL=(\{[\s\S]*?\n\});/)[1])("advance_course_stage",["intro","model","practice","roleplay","recap"]);
 assert.deepEqual(guestTeacherVisualTools("reply"),[{functionDeclarations:[render,focus]}]);
 assert.deepEqual(guestTeacherVisualTools("course"),[{functionDeclarations:[render,focus,stage]}]);
 const reading=new Function("return "+read("readingPassage.ts").match(/export const READING_PASSAGE_TOOL=(\{[^\n]+\});/)[1])();
 assert.deepEqual(guestTeacherVisualTools("reading"),[{functionDeclarations:[render,focus,reading]}]);
 for(const [role,mode,enabled,expected] of [["teacher","reply",true,"reply"],["teacher","course",true,"course"],["teacher","reading",true,"reading"],["friend","reading",true,undefined],["teacher","reading",false,undefined],["friend","course",true,undefined],["teacher","unknown",true,undefined],["teacher","reply",false,undefined]]){
  const services=mockedServices({teacherVisual:expected});
  try{
   const request=new Request("https://www.3sssi.com/api/guest/token",{method:"POST",headers:{"origin":"https://www.3sssi.com","content-type":"application/json","user-agent":"Crew-Test/1.0","cf-connecting-ip":"203.0.113.9"},body:JSON.stringify({challengeToken:"turnstile-valid-test-token",role,teacherVisual:mode,tools:[{googleSearch:{}}]})});
   const response=await onRequestPost({request,env:env(fakeDb(),enabled?{}:{GUEST_TEACHER_VISUAL_ENABLED:"0"})});
   assert.equal(response.status,200);
   assert.equal((await response.json()).teacherVisual,expected);
  }finally{services.restore()}
 }
});
test("guest teacher visual completion is opt-in without enabling history or arbitrary tools",()=>{
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 assert.match(hook,/grant\.teacherVisual===visualMode/);
 assert.match(hook,/guestVisualAllowed&&guestVisualNames\.includes\(call\.name\)/);
 assert.match(hook,/if\(!grant\|\|guestVisualAllowed\)configRef\.current\.onVisualTurnComplete/);
 assert.match(hook,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete/);
 assert.match(hook,/if\(!guestMode\)finishedConfig\.onSessionFinished/);
 assert.match(hook,/memoryConfig\.teacherVisual\.fallbackPolicy/);
});

test("Duck AI trial endpoint is removed",async()=>{
 const {createGuestTrialWorker}=await import("../workers/guest-trial/worker.mjs");
 const worker=createGuestTrialWorker();
 const response=await worker.fetch(new Request("https://crew-guest-trial.shanliyoung.workers.dev/api/guest/duck-text",{headers:{origin:"https://koolo.app"}}),{});
 assert.equal(response.status,404);
 assert.equal(fs.existsSync(path.join(root,"web-spa/src/teacher/DuckWorkersAiChat.tsx")),false);
});

test("Worker upload previews do not inherit production data bindings or accept preview-host requests",async()=>{
 const config=fs.readFileSync(path.join(root,"workers/guest-trial/wrangler.toml"),"utf8");
 const preview=config.slice(config.indexOf("[previews.vars]"));
 assert.ok(config.includes("[previews.vars]"));
 assert.match(preview,/^GUEST_TRIAL_ENABLED = "0"$/m);
 assert.match(preview,/^GUEST_DAILY_QUOTAS_V2 = "0"$/m);
 assert.match(preview,/^CREW_VIDEO_TTS_ENABLED = "0"$/m);
 // Until a separately approved staging backend exists, no Preview data bindings.
 assert.deepEqual(preview.match(/^\s*\[{1,2}[^\n]+\]{1,2}\s*$/gm)?.map(line=>line.trim()),["[previews.vars]"]);
 assert.doesNotMatch(preview,/^\s*(?:database_id|id|binding|routes|crons|GEMINI_GUEST_API_KEYS?|TURNSTILE_SECRET_KEY|GUEST_TURNSTILE_SECRET)\s*=/m);
 const {createGuestTrialWorker}=await import("../workers/guest-trial/worker.mjs");
 const worker=createGuestTrialWorker();
 const isolated=new Proxy({}, {get(){throw Error("Preview host must not access runtime bindings")}});
 for(const [endpoint,method] of [["token","GET"],["token","POST"],["text","POST"],["discussion","POST"],["voice-relay","GET"],["metered","GET"]]){
  const response=await worker.fetch(new Request("https://branch-crew-guest-trial.example.workers.dev/api/guest/"+endpoint,{method,headers:{origin:"https://koolo.app"}}),isolated,{});
  assert.equal(response.status,404,endpoint+" "+method);
 }
 const tts=await worker.fetch(new Request("https://branch-crew-guest-trial.example.workers.dev/api/video/tts/result?id=test"),isolated,{});
 assert.equal(tts.status,404);
});

test("prepared assessment access reuses the first read-only snapshot and refreshes on retry",async()=>{
 const starter=fs.readFileSync(path.join(root,"web-spa/src/live/GuestLiveStarter.tsx"),"utf8");
 const start=starter.indexOf("const initial=quotaRefresh===0?preparedAccess:undefined;");
 const end=starter.indexOf(".then(async originalConfig=>{",start);
 assert.ok(start>=0&&end>start);
 // Exercise the actual request selection expressions, not a duplicate policy.
 const code=starter.slice(start,end).replace("void (initial?","const configRequest=(initial?");
 const select=new Function("quotaRefresh","preparedAccess","allowPaid","fetchAccountSession","fetchPaidVoiceStatus","fetchGuestTrialConfig",code+";return Promise.all([accountRequest,paidRequest,configRequest]);");
 const account={user:{id:"member"}},config={enabled:true,meteredVoice:true},paid={availableSeconds:300,canStart:true};
 const prepared={account,config,paid};
 const freshAccount={user:{id:"member"},freeVoiceTime:{availableSeconds:0}},freshConfig={enabled:false},freshPaid=null;
 for(const [refresh,initial,allowPaid,expected,counts] of [
  [0,prepared,true,[account,paid,config],[0,0,0]],
  [1,prepared,true,[freshAccount,freshPaid,freshConfig],[1,1,1]],
  [0,undefined,true,[freshAccount,freshPaid,freshConfig],[1,1,1]],
  [0,undefined,false,[null,undefined,freshConfig],[0,0,1]]
 ]){
  const calls=[0,0,0];
  const actual=await select(refresh,initial,allowPaid,async()=>{calls[0]++;return freshAccount},async()=>{calls[1]++;return freshPaid},async()=>{calls[2]++;return freshConfig});
  assert.deepEqual(actual,expected);
  assert.deepEqual(calls,counts);
 }
});

 test("manual teacher and friend hangup show a recap only after learner input; paid recap remains available",()=>{
  const read=p=>fs.readFileSync(path.join(root,"web-spa/src",p),"utf8");
  const finish=read("live/GuestTrialExperience.tsx");
  assert.match(finish,/const returnCard=!failed&&turns!==undefined/);
  assert.match(finish,/nameOrProfile:string\|\{name:string\}/);
  assert.match(finish,/langOrSettings:string\|\{targetLanguage:string\}/);
  assert.match(finish,/typeof nameOrProfile==="string"/);
  assert.match(finish,/typeof langOrSettings==="string"/);
  assert.match(finish,/exitTo&&<Link className="btn" replace/);
  assert.match(finish,/next=!preserve&&recapSentence\(live\.captionTurns\)/);
  assert.match(finish,/const finish=\(preserve:boolean\)=>/);
  for(const p of ["teacher/LivePage.tsx","friends/FriendLiveConversation.tsx"]){
   const page=read(p);
   assert.match(page,/usePostCallReturn\(live,/);
   assert.match(page,/finishPostCall\(preserve\)/);
   assert.match(page,/if\(postCall\)return postCall/);
  }
 });

test("teacher sign-in continuation uses a fixed, expiring same-tab intent",()=>{
 const helper=fs.readFileSync(path.join(root,"web-spa/src/lib/teacherVoiceSignIn.ts"),"utf8");
 const map=new Map();
 const storage={setItem:(key,value)=>map.set(key,value),getItem:key=>map.get(key)??null,removeItem:key=>map.delete(key)};
 const {teacherVoiceSignInTo,rememberTeacherVoiceSignIn,takeTeacherVoiceSignIn}=new Function("sessionStorage",
  helper.replace(/export /g,"").replace(/:string/g,"")+";return {teacherVoiceSignInTo,rememberTeacherVoiceSignIn,takeTeacherVoiceSignIn}")(storage);
 assert.equal(teacherVoiceSignInTo("/teacher/live","?intent=continue"),"/account?continue=teacher-voice");
 assert.equal(teacherVoiceSignInTo("/teacher/live/","?intent=continue"),"/account?continue=teacher-voice");
 for(const [route,query] of [["/teacher/live","?intent=continue&next=https://example.com"],["/teacher/live","?intent=review"],["/friend/live","?intent=continue"],["//teacher/live","?intent=continue"]]){
  assert.equal(teacherVoiceSignInTo(route,query),"/account");
 }
 assert.equal(takeTeacherVoiceSignIn(10),false);
 rememberTeacherVoiceSignIn(10);assert.equal(takeTeacherVoiceSignIn(11),true);assert.equal(takeTeacherVoiceSignIn(12),false);
 rememberTeacherVoiceSignIn(10);assert.equal(takeTeacherVoiceSignIn(600010),false);
 const account=fs.readFileSync(path.join(root,"web-spa/src/pages/AccountPage.tsx"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 assert.match(account,/if\(!state\?\.enabled\|\|!state\.user\?\.id\)return;/);
 assert.match(account,/navigate\(TEACHER_VOICE_ROUTE,\{replace:true,state:\{confirmVoiceStart:true\}\}\)/);
 assert.match(teacher,/useLocation\(\)\.state\?\.confirmVoiceStart===true/);
 assert.match(teacher,/useVoiceEntryStart\(live,!confirmStart&&!room&&!homePhoto\.file\)/);
 assert.match(teacher,/confirmStart=\{confirmStart\}/);
});

test("teacher call sign-in opens a modal without replacing the call or starting the mic",()=>{
 const source=file=>fs.readFileSync(path.join(root,"web-spa/src",file),"utf8");
 const dialog=source("live/TeacherVoiceSignIn.tsx");
 const account=source("pages/AccountPage.tsx");
 const starter=source("live/GuestLiveStarter.tsx");
 assert.match(dialog,/to==="\/account"\|\|linkTarget\.target/);
 assert.match(dialog,/aria-haspopup="dialog" onClick=\{\(\)=>setOpen\(true\)\}/);
 assert.match(dialog,/<QuickDialog[^>]+onClose=\{\(\)=>setOpen\(false\)\}/);
 assert.match(dialog,/onTeacherVoiceSignIn=\{\(\)=>\{setOpen\(false\);onSignedIn\(\)\}\}/);
 assert.match(account,/onStart=\{rememberContinuation\}/);
 assert.match(account,/navigate\(TEACHER_VOICE_ROUTE,\{replace:true,state:\{confirmVoiceStart:true\}\}\);[\s\S]*onTeacherVoiceSignIn\?\.\(\)/);
 assert.match(starter,/<TeacherVoiceSignIn[^\n]+setPhase\("checking"\);setQuotaRefresh/);
 assert.doesNotMatch(dialog,/getUserMedia|\.start\(/);
});

test("metered cutoff finish keeps the takeaway and offers credits rather than retry; true interruption still retries",async()=>{
 const {transformSync}=require("rolldown/experimental"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const component=fs.readFileSync(path.join(root,"web-spa/src/live/GuestTrialExperience.tsx"),"utf8")
  .replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"");
 const {code}=transformSync("GuestTrialExperience.tsx",component,{lang:"tsx",jsx:{runtime:"classic"}});
 const Finish=new Function("React","useState","useTranslation","useLocation","shareLabels","Link",code+"\nreturn GuestTrialFinish;")(
  React,React.useState,()=>({t:key=>key,i18n:{language:"zh-TW"}}),()=>({pathname:"/teacher/live",search:""}),()=>({}),({to,children})=>React.createElement("a",{href:to},children)
 );
 const props={expired:true,failed:false,metered:true,quotaExhausted:true,onRetry:()=>{},name:"Mia",exitTo:"/learn",lang:"en",turns:[{input:"My sentence",output:"The reply"}],correction:{original:"My sentence",corrected:"An improved sentence",explanation:"A useful note"}};
 const render=(override={})=>renderToStaticMarkup(React.createElement(Finish,{...props,...override}));
 const html=render();
 assert.match(html,/guestTrial.freeQuotaEnded/);
 assert.match(html,/guestTrial.viewVoiceCredits/);
 assert.match(html,/href="\/learn"/);
 assert.match(html,/An improved sentence/);
 assert.doesNotMatch(html,/controls.reconnect|guestTrial.start|guestTrial.freeGames/);
 assert.match(render({quotaExhausted:false}),/guestTrial.meteredTimeEnded/);
 assert.match(render({paid:true}),/guestTrial.paidQuotaEnded/);
 assert.match(render({expired:false,failed:true,quotaExhausted:false}),/controls.reconnect/);
});
