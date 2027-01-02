import * as ort from "onnxruntime-web";

const MODEL_BASE="https://huggingface.co/KittenML/kitten-tts-2-pico/resolve/main";
const ORT_WASM_BASE="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/";
const SAMPLE_RATE=24000;
const MODEL_FILE="kitten_tts_2_pico_en.onnx";
const VOICES_FILE="voices_en.npz";
const VOCAB_FILE="vocab.json";
const CMU_FILE="cmu_misaki_us.json";
const LICENSE_FILE="README.md";
const MODEL_MIN_BYTES=7_950_000;
const TOTAL_BYTES=13_464_000;

type RequestMessage={id:number;type:"status"|"install"|"warm"|"remove"|"speak";voiceId?:string;text?:string;speed?:number;expressive?:boolean};
type WorkerScope={onmessage:((event:MessageEvent<RequestMessage>)=>void)|null;postMessage(message:unknown):void};
const scope=self as unknown as WorkerScope;

let session:ort.InferenceSession|null=null;
let vocabMap:Record<string,number>|null=null;
let cmuDict:Record<string,string>|null=null;
let voiceMatrices:Map<string,Float32Array>|null=null;
let enginePromise:Promise<void>|null=null;
let legacyCleaned=false;

function resolveVoiceKey(voiceId?:string):string{
 if(voiceId==="kitten-frank"||voiceId==="frank")return "frank";
 if(voiceId==="kitten-otis"||voiceId==="otis")return "otis";
 if(voiceId==="kitten-edith"||voiceId==="edith")return "edith";
 return "eleanor";
}

async function kittenDirectory(create=false):Promise<FileSystemDirectoryHandle>{
 const root=await navigator.storage.getDirectory();
 return root.getDirectoryHandle("kitten-pico",{create});
}

async function cleanupLegacyPiper(){
 if(legacyCleaned)return;
 legacyCleaned=true;
 try{
  const root=await navigator.storage.getDirectory();
  await root.removeEntry("piper",{recursive:true}).catch(()=>{});
 }catch{}
}

async function hasModel():Promise<boolean>{
 try{
  const dir=await kittenDirectory();
  for(const name of [MODEL_FILE,VOICES_FILE,VOCAB_FILE,CMU_FILE,LICENSE_FILE])await dir.getFileHandle(name);
  return (await (await dir.getFileHandle(MODEL_FILE)).getFile()).size>=MODEL_MIN_BYTES;
 }catch{return false}
}

function progress(id:number,loaded:number,total:number){
 scope.postMessage({id,type:"progress",loaded,total});
}

async function installFile(id:number,name:string,url:string,offset:number){
 const dir=await kittenDirectory(true),partial=`${name}.partial`;
 await dir.removeEntry(partial).catch(()=>{});
 const response=await fetch(url,{mode:"cors",cache:"no-store"});
 if(!response.ok||!response.body){
  const error=Error(`KITTEN_HTTP_${response.status}`);
  if(response.status<500)error.name="KITTEN_FATAL";
  throw error;
 }
 const advertisedBytes=Number(response.headers.get("content-length"));
 const source=response.body.getReader(),temp=await dir.getFileHandle(partial,{create:true}),target=await temp.createWritable();
 let loaded=0;
 try{
  for(;;){
   const {done,value}=await source.read();
   if(done)break;
   await target.write(value);
   loaded+=value.byteLength;
   progress(id,offset+loaded,TOTAL_BYTES);
  }
  await target.close();
  if(advertisedBytes>0&&loaded!==advertisedBytes)throw Error("Kitten model download was incomplete");
  const file=await temp.getFile(),final=await dir.getFileHandle(name,{create:true}),out=await final.createWritable();
  await out.write(file);await out.close();await dir.removeEntry(partial).catch(()=>{});
  return loaded;
 }catch(error){
  await target.abort().catch(()=>{});
  await dir.removeEntry(partial).catch(()=>{});
  throw error;
 }
}

async function installFileWithRetry(id:number,name:string,url:string,offset:number){
 let lastError:unknown;
 for(let attempt=0;attempt<3;attempt++){
  try{return await installFile(id,name,url,offset)}
  catch(error){
   lastError=error;
   if(error instanceof Error&&error.name==="KITTEN_FATAL")throw error;
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)));
  }
 }
 throw lastError instanceof Error?lastError:Error(String(lastError));
}

