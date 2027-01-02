import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {adminPaidGrant,adminPaidRelay} from "../server/koolo-paid-voice-grant.mjs";
import {bindMeteredGroup} from "../server/koolo-metered-relay.mjs";
import {issueFreeVoiceGrant,publicFreeVoiceSocket} from "../server/koolo-free-voice-grant.mjs";
import {FREE_VOICE_TIME_PUBLIC,adminMeterSigner,claimFreeVoiceRelay,reserveFreeVoice,activateFreeVoice,settleFreeVoice,freeVoiceBalance,releaseUnclaimedFreeVoice} from "../server/free-voice-meter.mjs";
import {createGuestTicket} from "../server/crew-guest-ticket.mjs";
import {memberTicket,fingerprint,guestVoiceTools,GUEST_AUXILIARY_TOOLS,onRequestGet,onRequestPost} from "../functions/api/guest/token.js";
import {makeMeteredSocketFactory} from "../web-spa/src/lib/meteredGuestSocket.mjs";
const uid="11111111-1111-4111-8111-111111111111",identity="member:"+uid,origin="https://koolo.app";
const now=Date.parse("2026-12-07T02:00:00Z");
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE crew_guest_usage(user_id TEXT PRIMARY KEY,used INTEGER NOT NULL DEFAULT 0,updated_at INTEGER NOT NULL);CREATE TABLE crew_guest_ticket_claims(nonce TEXT PRIMARY KEY,user_id TEXT NOT NULL,claimed_at INTEGER NOT NULL)");
 for(const name of ["0012_free_daily_quotas.sql","0093_runtime_schema.sql","0097_free_voice_seconds.sql","0099_admin_free_voice_seconds.sql"])sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
 const db={prepare(query){let args=[];return {bind(...v){args=v;return this},async first(){return sql.prepare(query).get(...args)||null},async run(){return this.execute()},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const results=statements.map(s=>s.execute());sql.exec("COMMIT");return results}catch(e){sql.exec("ROLLBACK");throw e}}};
 const env={CREW_AUTH_DB:db,CREW_GUEST_TICKET_SECRET:"test signing value only for offline unit tests",GUEST_TURNSTILE_SECRET:"test-fingerprint",GUEST_TRIAL_ENABLED:"1",GUEST_DAILY_QUOTAS_V2:"1",GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}};
 const request=new Request(origin+"/api/guest/token",{headers:{Origin:origin,"cf-connecting-ip":"203.0.113.1","user-agent":"Test Browser"}});
 const issue=(input,publicEnabled=false,extra={})=>issueFreeVoiceGrant({request,input,env,memberTicket,fingerprint,scopes:{auxiliary:true},publicEnabled,...extra});
 return {sql,db,env,issue};
}
test("canary requires a distinct server-authorized admin proof; grant cannot be redeemed twice or leak Gemini credentials",async()=>{
 const f=setup();const old=Date.now;Date.now=()=>now;
 try{
  const ordinary=await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET);
  assert.equal((await f.issue({meteredVoice:true,authTicket:ordinary})).status,409);
  assert.equal((await f.issue({meteredVoice:true,meteredAdmin:true,authTicket:ordinary})).status,401);
  const admin=await createGuestTicket(uid,adminMeterSigner(f.env));
  const response=await f.issue({meteredVoice:true,meteredAdmin:true,authTicket:admin});
  assert.equal(response.status,200);const grant=await response.json();
  assert.equal(grant.seconds,300);assert.equal(grant.meteredVoice,true);
  assert.match(grant.token,/^koolo-relay-v1\./);assert.equal(grant.auxiliaryToken,grant.token.slice(0,-1)+"1");
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).reservedSeconds,300);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_daily").get().n,0,"global credentials not consumed before redemption");
  const raw=grant.token.split(".").slice(1,-1).join(".");
  const upgrade=(ticket,site=origin)=>new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:site,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+ticket}});
  let mints=0;
  const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"offline-test",mintToken:async()=>{mints++;throw Error("simulated upstream failure")},mintTeacherAuxiliary:async()=>{mints++;throw Error("simulated upstream failure")}};
  const redeem=request=>publicFreeVoiceSocket({request,env:f.env,ctx:{waitUntil(){}},deps});
  assert.equal((await redeem(upgrade(raw,"https://evil.example"))).status,403);
  const corrupted=raw.slice(0,20)+(raw[20]==="a"?"b":"a")+raw.slice(21);
  assert.equal((await redeem(upgrade(corrupted))).status,403);
  assert.equal(mints,0);
  assert.equal((await redeem(upgrade(raw))).status,503);assert.equal(mints,2);
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).availableSeconds,600);
  assert.equal(f.sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,0);
  assert.equal((await redeem(upgrade(raw))).status,409);assert.equal(mints,2);
  const replay=await f.issue({meteredVoice:true,meteredAdmin:true,authTicket:admin});
  assert.equal(replay.status,429);
  assert.equal((await replay.json()).code,"TEMP_UNAVAILABLE","replayed account proof must not be presented as consumed time");
 }finally{Date.now=old;f.sql.close()}
});
test("public policy uses 180 guest seconds and bounded member segments; abandoned grants recover without restoring claimed windows",async()=>{
 const f=setup();const old=Date.now;let time=now;Date.now=()=>time;
 try{
  assert.equal((await f.issue({},true)).status,409,"old direct clients cannot enter time-mode grant");
  const guest=await (await f.issue({meteredVoice:true},true,{scopes:{}})).json();
  assert.equal(guest.seconds,180);
  const hash=await fingerprint("203.0.113.1","Test Browser",f.env.GUEST_TURNSTILE_SECRET),g="guest:"+hash;
  const row=f.sql.prepare("SELECT window_id FROM crew_guest_voice_windows WHERE identity=?").get("metered:"+g);
  const claims=await Promise.all([claimFreeVoiceRelay({db:f.db,identity:g,id:row.window_id,timestamp:time}),claimFreeVoiceRelay({db:f.db,identity:g,id:row.window_id,timestamp:time})]);
  assert.equal(claims.filter(Boolean).length,1);
  await activateFreeVoice({db:f.db,identity:g,id:row.window_id,timestamp:time+1000});
  time+=41000;await settleFreeVoice({db:f.db,identity:g,id:row.window_id,reason:"closed",timestamp:time});
  const again=await (await f.issue({meteredVoice:true},true,{scopes:{}})).json();assert.equal(again.seconds,140);
  time+=31000;assert.equal((await releaseUnclaimedFreeVoice({db:f.db,identity:g,timestamp:time})).status,"settled");
  assert.equal((await freeVoiceBalance({db:f.db,identity:g,timestamp:time})).availableSeconds,140);
  const next=await reserveFreeVoice({db:f.db,identity:g,timestamp:time});
  await claimFreeVoiceRelay({db:f.db,identity:g,id:next.session.id,timestamp:time});
  time+=31000;assert.equal((await releaseUnclaimedFreeVoice({db:f.db,identity:g,timestamp:time})).status,"none");
  assert.equal((await freeVoiceBalance({db:f.db,identity:g,timestamp:time})).reservedSeconds,140);
  f.sql.prepare("INSERT INTO crew_guest_usage(user_id,used,updated_at) VALUES(?,?,?)").run(uid,1,Math.floor(time/1000));
  assert.equal((await f.issue({meteredVoice:true,authTicket:await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET)},true)).status,429,"legacy grant prevents a second allowance on cutover day");
 }finally{Date.now=old;f.sql.close()}
});
test("member teacher retry keeps the old server cutoff after delayed setup and settles only actual seconds",async()=>{
 const f=setup(),originalNow=Date.now;let time=now;Date.now=()=>time;
 try{
  f.sql.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_admin_offset_seconds) VALUES(?,?,0,-2700)").run("metered:"+identity,"2026-12-07");
  const attempt=(extra={},id=uid)=>createGuestTicket(id,f.env.CREW_GUEST_TICKET_SECRET).then(authTicket=>f.issue({meteredVoice:true,authTicket,role:"teacher",...extra},true));
  const upgrade=token=>new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+token.split(".").slice(1,-1).join(".")}});
  const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"offline-test"};
  let relay;
  const redeem=token=>publicFreeVoiceSocket({request:upgrade(token),env:f.env,ctx:{waitUntil(){}},deps,openRelay:options=>{relay=options;return new Response(null,{status:204})}});
  const initial=await (await attempt({sessionRecall:true})).json();
  assert.equal(initial.seconds,300);assert.equal(initial.sessionRecall,true);
  assert.equal((await redeem(initial.token)).status,204);
  assert.deepEqual(relay.channelSpecs[0].tools.flatMap(g=>g.functionDeclarations.map(t=>t.name)),["recall_session_notes"]);
  time+=1000;
  const first=await relay.activate(time);assert.equal(first.status,"active");
  const limit=first.session.deadlineMs;
  time+=120000; // The original short socket token has expired, not the call.
  assert.equal((await redeem(initial.token)).status,403,"expired token cannot reopen the old socket");
  assert.equal((await attempt({resumeFreeGrant:initial.token})).status,503,"no reservation while old segment is unsettled");
  assert.equal((await relay.settle("closed",time)).session.usedSeconds,120);
  const other="22222222-2222-4222-8222-222222222222";
  assert.equal((await attempt({resumeFreeGrant:initial.token},other)).status,400);
  assert.equal((await attempt({resumeFreeGrant:initial.auxiliaryToken})).status,400);
  const results=await Promise.all([attempt({resumeFreeGrant:initial.token}),attempt({resumeFreeGrant:initial.token})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,503]);
  const second=await results.find(r=>r.ok).json();
  assert.equal(second.seconds,180);assert.equal(second.sessionRecall,true);
  assert.notEqual(second.token,initial.token);
  assert.equal((await redeem(second.token)).status,204);
  time+=18000; // Setup latency must not shift the active server deadline.
  const continued=await relay.activate(time);
  assert.equal(continued.status,"active");
  assert.equal(continued.session.deadlineMs,limit);
  assert.equal((await relay.settle("expired",limit)).session.usedSeconds,162);
  assert.equal((await relay.settle("expired",limit)).status,"duplicate");
  const balance=await freeVoiceBalance({db:f.db,identity,timestamp:limit});
  assert.equal(balance.reservedSeconds,0);
  assert.equal(balance.availableSeconds,3000-120-162);
  assert.equal((await attempt({resumeFreeGrant:second.token})).status,400,"an already resumed credential cannot be retried");
  assert.equal((await attempt({resumeFreeGrant:initial.token})).status,503,"the replaced original ID cannot be re-used");
 }finally{Date.now=originalNow;f.sql.close()}
});

