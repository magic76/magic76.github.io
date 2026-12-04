import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {onRequestGet,onRequestPost} from "../functions/api/guest/token.js";
import {onTextRequest} from "../workers/guest-trial/text-chat.mjs";
import {createGuestTicket} from "../server/crew-guest-ticket.mjs";
import {freeQuotaDay} from "../server/free-quota.mjs";

const origin="https://www.3sssi.com",uid="11111111-1111-4111-8111-111111111111";
const uid2="22222222-2222-4222-8222-222222222222";
function setup(){
 const sql=new DatabaseSync(":memory:");
 sql.exec("CREATE TABLE crew_guest_usage(user_id TEXT PRIMARY KEY,used INTEGER NOT NULL DEFAULT 0,updated_at INTEGER NOT NULL);CREATE TABLE crew_guest_ticket_claims(nonce TEXT PRIMARY KEY,user_id TEXT NOT NULL,claimed_at INTEGER NOT NULL)");
 for(const name of ["0012_free_daily_quotas.sql","0093_runtime_schema.sql"])sql.exec(readFileSync(new URL("../migrations/crew-auth/"+name,import.meta.url),"utf8"));
 const db={prepare(query){
  const st=sql.prepare(query);
  const bound=(args)=>({async run(){return {meta:{changes:Number(st.run(...args).changes)}}},async first(){return st.get(...args)||null}});
  return {...bound([]),bind(...args){return bound(args)}};
 }};
 const env={CREW_AUTH_DB:db,GUEST_DAILY_QUOTAS_V2:"1",GUEST_TRIAL_ENABLED:"1",GUEST_ACCOUNT_METER_ENABLED:"1",GUEST_REQUIRE_SIGNIN:"0",GEMINI_GUEST_API_KEY:"unit-test-provider-key",GUEST_TURNSTILE_SITE_KEY:"site",GUEST_TURNSTILE_SECRET:"turnstile-test-salt",CREW_GUEST_TICKET_SECRET:"unit-test-signer-secret-32-characters",GUEST_TRIAL_RATE_LIMITER:{limit:async()=>({success:true})}};
 const request=(body,ip="203.0.113.1")=>new Request(origin+"/api/guest/token",{method:body?"POST":"GET",headers:{origin,"content-type":"application/json","user-agent":"Crew-Test","cf-connecting-ip":ip},...(body?{body:JSON.stringify(body)}:{})});
 const ticket=(id=uid)=>createGuestTicket(id,env.CREW_GUEST_TICKET_SECRET);
 return {db,env,sql,request,ticket};
}
test("daily anonymous and member voice quotas, shared cap, refunds and Taipei reset",async()=>{
 const {env,sql,request,ticket}=setup();
 const oldFetch=globalThis.fetch,oldNow=Date.now;
 let now=Date.parse("2026-11-24T12:00:00Z"),fail=false;
 Date.now=()=>now;
 globalThis.fetch=async url=>String(url).includes("siteverify")?Response.json({success:true,hostname:"www.3sssi.com",action:"crew-guest-trial"}):fail?new Response("",{status:503}):Response.json({name:"ephemeral-test-token"});
 const voice=(body={},ip)=>onRequestPost({request:request({challengeToken:"test-challenge-token",...body},ip),env});
 try{
  assert.equal(freeQuotaDay(),"2026-11-24");
  for(let i=0;i<3;i++){assert.equal((await voice()).status,200);now+=301000}
  assert.equal((await (await voice()).json()).code,"ALREADY_USED");
  for(let i=0;i<5;i++){assert.equal((await voice({authTicket:await ticket()})).status,200);now+=301000}
  assert.equal((await (await voice({authTicket:await ticket()})).json()).code,"ALREADY_USED");
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=8");
  assert.equal((await (await voice({},"203.0.113.2")).json()).code,"DAILY_LIMIT");
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=9");
  fail=true;assert.equal((await voice({},"203.0.113.2")).status,503);
  fail=false;assert.equal((await voice({},"203.0.113.2")).status,200);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,9);
  now=Date.parse("2026-11-24T16:00:00Z");
  assert.equal(freeQuotaDay(),"2026-11-25");
  assert.equal((await voice()).status,200);
  assert.equal((await voice({authTicket:await ticket()})).status,200);
  sql.exec("UPDATE crew_free_quota_policy SET enabled=0");
  assert.deepEqual(await (await onRequestGet({request:request(),env})).json(),{enabled:false});
  assert.equal((await voice()).status,503);
 }finally{Date.now=oldNow;globalThis.fetch=oldFetch;sql.close()}
});

