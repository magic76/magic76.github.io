/** Short-lived, same-tab UI hint only. Never use for actual authorization. */
const TTL=15_000;
let cached:{allowed:boolean;at:number}|null=null;
let pending:Promise<boolean>|null=null;
let revision=0;
export function invalidateAdminDisplayAccess(){
 revision++;
 cached=null;
 pending=null;
}
export function fetchAdminDisplayAccess():Promise<boolean>{
 const now=Date.now();
 if(cached&&now>=cached.at&&now-cached.at<TTL)return Promise.resolve(cached.allowed);
 if(pending)return pending;
 const version=revision;
 const request=(async()=>{
  try{
   const response=await fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store"});
   if(!response.ok)return false;
   const value=await response.json() as {admin?:boolean};
   if(version!==revision)return false;
   if(typeof value?.admin!=="boolean")return false;
   cached={allowed:value.admin,at:now};
   return value.admin;
  }catch{return false}
 })().finally(()=>{if(pending===request)pending=null});
 pending=request;
 return request;
}