class Socket{
 readyState=1;listeners=new Map();sent=[];closes=[];
 addEventListener(type,fn){const list=this.listeners.get(type)||[];list.push(fn);this.listeners.set(type,list)}
 emit(type,data){for(const f of this.listeners.get(type)||[])f(data)}
 send(data){assert.equal(this.readyState,1);this.sent.push(JSON.parse(data))}
 close(code){this.closes.push(code);this.readyState=2}
 receive(value){this.emit("message",{data:JSON.stringify(value)})}
 closed(){this.readyState=3;this.emit("close",{})}
}
const setupFrame={setup:{model:"models/gemini-4-live",generationConfig:{responseModalities:["AUDIO"]},sessionResumption:{}}};
function group(required,seconds=20,thirdRequired=false,missingAuxiliary=false,usageDataset){
 let time=1000,timer=0;const timers=new Map(),tasks=[],calls=[],client=new Socket(),main=new Socket(),aux=new Socket(),third=new Socket(),lease={id:"lease",deadlineMs:31000,reservedSeconds:seconds};
 bindMeteredGroup({client,usageDataset,usageSource:"free",channels:[{upstream:main,required:true,tools:[]},{upstream:aux,required,tools:required?[]:GUEST_AUXILIARY_TOOLS},...(thirdRequired?[{upstream:third,required:true,tools:[]}]:missingAuxiliary?[{upstream:null,required:false,tools:[]}]:[])],lease,now:()=>time,arm:(fn,delay)=>{const id=++timer;timers.set(id,{fn,at:time+delay});return id},disarm:id=>timers.delete(id),waitUntil:p=>tasks.push(p),activate:async timestamp=>{calls.push(["activate",timestamp]);return {status:"active",session:{...lease,deadlineMs:timestamp+seconds*1000}}},settle:async(reason,timestamp)=>{calls.push(["settle",reason,timestamp]);return {status:"settled",session:{usedSeconds:Math.floor((timestamp-1000)/1000)}}},readBalance:async()=>({availableSeconds:280})});
 const flush=async()=>{for(let i=0;i<15;i++)await Promise.resolve()};
 const at=t=>{time=t;for(const [id,v] of [...timers])if(v.at<=time&&timers.has(id)){timers.delete(id);v.fn()}};
 const drain=async()=>{await flush();await Promise.all(tasks);await flush()};
 return {client,main,aux,third,calls,flush,at,drain};
}
test("teacher main and optional auxiliary share one activation and one settlement, both must close",async()=>{
 const r=group(false);
 r.client.receive({channel:0,body:setupFrame});r.main.receive({setupComplete:{}});await r.flush();
 assert.deepEqual(r.calls,[["activate",1000]]);
 r.client.receive({channel:1,body:setupFrame});r.aux.receive({setupComplete:{}});
 assert.deepEqual(r.aux.sent[0].setup.tools[0].functionDeclarations.map(tool=>tool.name),["deliver_corrections","deliver_translation","deliver_replies"]);
 r.at(9000);r.client.receive({channel:1,body:{clientContent:{turns:[]}}});assert.equal(r.aux.sent.length,2);
 r.client.receive({channel:0,close:true});r.main.closed();assert.equal(r.calls.length,1);
 r.client.receive({channel:1,body:{realtimeInput:{text:"late"}}});assert.equal(r.aux.sent.length,2);
 r.aux.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","closed",9000]]);
 assert.equal(r.client.sent.filter(x=>x.kooloMeter?.type==="settled").length,1);
});
test("two required discussion channels start only after both setup acknowledgements and stop at the same deadline",async()=>{
 const r=group(true);
 r.client.receive({channel:0,body:setupFrame});r.client.receive({channel:1,body:setupFrame});
 r.main.receive({setupComplete:{}});await r.flush();assert.equal(r.calls.length,0);
 r.aux.receive({setupComplete:{}});await r.flush();assert.equal(r.calls.length,1);
 r.at(21000);r.client.receive({channel:1,body:{realtimeInput:{text:"late"}}});
 assert.equal(r.main.closes.length,1);assert.equal(r.aux.closes.length,1);assert.equal(r.aux.sent.length,1);
 r.main.closed();r.aux.closed();await r.drain();assert.deepEqual(r.calls,[["activate",1000],["settle","expired",21000]]);
});
test("browser adapter multiplexes two existing Gemini consumers and refreshes once at settlement",()=>{
 const sockets=[];let refreshes=0,events=0,opened=0,frames=0;
 class BrowserSocket extends EventTarget{
  readyState=0;sent=[];bufferedAmount=0;
  constructor(endpoint,protocols){super();sockets.push(this);assert.match(endpoint,/voice-relay$/);assert.equal(protocols[0],"koolo-metered-v1")}
  send(s){this.sent.push(JSON.parse(s))}
  close(){this.readyState=3;const e=new Event("close");Object.defineProperty(e,"code",{value:1000});this.dispatchEvent(e)}
  open(){this.readyState=1;this.dispatchEvent(new Event("open"))}
  receive(value){this.dispatchEvent(new MessageEvent("message",{data:JSON.stringify(value)}))}
 }
 const factory=makeMeteredSocketFactory({Socket:BrowserSocket,endpoint:"wss://p.koolo.app/api/guest/voice-relay",refresh:()=>refreshes++,arm:()=>1,disarm:()=>{}});
 const prefix="koolo-relay-v1."+"a".repeat(16)+"."+"b".repeat(32)+".";
 const a=factory(prefix+"0",()=>events++),b=factory(prefix+"1");
 a.onopen=()=>{opened++;a.send(JSON.stringify(setupFrame))};b.onopen=()=>{opened++;b.send(JSON.stringify(setupFrame))};
 b.onmessage=()=>frames++;assert.equal(sockets.length,1);sockets[0].open();assert.equal(opened,2);
 assert.deepEqual(sockets[0].sent.map(x=>x.channel),[0,1]);
 sockets[0].receive({channel:1,body:{setupComplete:{}}});assert.equal(frames,1);
 sockets[0].receive({kooloMeter:{type:"active",deadlineMs:21000,serverNowMs:1000,reservedSeconds:20}});assert.equal(events,1);assert.equal(frames,1);
 a.close();assert.deepEqual(sockets[0].sent.at(-1),{channel:0,close:true});
 sockets[0].receive({kooloMeter:{type:"settled",usedSeconds:8}});sockets[0].close();assert.equal(refreshes,1);
 assert.equal(a.readyState,3);assert.equal(b.readyState,3);
});

