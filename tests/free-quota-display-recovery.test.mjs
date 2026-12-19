import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {stripTypeScriptTypes} from "node:module";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("free quota shows metered voice seconds separately from shared grants",()=>{
 const panel=read("web-spa/src/analytics/FreeQuotaPanel.tsx");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.ok(panel.includes("訪客每日免費 3 分鐘；登入會員每日免費 10 分鐘"));
 assert.ok(panel.includes("全站今日免費語音憑證核發"));
 assert.ok(panel.includes("免費通話（已結算）"));
 assert.ok(panel.includes("duration(data.guestVoiceSeconds)"));
 assert.ok(panel.includes("duration(data.memberVoiceSeconds)"));
 assert.ok(panel.includes("舊版相容文字端點"));
 assert.doesNotMatch(panel,/textCap|textUsed|guestVoiceUsed|memberVoiceUsed/);
 assert.ok(friend.includes("await live.start(grant)"));
});
test("quota report separates guest/member settled seconds, excludes reservations and legacy counts, and preserves text policy on save",async()=>{
 const source=read("functions/api/usage/report.ts");
 const start=source.indexOf("async function freeQuotaReport("),end=source.indexOf("// D1 is the accounting source",start);
 assert.ok(start>=0&&end>start);
 const sql=new DatabaseSync(":memory:");
 try{
  sql.exec("CREATE TABLE crew_free_quota_policy(id INTEGER PRIMARY KEY, enabled INTEGER,text_cap INTEGER,voice_cap INTEGER,updated_at INTEGER); INSERT INTO crew_free_quota_policy VALUES(1,1,1500,100,0); CREATE TABLE crew_guest_voice_daily(day TEXT,used INTEGER); CREATE TABLE crew_guest_voice_usage(visitor_hash TEXT,day TEXT,used INTEGER,free_used_seconds INTEGER,free_reserved_seconds INTEGER);");
  const day="2026-12-08";
  sql.prepare("INSERT INTO crew_guest_voice_daily VALUES(?,?)").run(day,43);
  const insert=sql.prepare("INSERT INTO crew_guest_voice_usage VALUES(?,?,?,?,?)");
  for(const row of [["metered:guest:a",day,0,65,10],["metered:guest:b",day,0,15,0],["metered:member:x",day,0,120,30],["legacy",day,50,100,0],["metered:member:y","2026-12-07",0,200,0]])insert.run(...row);
  const db={prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}},async first(){return sql.prepare(query).get()||null}}}};
  const ctx={URL,Date,taipeiReportDay:()=>day,respond:(body,status=200)=>({body,status})};
  vm.runInNewContext(stripTypeScriptTypes(source.slice(start,end))+";this.report=freeQuotaReport;this.update=updateFreeQuota;",ctx);
  const env={CREW_AUTH_DB:db};
  const report=await ctx.report(env);
  assert.equal(report.status,200);
  assert.deepEqual(JSON.parse(JSON.stringify(report.body)),{day,enabled:true,voiceCap:100,updatedAt:0,voiceUsed:43,guestVoiceSeconds:80,memberVoiceSeconds:120});
  const request=body=>new Request("https://koolo.app/api/usage/report?view=free-quota",{method:"POST",headers:{origin:"https://koolo.app","content-type":"application/json"},body:JSON.stringify(body)});
  assert.equal((await ctx.update(request({enabled:false,voiceCap:0}),env)).status,400);
  const result=await ctx.update(request({enabled:false,voiceCap:75}),env);
  assert.equal(result.status,200);
  assert.equal(result.body.enabled,false);
  assert.equal(result.body.voiceCap,75);
  assert.equal(sql.prepare("SELECT text_cap FROM crew_free_quota_policy WHERE id=1").get().text_cap,1500);
 }finally{sql.close()}
});
test("guest verification failures offer explicit recovery without minting a grant",()=>{
 const src=read("web-spa/src/live/GuestLiveStarter.tsx");
 assert.ok(src.includes('setVerificationFailed(true);setChallenge("")'));
 assert.ok(src.includes('setVerificationFailed(false);setChallenge(token)'));
 assert.ok(src.includes('phase==="ready"&&verificationFailed&&!challenge'));
 assert.ok(src.includes('invalidateGuestTrialConfig();setChallenge("");setVerificationFailed(false)'));
 assert.ok(src.includes('if(cancelled||!active.current)return;'));
});
