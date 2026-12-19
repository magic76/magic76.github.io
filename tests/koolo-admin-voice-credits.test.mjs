import test from "node:test";
import assert from "node:assert/strict";
import {freeQuotaDay} from "../server/free-quota.mjs";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import {adjustVoiceCredit,adminVoiceCredits,findVoiceMembers,setAdminFreeVoice} from "../server/koolo-admin-voice-credits.mjs";
import {freeVoiceBalance,freeVoiceRolloutBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice} from "../server/free-voice-meter.mjs";
function setup(beforeUpgrade){
 const sql=new DatabaseSync(":memory:");
 const dir=new URL("../migrations/crew-auth/",import.meta.url);
 sql.exec("PRAGMA foreign_keys=ON");
 for(const name of readdirSync(dir).filter(n=>n.endsWith(".sql")).sort()){
  if(name==="0101_admin_free_voice_limit.sql")beforeUpgrade?.(sql);
  sql.exec("BEGIN");try{sql.exec(readFileSync(new URL(name,dir),"utf8"));if(name==="0092_unify_billing_orders.sql")sql.exec(readFileSync(new URL("0007_fortune_report_immutable_trigger.sql",dir),"utf8"));sql.exec("COMMIT")}catch(e){sql.exec("ROLLBACK");throw e}
 }
 sql.exec("INSERT INTO crew_auth_users VALUES ('member','Member',1),('admin','Admin',1),('other','Other',1); INSERT INTO crew_auth_identities VALUES ('google','g1','member',1),('google','g2','admin',1); INSERT INTO crew_auth_verified_emails VALUES ('google','g1','member@example.com',1),('google','g2','admin@example.com',1)");
 const db={prepare(query){let args=[];return {bind(...values){args=values;return this},async first(){return sql.prepare(query).get(...args)},async all(){return {results:sql.prepare(query).all(...args)}},execute(){return /^SELECT\b/.test(query)?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async batch(statements){sql.exec("BEGIN");try{const rows=statements.map(s=>s.execute());sql.exec("COMMIT");return rows}catch(e){sql.exec("ROLLBACK");throw e}}};
 const input=(over={})=>({userId:"member",operationId:crypto.randomUUID(),deltaSeconds:600,expectedVersion:0,reason:"support",...over});
 const adjust=i=>adjustVoiceCredit({db,actorUserId:"admin",input:i});
 const wallet=()=>sql.prepare("SELECT available_seconds AS available,reserved_seconds AS reserved,version FROM koolo_voice_wallets WHERE user_id='member'").get();
 const count=table=>sql.prepare("SELECT COUNT(*) AS n FROM "+table).get().n;
 return {sql,db,input,adjust,wallet,count};
}
test("exact lookup, first gift, duplicate retry, audit, no order, stale version, reserved seconds",async()=>{
 const f=setup();try{
  assert.equal((await findVoiceMembers(f.db,"MEMBER@example.com"))[0].userId,"member");
  assert.deepEqual(await findVoiceMembers(f.db,"member@"),[]);
  const i=f.input();assert.equal((await f.adjust(i)).status,"adjusted");assert.equal((await f.adjust(i)).status,"duplicate");
  assert.equal((await f.adjust({...i,reason:"different"})).status,"conflict");
  assert.equal(f.wallet().available,600);assert.equal(f.count("koolo_voice_credit_ledger"),1);assert.equal(f.count("koolo_voice_admin_adjustments"),1);assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal((await f.adjust(f.input())).status,"conflict");
  f.sql.exec("UPDATE koolo_voice_wallets SET available_seconds=300,reserved_seconds=300,version=2 WHERE user_id='member'");
  assert.equal((await f.adjust(f.input({deltaSeconds:-360,expectedVersion:2}))).status,"conflict");
  assert.equal((await f.adjust(f.input({deltaSeconds:-120,expectedVersion:2}))).status,"adjusted");
  assert.equal(f.wallet().available,180);assert.equal(f.wallet().reserved,300);assert.equal(f.wallet().version,3);
  const audit=f.sql.prepare("SELECT actor_user_id,reason,before_seconds,after_seconds FROM koolo_voice_admin_adjustments WHERE delta_seconds<0").get();
  assert.equal(audit.actor_user_id,"admin");assert.equal(audit.reason,"support");assert.equal(audit.before_seconds,300);assert.equal(audit.after_seconds,180);
 }finally{f.sql.close()}
});
test("invalid data, unknown account, atomic rollback",async()=>{
 const f=setup();try{
  for(const over of [{deltaSeconds:1},{deltaSeconds:0},{deltaSeconds:86460},{reason:" "},{expectedVersion:-1}])assert.equal((await f.adjust(f.input(over))).status,"invalid");
  assert.equal((await f.adjust(f.input({userId:"missing"}))).status,"conflict");
  f.sql.exec("CREATE TRIGGER fail_ledger BEFORE INSERT ON koolo_voice_credit_ledger BEGIN SELECT RAISE(ABORT,'forced failure'); END");
  assert.equal((await f.adjust(f.input())).status,"unavailable");
  assert.equal(f.count("koolo_voice_admin_adjustments"),0);assert.equal(f.count("koolo_voice_wallets"),0);
 }finally{f.sql.close()}
});
test("session admin only and same-origin JSON write",async()=>{
 const f=setup();try{
  const cookie="a".repeat(43),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(cookie))),x=>x.toString(16).padStart(2,"0")).join("");
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,1,?)").run(hash,"member",Math.floor(Date.now()/1000)+600);
  const ctx=(method="GET",origin="https://koolo.app",withCookie=true)=>({request:new Request("https://koolo.app/api/usage/voice-credits?q=member",{method,headers:{Origin:origin,"Content-Type":"application/json",...(withCookie?{Cookie:"__Host-crew_session="+cookie}:{})},...(method==="POST"?{body:JSON.stringify(f.input())}:{})}),env:{CREW_AUTH_DB:f.db,KOOLO_ADMIN_EMAILS:"admin@example.com"}});
  assert.equal((await adminVoiceCredits(ctx("GET","https://koolo.app",false))).status,401);
  assert.equal((await adminVoiceCredits(ctx())).status,403);
  assert.equal((await adminVoiceCredits(ctx("POST"))).status,403);
  f.sql.exec("UPDATE crew_auth_sessions SET user_id='admin'");
  assert.equal((await adminVoiceCredits(ctx("POST","https://evil.example"))).status,403);
  assert.equal((await adminVoiceCredits(ctx())).status,200);
  assert.equal((await adminVoiceCredits(ctx("POST"))).status,200);
  assert.equal(f.wallet().available,600);
 }finally{f.sql.close()}
});

