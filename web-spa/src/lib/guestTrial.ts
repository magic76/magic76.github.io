import {invalidateAccountSession,type AccountSession} from "./accountSession";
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
export type GuestTrialConfig={enabled:boolean;siteKey?:string;seconds?:number;signinRequired?:boolean;memberMetering?:boolean;dailyQuota?:boolean;discussionSeconds?:number;trial?:{used:number;limit:number;resumeUntil?:number}};

// Display-only decision; the Worker remains authoritative for every grant.
// Members never inherit anonymous quota. Paired discussion cannot resume a single grant.
export function resolveGuestVoiceAccess(config:GuestTrialConfig,account:AccountSession|undefined,allowResume:boolean){
 const member=typeof account?.user?.id==="string"&&Boolean(account.user.id);
 const trial=member?account?.trial:config.signinRequired?undefined:config.trial;
 const used=trial?.used,limit=trial?.limit;
 const valid=typeof used==="number"&&typeof limit==="number"&&Number.isInteger(used)&&Number.isInteger(limit)&&limit>0&&used>=0&&used<=limit;
 const resumeUntil=allowResume&&typeof trial?.resumeUntil==="number"&&Number.isFinite(trial.resumeUntil)?trial.resumeUntil:0;
 const exhausted=typeof used==="number"&&typeof limit==="number"&&Number.isFinite(used)&&Number.isFinite(limit)&&limit>0&&used>=limit&&!(resumeUntil>Date.now());
 const phase=config.signinRequired&&!member?"login":exhausted?"exhausted":"ready";
 return {member,remaining:valid?limit-used:null,limit:valid?limit:null,resumeUntil,phase} as const;
}
export function invalidateGuestTrialConfig(){cachedConfig=null;cachedAt=0;pendingConfig=null;configRevision++;invalidateAccountSession()}
export type GuestDiscussionGrant=GuestTrialGrant&{partnerToken:string;translationSession?:string;member?:boolean};
export const GUEST_DISCUSSION_ENDPOINT=GUEST_TOKEN_ENDPOINT.replace(/\/token$/,"/discussion");
export type GuestTeacherVisualMode="reply"|"course"|"reading";
export type GuestTrialGrant={token:string;auxiliaryToken?:string;model:string;seconds:number;issuedAt:string;expiresAt:string;friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;resumeUntil?:number};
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
  return value?.enabled===true&&typeof value.siteKey==="string"&&value.siteKey&&Number(value.seconds)===300
   ?{enabled:true,siteKey:value.siteKey,seconds:300,signinRequired:value.signinRequired===true,
     memberMetering:value.memberMetering===true||value.signinRequired===true,
     ...(value.dailyQuota===true?{dailyQuota:true}:{}),
     ...(value.dailyQuota===true&&value.discussionSeconds===180?{discussionSeconds:180}:{}),
      ...(Number.isInteger(value.trial?.used)&&Number.isInteger(value.trial?.limit)&&value.trial.limit>0&&value.trial.used>=0&&value.trial.used<=value.trial.limit
       ?{trial:{used:value.trial.used,limit:value.trial.limit,...(Number.isFinite(value.trial.resumeUntil)&&value.trial.resumeUntil>Date.now()?{resumeUntil:value.trial.resumeUntil}:{})}}:{})}:{enabled:false};
 }catch{return {enabled:false}}
 })().then(config=>{if(version===configRevision){cachedConfig=config;cachedAt=Date.now()}return config}).finally(()=>{if(pendingConfig===request)pendingConfig=null});
 pendingConfig=request;
 return request;
}
