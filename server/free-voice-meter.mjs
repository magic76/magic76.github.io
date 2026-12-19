// Internal, trusted transport accounting. Never accept a browser-reported start/stop
// or duration. Legacy guest token issuance and its count limits are not changed.
import {freeQuotaDay} from "./free-quota.mjs";
export const FREE_VOICE_GUEST_SECONDS=180;
export const FREE_VOICE_MEMBER_SECONDS=600;
// Existing manual overrides store their offset against the original 300-second baseline.
export const FREE_VOICE_OVERRIDE_BASE_SECONDS=300;
export const ADMIN_FREE_VOICE_MAX_SECONDS=3000;
// Public seconds-mode release gate shared by Pages and Guest Worker.
// A rollback must deploy both targets; never expose both grant paths together.
export const FREE_VOICE_TIME_PUBLIC=true;
export const adminMeterSigner=env=>typeof env?.CREW_GUEST_TICKET_SECRET==="string"&&env.CREW_GUEST_TICKET_SECRET.length>=32?env.CREW_GUEST_TICKET_SECRET+":admin-metered-voice-v1":null;
const CONNECT_WINDOW_MS=30000;
export const FREE_VOICE_STALE_GRACE_MS=60000;
const validTime=t=>Number.isSafeInteger(t)&&t>=0&&t<=8640000000000000-86400000;
const validIdentity=id=>typeof id==="string"&&/^(guest:[0-9a-f]{64}|member:[A-Za-z0-9_-]{1,128})$/.test(id);
const key=id=>"metered:"+id;
const limit=id=>id.startsWith("member:")?FREE_VOICE_MEMBER_SECONDS:FREE_VOICE_GUEST_SECONDS;
const maxRemaining=id=>id.startsWith("member:")?ADMIN_FREE_VOICE_MAX_SECONDS:FREE_VOICE_GUEST_SECONDS;
const dayEnd=day=>Date.parse(day+"T00:00:00+08:00")+86400000;
const changed=r=>r?.meta?.changes;
const select="SELECT window_id,quota_day,deadline,ready,meter_reserved_seconds,meter_started_ms,meter_used_seconds FROM crew_guest_voice_windows WHERE identity=? AND window_id=?";
const session=r=>({id:r.window_id,day:r.quota_day,state:["reserved","active","settled"][r.ready],deadlineMs:r.deadline,reservedSeconds:r.meter_reserved_seconds,usedSeconds:r.meter_used_seconds});
const validId=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);

// SQL fragments are built only from repository-owned column references, not request data.
export const freeVoiceOverrideSql=(user,day,offset)=>"(COALESCE("+offset+",0)<>0 OR EXISTS(SELECT 1 FROM koolo_free_voice_admin_adjustments a WHERE a.user_id="+user+" AND a.quota_day="+day+"))";
export const memberVoiceBaseSql=(user,day,offset)=>"(CASE WHEN "+freeVoiceOverrideSql(user,day,offset)+" THEN "+FREE_VOICE_OVERRIDE_BASE_SECONDS+" ELSE "+FREE_VOICE_MEMBER_SECONDS+" END)";

function balanceFromUsage(row,identity,day){
 const base=identity.startsWith("member:")&&(row?.has_admin_override||row?.free_admin_offset_seconds)?FREE_VOICE_OVERRIDE_BASE_SECONDS:limit(identity);
 const actual=row?.free_used_seconds??0,offset=row?.free_admin_offset_seconds??0,reserved=row?.free_reserved_seconds??0;
 if(!Number.isSafeInteger(actual)||actual<0||!Number.isSafeInteger(offset))return {status:"unavailable"};
 // Represent a negative member offset as added allowance, rather than negative usage.
 // The 3000-second limit applies to remaining plus reserved time, not lifetime daily usage.
 const extra=identity.startsWith("member:")?Math.max(0,-offset):0;
 const dailySeconds=base+extra,used=actual+offset+extra;
 if(!Number.isSafeInteger(dailySeconds)||!Number.isSafeInteger(used)||!Number.isSafeInteger(reserved)||used<0||reserved<0||used+reserved>dailySeconds||dailySeconds-used>maxRemaining(identity))return {status:"unavailable"};
 return {status:"ready",day,dailySeconds,usedSeconds:used,reservedSeconds:reserved,availableSeconds:dailySeconds-used-reserved};
}

