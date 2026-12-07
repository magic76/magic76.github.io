import {fetchAccountSession,type AccountSession} from "./accountSession";
import {useSyncExternalStore} from "react";
import {trackUsageEvent} from "../analytics/usage";
import {resolveGuestVoiceAccess,fetchGuestTrialConfig,guestTrialDiscoveryEnabled,invalidateGuestTrialConfig} from "./guestTrial";
export type GuestTrialQuota={enabled:boolean;remaining:number|null;limit:number|null;seconds:number|null;signinRequired:boolean;member:boolean;memberTextLimit:number|null;resolved:boolean;resumeUntil?:number;meteredVoice?:true};
const EMPTY:GuestTrialQuota={enabled:false,remaining:null,limit:null,seconds:null,signinRequired:false,member:false,memberTextLimit:null,resolved:false};

// The homepage and portal share one request, snapshot and trial-used listener.
// A skipped (SSR or BYOK) subscriber never starts discovery or session requests.
let status:GuestTrialQuota=EMPTY;
let pending:Promise<GuestTrialQuota>|null=null;
let revision=0;
let midnightTimer:number|null=null;
let exhaustedDay="";
function trackExhausted(next:GuestTrialQuota){
 if(!next.enabled||!next.resolved||!next.meteredVoice||next.remaining!==0||next.limit===null||next.limit<=0||Number(next.resumeUntil)>Date.now())return;
 const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 if(exhaustedDay===day)return;
 const key="koolo_commerce_exhausted_day";
 try{if(localStorage.getItem(key)===day)return;localStorage.setItem(key,day)}catch{/* In-memory dedupe. */}
 exhaustedDay=day;trackUsageEvent("commerce_free_exhausted","voice");
}
const subscribers=new Set<()=>void>();
const snapshot=()=>status;
const emptySnapshot=()=>EMPTY;
const noSubscribe=()=>()=>{};

/** Never invent quota counts: a null means the API cannot verify the visitor's allowance. */
async function loadQuota():Promise<GuestTrialQuota>{
 const config=await fetchGuestTrialConfig();
 if(!config.enabled)return {...EMPTY,resolved:true};
 let account:AccountSession|undefined;
 if(config.memberMetering||config.signinRequired){
  try{account=await fetchAccountSession()}catch{if(config.meteredVoice)return {...EMPTY,resolved:true,meteredVoice:true};/* Unverified account never supplies a member quota. */}
 }
 const access=resolveGuestVoiceAccess(config,account,true);
 const memberTextLimit=access.member&&config.dailyQuota&&account?.textTrial?.limit===50?account.textTrial.limit:null;
 return {enabled:true,remaining:access.remaining,limit:access.limit,resumeUntil:access.resumeUntil,...(config.meteredVoice?{meteredVoice:true}:{}),seconds:typeof config.seconds==="number"&&config.seconds>0?config.seconds:null,signinRequired:Boolean(config.signinRequired),member:access.member,memberTextLimit,resolved:true};
}
function refresh(force=false){
 if(!guestTrialDiscoveryEnabled())return;
 if(pending&&!force)return;
 const requestId=++revision;
 const request=loadQuota().catch(()=>({...EMPTY,resolved:true}));
 pending=request;
 void request.then(next=>{
  if(requestId!==revision||!subscribers.size)return;
  status=next;
  trackExhausted(next);
  for(const notify of subscribers)notify();
 }).finally(()=>{if(pending===request)pending=null});
}
function scheduleDailyRefresh(){
 if(midnightTimer!==null)window.clearTimeout(midnightTimer);
 const now=Date.now(),dayMs=86400000,offsetMs=8*3600000;
 const next=Math.floor((now+offsetMs)/dayMs+1)*dayMs-offsetMs;
 midnightTimer=window.setTimeout(()=>{midnightTimer=null;refresh(true);if(subscribers.size)scheduleDailyRefresh()},next-now+1000);
}
function onVisible(){if(document.visibilityState==="visible")refresh(true)}
function onTrialUsed(){
 invalidateGuestTrialConfig();
 refresh(true);
}
function subscribe(notify:()=>void){
 const first=subscribers.size===0;
 subscribers.add(notify);
 if(first){
  window.addEventListener("crew:guest-trial-used",onTrialUsed);
  document.addEventListener("visibilitychange",onVisible);
  scheduleDailyRefresh();refresh();
 }
 return ()=>{
  subscribers.delete(notify);
  if(!subscribers.size){
   window.removeEventListener("crew:guest-trial-used",onTrialUsed);
   document.removeEventListener("visibilitychange",onVisible);
   if(midnightTimer!==null){window.clearTimeout(midnightTimer);midnightTimer=null}
   // Preserve an in-flight request across React StrictMode effect remounts.
   status=EMPTY;
  }
 };
}
export function useGuestTrialQuota(skip:boolean):GuestTrialQuota{
 return useSyncExternalStore(skip?noSubscribe:subscribe,skip?emptySnapshot:snapshot,emptySnapshot);
}
