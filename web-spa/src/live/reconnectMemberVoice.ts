import {fetchAccountSession} from "../lib/accountSession";
import {fetchGuestTrialConfig,GUEST_TOKEN_ENDPOINT,requiresGuestVoiceVerification,type GuestTrialGrant} from "../lib/guestTrial";
import {isMeteredVoiceToken} from "../lib/meteredGuestSocket.mjs";

// Reuse the public signed-member grant path, never a spent relay token, an
// anonymous trial, an admin canary, or the endpoint for purchased minutes.
export async function reconnectMemberVoice(owner:string,previous:GuestTrialGrant,stillCurrent:()=>boolean,deadlineMs:number,follow?:{day:string;role:"teacher"|"friend"}):Promise<GuestTrialGrant|null>{
 const signal=AbortSignal.timeout(Math.max(1,Math.min(9000,Math.floor(deadlineMs-performance.now()))));
 const live=()=>!signal.aborted&&performance.now()<deadlineMs&&stillCurrent()&&document.visibilityState!=="hidden";
 const bounded=async <T,>(work:Promise<T>):Promise<T>=>{
  signal.throwIfAborted();
  let abort=()=>{};
  try{return await Promise.race([work,new Promise<never>((_,reject)=>{
   abort=()=>reject(signal.reason);signal.addEventListener("abort",abort,{once:true});
  })])}finally{signal.removeEventListener("abort",abort)}
 };
 const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
 try{
  for(let i=0;i<5&&live();i++){
   if(i)await pause(900);
   if(!live()||navigator.onLine===false)continue;
   const config=await bounded(fetchGuestTrialConfig());
   if(!live()||!config.enabled||!config.meteredVoice||requiresGuestVoiceVerification(config,true))return null;
   const account=await fetch("/api/auth/session",{credentials:"same-origin",cache:"no-store",signal});
   if(!account.ok||!live())return null;
   const {user,freeVoiceTime}=await account.json();
   if(!live()||user?.id!==owner||freeVoiceTime?.status!=="ready"||follow&&freeVoiceTime.day!==follow.day)return null;
   // No new reservation until the existing one has settled on the server.
   if(freeVoiceTime.reservedSeconds!==0)continue;
   if(!(Number.isSafeInteger(freeVoiceTime.availableSeconds)&&freeVoiceTime.availableSeconds>0))return null;
   const ticketRes=await fetch("/api/auth/guest-ticket",{method:"POST",credentials:"same-origin",cache:"no-store",signal,headers:{"content-type":"application/json"},body:"{}"});
   if(!ticketRes.ok||!live())return null;
   const {ticket}=await ticketRes.json();
   if(!live()||typeof ticket!=="string"||!ticket)return null;
   // Read the signed assertion subject only to prevent cross-account continuity
   // on a concurrent sign-in change. The Worker still verifies the HMAC.
   const [encoded,signature]=ticket.split(".");
   if(!signature||JSON.parse(atob(encoded.replace(/-/g,"+").replace(/_/g,"/"))).sub!==owner)return null;
   if((await bounded(fetchAccountSession())).user?.id!==owner||!live())return null;
   const scopes=follow?{
    role:follow.role,teacherAuxiliary:Boolean(previous.auxiliaryToken),teacherVisual:previous.teacherVisual,
    sessionRecall:previous.sessionRecall,learningFeedback:previous.learningFeedback,friendMemory:previous.friendMemory,wordGame:previous.wordGame,
   }:{role:"teacher",sessionRecall:previous.sessionRecall,teacherAuxiliary:Boolean(previous.auxiliaryToken),resumeFreeGrant:previous.token};
   const response=await fetch(GUEST_TOKEN_ENDPOINT,{method:"POST",cache:"no-store",signal,headers:{"content-type":"application/json"},body:JSON.stringify({authTicket:ticket,meteredVoice:true,...scopes})});
   if(!response.ok||!live())return null;
   const next=await response.json() as GuestTrialGrant;
   if(follow&&(next.teacherVisual!==previous.teacherVisual||next.wordGame!==previous.wordGame||Boolean(next.learningFeedback)!==Boolean(previous.learningFeedback)||Boolean(next.friendMemory)!==Boolean(previous.friendMemory)||Boolean(next.auxiliaryToken)!==Boolean(previous.auxiliaryToken)))return null;
   return live()&&next.meteredVoice===true&&!next.source&&!next.partnerToken&&next.model===previous.model&&isMeteredVoiceToken(next.token)&&next.token!==previous.token?next:null;
  }
 }catch{/* Keep manual retry available on timeout, denied access or broken network. */}
 return null;
}
