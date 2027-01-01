import {TARGET_LANGUAGES} from "./targetLanguages";
import {getDeviceCapabilities,speakText} from "../lib/deviceCapabilities";
import {isPiperVoiceInstalled,speakWithPiper,stopPiperSpeech} from "./learningPiper";

export type LearningSpeechSpeed="normal"|"slow";
const LANG_TAG:Record<string,string>={en:"en-US",es:"es-ES",fr:"fr-FR",de:"de-DE",it:"it-IT",pt:"pt-BR",ja:"ja-JP",ko:"ko-KR",vi:"vi-VN",th:"th-TH",zh:"zh-TW",id:"id-ID",ru:"ru-RU",hi:"hi-IN"};
// Reclaim retired learning weights without touching unrelated Transformers.js models.
let legacyCleanupRequested=false;
function cleanupLegacyKokoroCache(){
 if(legacyCleanupRequested||typeof caches==="undefined")return;
 legacyCleanupRequested=true;
 void (async()=>{
  try{
   const names=await caches.keys();
   if(names.includes("koolo-learning-speech-v1"))await caches.delete("koolo-learning-speech-v1");
   if(names.includes("kokoro-voices"))await caches.delete("kokoro-voices");
   if(!names.includes("transformers-cache"))return;
   const cache=await caches.open("transformers-cache");
   for(const request of await cache.keys())if(/Kokoro-82M/i.test(request.url))await cache.delete(request).catch(()=>{});
  }catch{/* Best effort: never interrupt pronunciation. */}
 })();
}

export function normalizeLearningLanguage(value:string):string{
 const normalized=String(value||"").trim();
 if(/^en-gb$/i.test(normalized))return "en-GB";
 if(/^en-us$/i.test(normalized))return "en-US";
 return TARGET_LANGUAGES.find(item=>item.code===normalized||item.value===normalized||item.spoken===normalized)?.code||(/^[a-z]{2}(?:-[A-Z]{2})?$/.test(normalized)?normalized.split("-")[0]:"en");
}

let finishCurrent:(()=>void)|null=null;
let speechRequestId=0;
export function stopLearningSpeech(){
 speechRequestId+=1;
 stopPiperSpeech();
 const finish=finishCurrent;finishCurrent=null;finish?.();
 try{window.speechSynthesis?.cancel()}catch{}
}

/** Match the requested accent before considering other voices in the same language.
 * Optional voiceIndex (>0) selects a distinct secondary voice in the same language for multi-character dialogues. */
export function selectLearningVoice(voices:SpeechSynthesisVoice[],locale:string,voiceIndex=0){
 const tag=locale.toLowerCase(),prefix=tag.split("-")[0];
 const exact=voices.filter(voice=>voice.lang.toLowerCase()===tag);
 const sameLang=voices.filter(voice=>voice.lang.toLowerCase().split("-")[0]===prefix);
 const matching=exact.length?exact:sameLang;
 const primary=matching.find(voice=>voice.default)||matching.find(voice=>voice.localService)||matching[0];
 if(!voiceIndex||sameLang.length<2)return primary;
 const pool=sameLang.filter(voice=>voice!==primary);
 if(!pool.length)return primary;
 // Recognize both desktop voice names and Android Google TTS male voice IDs (tpd, iom, iol, gbb, gbd, rjs)
 const malePattern=/\b(male|man|daniel|alex|arthur|david|mark|guy|george|james|oliver|ryan|matthew|thomas|fred|aaron)\b|-x-(tpd|iom|iol|gbb|gbd|rjs)\b/i;
 const primaryIsMale=Boolean(primary?.name&&malePattern.test(primary.name));
 const primaryLang=primary?.lang?.toLowerCase()||"";
 const oppositeGender=pool.filter(voice=>Boolean(voice.name&&malePattern.test(voice.name))!==primaryIsMale);
 const oppositeGenderAndAccent=oppositeGender.filter(voice=>voice.lang.toLowerCase()!==primaryLang);
 const otherAccent=pool.filter(voice=>voice.lang.toLowerCase()!==primaryLang);
 const candidates=oppositeGenderAndAccent.length?oppositeGenderAndAccent:oppositeGender.length?oppositeGender:otherAccent.length?otherAccent:pool;
 const idx=(Math.max(1,voiceIndex)-1)%candidates.length;
 return candidates[idx]||primary;
}

/** Installed Piper voices (LJSpeech / Bryce) for English learning; otherwise native/browser speech remains the zero-download fallback. */
export function isLearningSpeechAutoplayBlocked(error:unknown):boolean{
 return typeof error==="object"&&error!==null&&"name" in error&&error.name==="NotAllowedError";
}