test("production default Worker advertises seconds and rejects obsolete direct clients without minting any Gemini token",async()=>{
 assert.equal(FREE_VOICE_TIME_PUBLIC,true);
 const f=setup(),oldFetch=globalThis.fetch,oldNow=Date.now;Date.now=()=>now;
 const worker=(await import("../workers/guest-trial/worker.mjs")).default;
 const env={...f.env,GUEST_ACCOUNT_METER_ENABLED:"1",GUEST_REQUIRE_SIGNIN:"0",GEMINI_GUEST_API_KEY:"offline-provider-key-for-testing",GUEST_TURNSTILE_SITE_KEY:"offline-site-key"};
 const request=(body,host="https://p.koolo.app",route="token")=>new Request(host+"/api/guest/"+route,{method:body?"POST":"GET",headers:{Origin:origin,"cf-connecting-ip":"203.0.113.1","user-agent":"Test Browser","content-type":"application/json"},...(body?{body:JSON.stringify({challengeToken:"test-challenge-value",...body})}:{})});
 let captcha=0;
 globalThis.fetch=async url=>{assert.match(String(url),/siteverify/,"only Turnstile may run during grant issuance");captcha++;return Response.json({success:true,hostname:"koolo.app",action:"crew-guest-trial"})};
 try{
  const get=await worker.fetch(request(),env);assert.equal(get.status,200);
  assert.equal(get.headers.get("access-control-allow-origin"),origin);
  const config=await get.json();assert.equal(config.meteredVoice,true);assert.equal(config.voiceTime.availableSeconds,180);assert.equal(config.trial,undefined);
  const old=await worker.fetch(request({}),env);assert.equal(old.status,409);assert.equal((await old.json()).code,"VOICE_UPGRADE_REQUIRED");
  const guest=await worker.fetch(request({meteredVoice:true,role:"friend",teacherAuxiliary:true}),env);assert.equal(guest.status,200);
  const grant=await guest.json();assert.equal(grant.seconds,180);assert.match(grant.token,/^koolo-relay-v1\./);
  assert.equal(grant.auxiliaryToken,grant.token.slice(0,-1)+"1");
  assert.equal((await (await worker.fetch(request(),env)).json()).voiceTime.reservedSeconds,180);
  const ticket=await createGuestTicket(uid,env.CREW_GUEST_TICKET_SECRET);
  const member=await worker.fetch(request({meteredVoice:true,authTicket:ticket,role:"friend",teacherAuxiliary:true,friendMemory:true}),env);assert.equal(member.status,200);
  const memberGrant=await member.json();assert.equal(memberGrant.seconds,300);assert.equal(memberGrant.auxiliaryToken,memberGrant.token.slice(0,-1)+"1");
  const legacyDiscussion=await worker.fetch(request({},"https://p.koolo.app","discussion"),env);assert.equal(legacyDiscussion.status,409);
  // The same Pages handler cannot be used to obtain a legacy credential.
  assert.equal((await onRequestPost({request:request({},"https://koolo.app"),env})).status,409);
  assert.equal((await (await onRequestGet({request:request(undefined,"https://koolo.app"),env})).json()).meteredVoice,true);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_daily").get().n,0);
  assert.equal(captcha,4,"member proof bypasses Turnstile; anonymous and legacy requests retain it");
 }finally{globalThis.fetch=oldFetch;Date.now=oldNow;f.sql.close()}
});

test("shared capacity, personal exhaustion, and an unsettled reservation have distinct admission errors",async()=>{
 const f=setup(),old=Date.now;let time=now;Date.now=()=>time;
 try{
  const hash=await fingerprint("203.0.113.1","Test Browser",f.env.GUEST_TURNSTILE_SECRET),g="guest:"+hash;
  const issue=()=>f.issue({meteredVoice:true},true,{scopes:{}});
  f.sql.prepare("INSERT INTO crew_guest_voice_daily(day,used) VALUES(?,?)").run("2026-12-07",1000);
  const full=await issue();
  assert.equal(full.status,429);assert.equal((await full.json()).code,"DAILY_LIMIT");
  assert.equal((await freeVoiceBalance({db:f.db,identity:g,timestamp:time})).availableSeconds,180);
  f.sql.prepare("UPDATE crew_guest_voice_daily SET used=0").run();
  const reserved=await reserveFreeVoice({db:f.db,identity:g,timestamp:time});
  assert.equal(reserved.status,"reserved");
  const busy=await issue();
  assert.equal(busy.status,503);assert.equal((await busy.json()).code,"TEMP_UNAVAILABLE");
  assert.equal((await activateFreeVoice({db:f.db,identity:g,id:reserved.session.id,timestamp:time})).status,"active");
  time+=180000;
  assert.equal((await settleFreeVoice({db:f.db,identity:g,id:reserved.session.id,reason:"expired",timestamp:time})).status,"settled");
  const empty=await issue();
  assert.equal(empty.status,429);assert.equal((await empty.json()).code,"ALREADY_USED");
  assert.equal((await freeVoiceBalance({db:f.db,identity:g,timestamp:time})).availableSeconds,0);
 }finally{Date.now=old;f.sql.close()}
});

