import {TtsSession} from "@mintplex-labs/piper-tts-web";

const PIPER_VOICE_ID="en_US-kristin-medium";
const PIPER_MODEL_BYTES=63_531_379;
const MODEL_BASE="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/kristin/medium";
const ORT_WASM_BASE="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/";
const PIPER_WASM_BASE="https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize";
const MODEL_FILE="en_US-kristin-medium.onnx";
const CONFIG_FILE=MODEL_FILE+".json";
const LICENSE_FILE="MODEL_CARD";
type RequestMessage={id:number;type:"status"|"install"|"remove"|"speak";text?:string};
type WorkerScope={onmessage:((event:MessageEvent<RequestMessage>)=>void)|null;postMessage(message:unknown):void};
const scope=self as unknown as WorkerScope;
let session:Awaited<ReturnType<typeof TtsSession.create>>|null=null;

async function piperDirectory(create=false):Promise<FileSystemDirectoryHandle>{
 const root=await navigator.storage.getDirectory();
 return root.getDirectoryHandle("piper",{create});
}
async function hasModel():Promise<boolean>{
 try{
  const dir=await piperDirectory();
  for(const name of [MODEL_FILE,CONFIG_FILE,LICENSE_FILE])await dir.getFileHandle(name);
  return (await (await dir.getFileHandle(MODEL_FILE)).getFile()).size>=PIPER_MODEL_BYTES;
 }catch{return false}
}
function progress(id:number,loaded:number,total:number){scope.postMessage({id,type:"progress",loaded,total})}

async function installFile(id:number,name:string,url:string,offset:number){
 const dir=await piperDirectory(true),partial=`${name}.partial`;
 await dir.removeEntry(partial).catch(()=>{});
 const response=await fetch(url,{mode:"cors",cache:"no-store"});
 if(!response.ok||!response.body){const error=Error(`PIPER_HTTP_${response.status}`);if(response.status<500)error.name="PIPER_FATAL";throw error}
 const advertisedBytes=Number(response.headers.get("content-length"));
 const source=response.body.getReader(),temp=await dir.getFileHandle(partial,{create:true}),target=await temp.createWritable();
 let loaded=0;
 try{
  for(;;){const {done,value}=await source.read();if(done)break;await target.write(value);loaded+=value.byteLength;progress(id,offset+loaded,PIPER_MODEL_BYTES+30_000)}
  await target.close();
  if(advertisedBytes>0&&loaded!==advertisedBytes)throw Error("Piper model download was incomplete");
  const file=await temp.getFile(),final=await dir.getFileHandle(name,{create:true}),out=await final.createWritable();
  await out.write(file);await out.close();await dir.removeEntry(partial).catch(()=>{});
  return loaded;
 }catch(error){await target.abort().catch(()=>{});await dir.removeEntry(partial).catch(()=>{});throw error}
}

async function installFileWithRetry(id:number,name:string,url:string,offset:number){
 let lastError:unknown;
 for(let attempt=0;attempt<3;attempt++){
  try{return await installFile(id,name,url,offset)}
  catch(error){
   lastError=error;
   if(error instanceof Error&&error.name==="PIPER_FATAL")throw error;
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)));
  }
 }
 throw lastError instanceof Error?lastError:Error(String(lastError));
}

async function install(id:number){
 if(await hasModel())return true;
 const root=`${MODEL_BASE}/`;
 const cardResponse=await fetch(root+LICENSE_FILE,{mode:"cors",cache:"force-cache"});
 if(!cardResponse.ok)throw Error("Could not verify the Piper voice license card");
 const card=await cardResponse.text();
 if(!/License:\s*public domain/i.test(card)||!/trained from scratch/i.test(card))throw Error("Piper Kristin model license metadata did not match");
 const dir=await piperDirectory(true),cardHandle=await dir.getFileHandle(`${LICENSE_FILE}.partial`,{create:true}),cardWriter=await cardHandle.createWritable();
 await cardWriter.write(card);await cardWriter.close();
 const cardFile=await cardHandle.getFile(),cardFinal=await dir.getFileHandle(LICENSE_FILE,{create:true}),cardOut=await cardFinal.createWritable();await cardOut.write(cardFile);await cardOut.close();await dir.removeEntry(`${LICENSE_FILE}.partial`).catch(()=>{});
 const modelBytes=await installFileWithRetry(id,MODEL_FILE,root+MODEL_FILE,0);
 await installFileWithRetry(id,CONFIG_FILE,root+CONFIG_FILE,modelBytes);
 progress(id,PIPER_MODEL_BYTES+30_000,PIPER_MODEL_BYTES+30_000);
 return hasModel();
}

scope.onmessage=async(event:MessageEvent<RequestMessage>)=>{
 const {id,type,text}=event.data;
 try{
  if(type==="status"){scope.postMessage({id,type:"result",value:await hasModel()});return}
  if(type==="install"){scope.postMessage({id,type:"result",value:await install(id)});return}
  if(type==="remove"){
   const dir=await piperDirectory();
   for(const name of [MODEL_FILE,CONFIG_FILE,LICENSE_FILE,`${MODEL_FILE}.partial`,`${CONFIG_FILE}.partial`])await dir.removeEntry(name).catch(()=>{});
   session=null;scope.postMessage({id,type:"result",value:true});return;
  }
  if(type==="speak"){
   if(!text?.trim())throw Error("EMPTY_SPEECH_TEXT");
   if(!await hasModel())throw Error("PIPER_MODEL_NOT_INSTALLED");
   session??=await TtsSession.create({
    voiceId:PIPER_VOICE_ID,
    wasmPaths:{onnxWasm:ORT_WASM_BASE,piperData:`${PIPER_WASM_BASE}.data`,piperWasm:`${PIPER_WASM_BASE}.wasm`}
   });
   const audio=await session.predict(text.trim());
   scope.postMessage({id,type:"result",value:audio});return;
  }
 }catch(error){scope.postMessage({id,type:"error",message:error instanceof Error?error.message:String(error)})}
};