test("text member quota shared across devices, guest separate, forged proof, cap and refund",async()=>{
 const {env,sql,request,ticket}=setup();
 const oldFetch=globalThis.fetch,oldNow=Date.now;
 let now=Date.parse("2026-11-24T12:00:00Z"),fail=false;
 Date.now=()=>now;
 globalThis.fetch=async()=>fail?new Response("",{status:503}):Response.json({candidates:[{content:{parts:[{text:"reply"}]}}]});
 const deps={verifyCaptcha:async()=>true,selectGuestGeminiKey:()=>env.GEMINI_GUEST_API_KEY};
 const call=(body,ip)=>onTextRequest(request(body,ip),env,deps);
 const start=async(ip,id)=>call({action:"start",challengeToken:"test-challenge-token",...(id?{authTicket:await ticket(id)}:{})},ip);
 const send=async(sessionToken,ip,id)=>{now+=5000;return call({action:"send",sessionToken,system:"Teach English",messages:[{role:"user",text:"hello"}],...(id?{authTicket:await ticket(id)}:{})},ip)};
 const a="203.0.113.1",b="203.0.113.2";
 try{
  const x=await (await start(a,uid)).json(),y=await (await start(b,uid)).json();
  assert.equal(x.dailyLimit,50);assert.equal(y.remaining,50);
  assert.equal((await send(x.sessionToken,a,uid2)).status,401);
  assert.equal((await call({action:"start",challengeToken:"test-challenge-token",authTicket:"forged"},a)).status,401);
  for(let i=0;i<50;i++){
   const r=await send(i%2?x.sessionToken:y.sessionToken,i%2?a:b,uid);
   assert.equal(r.status,200);assert.equal((await r.json()).remaining,49-i);
  }
  assert.equal((await (await send(x.sessionToken,a,uid)).json()).code,"DAILY_LIMIT");
  const guest=await (await start(a)).json();assert.equal(guest.dailyLimit,12);
  sql.exec("UPDATE crew_free_quota_policy SET text_cap=50");
  assert.equal((await (await send(guest.sessionToken,a)).json()).code,"CAPACITY");
  sql.exec("UPDATE crew_free_quota_policy SET text_cap=100");
  fail=true;assert.equal((await send(guest.sessionToken,a)).status,503);
  fail=false;
  for(let i=0;i<12;i++)assert.equal((await (await send(guest.sessionToken,a)).json()).remaining,11-i);
  assert.equal((await (await send(guest.sessionToken,a)).json()).code,"DAILY_LIMIT");
  now=Date.parse("2026-11-24T16:00:00Z");
  assert.equal((await (await start(a,uid)).json()).remaining,50);
  assert.equal((await (await start(a)).json()).remaining,12);
  sql.exec("UPDATE crew_free_quota_policy SET enabled=0");
  assert.equal((await start(a,uid)).status,503);
 }finally{Date.now=oldNow;globalThis.fetch=oldFetch;sql.close()}
});

