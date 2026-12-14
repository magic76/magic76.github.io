import {spendableVoiceSeconds} from "./koolo-voice-expiry.mjs";
import {readSessionToken,isSessionTokenFormat,findValidSession} from "./koolo-session.mjs";
import {PUBLIC_VOICE_PACKS,publicVoiceTopupsEnabled,publicVoiceReady,publicVoiceEnabled} from "./koolo-voice-products.mjs";
/** Read-only voice credit wallet. No purchase, grant, reserve or deduct mutations. */
const ALLOWED_ORIGINS=new Set(["https://koolo.app","https://www.3sssi.com"]);
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
 "Content-Type":"application/json; charset=utf-8",
 "Cache-Control":"private, no-store","Pragma":"no-cache","Vary":"Cookie",
 "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"
}});
const validSeconds=value=>Number.isSafeInteger(value)&&value>=0?value:null;
export async function authenticatedVoiceOwner({request,env},{walletRead=false}={}){
 let origin;try{origin=new URL(request.url).origin}catch{return {error:reply({error:"NOT_FOUND"},404)}}
 if(!ALLOWED_ORIGINS.has(origin))return {error:reply({error:"NOT_FOUND"},404)};
 if(walletRead&&request.method!=="GET")return {error:reply({error:"METHOD_NOT_ALLOWED"},405)};
 if(!env?.CREW_AUTH_DB)return {error:reply({error:"WALLET_UNAVAILABLE"},503)};
 const raw=readSessionToken(request);
 if(!isSessionTokenFormat(raw))return {error:reply({error:"LOGIN_REQUIRED"},401)};
 try{
  const session=await findValidSession(env.CREW_AUTH_DB,raw);
  if(!session)return {error:reply({error:"LOGIN_REQUIRED"},401)};
  return {db:env.CREW_AUTH_DB,userId:session.userId};
 }catch{return {error:reply({error:"WALLET_UNAVAILABLE"},503)}}
}
function parseEntry(r){
 if(!["topup","reserve","consume","release","refund","adjustment"].includes(r.event_type))return null;
 const available=Number(r.delta_available_seconds),reserved=Number(r.delta_reserved_seconds),created=Number(r.created_at);
 if(!Number.isSafeInteger(available)||!Number.isSafeInteger(reserved)||validSeconds(created)===null)return null;
 return {id:String(r.id),type:r.event_type,deltaAvailableSeconds:available,
  deltaReservedSeconds:reserved,createdAt:created,...(Number(r.expired)===1?{expired:true}:{})};
}
export async function voiceCreditStatus(context){
 const auth=await authenticatedVoiceOwner(context,{walletRead:true});if(auth.error)return auth.error;
 try{
  // Both reads must succeed, including empty ledgers: missing 0008 schema is
  // a 503 and MUST NOT masquerade as a zero-balance paid wallet.
  const at=Math.floor(Date.now()/1000);
  const wallet=await auth.db.prepare(
   "SELECT "+spendableVoiceSeconds("koolo_voice_wallets","?")+" AS available_seconds,reserved_seconds,updated_at,"+
   "(SELECT json_group_array(json_object('expiresAt',expires_at,'availableSeconds',seconds)) FROM (SELECT b.expires_at,SUM(b.available_seconds) AS seconds FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id WHERE o.user_id=koolo_voice_wallets.user_id AND b.expires_at>? AND b.available_seconds>0 GROUP BY b.expires_at ORDER BY b.expires_at)) AS expiring_batches FROM koolo_voice_wallets WHERE user_id=?"
  ).bind(at,at,auth.userId).first();
  const events=await auth.db.prepare(
   "SELECT id,event_type,delta_available_seconds,delta_reserved_seconds,created_at,CASE WHEN event_type='adjustment' AND source_type='system' AND source_id LIKE 'voice-expiry:%' THEN 1 ELSE 0 END AS expired "+
   "FROM koolo_voice_credit_ledger WHERE user_id=? AND event_type IN ('topup','consume','refund','adjustment') ORDER BY created_at DESC,id DESC LIMIT 30"
  ).bind(auth.userId).all();
  const available=wallet?validSeconds(Number(wallet.available_seconds)):0;
  const reserved=wallet?validSeconds(Number(wallet.reserved_seconds)):0;
  if(available===null||reserved===null||!Number.isSafeInteger(available+reserved)||!Array.isArray(events?.results))return reply({error:"WALLET_UNAVAILABLE"},503);
  const expiringBatches=JSON.parse(wallet?.expiring_batches??"[]");
  if(!Array.isArray(expiringBatches)||expiringBatches.some(b=>!Number.isSafeInteger(b.expiresAt)||b.expiresAt<=at||!Number.isSafeInteger(b.availableSeconds)||b.availableSeconds<=0)||expiringBatches.reduce((sum,b)=>sum+b.availableSeconds,0)>available)return reply({error:"WALLET_UNAVAILABLE"},503);
  const history=events.results.map(parseEntry);
  if(history.some(entry=>!entry))return reply({error:"WALLET_UNAVAILABLE"},503);
  const topupsEnabled=publicVoiceTopupsEnabled(context.env);
  return reply({unit:"seconds",availableSeconds:available,reservedSeconds:reserved,
   totalSeconds:available+reserved,...(expiringBatches.length?{expiringBatches}:{}),topupsEnabled,paidVoiceEnabled:publicVoiceEnabled(context.env)&&publicVoiceReady(context.env),
   ...(topupsEnabled?{packs:PUBLIC_VOICE_PACKS.map(({id,amountTwd,creditSeconds,validityDays})=>({id,amountTwd,creditSeconds,validityDays}))}:{}),history});
 }catch{return reply({error:"WALLET_UNAVAILABLE"},503)}
}
