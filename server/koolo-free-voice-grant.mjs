import {isWordGameScope,validWordGameRequest} from "../web-spa/src/games/wordGameTools.mjs";
// Verified guest admission issues an encrypted, one-use relay grant, never a
// provider access token. The existing metered window is the redemption fence.
import {FREE_VOICE_TIME_PUBLIC,adminMeterSigner,freeVoiceRolloutBalance,reserveFreeVoice,settledFreeVoiceDeadline,releaseUnclaimedFreeVoice,recoverExpiredFreeVoice,claimFreeVoiceRelay,activateFreeVoice,settleFreeVoice} from "./free-voice-meter.mjs";
import {freeQuotaDay,readFreeQuotaPolicy,reserveVoiceCapacity,releaseVoiceCapacity} from "./free-quota.mjs";
import {openMeteredRelay,METER_PROTOCOL,meterError} from "./koolo-metered-relay.mjs";
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const json=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
const origins=new Set(["https://koolo.app","https://www.3sssi.com"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const identityPattern=/^(guest:[0-9a-f]{64}|member:[0-9a-f-]{36})$/i;
const tokenPrefix="koolo-relay-v1.";
// Secondary IP-only daily cap on anonymous metered voice grants to blunt UA rotation.
const GUEST_IP_VOICE_GRANTS_LIMIT=12;
async function cipherKey(env){
 const secret=env.CREW_GUEST_TICKET_SECRET;
 if(typeof secret!=="string"||secret.length<32)throw Error("SIGNER_UNAVAILABLE");
 return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",enc.encode(secret+":free-voice-relay-v1")),"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(body,env){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},await cipherKey(env),enc.encode(JSON.stringify(body)));
 return b64(iv)+"."+b64(new Uint8Array(data));
}
async function unseal(raw,env,{previousWindowProof=false}={}){
 if(typeof raw!=="string"||raw.length>2048||!/^[-_A-Za-z0-9]{16}\.[-_A-Za-z0-9]+$/.test(raw))return null;
 try{
  const [iv,data]=raw.split(".");
  const body=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(iv)},await cipherKey(env),bytes(data))));
  const now=Date.now();
  if(body?.v!==1||!identityPattern.test(body.identity)||!uuid.test(body.id)||!origins.has(body.origin)||!Number.isSafeInteger(body.exp)||(previousWindowProof?body.exp<=now-330000:body.exp<=now)||body.exp>now+30000||!/^\d{4}-\d{2}-\d{2}$/.test(body.day)||
   (body.reconnectable!==undefined&&(body.reconnectable!==true||!body.identity.startsWith("member:")||body.canary||body.discussion||body.wordGame!==undefined||body.teacherVisual!==null))||
   (body.resumeUntilMs!==undefined&&(!Number.isSafeInteger(body.resumeUntilMs)||body.resumeUntilMs<body.exp||body.reconnectable!==undefined||!body.identity.startsWith("member:")||body.canary||body.discussion))||
   typeof body.canary!=="boolean"||typeof body.discussion!=="boolean"||typeof body.auxiliary!=="boolean"||
   typeof body.friendMemory!=="boolean"||typeof body.learningFeedback!=="boolean"||
   (body.sessionRecall!==undefined&&(body.sessionRecall!==true||body.canary||body.discussion||body.wordGame!==undefined||body.teacherVisual==="assessment"))||
   ![null,"reply","course","reading","assessment"].includes(body.teacherVisual)||
   body.teacherVisual==="assessment"&&(!body.identity.startsWith("member:")||body.friendMemory||body.learningFeedback||body.auxiliary||body.discussion)||
   (body.sceneRoles!==undefined&&(!body.discussion||![2,3].includes(body.sceneRoles)))||
   (body.discussionAuxiliary!==undefined&&(body.discussionAuxiliary!==true||!body.discussion||body.sceneRoles!==undefined))||
   (body.wordGame!==undefined&&(!isWordGameScope(body.wordGame)||body.discussion||body.auxiliary||body.friendMemory||body.learningFeedback||body.teacherVisual!==null))||
   body.discussion&&(body.auxiliary||body.friendMemory||body.learningFeedback||body.teacherVisual!==null)||
   body.canary&&!body.identity.startsWith("member:"))return null;
  return body;
 }catch{return null}
}
const unavailable=()=>json({code:"TEMP_UNAVAILABLE"},503);
const exhausted=()=>json({code:"ALREADY_USED"},429);