test("discussion pair shares personal and global voice allowance, refunds failure and shares text quota",async()=>{
 const {env,sql,request,ticket}=setup();
 const worker=(await import("../workers/guest-trial/worker.mjs")).default;
 const oldFetch=globalThis.fetch;
 let minted=0,failAt=0,issued=[];
 globalThis.fetch=async(url,options)=>{
  if(String(url).includes("siteverify"))return Response.json({success:true,hostname:"www.3sssi.com",action:"crew-guest-trial"});
  if(String(url).includes("/auth_tokens")){
   const n=++minted;
   issued.push(JSON.parse(options.body));
   return n===failAt?new Response("",{status:503}):Response.json({name:"ephemeral-discussion-"+n});
  }
  return Response.json({candidates:[{content:{parts:[{text:"翻譯"}]}}]});
 };
 const post=(path,body,ip="203.0.113.1",bindings=env)=>worker.fetch(new Request("https://p.koolo.app/api/guest/"+path,{method:"POST",headers:{origin,"content-type":"application/json","user-agent":"Crew-Test","cf-connecting-ip":ip},body:JSON.stringify(body)}),bindings);
 const voice=(path="discussion",body={},ip,bindings)=>post(path,{challengeToken:"test-challenge-token",...body},ip,bindings);
 const total=()=>sql.prepare("SELECT used FROM crew_guest_voice_daily WHERE day=?").get(freeQuotaDay())?.used||0;
 try{
  assert.equal((await (await onRequestGet({request:request(),env})).json()).discussionSeconds,180);
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=1");
  assert.equal((await (await voice()).json()).code,"DAILY_LIMIT");assert.equal(minted,0);assert.equal(total(),0);
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=10");
  failAt=2;
  assert.equal((await voice()).status,503);
  assert.equal(total(),0);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_usage").get().used,0);
  failAt=0;
  const first=await voice();assert.equal(first.status,200);
  const grant=await first.json();
  assert.equal(grant.seconds,180);assert.notEqual(grant.token,grant.partnerToken);
  assert.equal(Date.parse(grant.expiresAt)-Date.parse(grant.issuedAt),190000);
  assert.match(grant.translationSession,/^[0-9a-f]{64}$/);
  assert.equal(total(),2);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_usage").get().used,1);
  assert.ok(issued.every(body=>body.uses===1&&body.fieldMask==="model,generationConfig.responseModalities,tools"&&body.bidiGenerateContentSetup.tools.length===0));
  assert.equal((await voice("token")).status,200);assert.equal(total(),3);
  const send={action:"send",sessionToken:grant.translationSession,system:"Translate into Traditional Chinese",messages:[{role:"user",text:"Hello."}]};
  assert.equal((await post("text",send,"203.0.113.2")).status,401);
  const translation=await post("text",send);assert.equal(translation.status,200);assert.equal((await translation.json()).remaining,11);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_text_daily").get().used,1);
  assert.equal((await voice("discussion",{authTicket:"forged"},"203.0.113.3")).status,401);assert.equal(total(),3);
  const member=await (await voice("discussion",{authTicket:await ticket()})).json();
  assert.equal(member.member,true);assert.equal(member.seconds,180);assert.equal(total(),5);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_usage WHERE user_id=?").get(uid).used,1);
  const memberSend={...send,sessionToken:member.translationSession};
  assert.equal((await post("text",memberSend)).status,401);
  assert.equal((await post("text",{...memberSend,authTicket:await ticket(uid2)})).status,401);
  const translated=await post("text",{...memberSend,authTicket:await ticket()});assert.equal(translated.status,200);
  assert.equal((await translated.json()).remaining,49);
  assert.equal((await voice("token",{authTicket:await ticket()})).status,200);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_usage WHERE user_id=?").get(uid).used,2);
  assert.equal(total(),6);
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=8");
  const two=await Promise.all([voice("discussion",{},"203.0.113.4"),voice("discussion",{},"203.0.113.5")]);
  assert.deepEqual(two.map(r=>r.status).sort(),[200,429]);assert.equal(total(),8);
  assert.equal((await voice("discussion",{},"203.0.113.6",{...env,GUEST_DAILY_QUOTAS_V2:"0"})).status,503);
  sql.exec("UPDATE crew_free_quota_policy SET enabled=0");
  assert.equal((await voice("discussion",{},"203.0.113.7")).status,503);
  assert.equal((await post("text",{...memberSend,authTicket:await ticket()})).status,503);
 }finally{globalThis.fetch=oldFetch;sql.close()}
});