test("settled short calls immediately reuse remaining seconds even when the legacy edge bucket is full",async()=>{
 const f=setup(),old=Date.now;let time=now;Date.now=()=>time;
 try{
  let legacyChecks=0;
  f.env.GUEST_TRIAL_RATE_LIMITER={limit:async()=>{legacyChecks++;return {success:false}}};
  const hash=await fingerprint("203.0.113.1","Test Browser",f.env.GUEST_TURNSTILE_SECRET),g="guest:"+hash;
  const issue=()=>f.issue({meteredVoice:true},true,{scopes:{}});
  const first=await issue();assert.equal(first.status,200);
  assert.equal((await first.json()).seconds,180);
  const row=f.sql.prepare("SELECT window_id FROM crew_guest_voice_windows WHERE identity=?").get("metered:"+g);
  assert.ok(await claimFreeVoiceRelay({db:f.db,identity:g,id:row.window_id,timestamp:time}));
  assert.equal((await activateFreeVoice({db:f.db,identity:g,id:row.window_id,timestamp:time})).status,"active");
  time+=20000;
  assert.equal((await settleFreeVoice({db:f.db,identity:g,id:row.window_id,reason:"closed",timestamp:time})).status,"settled");
  assert.equal((await freeVoiceBalance({db:f.db,identity:g,timestamp:time})).availableSeconds,160);
  const retry=await issue();assert.equal(retry.status,200);assert.equal((await retry.json()).seconds,160);
  // Concurrent calls still cannot reserve the same remaining seconds.
  const busy=await issue();assert.equal(busy.status,503);assert.equal((await busy.json()).code,"TEMP_UNAVAILABLE");
  // Another identity can call at the same edge, independently of this reservation.
  const other=await f.issue({meteredVoice:true,authTicket:await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET)},true,{scopes:{}});
  assert.equal(other.status,200);assert.equal((await other.json()).seconds,300);
  assert.equal(legacyChecks,0);
 }finally{Date.now=old;f.sql.close()}
});