// The caller has already validated origin, request shape and the applicable
// anonymous Turnstile policy. Member proof is always validated here. An
// ordinary member ticket cannot select the admin canary or bypass the release gate.
export async function issueFreeVoiceGrant({request,input,env,discussion=false,issueTextSession,memberTicket,fingerprint,scopes,publicEnabled=FREE_VOICE_TIME_PUBLIC}){
 const db=env.CREW_AUTH_DB,origin=new URL(request.url).origin,canary=input.meteredAdmin===true;
 if(!origins.has(origin)||!db||!input.meteredVoice||!publicEnabled&&!canary)return json({code:"VOICE_UPGRADE_REQUIRED"},409);
 if(input.wordGame!==undefined&&(discussion||!validWordGameRequest(input)||scopes.auxiliary||scopes.friendMemory||scopes.learningFeedback||scopes.teacherVisual))return json({code:"INVALID_SCOPE"},400);
 const sceneRoles=input.sceneRoles;
 if(sceneRoles!==undefined&&(!discussion||![2,3].includes(sceneRoles)))return json({code:"INVALID_SCOPE"},400);
 if(input.discussionAuxiliary!==undefined&&(input.discussionAuxiliary!==true||!discussion||sceneRoles!==undefined))return json({code:"INVALID_SCOPE"},400);
 let member=null,identity,ipKey=null;
 if(canary||scopes.teacherVisual==="assessment"||env.GUEST_REQUIRE_SIGNIN==="1"||Object.prototype.hasOwnProperty.call(input,"authTicket")){
  member=await memberTicket(input.authTicket,canary?adminMeterSigner(env):env.CREW_GUEST_TICKET_SECRET);
  if(!member)return json({code:"SIGNIN_REQUIRED"},401);
  identity="member:"+member.userId;
 }else{
  const ip=request.headers.get("cf-connecting-ip"),agent=request.headers.get("user-agent");
  if(!ip||!agent)return unavailable();
  identity="guest:"+await fingerprint(ip,agent,env.GUEST_TURNSTILE_SECRET);
  ipKey="ip:"+await fingerprint(ip,"ip-cap-v1",env.GUEST_TURNSTILE_SECRET);
 }
 const resuming=input.resumeFreeGrant!==undefined;
 const reconnectable=Boolean(member&&input.role==="teacher"&&!discussion&&!canary&&input.wordGame===undefined&&!scopes.teacherVisual&&!scopes.friendMemory&&!scopes.learningFeedback);
 if(resuming&&!reconnectable)return json({code:"INVALID_SCOPE"},400);
 let sessionRecall=input.sessionRecall===true&&!canary&&!discussion&&input.wordGame===undefined&&scopes.teacherVisual!=="assessment"&&["teacher","friend"].includes(input.role);
 let previousId=null,hardDeadline=null,lease,ipReservedDay=null;
 try{
  const policy=await readFreeQuotaPolicy(env);
  if(!policy.enabled)return unavailable();
  // Metered grants are fenced by admission policy, one unsettled D1 window
  // per identity, and the atomic daily provider-credential cap at redemption.
  // Do not reuse the legacy shared one-request-per-minute edge limiter:
  // a settled short call may immediately spend its remaining seconds, and
  // another visitor at the same edge must not appear to exhaust the day.
  // Account proof is consumed once even if subsequent provisioning fails.
  if(member){
   const claim=await db.prepare("INSERT OR IGNORE INTO crew_guest_ticket_claims(nonce,user_id,claimed_at) VALUES(?,?,?)").bind(member.nonce,member.userId,Math.floor(Date.now()/1000)).run();
   // A replayed proof is not evidence that the daily time is consumed.
   if(claim.meta?.changes!==1)return json({code:"TEMP_UNAVAILABLE"},429);
  }
  if(resuming){
   // A previous token identifies the window only. It cannot open a socket
   // now: redemption still enforces the original short token expiry.
   const raw=typeof input.resumeFreeGrant==="string"&&input.resumeFreeGrant.startsWith(tokenPrefix)&&input.resumeFreeGrant.endsWith(".0")
     ?input.resumeFreeGrant.slice(tokenPrefix.length,-2):null;
   const previous=await unseal(raw,env,{previousWindowProof:true});
   if(!previous?.reconnectable||previous.identity!==identity||previous.origin!==origin||previous.day!==freeQuotaDay()||
      previous.auxiliary!==(scopes.auxiliary===true))return json({code:"INVALID_SCOPE"},400);
   sessionRecall=previous.sessionRecall===true;
   previousId=previous.id;
   hardDeadline=await settledFreeVoiceDeadline({db,identity,previousId});
   if(hardDeadline===null)return unavailable();
  }else{
  const recovery=await releaseUnclaimedFreeVoice({db,identity});
  if(recovery.status==="unavailable")return unavailable();
  if(recovery.status==="none"){
   const expired=await recoverExpiredFreeVoice({db,identity});
   if(expired.status==="unavailable")return unavailable();
  }
  }
  const balance=await freeVoiceRolloutBalance({db,identity,canary});
  if(balance.status!=="ready")return unavailable();
  if(!balance.availableSeconds)return balance.reservedSeconds>0?unavailable():exhausted();
  const auxiliary=!discussion&&scopes.auxiliary===true,slots=sceneRoles??(discussion||auxiliary?2:1);
  const total=await db.prepare("SELECT used FROM crew_guest_voice_daily WHERE day=?").bind(freeQuotaDay()).first();
  const used=Number(total?.used)||0;
  if(used+slots>policy.voiceCap)return json({code:"DAILY_LIMIT"},429);
  // The third channel is silent and optional; do not deny two-role debate when only two slots remain.
  const discussionAuxiliary=input.discussionAuxiliary===true&&used+slots+1<=policy.voiceCap;
  if(ipKey){
   const day=freeQuotaDay();
   await db.prepare("INSERT OR IGNORE INTO crew_guest_voice_usage(visitor_hash,day,used) VALUES(?,?,0)").bind(ipKey,day).run();
   const ipGrant=await db.prepare("UPDATE crew_guest_voice_usage SET used=used+1 WHERE visitor_hash=? AND day=? AND used<?").bind(ipKey,day,GUEST_IP_VOICE_GRANTS_LIMIT).run();
   if(ipGrant.meta?.changes!==1)return json({code:"DAILY_LIMIT"},429);
   ipReservedDay=day;
  }
  const r=await reserveFreeVoice({db,identity,maxSeconds:discussion?180:300,previousId,hardDeadline});
  if(r.status!=="reserved"){
   if(ipReservedDay)await db.prepare("UPDATE crew_guest_voice_usage SET used=MAX(0,used-1) WHERE visitor_hash=? AND day=?").bind(ipKey,ipReservedDay).run().catch(()=>{});
   return unavailable();
  }
  lease=r.session;
  const issuedAt=Date.now();
  const body={v:1,identity,id:lease.id,day:lease.day,origin,exp:lease.deadlineMs,canary,discussion,auxiliary,...(resuming?{resumeUntilMs:hardDeadline}:reconnectable?{reconnectable:true}:{}),...(sceneRoles?{sceneRoles}:{}),...(discussionAuxiliary?{discussionAuxiliary:true}:{}),
   friendMemory:!discussion&&scopes.friendMemory===true,learningFeedback:!discussion&&scopes.learningFeedback===true,teacherVisual:discussion?null:scopes.teacherVisual||null,...(sessionRecall?{sessionRecall:true}:{}),...(input.wordGame?{wordGame:input.wordGame}:{})};
  const sealed=await seal(body,env);
  const token=tokenPrefix+sealed+".0",partner=tokenPrefix+sealed+".1";
  let translationSession;
  if(discussion&&!sceneRoles&&input.discussionAuxiliary!==true)try{translationSession=await issueTextSession?.(member)}catch{/* voice still available */}
  if(Date.now()>=lease.deadlineMs)throw Error("GRANT_EXPIRED");
  return json({token,...(auxiliary?{auxiliaryToken:partner}:discussionAuxiliary?{auxiliaryToken:token.slice(0,-1)+"2"}:{}),...(discussion?{partnerToken:partner,member:Boolean(member)}:{}),...(sceneRoles===3?{thirdToken:token.slice(0,-1)+"2"}:{}),
   ...(translationSession?{translationSession}:{}),model:"gemini-4-live",seconds:lease.reservedSeconds,
   issuedAt:new Date(issuedAt).toISOString(),expiresAt:new Date(lease.deadlineMs+lease.reservedSeconds*1000).toISOString(),meteredVoice:true,
   ...(member&&!canary&&!discussion&&balance.availableSeconds>lease.reservedSeconds?{freeContinuation:true}:{}),
   ...(body.sessionRecall?{sessionRecall:true}:{}),...(body.friendMemory?{friendMemory:true}:{}),...(body.learningFeedback?{learningFeedback:true}:{}),...(body.teacherVisual?{teacherVisual:body.teacherVisual}:{}),...(body.wordGame?{wordGame:body.wordGame}:{})});
 }catch{
  if(ipReservedDay)await db.prepare("UPDATE crew_guest_voice_usage SET used=MAX(0,used-1) WHERE visitor_hash=? AND day=?").bind(ipKey,ipReservedDay).run().catch(()=>{});
  if(lease)await settleFreeVoice({db,identity,id:lease.id,reason:"connect_failed",unclaimedOnly:true}).catch(()=>{});
  return unavailable();
 }
}

