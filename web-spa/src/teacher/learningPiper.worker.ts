import {TtsSession} from "@mintplex-labs/piper-tts-web";

type VoiceSpec={id:"en_US-ljspeech-medium"|"en_US-bryce-medium";bytes:number;base:string};
const VOICES:Record<string,VoiceSpec>={
 "en_US-ljspeech-medium":{
  id:"en_US-ljspeech-medium",
  bytes:63_531_379,
  base:"https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/ljspeech/medium"
 },
 "en_US-bryce-medium":{
  id:"en_US-bryce-medium",
  bytes:63_531_379,
  base:"https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/bryce/medium"
 }
};
const DEFAULT_VOICE_ID="en_US-ljspeech-medium";
const ORT_WASM_BASE="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/";
const PIPER_WASM_BASE="https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize";
const LICENSE_FILE="MODEL_CARD";
type RequestMessage={id:number;type:"status"|"install"|"remove"|"speak";voiceId?:string;text?:string};
type WorkerScope={onmessage:((event:MessageEvent<RequestMessage>)=>void)|null;postMessage(message:unknown):void};
const scope=self as unknown as WorkerScope;
const sessions=new Map<string,Awaited<ReturnType<typeof TtsSession.create>>>();
let legacyCleaned=false;

function resolveSpec(voiceId?:string):VoiceSpec{
 const key=voiceId&&VOICES[voiceId]?voiceId:DEFAULT_VOICE_ID;
 return VOICES[key];
}

async function piperDirectory(create=false):Promise<FileSystemDirectoryHandle>{
 const root=await navigator.storage.getDirectory();
 return root.getDirectoryHandle("piper",{create});
}

function modelFile(spec:VoiceSpec){return `${spec.id}.onnx`}
function configFile(spec:VoiceSpec){return `${spec.id}.onnx.json`}
function cardFile(spec:VoiceSpec){return `${spec.id}.${LICENSE_FILE}`}

async function hasModel(spec:VoiceSpec):Promise<boolean>{
 try{
  const dir=await piperDirectory();
  for(const name of [modelFile(spec),configFile(spec),cardFile(spec)])await dir.getFileHandle(name);
  return (await (await dir.getFileHandle(modelFile(spec))).getFile()).size>=spec.bytes;
 }catch{return false}
}
function progress(id:number,loaded:number,total:number){scope.postMessage({id,type:"progress",loaded,total})}

async function cleanupLegacyKristin(){
 if(legacyCleaned)return;
 legacyCleaned=true;
 try{
  const dir=await piperDirectory();
  for(const name of ["en_US-kristin-medium.onnx","en_US-kristin-medium.onnx.json","en_US-kristin-medium.onnx.partial","en_US-kristin-medium.onnx.json.partial",LICENSE_FILE]){
   await dir.removeEntry(name).catch(()=>{});
  }
 }catch{}
}

async function installFile(id:number,name:string,url:string,offset:number,totalBytes:number){
 const dir=await piperDirectory(true),partial=`${name}.partial`;
 await dir.removeEntry(partial).catch(()=>{});
 const response=await fetch(url,{mode:"cors",cache:"no-store"});
 if(!response.ok||!response.body){const error=Error(`PIPER_HTTP_${response.status}`);if(response.status<500)error.name="PIPER_FATAL";throw error}
 const advertisedBytes=Number(response.headers.get("content-length"));
 const source=response.body.getReader(),temp=await dir.getFileHandle(partial,{create:true}),target=await temp.createWritable();
 let loaded=0;
 try{
  for(;;){const {done,value}=await source.read();if(done)break;await target.write(value);loaded+=value.byteLength;progress(id,offset+loaded,totalBytes+30_000)}
  await target.close();
  if(advertisedBytes>0&&loaded!==advertisedBytes)throw Error("Piper model download was incomplete");
  const file=await temp.getFile(),final=await dir.getFileHandle(name,{create:true}),out=await final.createWritable();
  await out.write(file);await out.close();await dir.removeEntry(partial).catch(()=>{});
  return loaded;
 }catch(error){await target.abort().catch(()=>{});await dir.removeEntry(partial).catch(()=>{});throw error}
}