test("authorized member browser supports empty and literal partial queries, with stable pages of 20",async()=>{
 const f=setup();try{
  const insert=f.sql.prepare("INSERT INTO crew_auth_users VALUES (?,?,1)");
  for(let n=1;n<=40;n++)insert.run("trial"+String(n).padStart(2,"0"),n===29?"小林測試":"帳號 "+n);
  insert.run("literal","百分%_比");
  const cookie="q".repeat(43);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(cookie))),x=>x.toString(16).padStart(2,"0")).join("");
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,1,?)").run(hash,"member",Math.floor(Date.now()/1000)+600);
  const get=(q,page,authorized=true)=>adminVoiceCredits({
   request:new Request("https://koolo.app/api/usage/voice-credits?"+new URLSearchParams({q,...(page!==undefined?{page}:{})}),{headers:authorized?{Cookie:"__Host-crew_session="+cookie}:{}}),
   env:{CREW_AUTH_DB:f.db,KOOLO_ADMIN_EMAILS:"admin@example.com"},
  });
  assert.equal((await get("","1",false)).status,401);
  assert.equal((await get("","1")).status,403);
  f.sql.exec("UPDATE crew_auth_sessions SET user_id='admin'");
  f.sql.prepare("INSERT INTO crew_auth_identities VALUES ('google','g3','trial29',1)").run();
  f.sql.prepare("INSERT INTO crew_auth_verified_emails VALUES ('google','g3','LookUp-Special@example.com',1)").run();
  for(const page of ["0","-1","1.5","1e3","2x","99999999"])assert.equal((await get("",page)).status,400);
  assert.equal((await get("a".repeat(255),"1")).status,400);
  const read=async(q,page)=>{const res=await get(q,page);assert.equal(res.status,200);assert.match(res.headers.get("Cache-Control"),/private, no-store/);return res.json()};
  const day=freeQuotaDay(Date.now());
  const meter=f.sql.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_used_seconds,free_reserved_seconds,free_admin_offset_seconds) VALUES (?,?,0,?,?,?)");
  meter.run("metered:member:trial29",day,265,0,0);
  meter.run("metered:member:trial30",day,40,20,100);
  meter.run("metered:member:trial31",day,0,0,-600);
  meter.run("metered:member:trial32","2026-11-01",270,0,0);
  f.sql.prepare("INSERT INTO crew_guest_usage VALUES (?,1,?)").run("trial33",Math.floor(Date.now()/1000));
  const first=await read(" ","1"),second=await read("","2"),third=await read("","3");
  assert.deepEqual([first.pageSize,first.total,first.members.length,second.members.length,third.members.length],[20,44,20,20,4]);
  const ids=[...first.members,...second.members,...third.members].map(m=>m.userId);
  assert.equal(new Set(ids).size,44);assert.deepEqual(ids,[...ids].sort());
  assert.equal((await read("","99")).page,3);
  assert.equal((await read("小林","1")).members[0].userId,"trial29");
  assert.equal((await read("UP-spE","1")).members[0].email,"LookUp-Special@example.com");
  assert.equal((await read("IAL29","1")).members[0].userId,"trial29");
  assert.equal((await read("%_","1")).members[0].userId,"literal");
  assert.deepEqual(await read("missing","2"),{members:[],page:1,pageSize:20,total:0});
  assert.equal((await read("trial","2")).total,40);
  assert.deepEqual(Object.keys(first.members[0]).sort(),["availableSeconds","displayName","email","todayFree","userId"]);
  const rows=new Map([...first.members,...second.members,...third.members].map(m=>[m.userId,m]));
  for(const [id,used,remaining] of [["trial29",265,335],["trial30",40,140],["trial31",0,900],["trial32",0,600],["trial33",0,0]]){
   assert.deepEqual(rows.get(id).todayFree,{usedSeconds:used,remainingSeconds:remaining});
   assert.equal((await freeVoiceRolloutBalance({db:f.db,identity:"member:"+id})).availableSeconds,remaining);
  }
  assert.equal(first.freeVoice,undefined);
  assert.equal(first.history,undefined);
  const exact=await read("trial29");assert.equal(exact.members[0].userId,"trial29");assert.ok(exact.freeVoice);
  assert.deepEqual((await read("trial2")).members,[],"partial browse must not change exact selection");
  assert.equal(f.count("koolo_voice_admin_adjustments"),0);
  assert.equal(f.count("koolo_free_voice_admin_adjustments"),0);
 }finally{f.sql.close()}
});