// Only this Worker redeems the grant. Once claimed, it never sends Gemini
// credentials to the client. Both channels live inside this same upgrade.
export async function publicFreeVoiceSocket({request,env,ctx,deps,publicEnabled=FREE_VOICE_TIME_PUBLIC,openRelay=openMeteredRelay}){
 const origin=request.headers.get("Origin"),db=env.CREW_AUTH_DB;
 if(request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket"||!origins.has(origin)||!db||
  env.GUEST_TRIAL_ENABLED!=="1"||env.GUEST_DAILY_QUOTAS_V2!=="1")return meterError(403);
 const offered=(request.headers.get("Sec-WebSocket-Protocol")||"").split(",").map(x=>x.trim());
 if(!offered.includes(METER_PROTOCOL))return meterError(403);
 const body=await unseal(offered.find(x=>x.startsWith("grant."))?.slice(6),env);
 if(!body||body.origin!==origin||!publicEnabled&&!body.canary)return meterError(403);
 if(body.identity.startsWith("guest:")){
  const ip=request.headers.get("cf-connecting-ip"),agent=request.headers.get("user-agent");
  if(!ip||!agent||body.identity!=="guest:"+await deps.fingerprint(ip,agent,env.GUEST_TURNSTILE_SECRET))return meterError(403);
 }
 const {identity,id,day}=body;
 let key,policy;
 try{policy=await readFreeQuotaPolicy(env);if(!policy.enabled)return meterError();key=deps.selectGuestGeminiKey(env)}catch{return meterError()}
 const lease=await claimFreeVoiceRelay({db,identity,id});
 if(!lease||lease.day!==day)return meterError(409);
 const settle=(reason,timestamp)=>settleFreeVoice({db,identity,id,reason,timestamp});
 const slots=(body.sceneRoles??(body.discussion||body.auxiliary?2:1))+(body.discussionAuxiliary?1:0);
 try{
  if(!await reserveVoiceCapacity(db,day,policy.voiceCap,slots)){await settle("connect_failed",Date.now());return meterError(429)}
 }catch{await settle("connect_failed",Date.now());return meterError()}
 const primary={required:true,tools:deps.guestVoiceTools(body.friendMemory,body.learningFeedback,body.teacherVisual,body.wordGame,body.sessionRecall),
  mint:(key,now,deadline)=>deps.mintToken(key,now,body.friendMemory,body.learningFeedback,body.teacherVisual,body.discussion,deadline,body.wordGame,...(body.sessionRecall?[true]:[]))};
 const silent={required:false,tools:deps.guestAuxiliaryTools,mint:deps.mintTeacherAuxiliary};
 const channelSpecs=body.discussion?Array.from({length:slots-(body.discussionAuxiliary?1:0)},()=>({...primary})).concat(body.discussionAuxiliary?[{...silent,allowUnavailable:true}]:[]):body.auxiliary?[primary,body.canary||body.sceneRoles?silent:{...silent,defer:true}]:[primary];
 return openRelay({key,lease,ctx,protocol:true,multiplex:true,channelSpecs,usageDataset:env.ANALYTICS_ENGINE,usageSource:"free",
  activate:timestamp=>activateFreeVoice({db,identity,id,timestamp,hardDeadline:body.resumeUntilMs??null}),settle,
  readBalance:()=>freeVoiceRolloutBalance({db,identity,canary:body.canary}),
  releaseUnissued:()=>releaseVoiceCapacity(db,day,slots)});
}
