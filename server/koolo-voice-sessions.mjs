import {expireVoiceCredits} from "./koolo-voice-expiry.mjs";
// Internal accounting only. Never expose these primitives as client-controlled endpoints.
// A trusted transport must enforce the lease and attest connection/closure before use.
export const VOICE_PACK=Object.freeze({id:"voice-50min-v1",kind:"voice_pack",name:"Koolo 語音時間 50 分鐘",amountTwd:99,creditSeconds:3000});
export const VOICE_MAX_SECONDS=600;
export const VOICE_CONNECT_WINDOW_MS=30000;
export const VOICE_STALE_GRACE_MS=60000;
const validOwner=userId=>typeof userId==="string"&&userId.length>0;
const validTime=timestamp=>Number.isSafeInteger(timestamp)&&timestamp>=0&&timestamp<=Number.MAX_SAFE_INTEGER-600000;
const validId=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const seconds=timestamp=>Math.floor(timestamp/1000);
const changes=result=>result?.meta?.changes;
const sessionSelect="SELECT id,status,reserved_seconds,started_at_ms,deadline_ms,used_seconds,settlement_reason FROM koolo_voice_sessions WHERE id=? AND user_id=?";
const summary=row=>({id:row.id,state:row.status,reservedSeconds:row.reserved_seconds,deadlineMs:row.deadline_ms,usedSeconds:row.used_seconds,reason:row.settlement_reason});

// Lazy recovery for an open session stranded past its deadline + grace (e.g. isolate eviction).
export async function recoverExpiredVoiceSession({db,userId,timestamp=Date.now(),graceMs=VOICE_STALE_GRACE_MS}){
 if(!db||!validOwner(userId)||!validTime(timestamp)||!Number.isSafeInteger(graceMs)||graceMs<0)return {status:"invalid"};
 try{
  const rows=await db.batch([
   db.prepare("SELECT id FROM koolo_voice_sessions WHERE user_id=? AND status IN ('reserved','active') AND deadline_ms+?<=?").bind(userId,graceMs,timestamp)
  ]);
  const row=rows[0]?.results?.[0];
  if(!row)return {status:"none"};
  return settleVoiceSession({db,userId,id:row.id,reason:"expired",timestamp});
 }catch{return {status:"unavailable"}}
}

// No client-supplied reservation ID or debit. A fresh ID fences every write in this batch.
export async function reserveVoiceSession({db,userId,timestamp=Date.now(),maxSeconds=VOICE_MAX_SECONDS}){
 if(!db||!validOwner(userId)||!validTime(timestamp)||!Number.isSafeInteger(maxSeconds)||maxSeconds<1||maxSeconds>VOICE_MAX_SECONDS)return {status:"invalid"};
 const attempt=async()=>{
  const id=crypto.randomUUID(),deadline=timestamp+VOICE_CONNECT_WINDOW_MS,at=seconds(timestamp);
  const [, ...rows]=await db.batch([
   expireVoiceCredits(db,userId,at),
   db.prepare("INSERT INTO koolo_voice_sessions(id,user_id,reserved_seconds,status,created_at_ms,deadline_ms) SELECT ?,user_id,MIN(available_seconds,?),'reserved',?,? FROM koolo_voice_wallets WHERE user_id=? AND available_seconds>0 AND reserved_seconds=0 AND NOT EXISTS (SELECT 1 FROM koolo_voice_sessions WHERE user_id=? AND status IN ('reserved','active'))").bind(id,maxSeconds,timestamp,deadline,userId,userId),
   db.prepare("UPDATE koolo_voice_wallets SET available_seconds=available_seconds-(SELECT reserved_seconds FROM koolo_voice_sessions WHERE id=? AND user_id=?),reserved_seconds=reserved_seconds+(SELECT reserved_seconds FROM koolo_voice_sessions WHERE id=? AND user_id=?),version=version+1,updated_at=? WHERE user_id=? AND EXISTS (SELECT 1 FROM koolo_voice_sessions WHERE id=? AND user_id=?)").bind(id,userId,id,userId,at,userId,id,userId),
   db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT ?,user_id,'reserve',-reserved_seconds,reserved_seconds,'voice_session',id,? FROM koolo_voice_sessions WHERE id=? AND user_id=?").bind(crypto.randomUUID(),at,id,userId),
   db.prepare(sessionSelect).bind(id,userId)
  ]);
  const row=rows[3]?.results?.[0];
  if(changes(rows[0])===0&&changes(rows[1])===0&&changes(rows[2])===0&&!row)return {status:"insufficient_or_busy"};
  return row&&rows.slice(0,3).every(r=>changes(r)===1)?{status:"reserved",session:summary(row)}:{status:"unavailable"};
 };
 try{
  const first=await attempt();
  if(first.status!=="insufficient_or_busy")return first;
  const recovered=await recoverExpiredVoiceSession({db,userId,timestamp});
  if(recovered.status==="unavailable")return {status:"unavailable"};
  if(recovered.status==="settled"||recovered.status==="duplicate")return attempt();
  return first;
 }catch{return {status:"unavailable"}}
}

