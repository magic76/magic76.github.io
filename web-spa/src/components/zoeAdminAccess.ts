const cacheKey="koolo.zoe.admin.v1";
type Session=Pick<Storage,"getItem"|"setItem">;
type Probe=(url:string,options:RequestInit)=>Promise<Pick<Response,"ok"|"json">>;
/** UI visibility only; the existing protected usage endpoint is the authority. */
export function createZoeAdminCheck(getSession:()=>Session,probe:Probe){
 let pending:Promise<boolean>|undefined;
 return ()=>pending??=(async()=>{
  try{const cached=getSession().getItem(cacheKey);if(cached==="yes"||cached==="no")return cached==="yes"}catch{/* Storage may be disabled. */}
  let allowed=false;
  try{
   const response=await probe("/api/usage/report?days=1",{credentials:"same-origin",cache:"no-store"});
   if(response.ok){const body=await response.json();allowed=Array.isArray(body?.rows)}
  }catch{/* Access redirects, non-JSON and network failures all fail closed. */}
  try{getSession().setItem(cacheKey,allowed?"yes":"no")}catch{/* Keep the in-memory session result. */}
  return allowed;
 })();
}
