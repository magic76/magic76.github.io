import {invalidateAccountSnapshot,type AccountSession,type FreeVoiceTime} from "./accountSession";
import {isCrewAndroidShell} from "./platform";
// Public endpoint only. The Worker must remain disabled until operator smoke QA.
// Move only the new public website to the verified custom Worker domain.
// Both Koolo host spellings use p.koolo.app; www is redirected to apex before app mount.
// Keep legacy 3sssi.com, preview deployments and existing integrations unchanged.
export const GUEST_TOKEN_ENDPOINT=typeof window!=="undefined"&&
 ["https://koolo.app","https://www.koolo.app"].includes(window.location?.origin)
 ?"https://p.koolo.app/api/guest/token"
 :"https://crew-guest-trial.shanliyoung.workers.dev/api/guest/token";
export function guestTrialDiscoveryEnabled():boolean{
 return typeof window!=="undefined"&&(!isCrewAndroidShell()||["https://koolo.app","https://www.koolo.app"].includes(window.location.origin));
}
export type GuestTrialConfig={enabled:boolean;siteKey?:string;seconds?:number;signinRequired?:boolean;memberMetering?:boolean;dailyQuota?:boolean;discussionSeconds?:number;roleSceneMaxRoles?:3;meteredVoice?:true;meteredAdmin?:true;voiceTurnstileRequired?:boolean;voiceTime?:FreeVoiceTime;trial?:{used:number;limit:number;resumeUntil?:number}};

const CANARY_PREF="koolo_voice_time_canary";
export function meteredVoiceCanaryEnabled(){try{return typeof window!=="undefined"&&window.sessionStorage.getItem(CANARY_PREF)==="1"}catch{return false}}
export function setMeteredVoiceCanary(enabled:boolean){
 try{if(enabled)window.sessionStorage.setItem(CANARY_PREF,"1");else window.sessionStorage.removeItem(CANARY_PREF)}catch{return false}
 invalidateGuestTrialConfig();window.dispatchEvent(new Event("crew:guest-trial-used"));return true;
}
export const formatVoiceTime=(seconds:number)=>Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
function validTimeBalance(value:unknown,member=false):value is FreeVoiceTime{
 const v=value as FreeVoiceTime|undefined;
 return Boolean(v?.status==="ready"&&Number.isSafeInteger(v.dailySeconds)&&(member?v.dailySeconds>=300:v.dailySeconds===180)&&[v.availableSeconds,v.reservedSeconds,v.usedSeconds].every(n=>Number.isSafeInteger(n)&&n>=0)&&v.availableSeconds+v.reservedSeconds<=(member?3000:180)&&v.availableSeconds+v.reservedSeconds+v.usedSeconds===v.dailySeconds);
}

// An explicit policy field also advertises Worker support for member exemption.
// An older Worker or admin rollback still requires a challenge.
export function requiresGuestVoiceVerification(config:GuestTrialConfig,member:boolean):boolean{
 return config.meteredVoice!==true||config.meteredAdmin===true||typeof config.voiceTurnstileRequired!=="boolean"||(!member&&config.voiceTurnstileRequired);
}

// Display-only decision; the Worker remains authoritative for every grant.
// Members never inherit anonymous quota. Paired discussion cannot resume a single grant.
export function resolveGuestVoiceAccess(config:GuestTrialConfig,account:AccountSession|undefined,allowResume:boolean){
 const member=typeof account?.user?.id==="string"&&Boolean(account.user.id);
 if(config.meteredVoice){
  const value=config.meteredAdmin?member?config.voiceTime:undefined:member?account?.freeVoiceTime:config.voiceTime;
  const valid=validTimeBalance(value,member);
  const phase=(config.signinRequired||config.meteredAdmin)&&!member?"login":!valid?"unavailable":value.availableSeconds===0&&value.reservedSeconds===0?"exhausted":"ready";
  return {member,remaining:valid?value.availableSeconds:null,limit:valid?value.dailySeconds:null,resumeUntil:0,phase} as const;
 }
 const trial=member?account?.trial:config.signinRequired?undefined:config.trial;
 const used=trial?.used,limit=trial?.limit;
 const valid=typeof used==="number"&&typeof limit==="number"&&Number.isInteger(used)&&Number.isInteger(limit)&&limit>0&&used>=0&&used<=limit;
 const resumeUntil=allowResume&&typeof trial?.resumeUntil==="number"&&Number.isFinite(trial.resumeUntil)?trial.resumeUntil:0;
 const exhausted=typeof used==="number"&&typeof limit==="number"&&Number.isFinite(used)&&Number.isFinite(limit)&&limit>0&&used>=limit&&!(resumeUntil>Date.now());
 // During a mixed-version deployment the account API may no longer expose
 // legacy counts. Do not invite a member to verify or request a ticket when
 // the legacy Worker cannot establish that member\u2019s allowance.
 const phase=config.signinRequired&&!member?"login":exhausted?"exhausted":member&&!valid?"unavailable":"ready";
 return {member,remaining:valid?limit-used:null,limit:valid?limit:null,resumeUntil,phase} as const;
}
export function invalidateGuestTrialConfig(){cachedConfig=null;cachedAt=0;pendingConfig=null;configRevision++;invalidateAccountSnapshot()}
export type GuestDiscussionGrant=GuestTrialGrant&{partnerToken:string;translationSession?:string;member?:boolean};
export const GUEST_DISCUSSION_ENDPOINT=GUEST_TOKEN_ENDPOINT.replace(/\/token$/,"/discussion");
// Existing signed teacher tool scope also carries the isolated non-visual assessment tool.
export type GuestTeacherVisualMode="reply"|"course"|"reading"|"assessment";
export type GuestWordGame="twenty-questions"|"mystery";
export type GuestTrialGrant={sessionRecall?:true;freeContinuation?:true;wordGame?:GuestWordGame;token:string;auxiliaryToken?:string;partnerToken?:string;thirdToken?:string;member?:boolean;model:string;seconds:number;issuedAt:string;expiresAt:string;friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;resumeUntil?:number;meteredVoice?:true;source?:"paid";paidContinuation?:true};
// Share one in-flight GET across the home guide and Live entry. No token, proof,
 // account data or POST response is cached. Short TTL keeps operator disable responsive.
