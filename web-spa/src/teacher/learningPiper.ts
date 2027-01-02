import {learningPlaybackElement,markLearningMediaStarted,markLearningMediaDenied} from "./learningMedia";

export const PIPER_VOICE_ID="kitten-eleanor";
export const PIPER_CAT_VOICE_ID="kitten-frank";
export const PIPER_MODEL_BYTES=13_464_000;

export type PiperVoicePhase="idle"|"downloading"|"ready"|"error";
export type PiperVoiceSnapshot={phase:PiperVoicePhase;percent:number};

type PiperWorkerRequest={id:number;type:"status"|"install"|"warm"|"remove"|"speak";voiceId?:string;text?:string;speed?:number;expressive?:boolean};
type PiperWorkerReply={id:number;type:"result";value?:unknown}|{id:number;type:"progress";loaded:number;total:number}|{id:number;type:"error";message:string};
type Pending={resolve:(value:unknown)=>void;reject:(error:Error)=>void;progress?:(loaded:number,total:number)=>void};

let installPromise:Promise<void>|null=null;
let installedCache:boolean|null=null;
let sharedState:PiperVoiceSnapshot={phase:"idle",percent:0};
const stateListeners=new Set<()=>void>();
let worker:Worker|null=null;
let nextRequestId=1;
let currentAudio:HTMLAudioElement|null=null;
let currentAudioUrl:string|null=null;
let finishAudio:(()=>void)|null=null;
let playbackId=0;
let prepared:{key:string;promise:Promise<Blob>}|null=null;
const pending=new Map<number,Pending>();

function emitVoiceState(next:PiperVoiceSnapshot){
 if(sharedState.phase===next.phase&&sharedState.percent===next.percent)return;
 sharedState=next;
 for(const fn of stateListeners)fn();
}

export function getPiperVoiceSnapshot(_voiceId=PIPER_VOICE_ID):PiperVoiceSnapshot{
 void _voiceId;
 if(installedCache)return {phase:"ready",percent:100};
 return sharedState;
}

export function subscribePiperVoiceStatus(listener:()=>void):()=>void{
 stateListeners.add(listener);
 return()=>{stateListeners.delete(listener)};
}

function ensureWorker(){
 if(worker)return worker;
 worker=new Worker(new URL("./learningPiper.worker.ts",import.meta.url),{type:"module",name:"koolo-kitten-pico"});
 worker.onmessage=(event:MessageEvent<PiperWorkerReply>)=>{
  const message=event.data,current=pending.get(message.id);if(!current)return;
  if(message.type==="progress"){current.progress?.(message.loaded,message.total);return}
  pending.delete(message.id);
  if(message.type==="error")current.reject(Error(message.message));
  else current.resolve(message.value);
 };
 worker.onerror=event=>{
  for(const current of pending.values())current.reject(Error(event.message||"Kitten TTS worker failed"));
  pending.clear();worker?.terminate();worker=null;
 };
 return worker;
}

function request<T>(type:PiperWorkerRequest["type"],options:{voiceId?:string;text?:string;speed?:number;expressive?:boolean;progress?:(loaded:number,total:number)=>void}={}):Promise<T>{
 const id=nextRequestId++;
 return new Promise<T>((resolve,reject)=>{
  pending.set(id,{resolve:resolve as (value:unknown)=>void,reject,progress:options.progress});
  try{ensureWorker().postMessage({id,type,voiceId:options.voiceId,text:options.text,speed:options.speed,expressive:options.expressive} satisfies PiperWorkerRequest)}catch(error){pending.delete(id);reject(error instanceof Error?error:Error(String(error)))}
 });
}

export async function isPiperVoiceInstalled(_voiceId=PIPER_VOICE_ID):Promise<boolean>{
 void _voiceId;
 if(installedCache!==null)return installedCache;
 try{
  installedCache=await request<boolean>("status");
  if(installedCache)emitVoiceState({phase:"ready",percent:100});
  return installedCache;
 }catch{return false}
}