// Only the trusted transport, after verifying upstream readiness, may activate.
// Activation cannot extend an expired reservation or restart the clock.
export async function activateVoiceSession({db,userId,id,timestamp=Date.now()}){
 if(!db||!validOwner(userId)||!validId(id)||!validTime(timestamp))return {status:"invalid"};
 try{
  const rows=await db.batch([
   db.prepare("UPDATE koolo_voice_sessions SET status='active',started_at_ms=?,deadline_ms=?+reserved_seconds*1000 WHERE id=? AND user_id=? AND status='reserved' AND created_at_ms<=? AND deadline_ms>?").bind(timestamp,timestamp,id,userId,timestamp,timestamp),
   db.prepare(sessionSelect).bind(id,userId)
  ]);
  const row=rows[1]?.results?.[0];
  return changes(rows[0])===1&&row?{status:"active",session:summary(row)}:{status:"conflict"};
 }catch{return {status:"unavailable"}}
}

// A trusted closure or an upstream-enforced deadline is REQUIRED before settlement.
// Browser reports, browser timers and unverified token expiry are insufficient.
// An expired active segment uses the full reserved allowance. A never-connected
// reservation can release all seconds only when no upstream use can still occur.
export async function settleVoiceSession({db,userId,id,reason,timestamp=Date.now()}){
 if(!db||!validOwner(userId)||!validId(id)||!validTime(timestamp)||!["closed","expired","connect_failed"].includes(reason))return {status:"invalid"};
 const operation=crypto.randomUUID(),at=seconds(timestamp);
 try{
  const rows=await db.batch([
   db.prepare("UPDATE koolo_voice_sessions SET status='settled',settled_at_ms=?,used_seconds=CASE WHEN started_at_ms IS NULL THEN 0 ELSE MIN(reserved_seconds,MAX(0,CAST((?-started_at_ms)/1000 AS INTEGER))) END,settlement_id=?,settlement_reason=? WHERE id=? AND user_id=? AND status IN ('reserved','active') AND ? >= COALESCE(started_at_ms,created_at_ms) AND ((?='closed' AND status='active') OR (?='connect_failed' AND status='reserved') OR (?='expired' AND deadline_ms<=?))").bind(timestamp,timestamp,operation,reason,id,userId,timestamp,reason,reason,reason,timestamp),
   db.prepare("UPDATE koolo_voice_wallets SET available_seconds=available_seconds+(SELECT reserved_seconds-used_seconds FROM koolo_voice_sessions WHERE settlement_id=? AND user_id=?),reserved_seconds=reserved_seconds-(SELECT reserved_seconds FROM koolo_voice_sessions WHERE settlement_id=? AND user_id=?),version=version+1,updated_at=? WHERE user_id=? AND EXISTS (SELECT 1 FROM koolo_voice_sessions WHERE settlement_id=? AND user_id=?)").bind(operation,userId,operation,userId,at,userId,operation,userId),
   db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT ?,user_id,'consume',0,-used_seconds,'voice_session',id,? FROM koolo_voice_sessions WHERE settlement_id=? AND user_id=? AND used_seconds>0").bind(crypto.randomUUID(),at,operation,userId),
   db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT ?,user_id,'release',reserved_seconds-used_seconds,used_seconds-reserved_seconds,'voice_session',id,? FROM koolo_voice_sessions WHERE settlement_id=? AND user_id=? AND used_seconds<reserved_seconds").bind(crypto.randomUUID(),at,operation,userId),
   db.prepare(sessionSelect).bind(id,userId),
   expireVoiceCredits(db,userId,at)
  ]);
  const row=rows[4]?.results?.[0];
  if(!row)return {status:"not_found"};
  if(changes(rows[0])===0)return {status:row.status==="settled"?"duplicate":"conflict",session:summary(row)};
  const complete=changes(rows[0])===1&&changes(rows[1])===1&&changes(rows[2])===Number(row.used_seconds>0)&&changes(rows[3])===Number(row.used_seconds<row.reserved_seconds);
  return complete?{status:"settled",session:summary(row)}:{status:"unavailable"};
 }catch{return {status:"unavailable"}}
}