/** Read-only presentation from the same quota rules; usage excludes admin offsets. */
export function freeVoiceMemberSummary(row,userId,day){
 const identity="member:"+userId;
 if(!validIdentity(identity))return null;
 const balance=balanceFromUsage(row,identity,day);
 if(balance.status!=="ready")return null;
 return {usedSeconds:row.free_used_seconds??0,remainingSeconds:row.legacy_used>0?0:balance.availableSeconds};
}

export async function freeVoiceBalance({db,identity,timestamp=Date.now()}){
 if(!db||!validIdentity(identity)||!validTime(timestamp))return {status:"invalid"};
 const day=freeQuotaDay(timestamp);
 try{
  const r=await db.prepare("SELECT free_used_seconds,free_reserved_seconds,free_admin_offset_seconds"+(identity.startsWith("member:")?","+freeVoiceOverrideSql("substr(visitor_hash,16)","day","free_admin_offset_seconds")+" AS has_admin_override":"")+" FROM crew_guest_voice_usage WHERE visitor_hash=? AND day=?").bind(key(identity),day).first();
  return balanceFromUsage(r,identity,day);
 }catch{return {status:"unavailable"}}
}

// Only the same member's latest, settled, previously active window can
// supply a continuation deadline. Read before reserve; the batch rechecks it.
export async function settledFreeVoiceDeadline({db,identity,previousId,timestamp=Date.now()}){
 if(!db||!validIdentity(identity)||!identity.startsWith("member:")||!validId(previousId)||!validTime(timestamp))return null;
 const r=await db.prepare("SELECT deadline FROM crew_guest_voice_windows WHERE identity=? AND window_id=? AND quota_day=? AND ready=2 AND meter_started_ms IS NOT NULL AND deadline>?")
  .bind(key(identity),previousId,freeQuotaDay(timestamp),timestamp).first();
 return validTime(r?.deadline)?r.deadline:null;
}

// One unsettled segment per identity, separate from legacy recovery windows.
// Reserving and moving quota are one D1 batch; no new table or credential.
export async function reserveFreeVoice({db,identity,timestamp=Date.now(),maxSeconds=300,previousId=null,hardDeadline=null}){
 if(!db||!validIdentity(identity)||!validTime(timestamp)||!Number.isSafeInteger(maxSeconds)||maxSeconds<1||maxSeconds>300)return {status:"invalid"};
 if(previousId!==null?(!validId(previousId)||!identity.startsWith("member:")||!validTime(hardDeadline)||hardDeadline<=timestamp):hardDeadline!==null)return {status:"invalid"};
 const day=freeQuotaDay(timestamp),k=key(identity),cutoff=Math.min(dayEnd(day),hardDeadline??Infinity);
 const cap=Math.min(maxSeconds,Math.floor((cutoff-timestamp)/1000));
 if(cap<1)return {status:"day_boundary"};
 const deadline=Math.min(timestamp+CONNECT_WINDOW_MS,cutoff);
 const base=identity.startsWith("member:")?memberVoiceBaseSql("substr(visitor_hash,16)","day","free_admin_offset_seconds"):String(FREE_VOICE_GUEST_SECONDS);
 const attempt=async()=>{
  const id=crypto.randomUUID();
  const rows=await db.batch([
   db.prepare("INSERT OR IGNORE INTO crew_guest_voice_usage(visitor_hash,day,used) VALUES(?,?,0)").bind(k,day),
   db.prepare("INSERT INTO crew_guest_voice_windows(identity,window_id,deadline,ready,reissues,quota_day,meter_reserved_seconds,meter_started_ms,meter_settlement_id,meter_used_seconds) SELECT ?,?,?,0,0,?,MIN(?,"+base+"-free_used_seconds-free_admin_offset_seconds-free_reserved_seconds),NULL,NULL,NULL FROM crew_guest_voice_usage WHERE visitor_hash=? AND day=? AND free_reserved_seconds=0 AND free_used_seconds+free_admin_offset_seconds>="+base+"-? AND free_used_seconds+free_admin_offset_seconds<"+base+" AND (? IS NULL OR EXISTS(SELECT 1 FROM crew_guest_voice_windows w WHERE w.identity=? AND w.window_id=? AND w.quota_day=? AND w.ready=2 AND w.meter_started_ms IS NOT NULL AND w.deadline=?)) ON CONFLICT(identity) DO UPDATE SET window_id=excluded.window_id,deadline=excluded.deadline,ready=0,reissues=0,quota_day=excluded.quota_day,meter_reserved_seconds=excluded.meter_reserved_seconds,meter_started_ms=NULL,meter_settlement_id=NULL,meter_used_seconds=NULL WHERE crew_guest_voice_windows.ready=2").bind(k,id,deadline,day,cap,k,day,maxRemaining(identity),previousId,k,previousId,day,hardDeadline),
   db.prepare("UPDATE crew_guest_voice_usage SET free_reserved_seconds=free_reserved_seconds+(SELECT meter_reserved_seconds FROM crew_guest_voice_windows WHERE identity=? AND window_id=?) WHERE visitor_hash=? AND day=? AND EXISTS(SELECT 1 FROM crew_guest_voice_windows WHERE identity=? AND window_id=? AND quota_day=?)").bind(k,id,k,day,k,id,day),
   db.prepare(select).bind(k,id)
  ]);
  const row=rows[3]?.results?.[0];
  if(changed(rows[1])===0&&changed(rows[2])===0&&!row)return {status:"insufficient_or_busy"};
  return row&&changed(rows[1])===1&&changed(rows[2])===1?{status:"reserved",session:session(row)}:{status:"unavailable"};
 };
 try{
  const first=await attempt();
  if(first.status!=="insufficient_or_busy"||previousId!==null)return first;
  const recovered=await recoverExpiredFreeVoice({db,identity,timestamp});
  if(recovered.status==="unavailable")return {status:"unavailable"};
  if(recovered.status==="settled"||recovered.status==="duplicate")return attempt();
  return first;
 }catch{return {status:"unavailable"}}
}