test("free pack grant is self-only, server-priced, audited, idempotent and independent of payments",async()=>{
 const f=setup();try{
  const cookie="c".repeat(43),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(cookie))),x=>x.toString(16).padStart(2,"0")).join("");
  f.sql.prepare("INSERT INTO crew_auth_sessions VALUES (?,?,1,?)").run(hash,"member",Math.floor(Date.now()/1000)+600);
  const input={action:"self_grant",packId:"voice-30min-v1",operationId:crypto.randomUUID()};
  const ctx=(body=input,origin="https://koolo.app")=>({request:new Request("https://koolo.app/api/usage/voice-credits",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",Cookie:"__Host-crew_session="+cookie},body:JSON.stringify(body)}),env:{CREW_AUTH_DB:f.db,KOOLO_ADMIN_EMAILS:"admin@example.com"}});
  assert.equal((await adminVoiceCredits(ctx())).status,403);
  f.sql.exec("UPDATE crew_auth_sessions SET user_id='admin'");
  assert.equal((await adminVoiceCredits(ctx(input,"https://evil.example"))).status,403);
  for(const extra of [{userId:"member"},{deltaSeconds:99999},{packId:"invalid"}])assert.equal((await adminVoiceCredits(ctx({...input,...extra}))).status,400);
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"adjusted");
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"duplicate");
  assert.equal((await adminVoiceCredits(ctx({...input,packId:"voice-70min-v1"}))).status,409);
  const another={...input,packId:"voice-120min-v1",operationId:crypto.randomUUID()};
  assert.equal((await (await adminVoiceCredits(ctx(another))).json()).status,"adjusted");
  assert.equal((await (await adminVoiceCredits(ctx())).json()).status,"duplicate");
  assert.equal(f.sql.prepare("SELECT available_seconds FROM koolo_voice_wallets WHERE user_id='admin'").get().available_seconds,9000);
  assert.equal(f.wallet(),undefined);
  assert.equal(f.count("koolo_billing_orders"),0);
  assert.equal(f.count("koolo_voice_admin_adjustments"),2);
  assert.ok(f.sql.prepare("SELECT event_type,source_type FROM koolo_voice_credit_ledger").all().every(row=>row.event_type==="adjustment"&&row.source_type==="admin"));
 }finally{f.sql.close()}
});

