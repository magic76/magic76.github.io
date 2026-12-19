import test from "node:test";
import assert from "node:assert/strict";
import {bindMeteredGroup,bindMeteredSockets,fetchLiveUpgrade} from "../server/koolo-metered-relay.mjs";
import {adminFreeSocket,adminMeterStatus,adminPaidSocket} from "../server/koolo-admin-metered-voice.mjs";
import {createGuestTicket} from "../server/crew-guest-ticket.mjs";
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
function rig({activation,settlement}={}){
 let time=1000,timer=0;const timers=new Map(),tasks=[],calls=[],client=new Socket(),upstream=new Socket();
 const lease={id:"session",deadlineMs:31000,reservedSeconds:20};
 const relay=bindMeteredSockets({client,upstream,lease,now:()=>time,arm:(fn,delay)=>{const id=++timer;timers.set(id,{fn,at:time+delay});return id},disarm:id=>timers.delete(id),waitUntil:p=>tasks.push(p),activate:async timestamp=>{calls.push(["activate",timestamp]);return activation?await activation:{status:"active",session:{...lease,deadlineMs:timestamp+20000}}},settle:async(reason,timestamp)=>{calls.push(["settle",reason,timestamp]);return settlement||{status:"settled",session:{usedSeconds:Math.floor((timestamp-1000)/1000)}}},readBalance:async()=>({availableSeconds:280,reservedSeconds:0})});
 const at=t=>{time=t;for(const [id,entry] of [...timers])if(entry.at<=time&&timers.has(id)){timers.delete(id);entry.fn()}};
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const drain=async()=>{await flush();await Promise.all(tasks);await flush()};
 return {client,upstream,calls,relay,at,flush,drain};
}
test("activate only on trusted Gemini setup acknowledgement; manual close settles once after upstream close",async()=>{
 const r=rig();
 r.client.receive(setupFrame);assert.deepEqual(r.calls,[]);
 assert.equal(r.upstream.sent[0].setup.sessionResumption,undefined);
 r.upstream.receive({setupComplete:{}});await r.flush();
 assert.deepEqual(r.calls,[["activate",1000]]);
 assert.equal(r.client.sent[0].kooloMeter.type,"active");
 assert.equal(r.client.sent[0].kooloMeter.deadlineMs,21000);
 assert.deepEqual(r.client.sent[1],{setupComplete:{}});
 r.at(8500);r.client.receive({realtimeInput:{audio:{data:"AA=="}}});
 assert.equal(r.upstream.sent.length,2);
 r.client.receive({kooloEnd:true});
 r.client.receive({realtimeInput:{audio:{data:"AA=="}}});
 assert.equal(r.upstream.sent.length,2);
 assert.equal(r.upstream.closes.length,1);assert.equal(r.calls.length,1);
 r.upstream.closed();r.upstream.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","closed",8500]]);
 assert.equal(r.client.sent.at(-1).kooloMeter.type,"settled");
 assert.equal(r.client.sent.at(-1).kooloMeter.usedSeconds,7);
 assert.equal(r.client.closes.length,1);
});
test("server deadline blocks every later frame even if client timer is paused",async()=>{
 const r=rig();r.client.receive(setupFrame);r.upstream.receive({setupComplete:{}});await r.flush();
 r.at(21000);r.client.receive({clientContent:{turns:[]}});
 r.upstream.receive({serverContent:{outputTranscription:{text:"late"}}});
 assert.equal(r.upstream.sent.length,1);assert.equal(r.upstream.closes.length,1);
 r.upstream.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","expired",21000]]);
 assert.ok(!r.client.sent.some(x=>x.serverContent));
});
test("disconnect during pending activation waits for the result and cannot release an active reservation as failed",async()=>{
 let activate;
 const activation=new Promise(resolve=>{activate=resolve});
 const r=rig({activation});r.client.receive(setupFrame);r.upstream.receive({setupComplete:{}});
 r.at(1400);r.client.closed();r.upstream.closed();
 assert.deepEqual(r.calls,[["activate",1000]]);
 activate({status:"active",session:{id:"session",deadlineMs:21000,reservedSeconds:20}});
 await r.drain();assert.deepEqual(r.calls,[["activate",1000],["settle","closed",1400]]);
});
test("failed setup uses zero-time reservation release only after upstream closure",async()=>{
 const r=rig();r.client.receive(setupFrame);r.upstream.receive({error:{message:"failed"}});
 assert.equal(r.calls.length,0);r.at(2000);r.upstream.closed();await r.drain();
 assert.deepEqual(r.calls,[["settle","connect_failed",1000]]);
});
test("unconfirmed upstream close fails closed without returning unused seconds",async()=>{
 const r=rig();r.client.receive(setupFrame);r.upstream.receive({setupComplete:{}});await r.flush();
 r.at(5000);r.client.receive({kooloEnd:true});r.at(10000);await r.drain();
 assert.deepEqual(r.calls,[["activate",1000]]);
 assert.equal(r.client.sent.at(-1).kooloMeter.code,"CLOSURE_UNCONFIRMED");
});
test("a client cannot forge setup readiness, resume a provider session, send a second setup, or supply settlement data",async()=>{
 for(const bad of [{setupComplete:{}},{setup:{model:"models/other"}},{setup:{...setupFrame.setup,sessionResumption:{handle:"forged"}}},{kooloEnd:true,usedSeconds:0}]){
  const r=rig();r.client.receive(bad);assert.equal(r.upstream.sent.length,0);r.upstream.closed();await r.drain();
  assert.equal(r.calls[0][1],"connect_failed");
 }
 const r=rig();r.client.receive(setupFrame);r.upstream.receive({setupComplete:{}});await r.flush();
 r.client.receive(setupFrame);assert.equal(r.upstream.sent.length,1);r.upstream.closed();await r.drain();
 assert.equal(r.calls[1][1],"closed");
});
test("admin free relay rejects regular member tickets and wrong origins before database access",async()=>{
 const secret="test-signing-value-with-at-least-32-characters";
 const uid="11111111-1111-4111-8111-111111111111";
 const ticket=await createGuestTicket(uid,secret);
 const env={CREW_GUEST_TICKET_SECRET:secret,GUEST_TRIAL_ENABLED:"1",GUEST_DAILY_QUOTAS_V2:"1",CREW_AUTH_DB:{prepare(){throw Error("must not access DB")}}};
 const request=origin=>new Request("https://p.koolo.app/api/guest/metered?seconds=20",{headers:{Origin:origin,Upgrade:"websocket","Sec-WebSocket-Protocol":"koolo-metered-v1, ticket."+ticket}});
 assert.equal((await adminFreeSocket({request:request("https://koolo.app"),env})).status,403);
 assert.equal((await adminFreeSocket({request:request("https://evil.example"),env})).status,403);
});
test("meter status and paid relay require server-verified admin and exact-origin upgrades",async()=>{
 const token="a".repeat(43);
 const uid="11111111-1111-4111-8111-111111111111";
 const env={CREW_AUTH_DB:{prepare(sql){assert.match(sql,/crew_auth_sessions/);return {bind(){return {async first(){return {user_id:uid}}}}}}}};
 const request=(path,origin="https://koolo.app",method="GET")=>new Request("https://koolo.app/api/voice/"+path,{method,headers:{Origin:origin,Upgrade:"websocket",Cookie:"__Host-crew_session="+token}});
 const denied={env,verifyAdmin:async()=>false};
 assert.equal((await adminMeterStatus({...denied,request:request("metered")})).status,404);
 assert.equal((await adminMeterStatus({...denied,request:request("metered","https://koolo.app","POST")})).status,404);
 assert.equal((await adminPaidSocket({...denied,request:request("metered-socket")})).status,404);
 assert.equal((await adminPaidSocket({...denied,request:request("metered-socket","https://evil.example")})).status,403);
});