export function installPiperVoice(onProgress:(loaded:number,total:number)=>void,_voiceId=PIPER_VOICE_ID):Promise<void>{
 void _voiceId;
 if(installedCache){
  void request<boolean>("warm").catch(()=>{});
  return Promise.resolve();
 }
 if(installPromise)return installPromise;
 emitVoiceState({phase:"downloading",percent:0});
 const task=(async()=>{
  try{
   if(typeof navigator!="undefined"&&navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);
   installedCache=await request<boolean>("install",{progress:(loaded,total)=>{
    const pct=total>0?Math.min(100,Math.round((loaded/total)*100)):0;
    emitVoiceState({phase:"downloading",percent:pct});
    onProgress(loaded,total);
   }});
   if(!installedCache)throw Error("KITTEN_INSTALL_INCOMPLETE");
   emitVoiceState({phase:"ready",percent:100});
  }catch(error){
   emitVoiceState({phase:"error",percent:0});
   throw error;
  }
 })();
 const tracked=task.finally(()=>{installPromise=null});
 installPromise=tracked;
 return tracked;
}

export async function removePiperVoice(_voiceId=PIPER_VOICE_ID):Promise<void>{
 void _voiceId;
 stopPiperSpeech();
 prepared=null;
 await request<boolean>("remove");
 installedCache=false;
 emitVoiceState({phase:"idle",percent:0});
}

export function stopPiperSpeech(){
 playbackId+=1;
 const finish=finishAudio;finishAudio=null;finish?.();
 if(currentAudio){currentAudio.pause();currentAudio.removeAttribute("src");currentAudio.load();currentAudio=null}
 if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null}
 try{window.speechSynthesis?.cancel()}catch{}
}

function piperDelivery(speed:"normal"|"slow",rateScale:number,pitchScale:number,expressive:boolean){
 const pitch=Number.isFinite(pitchScale)?Math.max(0.85,Math.min(1.15,pitchScale)):1;
 const rate=Number.isFinite(rateScale)?Math.max(.85,Math.min(1.2,rateScale)):1;
 const modelSpeed=(speed==="slow"?0.86:1)*(expressive?rate/pitch:1);
 return {pitch,modelSpeed};
}

function speechKey(text:string,voiceId:string,modelSpeed:number,expressive:boolean){
 return JSON.stringify([text,voiceId,modelSpeed,expressive]);
}

// Keep at most one prepared next turn in memory. Never starts playback or downloads a model.
export function preparePiperSpeech(text:string,speed:"normal"|"slow",rateScale:number,pitchScale:number,voiceId=PIPER_VOICE_ID){
 if(!installedCache||!text.trim())return;
 const {modelSpeed}=piperDelivery(speed,rateScale,pitchScale,true);
 const key=speechKey(text,voiceId,modelSpeed,true);
 if(prepared?.key===key)return;
 const promise=request<Blob>("speak",{voiceId,text,speed:modelSpeed,expressive:true});
 prepared={key,promise};
 void promise.catch(()=>{if(prepared?.promise===promise)prepared=null});
}

export async function speakWithPiper(text:string,speed:"normal"|"slow"="normal",rateScale=1,pitchScale=1,onPlayback?:(audio:HTMLAudioElement)=>void,voiceId=PIPER_VOICE_ID,expressive=false):Promise<void>{
 stopPiperSpeech();
 const {pitch,modelSpeed}=piperDelivery(speed,rateScale,pitchScale,expressive);
 const id=playbackId,key=speechKey(text,voiceId,modelSpeed,expressive);
 const promise=prepared?.key===key?prepared.promise:request<Blob>("speak",{voiceId,text,speed:modelSpeed,expressive});
 prepared=null;
 const blob=await promise;
 if(id!==playbackId)return;
 const audio=await learningPlaybackElement();
 if(id!==playbackId)return;
 const url=URL.createObjectURL(blob);
 audio.src=url;
 currentAudio=audio;currentAudioUrl=url;
 audio.preservesPitch=pitch===1;audio.playbackRate=pitch;
 try{await new Promise<void>((resolve,reject)=>{
  let done=false;
  const finish=(error?:Error)=>{if(done)return;done=true;if(finishAudio===cancel)finishAudio=null;audio.onplaying=null;audio.onended=null;audio.onerror=null;if(error)reject(error);else resolve()};
  const cancel=()=>finish();finishAudio=cancel;
  audio.onplaying=()=>{markLearningMediaStarted();onPlayback?.(audio)};
  audio.onended=()=>finish();audio.onerror=()=>finish(Error("Kitten audio playback failed"));
  void audio.play().catch(error=>{
   if(error?.name==="NotAllowedError"){
    if(id===playbackId)markLearningMediaDenied();
    finish(Object.assign(Error("Speech playback requires a user gesture"),{name:"NotAllowedError"}));
   }else finish(error instanceof Error?error:Error(String(error)));
  });
 })}finally{
  if(id===playbackId){if(currentAudio===audio)currentAudio=null;if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null}}
 }
}
