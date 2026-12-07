import type {GuestTrialGrant,GuestTeacherVisualMode} from "./guestTrial";
export type PaidVoiceScope={friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;auxiliary?:boolean};
type Status={availableSeconds:number;reservedSeconds:number;ready:boolean;canStart:boolean};
const ENDPOINT="/api/voice/paid-grant";
export async function fetchPaidVoiceStatus(signal?:AbortSignal):Promise<Status|null>{
 try{
  const res=await fetch(ENDPOINT,{credentials:"same-origin",cache:"no-store",signal});
  if(!res.ok)return null;
  const data=await res.json() as Status;
  return data.ready===true&&Number.isSafeInteger(data.availableSeconds)&&data.availableSeconds>0&&data.reservedSeconds===0?data:null;
 }catch{return null}
}
export async function requestPaidVoiceGrant(scope:PaidVoiceScope,signal?:AbortSignal):Promise<GuestTrialGrant|null>{
 try{
  const res=await fetch(ENDPOINT,{method:"POST",credentials:"same-origin",cache:"no-store",signal,headers:{"content-type":"application/json"},body:JSON.stringify(scope)});
  if(!res.ok)return null;
  const data=await res.json() as GuestTrialGrant;
  if(data.source!=="paid"||data.meteredVoice!==true||!data.token?.startsWith("koolo-paid-relay-v1.")||data.model!=="gemini-4-live"||!Number.isSafeInteger(data.seconds)||data.seconds<1||data.seconds>600)return null;
  return data;
 }catch{return null}
}