test("successful Gemini upgrade cancels the handshake abort, not the active call deadline",async()=>{
 const pending=new Map();let sequence=0,signal;
 const upgraded={status:101,webSocket:new Socket()};
 const result=await fetchLiveUpgrade("offline-test",12000,{
  request:async(url,options)=>{assert.match(url,/access_token=offline-test$/);assert.equal(options.headers.Upgrade,"websocket");signal=options.signal;return upgraded},
  arm:(fn,ms)=>{assert.equal(ms,12000);pending.set(++sequence,fn);return sequence},
  disarm:id=>pending.delete(id)
 });
 assert.equal(result,upgraded);
 assert.equal(pending.size,0,"no handshake timer survives a successful upgrade");
 for(const fn of pending.values())fn();
 assert.equal(signal.aborted,false);
 const r=rig();r.client.receive(setupFrame);r.upstream.receive({setupComplete:{}});await r.flush();
 r.at(14000);r.client.receive({realtimeInput:{audio:{data:"AA=="}}});
 assert.equal(r.upstream.sent.length,2,"audio continues after the old 12s cutoff");
 assert.equal(r.upstream.closes.length,0);
 r.at(21000);assert.equal(r.upstream.closes.length,1);
 r.upstream.closed();await r.drain();
 assert.deepEqual(r.calls,[["activate",1000],["settle","expired",21000]]);
});