test("admin sets exact remaining free seconds; real usage, paid wallet, isolation, retries and midnight",async()=>{
 const f=setup();try{
  const timestamp=Date.parse("2026-12-09T02:00:00Z"),day="2026-12-09",identity="member:member";
  const balance=(id=identity,t=timestamp)=>freeVoiceBalance({db:f.db,identity:id,timestamp:t});
  const input={action:"set_free_voice",userId:"member",operationId:crypto.randomUUID(),remainingSeconds:15,day};
  const set=(i=input,t=timestamp)=>setAdminFreeVoice({db:f.db,actorUserId:"admin",input:i,timestamp:t});
  assert.equal((await set()).status,"adjusted");
  assert.equal((await balance()).availableSeconds,15);
  const r=await reserveFreeVoice({db:f.db,identity,timestamp});
  assert.equal(r.status,"reserved");assert.equal(r.session.reservedSeconds,15);
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:60})).status,"conflict");
  assert.equal((await activateFreeVoice({db:f.db,identity,id:r.session.id,timestamp:timestamp+1000})).status,"active");
  assert.equal((await settleFreeVoice({db:f.db,identity,id:r.session.id,reason:"closed",timestamp:timestamp+16000})).status,"settled");
  assert.equal((await balance()).availableSeconds,0);
  assert.equal((await set()).status,"duplicate");assert.equal((await balance()).availableSeconds,0);
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:15})).status,"adjusted");
  assert.equal((await balance()).availableSeconds,15);
  assert.equal(f.sql.prepare("SELECT free_used_seconds FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:member'").get().free_used_seconds,15);
  assert.equal((await balance("member:other")).availableSeconds,600);
  assert.equal((await balance(identity,timestamp+86400000)).availableSeconds,600);
  assert.equal((await set(input,timestamp+86400000)).status,"conflict");
  assert.equal((await set({...input,operationId:crypto.randomUUID(),remainingSeconds:3001})).status,"invalid");
  assert.equal((await set({...input,operationId:crypto.randomUUID(),userId:"missing"})).status,"conflict");
  assert.equal(f.count("koolo_free_voice_admin_adjustments"),2);assert.equal(f.count("koolo_voice_wallets"),0);assert.equal(f.count("koolo_billing_orders"),0);
 }finally{f.sql.close()}
});

