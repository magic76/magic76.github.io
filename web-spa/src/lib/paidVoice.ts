import type {GuestTrialGrant,GuestTeacherVisualMode,GuestWordGame} from "./guestTrial";
export type PaidVoiceScope={sessionRecall?:boolean;wordGame?:GuestWordGame;role?:"friend"|"teacher";sceneRoles?:2|3;friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;auxiliary?:boolean};
type Status={availableSeconds:number;reservedSeconds:number;ready:boolean;canStart:boolean};
const ENDPOINT="/api/voice/paid-grant";
async function paidRequest<T>(read:(signal:AbortSignal)=>Promise<T>,ms:number):Promise<T>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{return await read(controller.signal)}finally{clearTimeout(timer)}
}
export async function fetchPaidVoiceStatus():Promise<Status|null>{
 try{
  const res=await paidRequest(signal=>fetch(ENDPOINT,{credentials:"same-origin",cache:"no-store",signal}),5000);
  if(!res.ok)return null;
  const data=await res.json() as Status;
  return data.ready===true&&Number.isSafeInteger(data.availableSeconds)&&data.availableSeconds>0&&data.reservedSeconds===0?data:null;
 }catch{return null}
}
export async function requestPaidVoiceGrant(scope:PaidVoiceScope):Promise<GuestTrialGrant|null>{
 try{
  const res=await paidRequest(signal=>fetch(ENDPOINT,{method:"POST",credentials:"same-origin",cache:"no-store",signal,headers:{"content-type":"application/json"},body:JSON.stringify(scope)}),15000);
  if(!res.ok)return null;
  const data=await res.json() as GuestTrialGrant;
  if(data.wordGame!==scope.wordGame||data.source!=="paid"||data.meteredVoice!==true||!data.token?.startsWith("koolo-paid-relay-v1.")||data.model!=="gemini-4-live"||!Number.isSafeInteger(data.seconds)||data.seconds<1||data.seconds>600)return null;
  return data;
 }catch{return null}
}
