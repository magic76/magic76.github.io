// Same-tab intent only. Never store credentials or an arbitrary URL.
const KEY="koolo-camera-companion-sign-in";
const MAX_AGE_MS=10*60*1000;
export function rememberCameraCompanionSignIn(){
 try{sessionStorage.setItem(KEY,String(Date.now()))}catch{/* storage can be disabled */}
}
export function takeCameraCompanionSignIn(now=Date.now()){
 try{
  const value=sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  const started=Number(value);
  return value!==null&&Number.isFinite(started)&&now>=started&&now-started<MAX_AGE_MS;
 }catch{return false}
}