async function install(id:number){
 void cleanupLegacyPiper();
 if(await hasModel())return true;
 const root=`${MODEL_BASE}/`;
 const cardResponse=await fetch(root+LICENSE_FILE,{mode:"cors",cache:"force-cache"});
 if(!cardResponse.ok)throw Error("Could not verify the Kitten TTS license");
 const card=await cardResponse.text();
 if(!/license:\s*apache-2\.0/i.test(card))throw Error("Kitten TTS license metadata did not match Apache-2.0");
 const dir=await kittenDirectory(true);
 const licHandle=await dir.getFileHandle(LICENSE_FILE,{create:true}),licOut=await licHandle.createWritable();
 await licOut.write(card);await licOut.close();

 let offset=0;
 offset+=await installFileWithRetry(id,VOCAB_FILE,root+VOCAB_FILE,offset);
 offset+=await installFileWithRetry(id,VOICES_FILE,root+VOICES_FILE,offset);
 offset+=await installFileWithRetry(id,CMU_FILE,`${root}g2p/${CMU_FILE}`,offset);
 await installFileWithRetry(id,MODEL_FILE,root+MODEL_FILE,offset);
 progress(id,TOTAL_BYTES,TOTAL_BYTES);
 return hasModel();
}

/** Parse uncompressed (STORED) .npz archive into Float32Array voice matrices. */
function parseStoredNpz(buffer:ArrayBuffer):Map<string,Float32Array>{
 const view=new DataView(buffer);
 const bytes=new Uint8Array(buffer);
 const decoder=new TextDecoder("latin1");
 const map=new Map<string,Float32Array>();
 let pos=0;
 while(pos+30<=bytes.length&&view.getUint32(pos,true)===0x04034b50){
  const method=view.getUint16(pos+8,true);
  const compSize=view.getUint32(pos+18,true);
  const nameLen=view.getUint16(pos+26,true);
  const extraLen=view.getUint16(pos+28,true);
  const nameStart=pos+30;
  const name=decoder.decode(bytes.subarray(nameStart,nameStart+nameLen));
  const dataStart=nameStart+nameLen+extraLen;
  if(method===0&&name.endsWith(".npy")){
   const major=bytes[dataStart+6];
   const hlen=major===1?view.getUint16(dataStart+8,true):view.getUint32(dataStart+8,true);
   const arrStart=dataStart+(major===1?10:12)+hlen;
   const arrEnd=dataStart+compSize;
   const copy=bytes.slice(arrStart,arrEnd);
   map.set(name.slice(0,-4),new Float32Array(copy.buffer));
  }
  pos=dataStart+compSize;
 }
 return map;
}

const ONES=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const TENS=["","","twenty","thirty","forty","fifty"];
const CONTRACTIONS:Record<string,string>={
 "i'm":"i am","i'll":"i will","i'd":"i would","i've":"i have",
 "you're":"you are","you'll":"you will","you'd":"you would","you've":"you have",
 "he's":"he is","she's":"she is","it's":"it is","that's":"that is","that'll":"that will",
 "there's":"there is","what's":"what is","who's":"who is","where's":"where is",
 "we're":"we are","we'll":"we will","we've":"we have","they're":"they are","they'll":"they will",
 "don't":"do not","doesn't":"does not","didn't":"did not","can't":"cannot","won't":"will not",
 "isn't":"is not","aren't":"are not","wasn't":"was not","weren't":"were not","let's":"let us"
};

function smallNumberWords(n:number):string{
 if(n<0||n>=60)return String(n);
 if(n<20)return ONES[n];
 const t=Math.floor(n/10),r=n%10;
 return r?`${TENS[t]} ${ONES[r]}`:TENS[t];
}

function normalizeForG2P(text:string):string{
 return text
  .replace(/[\u2018\u2019]/g,"'")
  .replace(/\b(\d{1,2}):(\d{2})\b/g,(_,h,m)=>{
   const hh=Number(h),mm=Number(m);
   if(hh>23||mm>59)return `${h} ${m}`;
   if(mm===0)return `${smallNumberWords(hh)} o'clock`;
   return mm<10?`${smallNumberWords(hh)} oh ${smallNumberWords(mm)}`:`${smallNumberWords(hh)} ${smallNumberWords(mm)}`;
  })
  .replace(/\b(\d{1,2})\b/g,m=>smallNumberWords(Number(m)));
}