let pendingConfig:Promise<GuestTrialConfig>|null=null;
let cachedConfig:GuestTrialConfig|null=null;
let cachedAt=0;
let configRevision=0;
export async function fetchGuestTrialConfig():Promise<GuestTrialConfig>{
 if(!guestTrialDiscoveryEnabled())return {enabled:false};
 if(cachedConfig&&Math.floor((Date.now()+8*3600000)/86400000)===Math.floor((cachedAt+8*3600000)/86400000)&&Date.now()-cachedAt<(cachedConfig.enabled?30_000:5_000))return cachedConfig;
 if(pendingConfig)return pendingConfig;
 const version=configRevision;
 const request=(async():Promise<GuestTrialConfig>=>{
 try{
  const response=await fetch(GUEST_TOKEN_ENDPOINT,{cache:"no-store"});
  if(!response.ok)return {enabled:false};
  const value=await response.json();
  // Fail closed during separate Worker/Pages rollout: never burn a 60s trial claim
  // when the updated UI promises 300s. BYOK sessions are unaffected.
  const config:GuestTrialConfig=value?.enabled===true&&typeof value.siteKey==="string"&&value.siteKey&&Number(value.seconds)===300
   ?{enabled:true,siteKey:value.siteKey,seconds:300,signinRequired:value.signinRequired===true,
     memberMetering:value.memberMetering===true||value.signinRequired===true,
     ...(value.dailyQuota===true?{dailyQuota:true}:{}),
     ...(value.meteredVoice===true?{meteredVoice:true,...(validTimeBalance(value.voiceTime)?{voiceTime:value.voiceTime}:{}),...(typeof value.voiceTurnstileRequired==="boolean"?{voiceTurnstileRequired:value.voiceTurnstileRequired}:{})}:{}),
     ...(value.dailyQuota===true&&value.discussionSeconds===180?{discussionSeconds:180}:{}),
     ...(value.roleSceneMaxRoles===3?{roleSceneMaxRoles:3 as const}:{}),
      ...(Number.isInteger(value.trial?.used)&&Number.isInteger(value.trial?.limit)&&value.trial.limit>0&&value.trial.used>=0&&value.trial.used<=value.trial.limit
       ?{trial:{used:value.trial.used,limit:value.trial.limit,...(Number.isFinite(value.trial.resumeUntil)&&value.trial.resumeUntil>Date.now()?{resumeUntil:value.trial.resumeUntil}:{})}}:{})}:{enabled:false};
  // Admin preference is a local UI choice only; the existing server endpoint
  // authenticates it and supplies the actual D1 balance, never a fake quota.
  if(config.enabled&&config.dailyQuota&&!config.meteredVoice&&meteredVoiceCanaryEnabled()){
   const res=await fetch("/api/voice/metered",{credentials:"same-origin",cache:"no-store"});
   if(res.ok){const data=await res.json();if(data?.freeReady===true&&validTimeBalance(data.free,true))return {...config,meteredVoice:true,meteredAdmin:true,voiceTime:data.free}}
   // Do not silently consume a legacy trial when the admin requested time mode.
   return {enabled:false};
  }
  return config;
 }catch{return {enabled:false}}
 })().then(config=>{if(version===configRevision){cachedConfig=config;cachedAt=Date.now()}return config}).finally(()=>{if(pendingConfig===request)pendingConfig=null});
 pendingConfig=request;
 return request;
}