test("expanded admin allowance survives migration, reserves only 300s at a time and resets at midnight",async()=>{
 const f=setup(sql=>{
  sql.exec("INSERT INTO crew_auth_users VALUES ('existing','Existing',1); INSERT INTO koolo_free_voice_admin_adjustments VALUES ('old','old-write','existing','admin','2026-12-09',300,15,0,1)");
 });try{
  assert.deepEqual({...f.sql.prepare("SELECT before_seconds,after_seconds FROM koolo_free_voice_admin_adjustments WHERE id='old'").get()},{before_seconds:300,after_seconds:15});
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='trigger' AND name='koolo_account_link_apply'").get().n,1);
  assert.deepEqual(f.sql.prepare("PRAGMA foreign_key_check").all(),[]);
  const timestamp=Date.parse("2026-12-09T02:00:00Z"),day="2026-12-09",identity="member:member";
  const set=(remainingSeconds,operationId=crypto.randomUUID(),t=timestamp)=>setAdminFreeVoice({db:f.db,actorUserId:"admin",input:{action:"set_free_voice",userId:"member",operationId,remainingSeconds,day},timestamp:t});
  const balance=(t=timestamp,id=identity)=>freeVoiceBalance({db:f.db,identity:id,timestamp:t});
  const op=crypto.randomUUID();
  assert.deepEqual(await set(3000,op),{status:"adjusted",beforeSeconds:600,afterSeconds:3000});
  assert.deepEqual(await balance(),{status:"ready",day,dailySeconds:3000,usedSeconds:0,reservedSeconds:0,availableSeconds:3000});
  assert.equal((await reserveFreeVoice({db:f.db,identity,timestamp,maxSeconds:3000})).status,"invalid");
  const r=await reserveFreeVoice({db:f.db,identity,timestamp});
  assert.equal(r.status,"reserved");assert.equal(r.session.reservedSeconds,300);
  assert.equal((await balance()).availableSeconds,2700);
  assert.equal((await set(3000)).status,"conflict");
  assert.equal((await activateFreeVoice({db:f.db,identity,id:r.session.id,timestamp:timestamp+1000})).status,"active");
  assert.equal((await settleFreeVoice({db:f.db,identity,id:r.session.id,reason:"closed",timestamp:timestamp+301000})).status,"settled");
  assert.equal((await balance()).availableSeconds,2700);
  assert.equal((await set(3000,op)).status,"duplicate");assert.equal((await balance()).availableSeconds,2700);
  assert.deepEqual(await set(3000),{status:"adjusted",beforeSeconds:2700,afterSeconds:3000});
  assert.deepEqual(await balance(),{status:"ready",day,dailySeconds:3300,usedSeconds:300,reservedSeconds:0,availableSeconds:3000});
  assert.equal((await set(3001)).status,"invalid");
  assert.equal((await balance(timestamp,"member:other")).availableSeconds,600);
  assert.equal((await balance(timestamp,"guest:"+"a".repeat(64))).availableSeconds,180);
  assert.equal((await balance(timestamp+86400000)).availableSeconds,600);
  assert.deepEqual(await set(0),{status:"adjusted",beforeSeconds:3000,afterSeconds:0});
  assert.equal((await balance()).availableSeconds,0);
  assert.equal(f.sql.prepare("SELECT free_used_seconds FROM crew_guest_voice_usage WHERE visitor_hash='metered:member:member'").get().free_used_seconds,300);
  assert.equal(f.count("koolo_voice_wallets"),0);assert.equal(f.count("koolo_billing_orders"),0);
 }finally{f.sql.close()}
});