// Known English initialisms must be spoken letter by letter. The CMU/Misaki
// dictionary has no TV entry (and its AI/ID entries are ordinary-word readings).
// Do not expand every capitalized word: emphasis like MY must remain "my".
const INITIALISMS:Record<string,string>={
 TV:"tˈi vˈi",AI:"ˈA ˈI",ID:"ˈI dˈi",PC:"pˈi sˈi",GPS:"ʤˈi pˈi ˈɛs",
 QR:"kjˈu ˈɑɹ",PDF:"pˈi dˈi ˈɛf",USB:"jˈu ˈɛs bˈi"
};
function lookupWord(word:string,dict:Record<string,string>):string{
 const lower=word.toLowerCase();
 const initialism=word.match(/^([A-Z]{2,3})(s|'s)?$/);
 const letters=INITIALISMS[initialism?.[1]??(lower==="tv"?"TV":"")];
 if(letters)return letters+(initialism?.[2]?"z":"");
 if(dict[lower])return dict[lower];
 if(CONTRACTIONS[lower]){
  return CONTRACTIONS[lower].split(" ").map(p=>dict[p]||p).join(" ");
 }
 if(lower.endsWith("'s")&&dict[lower.slice(0,-2)])return dict[lower.slice(0,-2)]+"z";
 if(lower.endsWith("ies")&&dict[lower.slice(0,-3)+"y"])return dict[lower.slice(0,-3)+"y"]+"z";
 if(lower.endsWith("ied")&&dict[lower.slice(0,-3)+"y"])return dict[lower.slice(0,-3)+"y"]+"d";
 if(lower.endsWith("es")&&dict[lower.slice(0,-2)])return dict[lower.slice(0,-2)]+"ɪz";
 if(lower.endsWith("s")&&dict[lower.slice(0,-1)])return dict[lower.slice(0,-1)]+"z";
 if(lower.endsWith("ed")&&dict[lower.slice(0,-2)])return dict[lower.slice(0,-2)]+"d";
 if(lower.endsWith("ing")){
  const stem=lower.slice(0,-3);
  if(dict[stem])return dict[stem]+"ɪŋ";
  if(dict[stem+"e"])return dict[stem+"e"]+"ɪŋ";
  if(stem.length>2&&stem[stem.length-1]===stem[stem.length-2]&&dict[stem.slice(0,-1)])return dict[stem.slice(0,-1)]+"ɪŋ";
 }
 return lower;
}

function textToTokenIds(text:string,dict:Record<string,string>,vocab:Record<string,number>):number[]{
 const normalized=normalizeForG2P(text);
 const tokens=normalized.match(/[A-Za-z]+(?:'[A-Za-z]+)?|[.,!?;:—…()"“”]|\s+/g)||[];
 let ipa="";
 for(const tok of tokens){
  if(/^[A-Za-z]/.test(tok))ipa+=lookupWord(tok,dict);
  else if(/^\s+$/.test(tok))ipa+=" ";
  else ipa+=tok;
 }
 const ids=[0];
 for(const ch of ipa.trim()){
  const id=vocab[ch];
  if(typeof id==="number")ids.push(id);
 }
 ids.push(0);
 return ids;
}

type ProsodyClause={text:string;speedScale:number;pauseMs:number};

function splitProsodyClauses(text:string,expressive=false):ProsodyClause[]{
 let clean=text.replace(/\s+/g," ").trim();
 if(!clean)return [];
 // Short isolated words/phrases without ending punctuation clip less cleanly in StyleTTS2; add a soft terminal stop.
 if(!/[.!?—…:;]$/.test(clean)&&clean.split(/\s+/).length<=3)clean+=".";
 // Split on sentence-ending punctuation, em-dashes, ellipses, colons, semicolons, and commas in longer lines.
 const rawParts=clean.split(expressive?/(?<=[.!?])\s+/:/(?<=[.!?—…:;])\s+|(?<=,)\s+(?=.{14,})/).map(s=>s.trim()).filter(Boolean);
 const clauses:ProsodyClause[]=[];
 for(let i=0;i<rawParts.length;i++){
  const part=rawParts[i];
  const isLast=i===rawParts.length-1;
  const end=part[part.length-1]||"";
  let speedScale=1;
  let pauseMs=isLast?0:160;
  if(end==="?"){speedScale=1.04;pauseMs=isLast?0:250}
  else if(end==="!"){speedScale=0.96;pauseMs=isLast?0:230}
  else if(end==="—"||end==="…"){speedScale=0.93;pauseMs=isLast?0:210}
  else if(end===","||end===":"||end===";"){speedScale=0.99;pauseMs=isLast?0:130}
  else if(end==="."){speedScale=1;pauseMs=isLast?0:240}
  if(expressive){speedScale=end==="?"?1.025:end==="!" ? .985 : 1;pauseMs=isLast?0:end==="!"?115:140}
  clauses.push({text:part,speedScale,pauseMs});
 }
 return clauses;
}

function trimActingSilence(pcm:Float32Array):Float32Array{
 const window=Math.round(SAMPLE_RATE*.01),count=Math.floor(pcm.length/window);
 if(count<2)return pcm;
 const envelope=new Float32Array(count);let peak=0;
 for(let i=0;i<count;i++){
  let energy=0;
  for(let j=0;j<window;j++){const value=pcm[i*window+j];if(Number.isFinite(value))energy+=value*value}
  peak=Math.max(peak,envelope[i]=Math.sqrt(energy/window));
 }
 const threshold=Math.max(.0008,peak*.018);
 let start=0,end=count-1;
 while(start<count&&envelope[start]<=threshold)start++;
 while(end>start&&envelope[end]<=threshold)end--;
 if(start>=count)return pcm;
 const margin=Math.round(SAMPLE_RATE*.055);
 return pcm.subarray(Math.max(0,start*window-margin),Math.min(pcm.length,(end+1)*window+margin));
}

function concatClausesWithFades(chunks:Array<{pcm:Float32Array;pauseMs:number}>):Float32Array{
 const fadeSamples=Math.round(SAMPLE_RATE*0.004);
 let total=0;
 for(const c of chunks)total+=c.pcm.length+Math.round((c.pauseMs/1000)*SAMPLE_RATE);
 const out=new Float32Array(total);
 let offset=0;
 for(const c of chunks){
  const len=c.pcm.length;
  for(let i=0;i<len;i++){
   let s=c.pcm[i];
   if(!Number.isFinite(s))s=0;
   if(i<fadeSamples)s*=i/fadeSamples;
   else if(i>=len-fadeSamples)s*=(len-1-i)/fadeSamples;
   out[offset+i]=s;
  }
  offset+=len+Math.round((c.pauseMs/1000)*SAMPLE_RATE);
 }
 return out;
}

function encodeWav16(samples:Float32Array,sampleRate:number,padSeconds=.06):Blob{
 const pad=Math.round(sampleRate*padSeconds);
 const len=samples.length+pad*2;
 const buf=new ArrayBuffer(44+len*2);
 const view=new DataView(buf);
 const writeStr=(off:number,s:string)=>{for(let i=0;i<s.length;i++)view.setUint8(off+i,s.charCodeAt(i))};
 writeStr(0,"RIFF");
 view.setUint32(4,36+len*2,true);
 writeStr(8,"WAVE");
 writeStr(12,"fmt ");
 view.setUint32(16,16,true);
 view.setUint16(20,1,true);
 view.setUint16(22,1,true);
 view.setUint32(24,sampleRate,true);
 view.setUint32(28,sampleRate*2,true);
 view.setUint16(32,2,true);
 view.setUint16(34,16,true);
 writeStr(36,"data");
 view.setUint32(40,len*2,true);
 let off=44+pad*2;
 for(let i=0;i<samples.length;i++){
  let s=samples[i];
  if(!Number.isFinite(s))s=0;
  s=Math.max(-1,Math.min(1,s));
  view.setInt16(off,s<0?s*0x8000:s*0x7fff,true);
  off+=2;
 }
 return new Blob([buf],{type:"audio/wav"});
}

async function ensureEngine(){
 if(session&&vocabMap&&cmuDict&&voiceMatrices)return;
 if(enginePromise)return enginePromise;
 enginePromise=(async()=>{
  const dir=await kittenDirectory();
  const [vocabTxt,cmuTxt,voicesBuf,modelBuf]=await Promise.all([
   (await (await dir.getFileHandle(VOCAB_FILE)).getFile()).text(),
   (await (await dir.getFileHandle(CMU_FILE)).getFile()).text(),
   (await (await dir.getFileHandle(VOICES_FILE)).getFile()).arrayBuffer(),
   (await (await dir.getFileHandle(MODEL_FILE)).getFile()).arrayBuffer()
  ]);
  vocabMap=JSON.parse(vocabTxt) as Record<string,number>;
  cmuDict=JSON.parse(cmuTxt) as Record<string,string>;
  voiceMatrices=parseStoredNpz(voicesBuf);
  ort.env.wasm.wasmPaths=ORT_WASM_BASE;
  ort.env.wasm.numThreads=1;
  session=await ort.InferenceSession.create(new Uint8Array(modelBuf),{executionProviders:["wasm"]});
 })().finally(()=>{enginePromise=null});
 return enginePromise;
}

scope.onmessage=async(event:MessageEvent<RequestMessage>)=>{
 const {id,type,voiceId,text,speed,expressive}=event.data;
 try{
  if(type==="status"){scope.postMessage({id,type:"result",value:await hasModel()});return}
  if(type==="install"){
   const ok=await install(id);
   if(ok)void ensureEngine().catch(()=>{});
   scope.postMessage({id,type:"result",value:ok});
   return;
  }
  if(type==="warm"){
   if(await hasModel())await ensureEngine();
   scope.postMessage({id,type:"result",value:Boolean(session)});
   return;
  }
  if(type==="remove"){
   const dir=await kittenDirectory();
   for(const name of [MODEL_FILE,VOICES_FILE,VOCAB_FILE,CMU_FILE,LICENSE_FILE,`${MODEL_FILE}.partial`,`${VOICES_FILE}.partial`,`${CMU_FILE}.partial`]){
    await dir.removeEntry(name).catch(()=>{});
   }
   session=null;vocabMap=null;cmuDict=null;voiceMatrices=null;
   scope.postMessage({id,type:"result",value:true});return;
  }
  if(type==="speak"){
   if(!text?.trim())throw Error("EMPTY_SPEECH_TEXT");
   if(!await hasModel())throw Error("KITTEN_MODEL_NOT_INSTALLED");
   await ensureEngine();
   const key=resolveVoiceKey(voiceId);
   const mat=voiceMatrices!.get(key)||voiceMatrices!.get("eleanor");
   if(!mat)throw Error("KITTEN_VOICE_NOT_FOUND");
   const baseRate=typeof speed==="number"&&Number.isFinite(speed)?Math.max(0.6,Math.min(1.5,speed)):1;
   const clauses=splitProsodyClauses(text.trim(),expressive);
   const rendered:Array<{pcm:Float32Array;pauseMs:number}>=[];
   for(const clause of clauses){
    const ids=textToTokenIds(clause.text,cmuDict!,vocabMap!);
    if(ids.length<=2)continue;
    const refRow=Math.min(Math.max(0,ids.length-2),509);
    const styleVec=mat.slice(refRow*256,(refRow+1)*256);
    const rate=Math.max(0.6,Math.min(1.5,baseRate*clause.speedScale));
    const results=await session!.run({
     input_ids:new ort.Tensor("int64",BigInt64Array.from(ids,BigInt),[1,ids.length]),
     style:new ort.Tensor("float32",styleVec,[1,256]),
     speed:new ort.Tensor("float32",Float32Array.from([rate]),[1])
    });
    const waveform=results[session!.outputNames[0]].data as Float32Array;
    rendered.push({pcm:expressive?trimActingSilence(waveform):waveform,pauseMs:clause.pauseMs});
   }
   if(!rendered.length)throw Error("KITTEN_EMPTY_TOKENS");
   const pcm=rendered.length===1&&!expressive?rendered[0].pcm:concatClausesWithFades(rendered);
   let peak=0;
   for(let i=0;i<pcm.length;i++){
    const a=Math.abs(pcm[i]);
    if(Number.isFinite(a)&&a>peak)peak=a;
   }
   if(peak<1e-5)throw Error("KITTEN_SILENT_WAVEFORM");
   scope.postMessage({id,type:"result",value:encodeWav16(pcm,SAMPLE_RATE,expressive ? .01 : .06)});
   return;
  }
 }catch(error){
  scope.postMessage({id,type:"error",message:error instanceof Error?error.message:String(error)});
 }
};