test("admin ordinary paid relay requires exhausted settled free time, bound one-use proof and real wallet; dual channels debit once",async()=>{
 const f=setup(),old=Date.now;let time=now;Date.now=()=>time;
 try{
  const cookie="a".repeat(43),otherCookie="b".repeat(43),otherUid="22222222-2222-4222-8222-222222222222";
  f.sql.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY);CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
  for(const [u,t] of [[uid,cookie],[otherUid,otherCookie]]){
   f.sql.prepare("INSERT INTO crew_auth_users VALUES(?)").run(u);
   f.sql.prepare("INSERT INTO crew_auth_sessions VALUES(?,?,?)").run(createHash("sha256").update(t).digest("hex"),u,Math.floor(time/1000)+3600);
  }
  for(const name of ["0008_voice_credit_wallet.sql","0096_voice_call_sessions.sql","0104_voice_credit_expiry.sql"])f.sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
  f.sql.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,updated_at) VALUES(?,3600,0,?)").run(uid,Math.floor(time/1000));
  const env={...f.env,KOOLO_PAID_GEMINI_KEY:"x".repeat(24)};
  const scope={role:"teacher",friendMemory:true,learningFeedback:true,teacherVisual:"reply",auxiliary:true,sessionRecall:true};
  const context=(method="GET",input,options={})=>({request:new Request(origin+"/api/voice/paid-grant",{method,headers:{Origin:options.origin??origin,Cookie:"__Host-crew_session="+(options.cookie??cookie)},...(input?{body:JSON.stringify(input)}:{})}),env:{...env,...options.env},verifyAdmin:async()=>options.admin!==false,waitUntil(){}});
  const grant=opts=>adminPaidGrant(context("POST",scope,opts));
  const status=async()=>await (await adminPaidGrant(context())).json();
  assert.deepEqual(await status(),{availableSeconds:3600,reservedSeconds:0,ready:true,canStart:false});
  assert.equal((await grant()).status,409,"free time always comes first");
  assert.equal((await grant({admin:false})).status,404);
  // A gifted member does not need a paid order, including when new sales are off.
  const giftId=crypto.randomUUID();
  f.sql.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) VALUES (?,?,'adjustment',600,0,'admin',?,?)").run(giftId,uid,giftId,Math.floor(time/1000));
  const giftedStatus=await adminPaidGrant(context("GET",undefined,{admin:false}));
  assert.equal(giftedStatus.status,200);
  assert.equal((await giftedStatus.json()).canStart,false,"gift still waits for free quota");
  assert.equal((await grant({admin:false})).status,409);
  f.sql.prepare("DELETE FROM koolo_voice_credit_ledger WHERE id=?").run(giftId);
  const publicStatus=await adminPaidGrant(context("GET",undefined,{admin:false,env:{KOOLO_VOICE_PUBLIC_ENABLED:"true"}}));
  assert.equal(publicStatus.status,200);
  assert.equal((await publicStatus.json()).availableSeconds,(await status()).availableSeconds);
  assert.equal((await grant({cookie:""})).status,401);
  assert.equal((await grant({origin:"https://evil.example"})).status,403);
  const free=await reserveFreeVoice({db:f.db,identity,timestamp:time});
  assert.equal(free.status,"reserved");assert.ok(await claimFreeVoiceRelay({db:f.db,identity,id:free.session.id,timestamp:time}));
  assert.equal((await activateFreeVoice({db:f.db,identity,id:free.session.id,timestamp:time})).status,"active");
  time+=300000;
  assert.equal((await grant()).status,409,"no paid reservation before confirmed free settlement");
  assert.equal((await settleFreeVoice({db:f.db,identity,id:free.session.id,reason:"expired",timestamp:time})).status,"settled");
  assert.equal((await status()).canStart,false,"an unused second free segment must come before paid time");
  const second=await reserveFreeVoice({db:f.db,identity,timestamp:time});
  assert.equal(second.session.reservedSeconds,300);
  await activateFreeVoice({db:f.db,identity,id:second.session.id,timestamp:time});
  time+=300000;
  assert.equal((await settleFreeVoice({db:f.db,identity,id:second.session.id,reason:"expired",timestamp:time})).status,"settled");
  assert.equal((await status()).canStart,true);
  assert.equal((await grant({env:{KOOLO_PAID_GEMINI_KEY:undefined}})).status,409);
  assert.equal((await adminPaidGrant(context("POST",{friendMemory:true,auxiliary:true}))).status,400);
  assert.equal((await adminPaidGrant(context("POST",{role:"friend",friendMemory:true,teacherVisual:"reply",auxiliary:true}))).status,400);
  const friendGrant=await adminPaidGrant(context("POST",{role:"friend",friendMemory:true,learningFeedback:true,auxiliary:true}));
  assert.equal(friendGrant.status,200);const friendData=await friendGrant.json();
  assert.equal(friendData.auxiliaryToken,friendData.token.slice(0,-1)+"1");assert.equal(friendData.friendMemory,true);assert.equal(friendData.teacherVisual,undefined);
  const issued=await grant();assert.equal(issued.status,200);
  const data=await issued.json();assert.equal(data.seconds,600);assert.equal(data.source,"paid");assert.equal(data.meteredVoice,true);
  assert.equal(data.auxiliaryToken,data.token.slice(0,-1)+"1");assert.equal(data.teacherVisual,"reply");assert.equal(data.friendMemory,true);assert.equal(data.sessionRecall,true);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM koolo_voice_sessions").get().n,0,"abandoned proofs cannot reserve or debit");
  const proof=data.token.split(".").slice(1,-1).join(".");
  const redeem=(raw,options={})=>({request:new Request(origin+"/api/voice/paid-relay",{headers:{Origin:options.origin??origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+raw,Cookie:"__Host-crew_session="+(options.cookie??cookie)}}),env,verifyAdmin:async()=>options.admin!==false,waitUntil(){}});
  let relayCalls=0;
  const deniedRelay={openRelay:async()=>{relayCalls++;throw Error("unauthorized upstream")}};
  assert.equal((await adminPaidRelay(redeem(proof,{admin:false}),deniedRelay)).status,404);
  assert.equal((await adminPaidRelay(redeem(proof,{cookie:otherCookie}),deniedRelay)).status,403);
  assert.equal((await adminPaidRelay(redeem(proof,{origin:"https://evil.example"}),deniedRelay)).status,403);
  assert.equal((await adminPaidRelay(redeem(proof.replace("-a1-r1.","-a0-r1.")),deniedRelay)).status,403);
  assert.equal((await adminPaidRelay(redeem(proof.replace("-r1.",".")),deniedRelay)).status,403);
  assert.equal(relayCalls,0);
  const wallet=()=>f.sql.prepare("SELECT available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id=?").get(uid);
  const openRelay=async({key,lease,activate,settle,readBalance,protocol,multiplex,channelSpecs,paidAvailableSeconds})=>{
   relayCalls++;assert.equal(key,env.KOOLO_PAID_GEMINI_KEY);assert.equal(protocol,true);assert.equal(multiplex,true);
   assert.equal(channelSpecs.length,2);assert.equal(channelSpecs[0].required,true);assert.equal(channelSpecs[1].required,false);
   assert.ok(channelSpecs[0].tools.flatMap(g=>g.functionDeclarations).some(t=>t.name==="recall_session_notes"));assert.ok(!channelSpecs[1].tools.flatMap(g=>g.functionDeclarations).some(t=>t.name==="recall_session_notes"));
   assert.equal(lease.reservedSeconds,600);assert.equal(wallet().available_seconds,3000);assert.equal(wallet().reserved_seconds,600);
   assert.equal(paidAvailableSeconds,3000);
   const client=new Socket(),main=new Socket(),aux=new Socket(),tasks=[],timers=new Map();let sequence=0;
   bindMeteredGroup({client,channels:[{...channelSpecs[0],upstream:main},{...channelSpecs[1],upstream:aux}],lease,activate,settle,readBalance,paidAvailableSeconds,
    now:()=>time,arm:(fn,delay)=>{timers.set(++sequence,{fn,at:time+delay});return sequence},disarm:id=>timers.delete(id),waitUntil:p=>tasks.push(p)});
   const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
   client.receive({channel:0,body:setupFrame});main.receive({setupComplete:{}});await flush();
   client.receive({channel:1,body:setupFrame});aux.receive({setupComplete:{}});
   assert.equal(client.sent.filter(x=>x.kooloMeter?.type==="active").length,1);
   const active=client.sent.find(x=>x.kooloMeter?.type==="active").kooloMeter;
   assert.equal(active.paidAvailableSeconds,3000);assert.equal(active.reservedSeconds,600);
   time+=20000;client.receive({channel:0,close:true});main.closed();
   assert.equal(wallet().reserved_seconds,600,"wait for auxiliary closure before settling");
   aux.closed();await flush();await Promise.all(tasks);await flush();
   assert.equal(wallet().available_seconds,3580);assert.equal(wallet().reserved_seconds,0);
   assert.equal(client.sent.filter(x=>x.kooloMeter?.type==="settled").length,1);
   return new Response("offline relay completed");
  };
  assert.equal((await adminPaidRelay(redeem(proof),{openRelay})).status,200);
  assert.equal((await adminPaidRelay(redeem(proof),deniedRelay)).status,409,"replayed proof cannot debit twice");
  assert.equal(relayCalls,1);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM koolo_voice_sessions").get().n,1);
  assert.equal(f.sql.prepare("SELECT used_seconds FROM koolo_voice_sessions").get().used_seconds,20);
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:time})).availableSeconds,0);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_daily").get().n,0,"paid relay uses no free credential slots");
  assert.equal((await adminPaidGrant(context("POST",{sceneRoles:4}))).status,400);
  assert.equal((await adminPaidGrant(context("POST",{sceneRoles:3,auxiliary:true}))).status,400);
  const sceneResponse=await adminPaidGrant(context("POST",{sceneRoles:3}));assert.equal(sceneResponse.status,200);const scene=await sceneResponse.json();
  assert.equal(scene.seconds,180);assert.equal(scene.partnerToken,scene.token.slice(0,-1)+"1");assert.equal(scene.thirdToken,scene.token.slice(0,-1)+"2");
  const sceneProof=scene.token.split(".").slice(1,-1).join(".");
  assert.equal((await adminPaidRelay(redeem(sceneProof.replace("scene-3","scene-2")),deniedRelay)).status,403);
  const sceneRelay=async({lease,channelSpecs,settle,paidAvailableSeconds})=>{assert.equal(lease.reservedSeconds,180);assert.equal(paidAvailableSeconds,3400);assert.equal(channelSpecs.length,3);assert.ok(channelSpecs.every(s=>s.required&&s.tools.length===0));await settle("connect_failed",time);return new Response("offline");};
  assert.equal((await adminPaidRelay(redeem(sceneProof),{openRelay:sceneRelay})).status,200);
  assert.equal(wallet().available_seconds,3580);
  for(const [wordGame,name] of [["twenty-questions","record_twenty_action"],["mystery","record_mystery_action"]]){
   for(const extra of [{role:"teacher"},{auxiliary:true},{friendMemory:true},{learningFeedback:true},{teacherVisual:"reply"},{sceneRoles:2}]){
    assert.equal((await adminPaidGrant(context("POST",{role:"friend",wordGame,...extra}))).status,400);
   }
   const response=await adminPaidGrant(context("POST",{role:"friend",wordGame,tools:[{name:"untrusted"}]}));
   assert.equal(response.status,200);const game=await response.json();
   assert.equal(game.wordGame,wordGame);assert.equal(game.seconds,600);assert.equal(game.auxiliaryToken,undefined);
   const ticket=game.token.split(".").slice(1,-1).join(".");
   assert.equal((await adminPaidRelay(redeem(ticket.replace("word-"+wordGame,"word-"+(wordGame==="mystery"?"twenty-questions":"mystery"))),deniedRelay)).status,403);
   const play=async({key,channelSpecs,lease,settle})=>{
    assert.equal(key,env.KOOLO_PAID_GEMINI_KEY);assert.equal(channelSpecs.length,1);
    assert.deepEqual(channelSpecs[0].tools.flatMap(x=>x.functionDeclarations.map(t=>t.name)),[name]);
    assert.equal(lease.reservedSeconds,600);await settle("connect_failed",time);return new Response("offline");
   };
   assert.equal((await adminPaidRelay(redeem(ticket),{openRelay:play})).status,200);
   assert.equal(wallet().available_seconds,3580);
  }
 }finally{Date.now=old;f.sql.close()}
});


test("Worker stops a frozen browser despite continuing upstream audio; heartbeat is not forwarded",async()=>{
 const r=group(false,120);
 r.client.receive({channel:0,body:setupFrame});r.main.receive({setupComplete:{}});await r.flush();
 assert.equal(r.client.sent.find(x=>x.kooloMeter?.type==="active").kooloMeter.heartbeatMs,10000);
 r.at(11000);r.client.receive({kooloHeartbeat:true});
 assert.equal(r.main.sent.length,1,"transport heartbeat is not sent to Gemini");
 r.at(31000);r.main.receive({serverContent:{modelTurn:{parts:[]}}});
 assert.equal(r.main.closes.length,0);
 r.at(41000);
 assert.equal(r.main.closes.length,1);assert.equal(r.aux.closes.length,1);
 assert.equal(r.client.sent.find(x=>x.kooloMeter?.type==="closing").kooloMeter.reason,"client_idle");
 r.main.closed();r.aux.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","closed",41000]]);
});