// Invoke only after the trusted upstream has acknowledged setup. The deadline
// is bounded by both the reserved allowance and the end of its Taipei day.
export async function activateFreeVoice({db,identity,id,timestamp=Date.now(),hardDeadline=null}){
 if(!db||!validIdentity(identity)||!validId(id)||!validTime(timestamp))return {status:"invalid"};
 if(hardDeadline!==null&&(!validTime(hardDeadline)||hardDeadline<=timestamp))return {status:"conflict"};
 const day=freeQuotaDay(timestamp),k=key(identity);
 try{
  const rows=await db.batch([
   db.prepare("UPDATE crew_guest_voice_windows SET ready=1,meter_started_ms=?,deadline=MIN(?+meter_reserved_seconds*1000,?) WHERE identity=? AND window_id=? AND quota_day=? AND ready=0 AND meter_reserved_seconds>0 AND deadline>?").bind(timestamp,timestamp,Math.min(dayEnd(day),hardDeadline??Infinity),k,id,day,timestamp),
   db.prepare(select).bind(k,id)
  ]);
  const row=rows[1]?.results?.[0];
  return changed(rows[0])===1&&row?{status:"active",session:session(row)}:{status:"conflict"};
 }catch{return {status:"unavailable"}}
}

// Call only after both upstream sockets are definitively closed (or a verified
// provider cutoff). A client message/timeout alone is NOT closure evidence.
// If a transport dies without proof, retain the reservation; never refund it
// or issue another segment merely because the browser says it disconnected.
export async function settleFreeVoice({db,identity,id,reason,timestamp=Date.now(),unclaimedOnly=false}){
 if(!db||!validIdentity(identity)||!validId(id)||!validTime(timestamp)||!["closed","connect_failed","expired"].includes(reason))return {status:"invalid"};
 const k=key(identity),operation=crypto.randomUUID();
 try{
  const rows=await db.batch([
   db.prepare("UPDATE crew_guest_voice_windows SET ready=2,meter_used_seconds=CASE WHEN meter_started_ms IS NULL THEN 0 ELSE MIN(meter_reserved_seconds,MAX(0,CAST((MIN(?,deadline)-meter_started_ms)/1000 AS INTEGER))) END,meter_settlement_id=? WHERE identity=? AND window_id=? AND quota_day IS NOT NULL AND meter_reserved_seconds>0 AND (?=0 OR (ready=0 AND reissues=0)) AND ((?='closed' AND ready=1 AND meter_started_ms<=?) OR (?='connect_failed' AND ready=0) OR (?='expired' AND ready IN (0,1) AND deadline<=?))").bind(timestamp,operation,k,id,Number(unclaimedOnly),reason,timestamp,reason,reason,timestamp),
   db.prepare("UPDATE crew_guest_voice_usage SET free_used_seconds=free_used_seconds+(SELECT meter_used_seconds FROM crew_guest_voice_windows WHERE identity=? AND meter_settlement_id=?),free_reserved_seconds=free_reserved_seconds-(SELECT meter_reserved_seconds FROM crew_guest_voice_windows WHERE identity=? AND meter_settlement_id=?) WHERE visitor_hash=? AND day=(SELECT quota_day FROM crew_guest_voice_windows WHERE identity=? AND meter_settlement_id=?)").bind(k,operation,k,operation,k,k,operation),
   db.prepare(select).bind(k,id)
  ]);
  const row=rows[2]?.results?.[0];
  if(!row)return {status:"not_found"};
  if(changed(rows[0])===0)return {status:row.ready===2?"duplicate":"conflict",session:session(row)};
  return changed(rows[0])===1&&changed(rows[1])===1?{status:"settled",session:session(row)}:{status:"unavailable"};
 }catch{return {status:"unavailable"}}
}

