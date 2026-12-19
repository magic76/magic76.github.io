import {accountProviders,type AccountProvider,type AccountSession} from "../lib/accountSession";

const STORAGE_KEY="crew.account.lastProvider";
const known=(value:unknown):value is AccountProvider=>accountProviders.some(provider=>provider===value);

/** An optional hint on this device. Not used for authentication or linking. */
export function readLastSignInMethod():AccountProvider|null{
 try{
  const value=localStorage.getItem(STORAGE_KEY);
  return known(value)?value:null;
 }catch{return null}
}

export function rememberConfirmedSignIn(session:AccountSession|null):void{
 const provider=session?.user?.provider;
 if(!session?.enabled||!session.user?.id||!known(provider))return;
 try{
  if(localStorage.getItem(STORAGE_KEY)!==provider)localStorage.setItem(STORAGE_KEY,provider);
 }catch{/* Storage is optional; sign-in still works. */}
}
