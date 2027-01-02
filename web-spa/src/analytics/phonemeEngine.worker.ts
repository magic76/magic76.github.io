import * as ort from 'onnxruntime-web';
import {decode,input} from '../../../tools/phoneme-lab/phones.mjs';
import {compareAlignedPair,alignWord} from '../../../tools/phoneme-lab/alignment.mjs';

const base='https://huggingface.co/';
const models={
 compact:{path:'OpenPronounce/wav2vec2-base-phones-en/resolve/2e12ec2f203c8bf6019647add921482fa593da21/onnx/model_int8.onnx',size:122963394,sha:'52103da71501481a503681ac90c6d6fcf01e08bfeeb14d155998cbf7dc6ea811'},
 large:{path:'onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/resolve/c69750f5043e5e1f8a71ab95dd3b98338c280c92/onnx/model_int8.onnx',size:317712780,sha:'74174710e34035bbb7f611601d016c32fc575de7a6f53b1078107dc10a84e7ae'}
} as const;
type Model=keyof typeof models;
type Request={id:number;type:'load'|'run'|'clear';model:Model;pcm?:Int16Array;target?:string;carrier?:boolean;expectedPhones?:string[]};
let session:ort.InferenceSession|null=null,loaded:Model|null=null,vocab:string[]=[];
const cacheName='koolo-phoneme-model-v1';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/';
const reply=(id:number,data:Record<string,unknown>)=>self.postMessage({id,...data});
async function digest(bytes:ArrayBuffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')}
async function load(model:Model,id:number){
 if(session&&loaded===model)return 'memory';
 if(session){await session.release();session=null;loaded=null}
 const spec=models[model],url=base+spec.path;
 let cache:Cache|null=null;
 try{cache=await caches.open(cacheName)}catch{/* Continue with session-only model. */}
 let bytes:ArrayBuffer|null=null,source='cache';
 try{
  const stored=await cache?.match(url);
  if(stored){const candidate=await stored.arrayBuffer();if(candidate.byteLength===spec.size&&await digest(candidate)===spec.sha)bytes=candidate;else await cache?.delete(url)}
 }catch{cache=null}
 if(!bytes){
  source='network';const response=await fetch(url,{credentials:'omit'});
  if(!response.ok||!response.body)throw Error('模型下載失敗 '+response.status);
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];let count=0,lastPercent=-1;
  while(true){const {value,done}=await reader.read();if(done)break;if(value){count+=value.length;if(count>spec.size)throw Error('模型檔案過大');chunks.push(value);const percent=Math.floor(count/spec.size*100);if(percent!==lastPercent){lastPercent=percent;reply(id,{progress:count,total:spec.size})}}}
  if(count!==spec.size)throw Error('模型下載不完整');
  const merged=new Uint8Array(count);let offset=0;for(const chunk of chunks){merged.set(chunk,offset);offset+=chunk.length}bytes=merged.buffer;
  if(await digest(bytes)!==spec.sha)throw Error('模型雜湊不符');
  try{if(cache)await cache.put(url,new Response(bytes));else source='network-session-only'}catch{source='network-session-only'}
 }
 const vocabUrl=base+'OpenPronounce/wav2vec2-base-phones-en/resolve/2e12ec2f203c8bf6019647add921482fa593da21/vocab.json';
 const vocabHash='d732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0';
 let text:ArrayBuffer|null=null;
 try{
  const cachedVocab=await cache?.match(vocabUrl);
  if(cachedVocab){const candidate=await cachedVocab.arrayBuffer();if(await digest(candidate)===vocabHash)text=candidate;else await cache?.delete(vocabUrl)}
 }catch{cache=null;source='network-session-only'}
 if(!text){const response=await fetch(vocabUrl,{credentials:'omit'});if(!response.ok)throw Error('無法下載音素表');text=await response.arrayBuffer();if(await digest(text)!==vocabHash)throw Error('音素表驗證失敗');try{if(cache)await cache.put(vocabUrl,new Response(text));else source='network-session-only'}catch{source='network-session-only'}}
 const ids=JSON.parse(new TextDecoder().decode(text)) as Record<string,number>;vocab=Object.keys(ids).sort((a,b)=>ids[a]-ids[b]);
 reply(id,{stage:'initialize',source});session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});loaded=model;
 return source;
}
self.onmessage=async(event:MessageEvent<Request>)=>{
 const {id,type,model,pcm,target,carrier,expectedPhones}=event.data;
 try{
  if(type==='clear'){if(session)await session.release();session=null;loaded=null;await caches.delete(cacheName);reply(id,{ok:true});return}
  if(type==='load'){const started=performance.now(),source=await load(model,id);reply(id,{ok:true,source,ms:Math.round(performance.now()-started)});return}
  if(!session||loaded!==model||!pcm)throw Error('請先載入模型');
  const x=input(pcm),started=performance.now();
  const result=await session.run({input_values:new ort.Tensor('float32',x,[1,x.length])},['logits']);
  if(result.logits.dims.at(-1)!==vocab.length)throw Error('音素數量不符');
  const decoded=decode(result.logits.data as Float32Array,vocab);
  const ms=Math.round(performance.now()-started),alignmentStarted=performance.now();
  let alignment,wordAlignment;
  if(target!==undefined){
   try{alignment=compareAlignedPair(result.logits.data as Float32Array,vocab,target,pcm,carrier)}
   catch{alignment={decision:'uncertain',reason:'invalid'}}
  }
  if(expectedPhones?.length&&!carrier){
   try{wordAlignment=alignWord(result.logits.data as Float32Array,vocab,expectedPhones,pcm)}
   catch{wordAlignment={status:'invalid',aligned:[]}}
  }
  reply(id,{ok:true,...decoded,ms,alignment,wordAlignment,alignmentMs:alignment||wordAlignment?Math.round(performance.now()-alignmentStarted):undefined});
 }catch(error){reply(id,{error:error instanceof Error?error.message:String(error)})}
};
