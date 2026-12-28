export const PIPER_VOICE_ID="en_US-kristin-medium";
export const PIPER_MODEL_BYTES=63_531_379;

type PiperWorkerRequest={id:number;type:"status"|"install"|"remove"|"speak";text?:string};
type PiperWorkerReply={id:number;type:"result";value?:unknown}|{id:number;type:"progress";loaded:number;total:number}|{id:number;type:"error";message:string};
type Pending={resolve:(value:unknown)=>void;reject:(error:Error)=>void;progress?:(loaded:number,total:number)=>void};

let installPromise:Promise<void>|null=null;
let worker:Worker|null=null;
let nextRequestId=1;
let installedCache:boolean|null=null;
let currentAudio:HTMLAudioElement|null=null;
let currentAudioUrl:string|null=null;
let finishAudio:(()=>void)|null=null;
let playbackId=0;
const pending=new Map<number,Pending>();

function ensureWorker(){
 if(worker)return worker;
 worker=new Worker(new URL("./learningPiper.worker.ts",import.meta.url),{type:"module",name:"koolo-piper-kristin"});
 worker.onmessage=(event:MessageEvent<PiperWorkerReply>)=>{
  const message=event.data,current=pending.get(message.id);if(!current)return;
  if(message.type==="progress"){current.progress?.(message.loaded,message.total);return}
  pending.delete(message.id);
  if(message.type==="error")current.reject(Error(message.message));
  else current.resolve(message.value);
 };
 worker.onerror=event=>{
  for(const current of pending.values())current.reject(Error(event.message||"Piper worker failed"));
  pending.clear();worker?.terminate();worker=null;
 };
 return worker;
}

function request<T>(type:PiperWorkerRequest["type"],options:{text?:string;progress?:(loaded:number,total:number)=>void}={}):Promise<T>{
 const id=nextRequestId++;
 return new Promise<T>((resolve,reject)=>{
  pending.set(id,{resolve:resolve as (value:unknown)=>void,reject,progress:options.progress});
  try{ensureWorker().postMessage({id,type,text:options.text} satisfies PiperWorkerRequest)}catch(error){pending.delete(id);reject(error instanceof Error?error:Error(String(error)))}
 });
}

export async function isPiperVoiceInstalled():Promise<boolean>{
 if(installedCache!==null)return installedCache;
 try{installedCache=await request<boolean>("status");return installedCache}catch{return false}
}

export function installPiperVoice(onProgress:(loaded:number,total:number)=>void):Promise<void>{
 if(installPromise)return installPromise;
 const task=(async()=>{
  if(typeof navigator!="undefined"&&navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
  installedCache=await request<boolean>("install",{progress:onProgress});
  if(!installedCache)throw Error("PIPER_INSTALL_INCOMPLETE");
 })();
 const pending=task.finally(()=>{installPromise=null});
 installPromise=pending;
 return pending;
}

export async function removePiperVoice():Promise<void>{
 stopPiperSpeech();
 await request<boolean>("remove");
 installedCache=false;
}

export function stopPiperSpeech(){
 playbackId+=1;
 const finish=finishAudio;finishAudio=null;finish?.();
 if(currentAudio){currentAudio.pause();currentAudio.removeAttribute("src");currentAudio.load();currentAudio=null}
 if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null}
 try{window.speechSynthesis?.cancel()}catch{}
}

export async function speakWithPiper(text:string,speed:"normal"|"slow"="normal",_rateScale=1,pitchScale=1,onPlayback?:(audio:HTMLAudioElement)=>void):Promise<void>{
 stopPiperSpeech();
 const id=playbackId,blob=await request<Blob>("speak",{text});
 if(id!==playbackId)return;
 const audio=new Audio(URL.createObjectURL(blob));
 currentAudio=audio;currentAudioUrl=audio.src;
 void _rateScale;
 audio.playbackRate=speed==="slow"?0.8:1;
 const pitch=Number.isFinite(pitchScale)?Math.max(0.85,Math.min(1.15,pitchScale)):1;
 if(pitch!==1){audio.preservesPitch=false;audio.playbackRate*=pitch}
 await new Promise<void>((resolve,reject)=>{
  let done=false;
  const finish=(error?:Error)=>{if(done)return;done=true;if(finishAudio===cancel)finishAudio=null;audio.onplaying=null;audio.onended=null;audio.onerror=null;if(error)reject(error);else resolve()};
  const cancel=()=>finish();finishAudio=cancel;
  if(onPlayback)audio.onplaying=()=>onPlayback(audio);
  audio.onended=()=>finish();audio.onerror=()=>finish(Error("Piper audio playback failed"));
  void audio.play().catch(error=>finish(error instanceof Error?error:Error(String(error))));
 });
 if(id===playbackId){if(currentAudio===audio)currentAudio=null;if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null}}
}