test("voice restart keeps one personal grant, fixed deadline and global credential cap",async()=>{
 const {env,sql,request,ticket}=setup();
 const oldFetch=globalThis.fetch,oldNow=Date.now;
 let now=Date.parse("2026-11-24T12:00:00Z"),minted=0,issued=[];
 Date.now=()=>now;
 globalThis.fetch=async(url,options)=>{
  if(String(url).includes("siteverify"))return Response.json({success:true,hostname:"www.3sssi.com",action:"crew-guest-trial"});
  issued.push(JSON.parse(options.body));
  return Response.json({name:"ephemeral-resume-"+(++minted)});
 };
 const voice=(body={},ip)=>onRequestPost({request:request({challengeToken:"test-challenge-token",...body},ip),env});
 const used=()=>sql.prepare("SELECT used FROM crew_guest_voice_usage").get().used;
 try{
  const first=await (await voice()).json();
  assert.equal(first.seconds,300);assert.equal(used(),1);
  now+=12000;
  const config=await (await onRequestGet({request:request(),env})).json();
  assert.equal(config.trial.limit,3);assert.equal(config.trial.resumeUntil,first.resumeUntil);
  const second=await (await voice()).json();
  assert.equal(second.seconds,288);assert.equal(second.resumeUntil,first.resumeUntil);
  assert.equal(second.expiresAt,first.expiresAt);assert.equal(used(),1);
  assert.equal(issued[1].uses,1);assert.equal(issued[1].expireTime,issued[0].expireTime);
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=2");
  assert.equal((await (await voice()).json()).code,"DAILY_LIMIT");
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=100");
  now+=1000;
  const third=await (await voice()).json();assert.equal(third.seconds,287);assert.equal(used(),1);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_daily").get().used,3);
  now=first.resumeUntil+1;
  assert.equal((await (await voice()).json()).seconds,300);assert.equal(used(),2);
  const proof=await ticket();
  const member=await (await voice({authTicket:proof})).json();
  assert.equal((await voice({authTicket:proof})).status,429);
  now+=20000;
  const retry=await (await voice({authTicket:await ticket()},"203.0.113.8")).json();
  assert.equal(retry.resumeUntil,member.resumeUntil);assert.equal(retry.seconds,280);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_usage WHERE user_id=?").get(uid).used,1);
 }finally{globalThis.fetch=oldFetch;Date.now=oldNow;sql.close()}
});