export async function speakLearningText(text:string,languageValue:string,options:{speed?:LearningSpeechSpeed;pitch?:number;voiceIndex?:number;rateScale?:number;piperPitchScale?:number;piperVoiceId?:string;expressive?:boolean;stopOnAutoplayBlock?:boolean;onPlayback?:(audio?:HTMLAudioElement)=>void}={}):Promise<void>{
 const value=text.trim();if(!value)throw Error("EMPTY_SPEECH_TEXT");
 stopLearningSpeech();
 const requestId=++speechRequestId;
 cleanupLegacyKokoroCache();
 const language=/^zh-cn$/i.test(languageValue)?"zh-CN":normalizeLearningLanguage(languageValue),speed=options.speed||"normal";
 const hasVoiceStyling=typeof options.pitch==="number"||(typeof options.voiceIndex==="number"&&options.voiceIndex>0)||typeof options.rateScale==="number";
 const mode=getDeviceCapabilities().tts;
 if(language==="en"||language==="en-US"){
  const wantsCustomVoice=Boolean(options.piperVoiceId);
  const customReady=wantsCustomVoice?await isPiperVoiceInstalled(options.piperVoiceId):false;
  const defaultReady=!customReady&&await isPiperVoiceInstalled();
  if(customReady||defaultReady){
   if(requestId!==speechRequestId)return;
   try{
    const scale=typeof options.rateScale==="number"&&Number.isFinite(options.rateScale)?options.rateScale:1;
    const pitch=customReady?1:options.piperPitchScale;
    if(options.expressive)await speakWithPiper(value,speed,scale,options.piperPitchScale,options.onPlayback,customReady?options.piperVoiceId:undefined,true);
    else if(customReady)await speakWithPiper(value,speed,scale,pitch,options.onPlayback,options.piperVoiceId);
    else await speakWithPiper(value,speed,scale,options.piperPitchScale,options.onPlayback);
    return;
   }catch(error){
    if(options.stopOnAutoplayBlock&&isLearningSpeechAutoplayBlocked(error))throw error;
    if(!(error instanceof Error)||!error.message.includes("cancel"))console.warn("Piper learning voice playback failed; using device speech",error);
   }
  }
 }
 if(requestId!==speechRequestId)return;
 // The existing native bridge accepts text and rate only, not locale/voice/pitch.
 if(!hasVoiceStyling&&(language==="en"||language==="en-US")&&(mode==="native-message"||mode==="native-legacy")){
  options.onPlayback?.();await speakText(value,{speed});return;
 }
 if(!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined"){
  if((language==="en"||language==="en-US")&&(mode==="native-message"||mode==="native-legacy")){
   options.onPlayback?.();await speakText(value,{speed});return;
  }
  throw Error("Speech synthesis unavailable");
 }
 const synth=window.speechSynthesis,locale=LANG_TAG[language]||language;
 let voices=synth.getVoices();
 if(!voices.length&&hasVoiceStyling&&typeof synth.addEventListener==="function"){
  voices=await new Promise<SpeechSynthesisVoice[]>(resolve=>{
   const done=()=>{synth.removeEventListener("voiceschanged",onReady);resolve(synth.getVoices())};
   const onReady=()=>{clearTimeout(timer);done()};
   const timer=setTimeout(done,250);
   synth.addEventListener("voiceschanged",onReady);
  });
 }
 const utterance=new SpeechSynthesisUtterance(value);
 const voice=selectLearningVoice(voices,locale,options.voiceIndex||0);
 utterance.lang=voice?.lang||locale;
 if(voice)utterance.voice=voice;
 const baseRate=speed==="slow"?0.8:1;
 const scale=typeof options.rateScale==="number"&&Number.isFinite(options.rateScale)?options.rateScale:1;
 utterance.rate=Math.max(0.5,Math.min(1.6,Number((baseRate*scale).toFixed(2))));
 if(typeof options.pitch==="number"&&Number.isFinite(options.pitch)){
  utterance.pitch=Math.max(0.5,Math.min(2,options.pitch));
 }
 await new Promise<void>((resolve,reject)=>{
  const finish=(error?:Error)=>{
   if(finishCurrent!==cancel)return;
   finishCurrent=null;utterance.onend=null;utterance.onerror=null;
   if(error)reject(error);else resolve();
  };
  const cancel=()=>{utterance.onend=null;utterance.onerror=null;resolve()};
  finishCurrent=cancel;
  utterance.onstart=()=>{if(requestId===speechRequestId)options.onPlayback?.()};
  utterance.onend=()=>finish();
  utterance.onerror=event=>finish(event.error==="canceled"||event.error==="interrupted"?undefined:event.error==="not-allowed"?Object.assign(Error("Speech playback requires a user gesture"),{name:"NotAllowedError"}):Error("Speech synthesis failed: "+event.error));
  try{synth.speak(utterance)}catch(error){finish(isLearningSpeechAutoplayBlocked(error)?Object.assign(Error("Speech playback requires a user gesture"),{name:"NotAllowedError"}):error instanceof Error?error:Error(String(error)))}
 });
}