test("browser sends negotiated heartbeats while muted, then cancels them on close",()=>{
 const sockets=[],timers=new Map();let seq=0;
 class BrowserSocket extends EventTarget{
  readyState=1;sent=[];bufferedAmount=0;
  constructor(){super();sockets.push(this)}
  send(s){this.sent.push(JSON.parse(s))}
  close(){this.readyState=3;const e=new Event("close");Object.defineProperty(e,"code",{value:1000});this.dispatchEvent(e)}
  receive(value){this.dispatchEvent(new MessageEvent("message",{data:JSON.stringify(value)}))}
 }
 const factory=makeMeteredSocketFactory({Socket:BrowserSocket,endpoint:"wss://p.koolo.app/api/guest/voice-relay",refresh:()=>{},arm:(fn,delay)=>{timers.set(++seq,{fn,delay});return seq},disarm:id=>timers.delete(id)});
 const a=factory("koolo-relay-v1."+"a".repeat(16)+"."+"b".repeat(32)+".0");
 const socket=sockets[0];socket.dispatchEvent(new Event("open"));
 socket.receive({kooloMeter:{type:"active",heartbeatMs:10000}});
 assert.deepEqual(socket.sent,[{kooloHeartbeat:true}]);
 const [id,timer]=[...timers][0];assert.equal(timer.delay,10000);timers.delete(id);timer.fn();
 assert.equal(socket.sent.length,2);
 a.close();assert.deepEqual(socket.sent.at(-1),{channel:0,close:true});
 assert.equal([...timers.values()].some(t=>t.delay===10000),false);
 socket.close();assert.equal(timers.size,0);
});

test("three required scene channels activate and settle exactly once",async()=>{
 const r=group(true,20,true);
 for(let channel=0;channel<3;channel++)r.client.receive({channel,body:setupFrame});
 r.main.receive({setupComplete:{}});r.aux.receive({setupComplete:{}});await r.flush();assert.equal(r.calls.length,0);
 r.third.receive({setupComplete:{}});await r.flush();assert.deepEqual(r.calls,[["activate",1000]]);
 r.at(9000);r.client.receive({channel:0,close:true});r.main.closed();r.aux.closed();await r.flush();assert.equal(r.calls.length,1);
 r.third.closed();await r.drain();assert.deepEqual(r.calls,[["activate",1000],["settle","closed",9000]]);
 assert.equal(r.client.sent.filter(x=>x.kooloMeter?.type==="settled").length,1);
});
test("three-role free grant is metered, limited to one 180-second lease and reserves three provider slots",async()=>{
 const f=setup(),old=Date.now;Date.now=()=>now;
 try{
  assert.equal((await f.issue({meteredVoice:true,sceneRoles:3},true)).status,400);
  assert.equal((await f.issue({meteredVoice:true,sceneRoles:4},true,{discussion:true})).status,400);
  const response=await f.issue({meteredVoice:true,sceneRoles:3,authTicket:await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET)},true,{discussion:true});
  assert.equal(response.status,200);const data=await response.json();
  assert.equal(data.seconds,180);assert.equal(data.partnerToken,data.token.slice(0,-1)+"1");assert.equal(data.thirdToken,data.token.slice(0,-1)+"2");
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).reservedSeconds,180);
  const raw=data.token.split(".").slice(1,-1).join(".");let mints=0;
  const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"offline",mintToken:async()=>{mints++;throw Error("offline")}};
  const request=new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+raw}});
  assert.equal((await publicFreeVoiceSocket({request,env:f.env,ctx:{waitUntil(){}},deps})).status,503);assert.equal(mints,3);
  assert.equal(f.sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,0);
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).availableSeconds,600);
 }finally{Date.now=old;f.sql.close()}
});

test("metered debate uses two required roles and one silent auxiliary without issuing a text session",async()=>{
 const f=setup(),old=Date.now;Date.now=()=>now;
 try{
  let textSessions=0,roleMints=0,auxMints=0;
  const extra={discussion:true,issueTextSession:async()=>{textSessions++;return "legacy"}};
  assert.equal((await f.issue({meteredVoice:true,discussionAuxiliary:true},true)).status,400);
  assert.equal((await f.issue({meteredVoice:true,discussionAuxiliary:true,sceneRoles:2},true,extra)).status,400);
  const response=await f.issue({meteredVoice:true,discussionAuxiliary:true,authTicket:await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET)},true,extra);
  assert.equal(response.status,200);const data=await response.json();
  assert.equal(data.seconds,180);assert.equal(data.partnerToken,data.token.slice(0,-1)+"1");assert.equal(data.auxiliaryToken,data.token.slice(0,-1)+"2");assert.equal(data.thirdToken,undefined);assert.equal(data.translationSession,undefined);assert.equal(textSessions,0);
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).reservedSeconds,180);
  const raw=data.token.split(".").slice(1,-1).join(".");
  const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"offline",mintToken:async()=>{roleMints++;throw Error("offline")},mintTeacherAuxiliary:async()=>{auxMints++;throw Error("offline")}};
  const request=new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+raw}});
  assert.equal((await publicFreeVoiceSocket({request,env:f.env,ctx:{waitUntil(){}},deps})).status,503);assert.equal(roleMints,2);assert.equal(auxMints,1);
  assert.equal(f.sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,0);
  assert.equal((await freeVoiceBalance({db:f.db,identity,timestamp:now})).availableSeconds,600);
 }finally{Date.now=old;f.sql.close()}
});
test("debate retains two roles when only two provider slots remain, without falling back to text quota",async()=>{
 const f=setup(),old=Date.now;Date.now=()=>now;
 try{
  f.sql.prepare("UPDATE crew_free_quota_policy SET voice_cap=2").run();
  let textSessions=0;
  const response=await f.issue({meteredVoice:true,discussionAuxiliary:true},true,{discussion:true,issueTextSession:async()=>{textSessions++;return "legacy"}});
  assert.equal(response.status,200);const data=await response.json();
  assert.ok(data.partnerToken);assert.equal(data.auxiliaryToken,undefined);assert.equal(data.translationSession,undefined);assert.equal(textSessions,0);
 }finally{Date.now=old;f.sql.close()}
});

test("unavailable optional debate translator cannot delay or terminate the two required roles",async()=>{
 const r=group(true,20,false,true);
 r.client.receive({channel:0,body:setupFrame});r.client.receive({channel:1,body:setupFrame});
 r.main.receive({setupComplete:{}});await r.flush();assert.equal(r.calls.length,0);
 r.aux.receive({setupComplete:{}});await r.flush();assert.deepEqual(r.calls,[["activate",1000]]);
 r.client.receive({channel:2,body:setupFrame});assert.ok(r.client.sent.some(frame=>frame.channel===2&&frame.closed===true));
 r.at(9000);r.client.receive({channel:0,body:{realtimeInput:{text:"continue"}}});assert.equal(r.main.sent.length,2);
 r.client.receive({channel:0,close:true});r.main.closed();r.aux.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","closed",9000]]);
});