test("interpreter grants share the charged window, constrain each model and stop after bounded switches",async()=>{
 const {env,sql,request,ticket}=setup();
 const oldFetch=globalThis.fetch,oldNow=Date.now;
 let now=Date.parse("2026-11-24T12:00:00Z"),minted=0,issued=[],captcha=0;
 Date.now=()=>now;
 globalThis.fetch=async(url,options)=>{
  if(String(url).includes("siteverify")){captcha++;return Response.json({success:true,hostname:"www.3sssi.com",action:"crew-guest-trial"})}
  issued.push(JSON.parse(options.body));
  return Response.json({name:"ephemeral-interpreter-"+(++minted)});
 };
 const call=(body,ip)=>onRequestPost({request:request(body,ip),env});
 const total=()=>sql.prepare("SELECT used FROM crew_guest_voice_daily WHERE day=?").get(freeQuotaDay())?.used||0;
 try{
  assert.equal((await (await onRequestGet({request:request(),env})).json()).interpreterEnabled,true);
  assert.equal((await call({challengeToken:"test-challenge-token",interpreter:"arbitrary-model"})).status,400);
  const first=await (await call({challengeToken:"test-challenge-token",interpreter:"zh-Hant",role:"friend",friendMemory:true,learningFeedback:true})).json();
  assert.equal(first.model,"gemini-4-live-translate");assert.equal(first.seconds,300);
  assert.equal(first.interpreterSwitchesLeft,2);assert.ok(first.interpreterProof);
  assert.equal(Date.parse(first.expiresAt),first.resumeUntil);
  assert.equal(issued[0].uses,1);assert.equal(issued[0].bidiGenerateContentSetup.model,"models/gemini-4-live-translate");
  assert.deepEqual(issued[0].bidiGenerateContentSetup.tools,[]);
  assert.deepEqual(issued[0].bidiGenerateContentSetup.generationConfig.translationConfig,{targetLanguageCode:"zh-Hant",echoTargetLanguage:false});
  assert.match(issued[0].fieldMask,/generationConfig.translationConfig/);
  assert.equal((await call({interpreter:"speak",interpreterProof:first.interpreterProof},"203.0.113.2")).status,403);
  assert.equal((await call({interpreter:"speak",interpreterProof:first.interpreterProof+"a"})).status,403);
  assert.equal(total(),1);
  now+=20000;
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=1");
  assert.equal((await (await call({interpreter:"speak",interpreterProof:first.interpreterProof})).json()).code,"DAILY_LIMIT");
  assert.equal(total(),1);assert.equal(minted,1);
  sql.exec("UPDATE crew_free_quota_policy SET voice_cap=100");
  const second=await (await call({interpreter:"speak",interpreterProof:first.interpreterProof})).json();
  assert.equal(second.model,"gemini-4-live");assert.equal(second.seconds,280);assert.equal(second.interpreterSwitchesLeft,1);
  assert.equal(second.resumeUntil,first.resumeUntil);assert.equal(second.expiresAt,first.expiresAt);
  assert.equal(issued[1].bidiGenerateContentSetup.model,"models/gemini-4-live");
  assert.equal(issued[1].bidiGenerateContentSetup.generationConfig.translationConfig,undefined);
  now+=1000;
  const races=await Promise.all([call({interpreter:"zh-Hant",interpreterProof:first.interpreterProof}),call({interpreter:"zh-Hant",interpreterProof:first.interpreterProof})]);
  assert.deepEqual(races.map(r=>r.status).sort(),[200,429]);
  assert.equal(total(),3);assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_usage").get().used,1);
  assert.equal(captcha,1);assert.equal(minted,3);
  assert.equal((await call({interpreter:"speak",interpreterProof:first.interpreterProof})).status,429);
  now=first.resumeUntil+1000;
  assert.equal((await call({interpreter:"speak",interpreterProof:first.interpreterProof})).status,403);
  const fresh=await (await call({challengeToken:"test-challenge-token",interpreter:"speak"})).json();
  assert.equal(fresh.seconds,300);assert.equal(sql.prepare("SELECT used FROM crew_guest_voice_usage").get().used,2);
  assert.notEqual(fresh.interpreterProof,first.interpreterProof);
  assert.equal((await call({interpreter:"speak",interpreterProof:first.interpreterProof})).status,403);
  const member=await (await call({challengeToken:"test-challenge-token",interpreter:"speak",authTicket:await ticket()})).json();
  assert.equal(member.seconds,300);
  now+=10000;
  const next=await (await call({interpreter:"en",interpreterProof:member.interpreterProof})).json();
  assert.equal(next.seconds,290);assert.equal(next.resumeUntil,member.resumeUntil);
  assert.equal(sql.prepare("SELECT used FROM crew_guest_usage WHERE user_id=?").get(uid).used,1);
  sql.exec("UPDATE crew_free_quota_policy SET enabled=0");
  assert.equal((await call({interpreter:"speak",interpreterProof:member.interpreterProof})).status,503);
 }finally{Date.now=oldNow;globalThis.fetch=oldFetch;sql.close()}
});