// An authorized grant is a short-lived reservation, not a Gemini credential.
// Redemption and stale-unredeemed recovery race on the same D1 row.
export async function claimFreeVoiceRelay({db,identity,id,timestamp=Date.now()}){
 if(!db||!validIdentity(identity)||!validId(id)||!validTime(timestamp))return null;
 const k=key(identity);
 try{
  const rows=await db.batch([
   db.prepare("UPDATE crew_guest_voice_windows SET reissues=1 WHERE identity=? AND window_id=? AND ready=0 AND reissues=0 AND quota_day IS NOT NULL AND deadline>?").bind(k,id,timestamp),
   db.prepare(select).bind(k,id)
  ]);
  return changed(rows[0])===1&&rows[1]?.results?.[0]?session(rows[1].results[0]):null;
 }catch{return null}
}
export async function releaseUnclaimedFreeVoice({db,identity,timestamp=Date.now()}){
 if(!db||!validIdentity(identity)||!validTime(timestamp))return {status:"invalid"};
 try{
  const row=await db.prepare("SELECT window_id FROM crew_guest_voice_windows WHERE identity=? AND ready=0 AND reissues=0 AND quota_day IS NOT NULL AND deadline<=?").bind(key(identity),timestamp).first();
  if(!row)return {status:"none"};
  return settleFreeVoice({db,identity,id:row.window_id,reason:"expired",timestamp,unclaimedOnly:true});
 }catch{return {status:"unavailable"}}
}

// Recover a claimed or active free window stranded past its deadline + grace
// (e.g. isolate eviction after claimFreeVoiceRelay or activateFreeVoice).
export async function recoverExpiredFreeVoice({db,identity,timestamp=Date.now(),graceMs=FREE_VOICE_STALE_GRACE_MS}){
 if(!db||!validIdentity(identity)||!validTime(timestamp)||!Number.isSafeInteger(graceMs)||graceMs<0)return {status:"invalid"};
 try{
  const row=await db.prepare("SELECT window_id FROM crew_guest_voice_windows WHERE identity=? AND ready IN (0,1) AND quota_day IS NOT NULL AND deadline+?<=?").bind(key(identity),graceMs,timestamp).first();
  if(!row)return {status:"none"};
  return settleFreeVoice({db,identity,id:row.window_id,reason:"expired",timestamp,unclaimedOnly:false});
 }catch{return {status:"unavailable"}}
}

// Do not grant a second daily allowance to users who already consumed a
// legacy grant on the cutover day. Admin canary calls use their actual meter.
export async function freeVoiceRolloutBalance({db,identity,timestamp=Date.now(),canary=false}){
 const result=await freeVoiceBalance({db,identity,timestamp});
 if(result.status!=="ready"||canary)return result;
 try{
  const day=freeQuotaDay(timestamp);
  const old=identity.startsWith("member:")
   ?await db.prepare("SELECT used FROM crew_guest_usage WHERE user_id=? AND updated_at>=?").bind(identity.slice(7),Math.floor((dayEnd(day)-86400000)/1000)).first()
   :await db.prepare("SELECT used FROM crew_guest_voice_usage WHERE visitor_hash=? AND day=?").bind(identity.slice(6),day).first();
  return Number(old?.used)>0?{...result,usedSeconds:result.dailySeconds-result.reservedSeconds,availableSeconds:0}:result;
 }catch{return {status:"unavailable"}}
}
