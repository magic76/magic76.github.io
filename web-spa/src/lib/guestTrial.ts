import {invalidateAccountSession} from "./accountSession";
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
export type GuestTrialConfig={enabled:boolean;siteKey?:string;seconds?:number;signinRequired?:boolean;memberMetering?:boolean;dailyQuota?:boolean;discussionSeconds?:number;interpreterEnabled?:boolean;trial?:{used:number;limit:number;resumeUntil?:number}};
export function invalidateGuestTrialConfig(){cachedConfig=null;cachedAt=0;pendingConfig=null;configRevision++;invalidateAccountSession()}
export type GuestDiscussionGrant=GuestTrialGrant&{partnerToken:string;translationSession?:string;member?:boolean};
export const GUEST_DISCUSSION_ENDPOINT=GUEST_TOKEN_ENDPOINT.replace(/\/token$/,"/discussion");
export type GuestTeacherVisualMode="reply"|"course"|"reading";
export type GuestTrialGrant={token:string;model:string;seconds:number;issuedAt:string;expiresAt:string;friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;resumeUntil?:number;interpreterMode?:string;interpreterProof?:string;interpreterSwitchesLeft?:number};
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
     ...(value.dailyQuota===true&&value.interpreterEnabled===true?{interpreterEnabled:true}:{}),
      ...(Number.isInteger(value.trial?.used)&&Number.isInteger(value.trial?.limit)&&value.trial.limit>0&&value.trial.used>=0&&value.trial.used<=value.trial.limit
       ?{trial:{used:value.trial.used,limit:value.trial.limit,...(Number.isFinite(value.trial.resumeUntil)&&value.trial.resumeUntil>Date.now()?{resumeUntil:value.trial.resumeUntil}:{})}}:{})}:{enabled:false};
 }catch{return {enabled:false}}
 })().then(config=>{if(version===configRevision){cachedConfig=config;cachedAt=Date.now()}return config}).finally(()=>{if(pendingConfig===request)pendingConfig=null});
 pendingConfig=request;
 return request;
}

/** Memory-only proof, model and fixed deadline returned by the existing quota worker. */
export function validInterpreterGrant(grant:GuestTrialGrant,mode:string,deadline?:number):boolean{
 return grant.interpreterMode===mode&&grant.model===(mode==="speak"?"gemini-4-live":"gemini-4-live-translate")&&
  typeof grant.token==="string"&&grant.token.length>0&&Number.isInteger(grant.seconds)&&grant.seconds>=1&&grant.seconds<=300&&
  typeof grant.resumeUntil==="number"&&Number.isSafeInteger(grant.resumeUntil)&&grant.resumeUntil>Date.now()&&
  grant.resumeUntil===Date.parse(grant.expiresAt)&&(deadline===undefined||grant.resumeUntil===deadline)&&
  typeof grant.interpreterProof==="string"&&grant.interpreterProof.length>0&&
  typeof grant.interpreterSwitchesLeft==="number"&&Number.isInteger(grant.interpreterSwitchesLeft)&&grant.interpreterSwitchesLeft>=0&&grant.interpreterSwitchesLeft<=2;
}
export async function replaceInterpreterGrant(previous:GuestTrialGrant,mode:string,signal?:AbortSignal):Promise<GuestTrialGrant>{
 const deadline=previous.resumeUntil;
 if(!deadline||Date.now()>=deadline||!previous.interpreterProof||!previous.interpreterSwitchesLeft)throw Error("INTERPRETER_SWITCH_LIMIT");
 const response=await fetch(GUEST_TOKEN_ENDPOINT,{method:"POST",cache:"no-store",signal,
  headers:{"content-type":"application/json"},body:JSON.stringify({interpreter:mode,interpreterProof:previous.interpreterProof})});
 const grant=await response.json() as GuestTrialGrant&{code?:string};
 if(!response.ok||!validInterpreterGrant(grant,mode,deadline))throw Error(grant.code||"TEMP_UNAVAILABLE");
 return grant;
}