test("paid admission auto-recovers stranded expired free and paid voice sessions past grace",async()=>{
 const {reserveVoiceSession,activateVoiceSession,VOICE_STALE_GRACE_MS}=await import("../server/koolo-voice-sessions.mjs");
 const {FREE_VOICE_STALE_GRACE_MS}=await import("../server/free-voice-meter.mjs");
 const f=setup(),old=Date.now;let time=now;Date.now=()=>time;
 try{
  const cookie="a".repeat(43);
  f.sql.exec("CREATE TABLE crew_auth_users(id TEXT PRIMARY KEY);CREATE TABLE crew_auth_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at INTEGER)");
  f.sql.prepare("INSERT INTO crew_auth_users VALUES(?)").run(uid);
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES(?,?,?)").run(createHash("sha256").update(cookie).digest("hex"),uid,Math.floor(time/1000)+7200);
  for(const name of ["0008_voice_credit_wallet.sql","0096_voice_call_sessions.sql","0104_voice_credit_expiry.sql"])f.sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
  f.sql.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,updated_at) VALUES(?,1200,0,?)").run(uid,Math.floor(time/1000));
  const env={...f.env,KOOLO_PAID_GEMINI_KEY:"x".repeat(24),KOOLO_VOICE_PUBLIC_ENABLED:"true"};
  const status=async()=>await (await adminPaidGrant({request:new Request(origin+"/api/voice/paid-grant",{method:"GET",headers:{Origin:origin,Cookie:"__Host-crew_session="+cookie}}),env,verifyAdmin:async()=>false,waitUntil(){}})).json();
  // The earlier free segment already used half the day's allocation.
  f.sql.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_used_seconds) VALUES(?,?,0,300)").run("metered:"+identity,"2026-12-07");
  // 1) Simulate Worker crash during active free voice call (never settled).
  const free=await reserveFreeVoice({db:f.db,identity,timestamp:time});
  await claimFreeVoiceRelay({db:f.db,identity,id:free.session.id,timestamp:time});
  const activeFree=await activateFreeVoice({db:f.db,identity,id:free.session.id,timestamp:time});
  // At exact deadline: still blocked within grace.
  time=activeFree.session.deadlineMs;
  assert.equal((await status()).canStart,false);
  // Past deadline + grace: admission auto-settles free window and unblocks paid voice.
  time=activeFree.session.deadlineMs+FREE_VOICE_STALE_GRACE_MS;
  assert.deepEqual(await status(),{availableSeconds:1200,reservedSeconds:0,ready:true,canStart:true});
  // 2) Simulate Worker crash during active paid voice session (never settled).
  const paid=await reserveVoiceSession({db:f.db,userId:uid,timestamp:time,maxSeconds:300});
  const activePaid=await activateVoiceSession({db:f.db,userId:uid,id:paid.session.id,timestamp:time});
  time=activePaid.session.deadlineMs;
  assert.equal((await status()).canStart,false);
  time=activePaid.session.deadlineMs+VOICE_STALE_GRACE_MS;
  assert.deepEqual(await status(),{availableSeconds:900,reservedSeconds:0,ready:true,canStart:true});
 }finally{Date.now=old;f.sql.close()}
});

test("anonymous free voice grants enforce secondary IP-only daily cap across User-Agent rotation",async()=>{
 const f=setup(),old=Date.now;Date.now=()=>now;
 try{
  const issueWithUa=ua=>issueFreeVoiceGrant({
   request:new Request(origin+"/api/guest/token",{headers:{Origin:origin,"cf-connecting-ip":"198.51.100.42","user-agent":ua}}),
   input:{meteredVoice:true},env:f.env,memberTicket,fingerprint,scopes:{},publicEnabled:true
  });
  for(let i=0;i<12;i++){
   assert.equal((await issueWithUa("Rotated-UA-"+i)).status,200);
  }
  const blocked=await issueWithUa("Rotated-UA-12");
  assert.equal(blocked.status,429);
  assert.equal((await blocked.json()).code,"DAILY_LIMIT");
 }finally{Date.now=old;f.sql.close()}
});

test("free word-game grants seal one fixed tool without auxiliary access or additional quota",async()=>{
 for(const [wordGame,name] of [["twenty-questions","record_twenty_action"],["mystery","record_mystery_action"]]){
  const f=setup(),old=Date.now;Date.now=()=>now;
  try{
   const input={meteredVoice:true,role:"friend",wordGame};
   for(const extra of [{role:"teacher"},{wordGame:"unknown"},{teacherAuxiliary:true},{friendMemory:true},{learningFeedback:true},{teacherVisual:"reply"},{sceneRoles:2}]){
    assert.equal((await f.issue({...input,...extra},true,{scopes:{}})).status,400);
   }
   const response=await f.issue({...input,tools:[{name:"untrusted"}]},true,{scopes:{}});
   assert.equal(response.status,200);const grant=await response.json();assert.equal(grant.seconds,180);
   assert.equal(grant.wordGame,wordGame);assert.equal(grant.auxiliaryToken,undefined);
   assert.deepEqual(guestVoiceTools(false,false,null,wordGame).flatMap(x=>x.functionDeclarations.map(t=>t.name)),[name]);
   assert.deepEqual(guestVoiceTools(false,false,null,"unknown"),[]);
   let mints=0,grantedScope;
   const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"offline-test",mintToken:async(...args)=>{mints++;grantedScope=args.at(-1);throw Error("offline")}};
   const raw=grant.token.split(".").slice(1,-1).join(".");
   const upgrade=new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+raw,"cf-connecting-ip":"203.0.113.1","user-agent":"Test Browser"}});
   assert.equal((await publicFreeVoiceSocket({request:upgrade,env:f.env,ctx:{waitUntil(){}},deps,publicEnabled:true})).status,503);
   assert.equal(mints,1);assert.equal(grantedScope,wordGame);
   const hash=await fingerprint("203.0.113.1","Test Browser",f.env.GUEST_TURNSTILE_SECRET);
   assert.equal((await freeVoiceBalance({db:f.db,identity:"guest:"+hash,timestamp:now})).availableSeconds,180);
   assert.equal(f.sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,0);
  }finally{Date.now=old;f.sql.close()}
 }
});