async function installFileWithRetry(id:number,name:string,url:string,offset:number,totalBytes:number){
 let lastError:unknown;
 for(let attempt=0;attempt<3;attempt++){
  try{return await installFile(id,name,url,offset,totalBytes)}
  catch(error){
   lastError=error;
   if(error instanceof Error&&error.name==="PIPER_FATAL")throw error;
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)));
  }
 }
 throw lastError instanceof Error?lastError:Error(String(lastError));
}

async function install(id:number,spec:VoiceSpec){
 void cleanupLegacyKristin();
 if(await hasModel(spec))return true;
 const root=`${spec.base}/`;
 const cardResponse=await fetch(root+LICENSE_FILE,{mode:"cors",cache:"force-cache"});
 if(!cardResponse.ok)throw Error("Could not verify the Piper voice license card");
 const card=await cardResponse.text();
 if(!/License:\s*(?:public domain|CC0)/i.test(card))throw Error(`Piper ${spec.id} model license metadata did not match`);
 const dir=await piperDirectory(true),cardName=cardFile(spec);
 const cardHandle=await dir.getFileHandle(`${cardName}.partial`,{create:true}),cardWriter=await cardHandle.createWritable();
 await cardWriter.write(card);await cardWriter.close();
 const cardFileObj=await cardHandle.getFile(),cardFinal=await dir.getFileHandle(cardName,{create:true}),cardOut=await cardFinal.createWritable();
 await cardOut.write(cardFileObj);await cardOut.close();await dir.removeEntry(`${cardName}.partial`).catch(()=>{});
 const mFile=modelFile(spec),cFile=configFile(spec);
 const modelBytes=await installFileWithRetry(id,mFile,root+mFile,0,spec.bytes);
 await installFileWithRetry(id,cFile,root+cFile,modelBytes,spec.bytes);
 progress(id,spec.bytes+30_000,spec.bytes+30_000);
 return hasModel(spec);
}

async function getSession(spec:VoiceSpec){
 const cached=sessions.get(spec.id);
 if(cached)return cached;
 // Work around @mintplex-labs/piper-tts-web singleton reusing _instance without reloading ONNX weights.
 (TtsSession as unknown as {_instance?:unknown})._instance=null;
 const created=await TtsSession.create({
  voiceId:spec.id,
  wasmPaths:{onnxWasm:ORT_WASM_BASE,piperData:`${PIPER_WASM_BASE}.data`,piperWasm:`${PIPER_WASM_BASE}.wasm`}
 });
 (TtsSession as unknown as {_instance?:unknown})._instance=null;
 sessions.set(spec.id,created);
 return created;
}

scope.onmessage=async(event:MessageEvent<RequestMessage>)=>{
 const {id,type,voiceId,text}=event.data;
 const spec=resolveSpec(voiceId);
 try{
  if(type==="status"){scope.postMessage({id,type:"result",value:await hasModel(spec)});return}
  if(type==="install"){scope.postMessage({id,type:"result",value:await install(id,spec)});return}
  if(type==="remove"){
   const dir=await piperDirectory();
   const mFile=modelFile(spec),cFile=configFile(spec),cCard=cardFile(spec);
   for(const name of [mFile,cFile,cCard,`${mFile}.partial`,`${cFile}.partial`])await dir.removeEntry(name).catch(()=>{});
   sessions.delete(spec.id);scope.postMessage({id,type:"result",value:true});return;
  }
  if(type==="speak"){
   if(!text?.trim())throw Error("EMPTY_SPEECH_TEXT");
   if(!await hasModel(spec))throw Error("PIPER_MODEL_NOT_INSTALLED");
   const session=await getSession(spec);
   const audio=await session.predict(text.trim());
   scope.postMessage({id,type:"result",value:audio});return;
  }
 }catch(error){scope.postMessage({id,type:"error",message:error instanceof Error?error.message:String(error)})}
};
