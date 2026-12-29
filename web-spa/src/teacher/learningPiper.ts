export const PIPER_VOICE_ID="en_US-ljspeech-medium";
export const PIPER_CAT_VOICE_ID="en_US-bryce-medium";
export const PIPER_MODEL_BYTES=63_531_379;

type PiperWorkerRequest={id:number;type:"status"|"install"|"remove"|"speak";voiceId?:string;text?:string};
type PiperWorkerReply={id:number;type:"result";value?:unknown}|{id:number;type:"progress";loaded:number;total:number}|{id:number;type:"error";message:string};
type Pending={resolve:(value:unknown)=>void;reject:(error:Error)=>void;progress?:(loaded:number,total:number)=>void};

export type PiperVoicePhase="idle"|"downloading"|"ready"|"error";
export type PiperVoiceSnapshot={phase:PiperVoicePhase;percent:number};

const installPromises=new Map<string,Promise<void>>();
const installedCache=new Map<string,boolean>();
const voiceStates=new Map<string,PiperVoiceSnapshot>();
const stateListeners=new Set<()=>void>();

function emitVoiceState(voiceId:string,next:PiperVoiceSnapshot){
 const prev=voiceStates.get(voiceId);
 if(prev&&prev.phase===next.phase&&prev.percent===next.percent)return;
 voiceStates.set(voiceId,next);
 for(const fn of stateListeners)fn();
}

export function getPiperVoiceSnapshot(voiceId=PIPER_VOICE_ID):PiperVoiceSnapshot{
 return voiceStates.get(voiceId)||{phase:installedCache.get(voiceId)?"ready":"idle",percent:installedCache.get(voiceId)?100:0};
}

export function subscribePiperVoiceStatus(listener:()=>void):()=>void{
 stateListeners.add(listener);
 return()=>{stateListeners.delete(listener)};
}
let worker:Worker|null=null;
let nextRequestId=1;
let currentAudio:HTMLAudioElement|null=null;
let currentAudioUrl:string|null=null;
let finishAudio:(()=>void)|null=null;
let playbackId=0;
const pending=new Map<number,Pending>();

function ensureWorker(){
 if(worker)return worker;
 worker=new Worker(new URL("./learningPiper.worker.ts",import.meta.url),{type:"module",name:"koolo-piper-voices"});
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

function request<T>(type:PiperWorkerRequest["type"],options:{voiceId?:string;text?:string;progress?:(loaded:number,total:number)=>void}={}):Promise<T>{
 const id=nextRequestId++;
 return new Promise<T>((resolve,reject)=>{
  pending.set(id,{resolve:resolve as (value:unknown)=>void,reject,progress:options.progress});
  try{ensureWorker().postMessage({id,type,voiceId:options.voiceId,text:options.text} satisfies PiperWorkerRequest)}catch(error){pending.delete(id);reject(error instanceof Error?error:Error(String(error)))}
 });
}

export async function isPiperVoiceInstalled(voiceId=PIPER_VOICE_ID):Promise<boolean>{
 if(installedCache.has(voiceId))return installedCache.get(voiceId)!;
 try{
  const ok=await request<boolean>("status",{voiceId});
  installedCache.set(voiceId,ok);
  if(ok)emitVoiceState(voiceId,{phase:"ready",percent:100});
  return ok;
 }catch{return false}
}

export function installPiperVoice(onProgress:(loaded:number,total:number)=>void,voiceId=PIPER_VOICE_ID):Promise<void>{
 const existing=installPromises.get(voiceId);
 if(existing)return existing;
 emitVoiceState(voiceId,{phase:"downloading",percent:0});
 const task=(async()=>{
  try{
   if(typeof navigator!="undefined"&&navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
   const ok=await request<boolean>("install",{voiceId,progress:(loaded,total)=>{
    const pct=total>0?Math.min(100,Math.round((loaded/total)*100)):0;
    emitVoiceState(voiceId,{phase:"downloading",percent:pct});
    onProgress(loaded,total);
   }});
   installedCache.set(voiceId,ok);
   if(!ok)throw Error("PIPER_INSTALL_INCOMPLETE");
   emitVoiceState(voiceId,{phase:"ready",percent:100});
  }catch(error){
   emitVoiceState(voiceId,{phase:"error",percent:0});
   throw error;
  }
 })();
 const tracked=task.finally(()=>{installPromises.delete(voiceId)});
 installPromises.set(voiceId,tracked);
 return tracked;
}

export async function removePiperVoice(voiceId=PIPER_VOICE_ID):Promise<void>{
 stopPiperSpeech();
 await request<boolean>("remove",{voiceId});
 installedCache.set(voiceId,false);
 emitVoiceState(voiceId,{phase:"idle",percent:0});
}

export function stopPiperSpeech(){
 playbackId+=1;
 const finish=finishAudio;finishAudio=null;finish?.();
 if(currentAudio){currentAudio.pause();currentAudio.removeAttribute("src");currentAudio.load();currentAudio=null}
 if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null}
 try{window.speechSynthesis?.cancel()}catch{}
}

export async function speakWithPiper(text:string,speed:"normal"|"slow"="normal",_rateScale=1,pitchScale=1,onPlayback?:(audio:HTMLAudioElement)=>void,voiceId=PIPER_VOICE_ID):Promise<void>{
 stopPiperSpeech();
 const id=playbackId,blob=await request<Blob>("speak",{voiceId,text});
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