test("public voice Turnstile is operator-controlled; member proof stays mandatory and single-use",async()=>{
 const f=setup(),oldFetch=globalThis.fetch,oldNow=Date.now;Date.now=()=>now;
 const worker=(await import("../workers/guest-trial/worker.mjs")).default;
 const env={...f.env,GUEST_ACCOUNT_METER_ENABLED:"1",GUEST_REQUIRE_SIGNIN:"0",GEMINI_GUEST_API_KEY:"offline-provider-key-for-testing",GUEST_TURNSTILE_SITE_KEY:"offline-site-key"};
 const request=(body,ip="203.0.113.1",route="token")=>new Request("https://p.koolo.app/api/guest/"+route,{method:body?"POST":"GET",headers:{Origin:origin,"cf-connecting-ip":ip,"user-agent":"Test Browser","content-type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
 let captcha=0,valid=false;
 globalThis.fetch=async url=>{assert.match(String(url),/siteverify/,"no provider token before redemption");captcha++;return Response.json({success:valid,hostname:"koolo.app",action:"crew-guest-trial"})};
 const run=(body,ip,route)=>worker.fetch(request(body,ip,route),env);
 const metered={meteredVoice:true};
 try{
  for(const flag of [undefined,"invalid","true"]){
   env.GUEST_VOICE_TURNSTILE_REQUIRED=flag;
   assert.equal((await (await run()).json()).voiceTurnstileRequired,true);
   assert.equal((await run(metered)).status,400);
  }
  assert.equal(captcha,0);
  assert.equal((await run({...metered,challengeToken:"test-challenge-value"})).status,403);assert.equal(captcha,1);
  valid=true;
  const verified=await run({...metered,challengeToken:"test-challenge-value"},"203.0.113.2");assert.equal(verified.status,200);assert.equal(captcha,2);
  env.GUEST_VOICE_TURNSTILE_REQUIRED="false";
  assert.equal((await (await run()).json()).voiceTurnstileRequired,false);
  const guest=await run(metered);assert.equal(guest.status,200);assert.equal((await guest.json()).seconds,180);
  assert.equal(captcha,2);
  assert.equal((await run(metered)).status,503,"unsettled guest reservation still blocks duplicate grants");
  const paired=await run({...metered,discussionAuxiliary:true},"203.0.113.3","discussion");assert.equal(paired.status,200);assert.equal((await paired.json()).seconds,180);
  assert.equal((await run({})).status,400,"legacy clients cannot skip verification");
  assert.equal((await run({action:"start"},"203.0.113.4","text")).status,400,"independent text verification stays required");
  env.GUEST_VOICE_TURNSTILE_REQUIRED="true";
  assert.equal((await run(metered,"203.0.113.5")).status,400,"operator can re-enable immediately despite stale UI");
  assert.equal((await run({...metered,authTicket:"forged"},"203.0.113.5")).status,401);
  Date.now=()=>now-100000;const expired=await createGuestTicket(uid,env.CREW_GUEST_TICKET_SECRET);Date.now=()=>now;
  assert.equal((await run({...metered,authTicket:expired})).status,401);
  const ticket=await createGuestTicket(uid,env.CREW_GUEST_TICKET_SECRET);
  const member=await run({...metered,authTicket:ticket});assert.equal(member.status,200);assert.equal((await member.json()).seconds,300);
  assert.equal((await run({...metered,authTicket:ticket})).status,429);
  assert.equal(captcha,2,"member path does not call Siteverify, even when anonymous verification is enabled");
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM crew_guest_voice_daily").get().n,0,"provider capacity remains reserved at relay redemption");
 }finally{globalThis.fetch=oldFetch;Date.now=oldNow;f.sql.close()}
});

test("provider token observations distinguish main and auxiliary, ignore partial and client frames, and preserve forwarding",async()=>{
 const points=[],r=group(false,20,false,false,{writeDataPoint:p=>points.push(p)});
 r.client.receive({channel:0,body:setupFrame});r.main.receive({setupComplete:{}});await r.flush();
 r.client.receive({channel:1,body:setupFrame});r.aux.receive({setupComplete:{}});
 const usageMetadata={promptTokenCount:100,candidatesTokenCount:20,thoughtsTokenCount:5,totalTokenCount:125,promptTokensDetails:[{modality:"AUDIO",tokenCount:30}],privateField:"never copy"};
 r.main.receive({usageMetadata});assert.equal(points.length,0);
 const complete={serverContent:{turnComplete:true},usageMetadata};
 r.main.receive(complete);
 r.aux.receive({serverContent:{turnComplete:true}});
 r.aux.receive({serverContent:{turnComplete:true},usageMetadata:{promptTokenCount:40}});
 assert.equal(points.length,3);
 assert.deepEqual(points[0].blobs,["live_provider_turn_v1","","free","main","","gemini-4-live"]);
 assert.deepEqual(points[0].doubles.slice(0,10),[1,1,100,20,5,125,0,0,0,30]);
 assert.deepEqual(points[1].doubles.slice(0,4),[1,0,0,0]);
 assert.equal(points[1].blobs[3],"aux");
 assert.deepEqual(points[2].doubles.slice(0,4),[1,1,40,0]);
 assert.deepEqual(points[2].doubles.slice(14),[1,0]);
 assert.ok(!JSON.stringify(points).includes("never copy"));
 assert.deepEqual(r.client.sent.find(x=>x.body?.serverContent?.turnComplete&&x.channel===0).body,complete);
 r.client.receive({channel:0,body:complete});assert.equal(points.length,3);
});
test("provider token analytics failure cannot interrupt the relay",async()=>{
 const r=group(false,20,false,false,{writeDataPoint(){throw Error("unavailable")}});
 r.client.receive({channel:0,body:setupFrame});r.main.receive({setupComplete:{}});await r.flush();
 const complete={serverContent:{turnComplete:true},usageMetadata:{promptTokenCount:3,candidatesTokenCount:1}};
 r.main.receive(complete);assert.deepEqual(r.client.sent.at(-1).body,complete);
 assert.equal(r.main.closes.length,0);assert.equal(r.calls.length,1);
});

test("public free member relay upgrades before minting optional help; failed help leaves the first reply and free settlement intact",async t=>{
 const f=setup();
 let timestamp=now;
 const clock=t.mock.method(Date,"now",()=>timestamp);
 const main=new Socket(),client=new Socket(),browser=new Socket(),pending=Promise.withResolvers(),tasks=[];
 main.accept=()=>{};client.accept=()=>{};
 const response=globalThis.Response,pair=globalThis.WebSocketPair;
 t.after(()=>{clock.mock.restore();globalThis.Response=response;globalThis.WebSocketPair=pair;f.sql.close()});
 const responseGrant=await f.issue({meteredVoice:true,authTicket:await createGuestTicket(uid,f.env.CREW_GUEST_TICKET_SECRET)},true);
 assert.equal(responseGrant.status,200);
 const grant=await responseGrant.json();
 assert.equal(grant.auxiliaryToken,grant.token.slice(0,-1)+"1");
 const request=new Request("https://p.koolo.app/api/guest/voice-relay",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, grant."+grant.token.split(".").slice(1,-1).join(".")}});
 globalThis.WebSocketPair=class{constructor(){this.browser=browser;this.client=client}};
 globalThis.Response=class extends response{
  constructor(body,options){super(body,options?.status===101?{status:200,headers:options.headers}:options);if(options?.webSocket){this.upgrade=options.status;this.webSocket=options.webSocket}}
  get status(){return this.upgrade??super.status}
 };
 let helperMints=0;
 t.mock.method(globalThis,"fetch",async()=>({status:101,webSocket:main}));
 const deps={fingerprint,guestVoiceTools,guestAuxiliaryTools:GUEST_AUXILIARY_TOOLS,selectGuestGeminiKey:()=>"fixture",mintToken:async()=>"fixture-primary",mintTeacherAuxiliary:()=>{helperMints++;return pending.promise}};
 const ws=await publicFreeVoiceSocket({request,env:f.env,ctx:{waitUntil:p=>tasks.push(p)},deps,publicEnabled:true});
 assert.equal(ws.status,101);assert.equal(ws.webSocket,browser);assert.equal(helperMints,0);
 client.receive({channel:1,body:setupFrame});assert.equal(helperMints,0,"only the main connection can activate time");
 client.receive({channel:0,body:setupFrame});
 main.receive({setupComplete:{}});await tasks[0];
 assert.equal(helperMints,1);
 const reply={serverContent:{outputTranscription:{text:"First reply while helper is pending"}}};
 main.receive(reply);
 assert.deepEqual(client.sent.at(-1),{channel:0,body:reply});
 pending.reject(new Error("offline test helper failure"));await tasks[1];
 assert.deepEqual(client.sent.at(-1),{channel:1,closed:true});
 timestamp+=4_000;
 client.receive({channel:0,close:true});main.closed();await Promise.all(tasks);
 const balance=await freeVoiceBalance({db:f.db,identity,timestamp});
 assert.equal(balance.usedSeconds,4);assert.equal(balance.reservedSeconds,0);assert.equal(balance.availableSeconds,596);
});