test("quota dashboard starts with all members, preserves paging on selection, and clears a partial search",async()=>{
 const {transformWithOxc}=await import("vite");
 const React=(await import("react")).default;
 const source=readFileSync(new URL("../web-spa/src/analytics/VoiceCreditAdminPanel.tsx",import.meta.url),"utf8");
 const {code}=await transformWithOxc(source.replace(/^import .*\n/gm,"").replace("export function ","function "),"panel.tsx",{jsx:{runtime:"classic"}});
 const slots=[],refs=[],effects=[],calls=[];
 let stateIndex=0,refIndex=0,didSearch;
 const useState=(initial)=>{
  const i=stateIndex++;if(!(i in slots))slots[i]=initial;
  return [slots[i],next=>{slots[i]=typeof next==="function"?next(slots[i]):next}];
 };
 const useRef=value=>refs[refIndex++]??={current:value};
 const useEffect=(init,[search])=>{if(search!==didSearch){effects.push(init);didSearch=search}};
 const row=n=>({userId:"user-"+n,displayName:"帳號 "+n,email:null,availableSeconds:0,todayFree:{usedSeconds:n===21?265:0,remainingSeconds:n===21?35:300}});
 let abort;
 const fetch=async url=>{
  const u=new URL(url,"https://koolo.app"),q=u.searchParams.get("q"),page=u.searchParams.get("page");
  calls.push([q,page]);
  return {ok:true,json:async()=>page?{members:q?[row(21)]:Array.from({length:page==="1"?20:1},(_,i)=>row(page==="1"?i+1:21)),page:Number(page),pageSize:20,total:q?1:21}:{members:[row(21)],history:[],freeVoice:null}};
 };
 const panel=new Function("React","useRef","useEffect","useState","fetch","formatPaidVoiceTime",code+"\nreturn VoiceCreditAdminPanel;")(React,useRef,useEffect,useState,fetch,String);
 function render(){
  stateIndex=0;refIndex=0;
  const tree=panel();
  for(const init of effects.splice(0)){abort?.();abort=init()}
  return tree;
 }
 function flatten(tree){
  return !React.isValidElement(tree)?[]:[tree,...React.Children.toArray(tree.props.children).flatMap(flatten)];
 }
 const flush=async()=>{render();await new Promise(setImmediate);return flatten(render())};
 const button=(items,label)=>items.find(x=>x.type==="button"&&x.props.children===label);
 const form=items=>items.find(x=>x.type==="form");
 const field=items=>items.find(x=>x.type==="input"&&x.props.type==="search");
 let nodes=await flush();
 assert.deepEqual(calls,[["","1"]]);
 assert.equal(button(nodes,"上一頁").props.disabled,true);
 button(nodes,"下一頁").props.onClick();nodes=await flush();
 assert.deepEqual(calls.at(-1),["","2"]);
 assert.equal(button(nodes,"下一頁").props.disabled,true);
 function words(node){return React.isValidElement(node)?React.Children.toArray(node.props.children).map(words).join(""):String(node??"")}
 const summary=words(nodes.find(x=>x.type==="button"&&x.key?.endsWith("user-21")));
 assert.match(summary,/今日免費已用 265.*免費剩餘 35.*付費餘額 0/);
 nodes.find(x=>x.type==="button"&&x.key?.endsWith("user-21")).props.onClick();
 nodes=await flush();assert.deepEqual(calls.at(-1),["user-21",null]);
 button(nodes,"返回會員列表").props.onClick();nodes=await flush();
 assert.deepEqual(calls.at(-1),["","2"]);
 field(nodes).props.onChange({target:{value:"21"}});
 form(flatten(render())).props.onSubmit({preventDefault(){}});
 nodes=await flush();assert.deepEqual(calls.at(-1),["21","1"]);
 assert.equal(button(nodes,"下一頁"),undefined);
 field(nodes).props.onChange({target:{value:""}});await flush();
 assert.deepEqual(calls.at(-1),["","1"]);
 abort?.();
});
