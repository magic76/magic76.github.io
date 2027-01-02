/** Vocabulary pronunciation stays in the browser; never open Gemini Live or an AI connection.
 * speechSynthesis voices are the voices exposed by the browser/WebView. They may not
 * include every voice installed in Android's native TextToSpeech settings.
 */
export const VOCAB_VOICE_KEY="crew_vocab_english_voice_v1";
export const VOCAB_SPEED_KEY="crew_vocab_speech_speed_v1";

export type VocabularySpeechSpeed="normal"|"slow";
type EnglishVoice=Pick<SpeechSynthesisVoice,"lang"|"name"|"voiceURI"|"localService"|"default">;

export function voiceId(voice:Pick<EnglishVoice,"voiceURI"|"lang"|"name">):string{
 return voice.voiceURI+"|"+voice.lang+"|"+voice.name;
}
export function localEnglishVoices<T extends EnglishVoice>(voices:readonly T[]):T[]{
 return voices.filter(voice=>/^en(?:-|$)/i.test(voice.lang)&&voice.localService===true)
  .sort((a,b)=>{
   const quality=(v:T)=>/natural|neural|enhanced|premium|high.?quality/i.test(v.name)?0:1;
   const locale=(v:T)=>/^en-US$/i.test(v.lang)?0:1;
   return quality(a)-quality(b)||locale(a)-locale(b)||a.name.localeCompare(b.name);
  });
}
export function selectLocalEnglishVoice<T extends EnglishVoice>(
 voices:readonly T[],preferredVoiceId:string
):T|undefined{
 const local=localEnglishVoices(voices);
 return local.find(v=>voiceId(v)===preferredVoiceId)||local.find(v=>v.default)||local[0];
}
export function speechRate(speed:VocabularySpeechSpeed):number{
 return speed==="slow"?0.8:1;
}
export function readSpeechPreferences():{voice:string;speed:VocabularySpeechSpeed}{
 try{
  return{
   voice:localStorage.getItem(VOCAB_VOICE_KEY)||"",
   speed:localStorage.getItem(VOCAB_SPEED_KEY)==="slow"?"slow":"normal"
  };
 }catch{return{voice:"",speed:"normal"};}
}
export function saveSpeechPreferences(voice:string,speed:VocabularySpeechSpeed):void{
 try{
  localStorage.setItem(VOCAB_VOICE_KEY,voice);
  localStorage.setItem(VOCAB_SPEED_KEY,speed);
 }catch{/* Local storage may be blocked; in-memory settings remain available. */}
}


let finishVocabularySpeech:(()=>void)|null=null;

/** Play short vocabulary items with the browser's own speech synthesis, never the Kitten learning voice. */
export async function speakVocabularyText(text:string,language:string,speed:VocabularySpeechSpeed="normal",customRate?:number):Promise<void>{
 const value=text.trim();
 if(!value)throw Error("EMPTY_SPEECH_TEXT");
 if(typeof window==="undefined"||!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined")
  throw Error("Speech synthesis unavailable");
 const synth=window.speechSynthesis;
 const previous=finishVocabularySpeech;
 finishVocabularySpeech=null;
 previous?.();
 synth.cancel();
 const utterance=new SpeechSynthesisUtterance(value);
 const locale=/^en(?:-|$)/i.test(language)?(/^(en-GB)$/i.test(language)?"en-GB":"en-US"):language;
 let voices=synth.getVoices();
 if(!voices.length&&typeof synth.addEventListener==="function"){
  voices=await new Promise<SpeechSynthesisVoice[]>(resolve=>{
   const done=()=>{synth.removeEventListener("voiceschanged",onReady);resolve(synth.getVoices())};
   const onReady=()=>{clearTimeout(timer);done()};
   const timer=setTimeout(done,250);
   synth.addEventListener("voiceschanged",onReady);
  });
 }
 const preferences=readSpeechPreferences();
 const voice=/^en(?:-|$)/i.test(locale)?selectLocalEnglishVoice(voices,preferences.voice)
  :voices.find(item=>item.lang.toLowerCase()===locale.toLowerCase())
   ||voices.find(item=>item.lang.toLowerCase().split("-")[0]===locale.toLowerCase().split("-")[0]);
 utterance.lang=voice?.lang||locale;
 if(voice)utterance.voice=voice;
 utterance.rate=customRate??speechRate(speed);
 utterance.pitch=1;
 await new Promise<void>((resolve,reject)=>{
  let finished=false;
  const finish=(error?:Error)=>{
   if(finished)return;
   finished=true;
   utterance.onend=null;
   utterance.onerror=null;
   if(finishVocabularySpeech===cancel)finishVocabularySpeech=null;
   if(error)reject(error);else resolve();
  };
  const cancel=()=>finish();
  finishVocabularySpeech=cancel;
  utterance.onend=()=>finish();
  utterance.onerror=event=>{
   if(event.error==="canceled"||event.error==="interrupted")finish();
   else finish(Error("Speech synthesis failed: "+event.error));
  };
  try{synth.speak(utterance)}catch(error){finish(error instanceof Error?error:Error(String(error)))}
 });
}
