/** Shared same-tab display-only account snapshot. Never cache signed tickets or grants. */
export const accountProviders=["google","github","line"] as const;
export type AccountProvider=typeof accountProviders[number];
export const accountProviderName=(provider:AccountProvider)=>({google:"Google",github:"GitHub",line:"LINE"})[provider];
type User={id:string;name:string;provider:AccountProvider};
export type FreeVoiceTime={status:"ready";day:string;dailySeconds:number;usedSeconds:number;reservedSeconds:number;availableSeconds:number};
export type AccountSession={enabled:boolean;providers:{google:boolean;github:boolean;line?:boolean};user:User|null;trial?:{used:number;limit:number;lastUsedAt?:number;resumeUntil?:number};textTrial?:{used:number;limit:number};freeVoiceTime?:FreeVoiceTime};
const TTL=15_000,DAY=86400000,OFFSET=8*3600000;
const day=(now:number)=>Math.floor((now+OFFSET)/DAY);
let cached:{value:AccountSession;at:number}|null=null;
let pending:Promise<AccountSession>|null=null;
let revision=0;
// Only a server-confirmed identity can select assessment records; never persist it across tabs.
let assessmentMemberId:string|null=null;
const assessmentListeners=new Set<()=>void>();
export function getAssessmentMemberId(){return assessmentMemberId}
export function subscribeAssessmentMember(listener:()=>void){assessmentListeners.add(listener);return()=>{assessmentListeners.delete(listener)}}
function setAssessmentMember(id:string|null){
 if(assessmentMemberId===id)return;
 assessmentMemberId=id;for(const listener of assessmentListeners)listener();
}
// A quota update invalidates the balance snapshot, not the signed-in identity.
export function invalidateAccountSnapshot(){
 revision++;
 cached=null;
 pending=null;
}
export function invalidateAccountSession(){
 invalidateAccountSnapshot();
 setAssessmentMember(null);
}
export function fetchAccountSession({fresh=false}: {fresh?:boolean}={}):Promise<AccountSession>{
 const now=Date.now();
 if(!fresh&&cached&&now>=cached.at&&now-cached.at<TTL&&day(now)===day(cached.at))return Promise.resolve(cached.value);
 if(pending)return pending;
 const version=revision;
 const request=(async()=>{
  const response=await fetch("/api/auth/session",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw Error("Session unavailable");
  const value=await response.json() as AccountSession;
  if(version!==revision)throw Error("Session invalidated");
  if(value?.enabled===true&&day(now)===day(Date.now()))cached={value,at:now};
  else cached=null;
  setAssessmentMember(value?.enabled===true&&typeof value.user?.id==="string"&&value.user.id?value.user.id:null);
  return value;
 })().catch(error=>{if(version===revision){cached=null;setAssessmentMember(null)}throw error}).finally(()=>{if(pending===request)pending=null});
 pending=request;
 return request;
}
