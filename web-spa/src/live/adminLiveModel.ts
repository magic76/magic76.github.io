// Web-only, BYOK experiment. Never add experimental models to public or guest defaults.
export const EXPERIMENTAL_LIVE_MODEL="gemini-4-live";
const KEY="crew_admin_live_model";
export function readAdminLiveModel():boolean{
 try{return localStorage.getItem(KEY)===EXPERIMENTAL_LIVE_MODEL}catch{return false}
}
export function writeAdminLiveModel(enabled:boolean):boolean{
 try{if(enabled)localStorage.setItem(KEY,EXPERIMENTAL_LIVE_MODEL);else localStorage.removeItem(KEY)}catch{/* Restricted storage: preserve the actual saved preference. */}
 return readAdminLiveModel();
}
export async function checkAdminLiveAccess(signal?:AbortSignal):Promise<boolean>{
 try{
  const response=await fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal});
  return response.ok&&(await response.json()).admin===true;
 }catch{return false}
}
// Re-check the server capability before each opted-in session; no request for normal users.
export async function resolveAdminLiveModel():Promise<typeof EXPERIMENTAL_LIVE_MODEL|null>{
 return readAdminLiveModel()&&await checkAdminLiveAccess()&&readAdminLiveModel()?EXPERIMENTAL_LIVE_MODEL:null;
}
