import {authenticatedVoiceOwner} from "./koolo-voice-credits.mjs";
import {publicVoicePack} from "./koolo-voice-products.mjs";
import {freeVoiceRolloutBalance,FREE_VOICE_MEMBER_SECONDS,ADMIN_FREE_VOICE_MAX_SECONDS} from "./free-voice-meter.mjs";
import {freeQuotaDay} from "./free-quota.mjs";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const validUser=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(id);
const maxDelta=86400;
async function administrator(ctx){
 const auth=await authenticatedVoiceOwner(ctx);
 if(auth.error)return auth;
 const allow=new Set((ctx.env.KOOLO_ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean));
 const rows=await auth.db.prepare("SELECT v.email,EXISTS(SELECT 1 FROM crew_auth_identities j WHERE j.user_id=i.user_id AND j.provider='github') AS linked FROM crew_auth_identities i JOIN crew_auth_verified_emails v ON v.provider=i.provider AND v.provider_id=i.provider_id WHERE i.user_id=? AND i.provider='google'").bind(auth.userId).all();
 const allowed=rows.results?.find(r=>typeof r.email==="string"&&allow.has(r.email.toLowerCase()));
 if(!allowed)return {error:reply({error:"FORBIDDEN"},403)};
 if(allowed.linked){
  try{
   const raw=(ctx.request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-crew_session="))?.slice("__Host-crew_session=".length)||"";
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw))),x=>x.toString(16).padStart(2,"0")).join("");
   const marker=await auth.db.prepare("SELECT provider FROM crew_auth_session_providers WHERE token_hash=?").bind(hash).first();
   if(marker?.provider!=="google")return {error:reply({error:"FORBIDDEN"},403)};
  }catch{return {error:reply({error:"FORBIDDEN"},403)}}
 }
 return auth;
}
export async function findVoiceMembers(db,query){
 const rows=await db.prepare("SELECT u.id AS userId,u.display_name AS displayName,(SELECT MIN(v.email) FROM crew_auth_identities i JOIN crew_auth_verified_emails v ON v.provider=i.provider AND v.provider_id=i.provider_id WHERE i.user_id=u.id AND i.provider='google') AS email,COALESCE(w.available_seconds,0) AS availableSeconds,COALESCE(w.reserved_seconds,0) AS reservedSeconds,COALESCE(w.version,0) AS version,COALESCE((SELECT SUM(l.delta_available_seconds) FROM koolo_voice_credit_ledger l WHERE l.user_id=u.id AND l.event_type='topup'),0) AS purchasedSeconds,COALESCE((SELECT -SUM(l.delta_reserved_seconds) FROM koolo_voice_credit_ledger l WHERE l.user_id=u.id AND l.event_type='consume'),0) AS consumedSeconds FROM crew_auth_users u LEFT JOIN koolo_voice_wallets w ON w.user_id=u.id WHERE u.id=? OR EXISTS (SELECT 1 FROM crew_auth_identities i JOIN crew_auth_verified_emails v ON v.provider=i.provider AND v.provider_id=i.provider_id WHERE i.user_id=u.id AND i.provider='google' AND lower(v.email)=lower(?)) ORDER BY u.id LIMIT 20").bind(query,query).all();
 return rows.results;
}
async function history(db,userId){
 return (await db.prepare("SELECT id,actor_user_id AS actorUserId,reason,delta_seconds AS deltaSeconds,before_seconds AS beforeSeconds,after_seconds AS afterSeconds,created_at AS createdAt FROM koolo_voice_admin_adjustments WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50").bind(userId).all()).results;
}
export async function adjustVoiceCredit({db,actorUserId,input,now=Math.floor(Date.now()/1000)}){
 const {userId,operationId,deltaSeconds,expectedVersion,reason:rawReason}=input||{};
 const reason=typeof rawReason==="string"?rawReason.trim():"";
 if(!validUser(actorUserId)||!validUser(userId)||typeof operationId!=="string"||!uuid.test(operationId)||!Number.isSafeInteger(deltaSeconds)||deltaSeconds===0||Math.abs(deltaSeconds)>maxDelta||deltaSeconds%60!==0||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||!reason||reason.length>300)return {status:"invalid"};
 const ledgerId=crypto.randomUUID();
 try{
  const result=await db.batch([
   db.prepare("INSERT INTO koolo_voice_admin_adjustments(id,ledger_id,user_id,actor_user_id,reason,delta_seconds,before_seconds,after_seconds,expected_version,created_at) SELECT ?,?,u.id,?,?,?,COALESCE(w.available_seconds,0),COALESCE(w.available_seconds,0)+?,?,? FROM crew_auth_users u LEFT JOIN koolo_voice_wallets w ON w.user_id=u.id WHERE u.id=? AND COALESCE(w.version,0)=? AND COALESCE(w.available_seconds,0)+? BETWEEN 0 AND 9007199254740991 ON CONFLICT(id) DO NOTHING").bind(operationId,ledgerId,actorUserId,reason,deltaSeconds,deltaSeconds,expectedVersion,now,userId,expectedVersion,deltaSeconds),
   db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT ledger_id,user_id,'adjustment',delta_seconds,0,'admin',id,created_at FROM koolo_voice_admin_adjustments WHERE ledger_id=?").bind(ledgerId),
   db.prepare("INSERT INTO koolo_voice_wallets(user_id,available_seconds,reserved_seconds,version,updated_at) SELECT user_id,after_seconds,0,1,created_at FROM koolo_voice_admin_adjustments WHERE ledger_id=? ON CONFLICT(user_id) DO UPDATE SET available_seconds=excluded.available_seconds,version=koolo_voice_wallets.version+1,updated_at=excluded.updated_at").bind(ledgerId),
   db.prepare("SELECT id,user_id,actor_user_id,reason,delta_seconds,before_seconds,after_seconds,expected_version FROM koolo_voice_admin_adjustments WHERE id=?").bind(operationId)
  ]);
  const row=result[3]?.results?.[0],changes=result.slice(0,3).map(r=>r?.meta?.changes);
  if(!row)return {status:"conflict"};
  if(row.user_id!==userId||row.actor_user_id!==actorUserId||row.reason!==reason||row.delta_seconds!==deltaSeconds||row.expected_version!==expectedVersion)return {status:"conflict"};
  if(!changes.every(n=>n===1)&&!changes.every(n=>n===0))return {status:"unavailable"};
  return {status:changes[0]===1?"adjusted":"duplicate",beforeSeconds:row.before_seconds,afterSeconds:row.after_seconds};
 }catch{return {status:"unavailable"}}
}
// Absolute daily test allowance, not a wallet credit or fabricated usage.
// The audit insert and offset update share one D1 transaction with reservation admission.
export async function setAdminFreeVoice({db,actorUserId,input,timestamp=Date.now()}){
 const {userId,operationId,remainingSeconds,day}=input||{};
 if(!validUser(actorUserId)||!validUser(userId)||typeof operationId!=="string"||!uuid.test(operationId)||!Number.isSafeInteger(remainingSeconds)||remainingSeconds<0||remainingSeconds>ADMIN_FREE_VOICE_MAX_SECONDS||typeof day!=="string"||Object.keys(input).some(k=>!["action","userId","operationId","remainingSeconds","day"].includes(k)))return {status:"invalid"};
 if(day!==freeQuotaDay(timestamp))return {status:"conflict"};
 const key="metered:member:"+userId,writeId=crypto.randomUUID(),now=Math.floor(timestamp/1000),dayStart=Math.floor(Date.parse(day+"T00:00:00+08:00")/1000);
 try{
  const result=await db.batch([
   db.prepare("INSERT INTO koolo_free_voice_admin_adjustments(id,write_id,user_id,actor_user_id,quota_day,before_seconds,after_seconds,actual_used_seconds,created_at) SELECT ?,?,u.id,?,?,?-COALESCE(v.free_used_seconds,0)-COALESCE(v.free_admin_offset_seconds,0),?,COALESCE(v.free_used_seconds,0),? FROM crew_auth_users u LEFT JOIN crew_guest_voice_usage v ON v.visitor_hash=? AND v.day=? WHERE u.id=? AND COALESCE(v.free_reserved_seconds,0)=0 AND COALESCE(v.free_used_seconds,0)+COALESCE(v.free_admin_offset_seconds,0) BETWEEN ? AND ? AND NOT EXISTS (SELECT 1 FROM crew_guest_voice_windows WHERE identity=? AND ready<>2) AND NOT EXISTS (SELECT 1 FROM crew_guest_usage WHERE user_id=u.id AND used>0 AND updated_at>=?) ON CONFLICT(id) DO NOTHING").bind(operationId,writeId,actorUserId,day,FREE_VOICE_MEMBER_SECONDS,remainingSeconds,now,key,day,userId,FREE_VOICE_MEMBER_SECONDS-ADMIN_FREE_VOICE_MAX_SECONDS,FREE_VOICE_MEMBER_SECONDS,key,dayStart),
   db.prepare("INSERT INTO crew_guest_voice_usage(visitor_hash,day,used,free_admin_offset_seconds) SELECT ?,quota_day,0,?-after_seconds-actual_used_seconds FROM koolo_free_voice_admin_adjustments WHERE write_id=? ON CONFLICT(visitor_hash,day) DO UPDATE SET free_admin_offset_seconds=excluded.free_admin_offset_seconds").bind(key,FREE_VOICE_MEMBER_SECONDS,writeId),
   db.prepare("SELECT user_id,actor_user_id,quota_day,before_seconds,after_seconds FROM koolo_free_voice_admin_adjustments WHERE id=?").bind(operationId)
  ]);
  const row=result[2]?.results?.[0],changes=result.slice(0,2).map(r=>r?.meta?.changes);
  if(!row||row.user_id!==userId||row.actor_user_id!==actorUserId||row.quota_day!==day||row.after_seconds!==remainingSeconds)return {status:"conflict"};
  if(!changes.every(n=>n===1)&&!changes.every(n=>n===0))return {status:"unavailable"};
  return {status:changes[0]===1?"adjusted":"duplicate",beforeSeconds:row.before_seconds,afterSeconds:row.after_seconds};
 }catch{return {status:"unavailable"}}
}
async function freeVoiceDetails(db,userId){
 const balance=await freeVoiceRolloutBalance({db,identity:"member:"+userId});
 const history=(await db.prepare("SELECT id,actor_user_id AS actorUserId,quota_day AS day,before_seconds AS beforeSeconds,after_seconds AS afterSeconds,created_at AS createdAt FROM koolo_free_voice_admin_adjustments WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 50").bind(userId).all()).results;
 return {balance,history,maxRemainingSeconds:ADMIN_FREE_VOICE_MAX_SECONDS};
}
// Self-service acceptance is an audited adjustment, never a payment or top-up.
// The SKU and recipient are resolved on the server; retries retain the original wallet version.
async function grantOwnVoicePack(db,userId,input){
 const {packId,operationId}=input||{};
 const pack=typeof packId==="string"?publicVoicePack(packId):null;
 if(!pack||typeof operationId!=="string"||!uuid.test(operationId)||Object.keys(input).some(k=>!["action","packId","operationId"].includes(k)))return {status:"invalid"};
 const current=await db.prepare("SELECT COALESCE((SELECT expected_version FROM koolo_voice_admin_adjustments WHERE id=? AND user_id=? AND actor_user_id=?),(SELECT version FROM koolo_voice_wallets WHERE user_id=?),0) AS version").bind(operationId,userId,userId,userId).first();
 return adjustVoiceCredit({db,actorUserId:userId,input:{userId,operationId,deltaSeconds:pack.creditSeconds,expectedVersion:current?.version??0,reason:"管理員免費驗收："+pack.id}});
}
export async function adminVoiceCredits(ctx){
 try{
  const {request}=ctx;
  if(!["GET","POST"].includes(request.method))return reply({error:"METHOD_NOT_ALLOWED"},405);
  if(request.method==="POST"&&(request.headers.get("Origin")!==new URL(request.url).origin||!request.headers.get("Content-Type")?.startsWith("application/json")))return reply({error:"FORBIDDEN"},403);
  const auth=await administrator(ctx);if(auth.error)return auth.error;
  if(request.method==="GET"){
   const url=new URL(request.url),query=(url.searchParams.get("q")||"").trim();
   if(!query||query.length>254)return reply({error:"INVALID_QUERY"},400);
   const members=await findVoiceMembers(auth.db,query);
   // Only a selected exact account can retrieve its audit history.
   const selected=members.find(m=>m.userId===query);
   return reply({members,history:selected?await history(auth.db,selected.userId):[],freeVoice:selected?await freeVoiceDetails(auth.db,selected.userId):null});
  }
  if(Number(request.headers.get("Content-Length")||0)>4096)return reply({error:"INVALID_INPUT"},400);
  const raw=await request.text();if(raw.length>4096)return reply({error:"INVALID_INPUT"},400);
  let input;try{input=JSON.parse(raw)}catch{return reply({error:"INVALID_INPUT"},400)}
  const result=input?.action==="self_grant"?await grantOwnVoicePack(auth.db,auth.userId,input):input?.action==="set_free_voice"?await setAdminFreeVoice({db:auth.db,actorUserId:auth.userId,input}):await adjustVoiceCredit({db:auth.db,actorUserId:auth.userId,input});
  return reply(result,result.status==="invalid"?400:result.status==="conflict"?409:result.status==="unavailable"?503:200);
 }catch{return reply({error:"UNAVAILABLE"},503)}
}
