/** Shared same-tab display-only account snapshot. Never cache signed tickets or grants. */
type User={id:string;name:string;provider:"google"|"github"};
export type FreeVoiceTime={status:"ready";day:string;dailySeconds:number;usedSeconds:number;reservedSeconds:number;availableSeconds:number};
export type AccountSession={enabled:boolean;providers:{google:boolean;github:boolean};user:User|null;trial?:{used:number;limit:number;lastUsedAt?:number;resumeUntil?:number};textTrial?:{used:number;limit:number};freeVoiceTime?:FreeVoiceTime};
const TTL=15_000,DAY=86400000,OFFSET=8*3600000;
const day=(now:number)=>Math.floor((now+OFFSET)/DAY);
let cached:{value:AccountSession;at:number}|null=null;
let pending:Promise<AccountSession>|null=null;
let revision=0;
export function invalidateAccountSession(){
 revision++;
 cached=null;
 pending=null;
}
export function fetchAccountSession():Promise<AccountSession>{
 const now=Date.now();
 if(cached&&now>=cached.at&&now-cached.at<TTL&&day(now)===day(cached.at))return Promise.resolve(cached.value);
 if(pending)return pending;
 const version=revision;
 const request=(async()=>{
  const response=await fetch("/api/auth/session",{credentials:"same-origin",cache:"no-store"});
  if(!response.ok)throw Error("Session unavailable");
  const value=await response.json() as AccountSession;
  if(version!==revision)throw Error("Session invalidated");
  if(value?.enabled===true&&day(now)===day(Date.now()))cached={value,at:now};
  return value;
 })().finally(()=>{if(pending===request)pending=null});
 pending=request;
 return request;
}