test("a stalled Gemini upgrade still aborts and clears its handshake timer",async()=>{
 let fire,disarmed=0;
 const result=fetchLiveUpgrade("offline-test",12000,{
  request:(_url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener("abort",()=>reject(new Error("upgrade aborted")),{once:true})),
  arm:fn=>{fire=fn;return 1},disarm:id=>{assert.equal(id,1);disarmed++}
 });
 fire();await assert.rejects(result,/upgrade aborted/);assert.equal(disarmed,1);
 const failed=fetchLiveUpgrade("offline-test",12000,{
  request:async()=>{throw new Error("network failure")},arm:()=>2,disarm:id=>{assert.equal(id,2);disarmed++}
 });
 await assert.rejects(failed,/network failure/);assert.equal(disarmed,2);
});

test("deferred free helper does not stop main setup or the first reply; it joins the same metered lease",async()=>{
 const client=new Socket(),main=new Socket(),aux=new Socket(),tasks=[],pending=Promise.withResolvers();
 const lease={id:"fixture",deadlineMs:31_000,reservedSeconds:20},activations=[],closes=[];
 let now=1000,dials=0,timer=0;
 bindMeteredGroup({client,channels:[{upstream:main,required:true},{required:false,connect:limits=>{dials++;assert.equal(limits().deadline,21_000);return pending.promise}}],lease,
  now:()=>now,arm:()=>++timer,disarm:()=>{},waitUntil:p=>tasks.push(p),
  activate:async timestamp=>{activations.push(timestamp);return {status:"active",session:{...lease,deadlineMs:timestamp+20_000}}},
  settle:async(reason,timestamp)=>{closes.push([reason,timestamp]);return {status:"settled",session:{usedSeconds:4}}},
  readBalance:async()=>({availableSeconds:296,reservedSeconds:0})});
 client.receive({channel:1,body:setupFrame});
 assert.equal(dials,0,"a helper cannot compete with the main setup before activation");
 client.receive({channel:0,body:setupFrame});main.receive({setupComplete:{}});
 await tasks[0];
 assert.deepEqual(activations,[1000]);assert.equal(dials,1);
 client.receive({channel:1,body:{realtimeInput:{text:"not buffered"}}});
 const first={serverContent:{outputTranscription:{text:"First reply"}}};
 main.receive(first);
 assert.deepEqual(client.sent.at(-1),{channel:0,body:first});assert.deepEqual(aux.sent,[]);
 now=4000;pending.resolve(aux);await Promise.all(tasks.slice());
 assert.equal(aux.sent.length,1);assert.ok(aux.sent[0].setup);
 aux.receive({setupComplete:{}});assert.deepEqual(client.sent.at(-1),{channel:1,body:{setupComplete:{}}});
 assert.equal(activations.length,1);
 now=5000;client.receive({channel:0,close:true});main.closed();aux.closed();
 await Promise.all(tasks.slice());
 assert.deepEqual(closes,[["closed",5000]]);
 assert.equal(client.sent.at(-1).kooloMeter.usedSeconds,4);
});

test("deferred free helper failure, cancellation and late arrival cannot abort or charge a second call",async()=>{
 for(const mode of ["failure","client-ended","helper-ended","deadline"]){
  const client=new Socket(),main=new Socket(),aux=new Socket(),tasks=[],pending=Promise.withResolvers();
  let now=1000,t=0,settlements=0;
  const lease={id:"fixture",deadlineMs:31_000,reservedSeconds:20};
  bindMeteredGroup({client,channels:[{upstream:main,required:true},{required:false,connect:()=>pending.promise}],lease,
   now:()=>now,arm:()=>++t,disarm:()=>{},waitUntil:p=>tasks.push(p),
   activate:async()=>({status:"active",session:{...lease,deadlineMs:21_000}}),
   settle:async()=>{settlements++;return {status:"settled"}},readBalance:async()=>({reservedSeconds:0})});
  client.receive({channel:0,body:setupFrame});main.receive({setupComplete:{}});await Promise.all(tasks.slice());
  client.receive({channel:1,body:setupFrame});
  if(mode==="failure")pending.reject(new Error("mock auxiliary timeout"));
  if(mode==="client-ended"){client.receive({channel:0,close:true});main.closed();}
  if(mode==="helper-ended")client.receive({channel:1,close:true});
  if(mode==="deadline")now=21_000;
  if(mode!=="failure")pending.resolve(aux);
  await tasks[1];
  assert.deepEqual(aux.sent,[],mode);
  if(mode!=="failure")assert.equal(aux.closes.length,1,mode);
  if(mode==="deadline")main.closed();
  if(mode==="client-ended"||mode==="deadline"){
   await Promise.all(tasks.slice());assert.equal(settlements,1,mode);
  }else{
   const next={serverContent:{outputTranscription:{text:"Still talking"}}};
   main.receive(next);
   assert.deepEqual(client.sent.at(-1),{channel:0,body:next},mode);
   assert.equal(settlements,0,mode);
   assert.equal(client.sent.filter(frame=>frame.channel===1&&frame.closed).length,1,mode);
  }
 }
});
