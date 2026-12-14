import {spendableVoiceSeconds} from "./koolo-voice-expiry.mjs";
// Restricted, real-account acceptance. Existing auth/ACL, no new secret or schema.
import {paymentTestOwner} from "./koolo-ecpay-live-test.mjs";
import {createGuestTicket} from "./crew-guest-ticket.mjs";
import {memberTicket,selectGuestGeminiKey,mintToken} from "../functions/api/guest/token.js";
import {freeQuotaDay,readFreeQuotaPolicy,reserveVoiceCapacity,releaseVoiceCapacity} from "./free-quota.mjs";
import {freeVoiceBalance,reserveFreeVoice,activateFreeVoice,settleFreeVoice,claimFreeVoiceRelay,adminMeterSigner} from "./free-voice-meter.mjs";
import {reserveVoiceSession,activateVoiceSession,settleVoiceSession} from "./koolo-voice-sessions.mjs";
import {openMeteredRelay,meterError,METER_PROTOCOL} from "./koolo-metered-relay.mjs";
const HOST="https://koolo.app";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
const signer=adminMeterSigner;
const mint=(key,now,deadline)=>mintToken(key,now,false,false,undefined,false,deadline);
export const paidKey=env=>typeof env?.KOOLO_PAID_GEMINI_KEY==="string"&&env.KOOLO_PAID_GEMINI_KEY.trim().length>=15?env.KOOLO_PAID_GEMINI_KEY.trim():null;
const limit=(request,cap)=>{const value=new URL(request.url).searchParams.get("seconds");if(value===null)return cap;return /^\d{1,3}$/.test(value)&&Number(value)>=5&&Number(value)<=cap?Number(value):null};
export async function paidBalance(db,userId){
 const row=await db.prepare("SELECT "+spendableVoiceSeconds("koolo_voice_wallets","?")+" AS available_seconds,reserved_seconds FROM koolo_voice_wallets WHERE user_id=?").bind(Math.floor(Date.now()/1000),userId).first();
 return {availableSeconds:row?.available_seconds??0,reservedSeconds:row?.reserved_seconds??0};
}
export async function adminMeterStatus(ctx){
 const owner=await paymentTestOwner(ctx);if(owner.error)return owner.error;
 const {db,uid}=owner;
 if(ctx.request.method==="POST"){
  if(ctx.request.headers.get("Origin")!==HOST||!signer(ctx.env))return meterError(403);
  // Different HMAC domain from the ordinary member ticket. Cannot be used
  // on the legacy guest token route, nor minted by an ordinary account.
  return reply({ticket:await createGuestTicket(uid,signer(ctx.env))});
 }
 if(ctx.request.method!=="GET")return meterError(405);
 try{return reply({free:await freeVoiceBalance({db,identity:"member:"+uid}),paid:await paidBalance(db,uid),paidReady:Boolean(paidKey(ctx.env)),freeReady:Boolean(signer(ctx.env))})}catch{return meterError()}
}
export async function adminPaidSocket(ctx){
 const request=ctx.request;
 if(request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket"||request.headers.get("Origin")!==HOST)return meterError(403);
 const a=await paymentTestOwner(ctx);if(a.error)return a.error;
 const {db,uid:userId}=a,key=paidKey(ctx.env),maxSeconds=limit(request,600);
 if(!key||!maxSeconds)return meterError();
 const r=await reserveVoiceSession({db,userId,maxSeconds});
 if(r.status!=="reserved")return meterError(r.status==="insufficient_or_busy"?409:503);
 const id=r.session.id;
 return openMeteredRelay({key,lease:r.session,ctx,mint,usageDataset:ctx.env.ANALYTICS_ENGINE,usageSource:"paid",activate:timestamp=>activateVoiceSession({db,userId,id,timestamp}),settle:(reason,timestamp)=>settleVoiceSession({db,userId,id,reason,timestamp}),readBalance:()=>paidBalance(db,userId)});
}
export async function adminFreeSocket({request,env,ctx}){
 if(request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket"||request.headers.get("Origin")!==HOST)return meterError(403);
 const offered=(request.headers.get("Sec-WebSocket-Protocol")||"").split(",").map(x=>x.trim());
 const ticket=offered.find(x=>x.startsWith("ticket."))?.slice(7),secret=signer(env),maxSeconds=limit(request,300),db=env.CREW_AUTH_DB;
 if(!offered.includes(METER_PROTOCOL)||!secret||!maxSeconds||!db||env.GUEST_TRIAL_ENABLED!=="1"||env.GUEST_DAILY_QUOTAS_V2!=="1")return meterError(403);
 const member=await memberTicket(ticket,secret);
 if(!member)return meterError(403);
 let policy,key;
 try{
  policy=await readFreeQuotaPolicy(env);if(!policy.enabled)return meterError();
  if((await env.GUEST_TRIAL_RATE_LIMITER.limit({key:"crew-public-guest"}))?.success!==true)return meterError(429);
  key=selectGuestGeminiKey(env);
  const claim=await db.prepare("INSERT OR IGNORE INTO crew_guest_ticket_claims(nonce,user_id,claimed_at) VALUES(?,?,?)").bind(member.nonce,member.userId,Math.floor(Date.now()/1000)).run();
  if(claim.meta?.changes!==1)return meterError(409);
 }catch{return meterError()}
 const identity="member:"+member.userId,day=freeQuotaDay();
 try{if(!await reserveVoiceCapacity(db,day,policy.voiceCap))return meterError(429)}catch{return meterError()}
 const r=await reserveFreeVoice({db,identity,maxSeconds});
 if(r.status!=="reserved"){await releaseVoiceCapacity(db,day).catch(()=>{});return meterError(r.status==="insufficient_or_busy"?409:503)}
 const id=r.session.id;
 const claimed=await claimFreeVoiceRelay({db,identity,id});
 if(!claimed){await settleFreeVoice({db,identity,id,reason:"connect_failed",unclaimedOnly:true}).catch(()=>{});await releaseVoiceCapacity(db,day).catch(()=>{});return meterError()}
 return openMeteredRelay({key,lease:claimed,ctx,mint,usageDataset:env.ANALYTICS_ENGINE,usageSource:"free",protocol:true,activate:timestamp=>activateFreeVoice({db,identity,id,timestamp}),settle:(reason,timestamp)=>settleFreeVoice({db,identity,id,reason,timestamp}),readBalance:()=>freeVoiceBalance({db,identity}),releaseUnissued:()=>releaseVoiceCapacity(db,day)});
}
