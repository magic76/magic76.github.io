import {validWordGameRequest} from "../web-spa/src/games/wordGameTools.mjs";
// Authenticated paid calls; the separate admin-only acceptance lab remains restricted.
import {authenticatedVoiceOwner} from "./koolo-voice-credits.mjs";
import {ALL_PUBLIC_VOICE_PACKS,publicVoiceEnabled} from "./koolo-voice-products.mjs";
import {paymentTestOwner} from "./koolo-ecpay-live-test.mjs";
import {createGuestTicket} from "./crew-guest-ticket.mjs";
import {memberTicket,mintToken,mintTeacherAuxiliary,guestVoiceTools,GUEST_AUXILIARY_TOOLS} from "../functions/api/guest/token.js";
import {freeVoiceRolloutBalance,recoverExpiredFreeVoice,adminMeterSigner} from "./free-voice-meter.mjs";
import {paidBalance,paidKey} from "./koolo-admin-metered-voice.mjs";
import {reserveVoiceSession,activateVoiceSession,settleVoiceSession,recoverExpiredVoiceSession,VOICE_MAX_SECONDS} from "./koolo-voice-sessions.mjs";
import {openMeteredRelay,meterError,METER_PROTOCOL} from "./koolo-metered-relay.mjs";
const HOST="https://koolo.app",PREFIX="koolo-paid-relay-v1.";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff"}});
const unavailable=()=>reply({code:"TEMP_UNAVAILABLE"},503);
const secretFor=(env,scope)=>{const s=adminMeterSigner(env);return s?s+":paid-relay-v1:"+scope:null};
function parseScope(scope){
 const game=/^word-(twenty-questions|mystery)$/.exec(scope||"");
 if(game)return {wordGame:game[1],friendMemory:false,learningFeedback:false,teacherVisual:undefined,auxiliary:false};
 const scene=/^scene-([23])$/.exec(scope||"");
 if(scene)return {sceneRoles:Number(scene[1]),friendMemory:false,learningFeedback:false,teacherVisual:undefined,auxiliary:false};
 const m=/^f([01])-l([01])-v(none|reply|course|reading|assessment)-a([01])(-r1)?$/.exec(scope||"");
 if(!m||m[1]==="1"&&m[3]==="reading"||m[3]==="assessment"&&(m[1]==="1"||m[2]==="1"||m[4]==="1"||m[5]))return null;
 return {friendMemory:m[1]==="1",learningFeedback:m[2]==="1",teacherVisual:m[3]==="none"?undefined:m[3],auxiliary:m[4]==="1",sessionRecall:Boolean(m[5])};
}
function inputScope(input){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 if(input.wordGame!==undefined)return validWordGameRequest(input)?"word-"+input.wordGame:null;
 if(input.sceneRoles!==undefined){
  if(![2,3].includes(input.sceneRoles)||input.friendMemory===true||input.learningFeedback===true||input.teacherVisual!==undefined||input.auxiliary===true)return null;
  return "scene-"+input.sceneRoles;
 }
 const v=input.teacherVisual??"none";
 if(!["none","reply","course","reading","assessment"].includes(v)||v==="assessment"&&input.role!=="teacher")return null;
 // Visual tools remain teacher-only when combined with memory; a friend may use silent language assistance.
 if(input.friendMemory===true&&input.role!=="teacher"&&(v!=="none"||input.auxiliary===true&&input.role!=="friend"))return null;
 const scope="f"+Number(input.friendMemory===true)+"-l"+Number(input.learningFeedback===true)+"-v"+v+"-a"+Number(input.auxiliary===true)+(input.sessionRecall===true&&v!=="assessment"&&["teacher","friend"].includes(input.role)?"-r1":"");
 return parseScope(scope)?scope:null;
}
// Read both balances before authorizing. A claimed free window that has not
// settled must not be bypassed by a paid request (including across midnight).
async function admission(db,userId,env){
 const identity="member:"+userId;
 let free=await freeVoiceRolloutBalance({db,identity});
 let paid=await paidBalance(db,userId);
 let open=await db.prepare("SELECT 1 AS open FROM crew_guest_voice_windows WHERE identity=? AND quota_day IS NOT NULL AND ready<>2").bind("metered:"+identity).first();
 if(open){
  const recoveredFree=await recoverExpiredFreeVoice({db,identity});
  if(recoveredFree.status==="unavailable")throw Error("BALANCE_UNAVAILABLE");
  if(recoveredFree.status==="settled"||recoveredFree.status==="duplicate"){
   free=await freeVoiceRolloutBalance({db,identity});
   open=await db.prepare("SELECT 1 AS open FROM crew_guest_voice_windows WHERE identity=? AND quota_day IS NOT NULL AND ready<>2").bind("metered:"+identity).first();
  }
 }
 if(paid.reservedSeconds>0){
  const recoveredPaid=await recoverExpiredVoiceSession({db,userId});
  if(recoveredPaid.status==="unavailable")throw Error("BALANCE_UNAVAILABLE");
  if(recoveredPaid.status==="settled"||recoveredPaid.status==="duplicate")paid=await paidBalance(db,userId);
 }
 if(free.status!=="ready"||![paid.availableSeconds,paid.reservedSeconds].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("BALANCE_UNAVAILABLE");
 const ready=Boolean(paidKey(env)&&adminMeterSigner(env)&&paid.availableSeconds>0&&paid.reservedSeconds===0);
 return {availableSeconds:paid.availableSeconds,reservedSeconds:paid.reservedSeconds,ready,canStart:ready&&!open&&free.availableSeconds===0&&free.reservedSeconds===0};
}
async function paidVoiceOwner(ctx){
 if(new URL(ctx.request.url).origin!==HOST)return {error:reply({code:"NOT_FOUND"},404)};
 const auth=await authenticatedVoiceOwner(ctx);
 if(auth.error)return auth;
 if(publicVoiceEnabled(ctx.env))return {db:auth.db,uid:auth.userId};
 // Turning off new sales must not strand customers who already bought a public pack.
 try{
  const ids=ALL_PUBLIC_VOICE_PACKS.map(p=>p.id);
  const purchased=await auth.db.prepare("SELECT 1 AS ok FROM koolo_billing_orders o JOIN koolo_voice_credit_ledger l ON l.user_id=o.user_id AND l.source_type='billing_order' AND l.source_id=o.id AND l.event_type='topup' WHERE o.user_id=? AND o.product_id IN ("+ids.map(()=>"?").join(",")+") AND o.provider='newebpay' AND o.status='paid' LIMIT 1").bind(auth.userId,...ids).first();
  if(purchased)return {db:auth.db,uid:auth.userId};
  const gifted=await auth.db.prepare("SELECT 1 AS ok FROM koolo_voice_credit_ledger WHERE user_id=? AND event_type='adjustment' AND source_type='admin' AND delta_available_seconds>0 LIMIT 1").bind(auth.userId).first();
  if(gifted)return {db:auth.db,uid:auth.userId};
 }catch{return {error:unavailable()}}
 return paymentTestOwner(ctx);
}
export async function adminPaidGrant(ctx){
 const a=await paidVoiceOwner(ctx);if(a.error)return a.error;
 const {request,env}=ctx;
 if(request.method!=="GET"&&request.method!=="POST")return reply({code:"METHOD_NOT_ALLOWED"},405);
 if(request.method==="POST"&&request.headers.get("Origin")!==HOST)return reply({code:"FORBIDDEN"},403);
 try{
  const status=await admission(a.db,a.uid,env);
  if(request.method==="GET")return reply(status);
  if(!status.canStart)return reply({code:"PAID_NOT_AVAILABLE"},409);
  if(Number(request.headers.get("Content-Length")||0)>2048)return reply({code:"INVALID_SCOPE"},400);
  const raw=await request.text();
  if(raw.length>2048)return reply({code:"INVALID_SCOPE"},400);
  let input;try{input=JSON.parse(raw)}catch{return reply({code:"INVALID_SCOPE"},400)}
  const scope=inputScope(input),options=parseScope(scope);
  if(!options)return reply({code:"INVALID_SCOPE"},400);
  const proof=await createGuestTicket(a.uid,secretFor(env,scope));
  const token=[PREFIX+scope,proof,"0"].join("."),issuedAt=Date.now(),seconds=Math.min(status.availableSeconds,options.sceneRoles?180:VOICE_MAX_SECONDS);
  // This is a signed admission proof, not a reservation or a provider token.
  // The actual wallet reservation and debit occur only in the authorized relay.
  return reply({token,...(options.auxiliary?{auxiliaryToken:token.slice(0,-1)+"1"}:{}),...(options.sceneRoles?{partnerToken:token.slice(0,-1)+"1",member:true}:{}),...(options.sceneRoles===3?{thirdToken:token.slice(0,-1)+"2"}:{}),model:"gemini-4-live",seconds,issuedAt:new Date(issuedAt).toISOString(),expiresAt:new Date(issuedAt+90000).toISOString(),meteredVoice:true,source:"paid",paidContinuation:true,
   ...(options.sessionRecall?{sessionRecall:true}:{}),...(options.friendMemory?{friendMemory:true}:{}),...(options.learningFeedback?{learningFeedback:true}:{}),...(options.teacherVisual?{teacherVisual:options.teacherVisual}:{}),...(options.wordGame?{wordGame:options.wordGame}:{})});
 }catch{return unavailable()}
}
export async function adminPaidRelay(ctx,{openRelay=openMeteredRelay}={}){
 const {request,env}=ctx;
 if(request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket"||request.headers.get("Origin")!==HOST)return meterError(403);
 const a=await paidVoiceOwner(ctx);if(a.error)return a.error;
 const offered=(request.headers.get("Sec-WebSocket-Protocol")||"").split(",").map(s=>s.trim());
 if(!offered.includes(METER_PROTOCOL))return meterError(403);
 const raw=offered.find(s=>s.startsWith("grant."))?.slice(6)||"";
 const [scope,payload,signature,...extra]=raw.split(".");
 const options=parseScope(scope),secret=secretFor(env,scope);
 if(!options||!secret||!payload||!signature||extra.length)return meterError(403);
 const proof=await memberTicket(payload+"."+signature,secret);
 if(!proof||proof.userId!==a.uid)return meterError(403);
 const key=paidKey(env),db=a.db,userId=a.uid;
 if(!key)return meterError();
 try{
  if(!(await admission(db,userId,env)).canStart)return meterError(409);
  const claim=await db.prepare("INSERT OR IGNORE INTO crew_guest_ticket_claims(nonce,user_id,claimed_at) VALUES(?,?,?)").bind(proof.nonce,userId,Math.floor(Date.now()/1000)).run();
  if(claim.meta?.changes!==1)return meterError(409);
 }catch{return meterError()}
 const r=await reserveVoiceSession({db,userId,maxSeconds:options.sceneRoles?180:VOICE_MAX_SECONDS});
 if(r.status!=="reserved")return meterError(r.status==="insufficient_or_busy"?409:503);
 const id=r.session.id;
 const balance=await paidBalance(db,userId).catch(()=>null);
 const paidAvailableSeconds=balance&&balance.reservedSeconds===r.session.reservedSeconds&&Number.isSafeInteger(balance.availableSeconds)&&balance.availableSeconds>=0?balance.availableSeconds:undefined;
 const primary={required:true,tools:guestVoiceTools(options.friendMemory,options.learningFeedback,options.teacherVisual,options.wordGame,options.sessionRecall),
  mint:(key,now,deadline)=>mintToken(key,now,options.friendMemory,options.learningFeedback,options.teacherVisual,Boolean(options.sceneRoles),deadline,options.wordGame,options.sessionRecall)};
 const channelSpecs=options.sceneRoles?Array.from({length:options.sceneRoles},()=>({...primary})):options.auxiliary?[primary,{required:false,tools:GUEST_AUXILIARY_TOOLS,mint:mintTeacherAuxiliary}]:[primary];
 return openRelay({key,lease:r.session,ctx,protocol:true,multiplex:true,channelSpecs,paidAvailableSeconds,usageDataset:env.ANALYTICS_ENGINE,usageSource:"paid",
  activate:timestamp=>activateVoiceSession({db,userId,id,timestamp}),
  settle:(reason,timestamp)=>settleVoiceSession({db,userId,id,reason,timestamp}),
  readBalance:()=>paidBalance(db,userId)});
}
