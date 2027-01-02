// Offline reproducible diagnostics, not a validation set for non-native speakers.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import * as ort from 'onnxruntime-web';
import {readExactPcmWav,pcmSha256} from './pcm-wav.mjs';
import {prepareRecording} from './recording-quality.mjs';
import {decode,input,judge} from './phones.mjs';
import {compareAlignedPair} from './alignment.mjs';
const [directory,model='compact',carrierFolder]=process.argv.slice(2);
const expected={compact:'52103da71501481a503681ac90c6d6fcf01e08bfeeb14d155998cbf7dc6ea811',large:'74174710e34035bbb7f611601d016c32fc575de7a6f53b1078107dc10a84e7ae'};
if(!directory||!expected[model])throw Error('Usage: node tools/phoneme-lab/compare-recording-abc.mjs <prepared cache> compact|large [folder containing say.ogg and again.ogg]');
const hash=b=>createHash('sha256').update(b).digest('hex');
const vocabFile=readFileSync(join(directory,'vocab.json')),modelFile=join(directory,model+'.onnx');
if(hash(vocabFile)!=='d732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0'||hash(readFileSync(modelFile))!==expected[model])throw Error('Model checksum mismatch');
const vocab=Object.entries(JSON.parse(vocabFile)).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
ort.env.wasm.numThreads=1;
const session=await ort.InferenceSession.create(modelFile,{executionProviders:['wasm']});
const ref=word=>readExactPcmWav(Uint8Array.from(readFileSync(new URL('../../web-spa/src/analytics/phonemeLabReferences/'+word+'.wav',import.meta.url))).buffer);
const readOgg=(name,sha)=>{
 const file=join(carrierFolder,name+'.ogg');
 if(hash(readFileSync(file))!==sha)throw Error('Reference checksum mismatch: '+name);
 const raw=execFileSync('ffmpeg',['-v','error','-i',file,'-ac','1','-ar','16000','-f','s16le','-']);
 return Int16Array.from({length:raw.length/2},(_,i)=>raw.readInt16LE(i*2));
};
const rows=[];
async function analyze(pcm,arm,fixture,actual,originalSha,prep){
 const started=performance.now(),x=input(pcm);
 const {logits}=await session.run({input_values:new ort.Tensor('float32',x,[1,x.length])},['logits']);
 const inferenceMs=performance.now()-started,decoded=decode(logits.data,vocab),alignment=compareAlignedPair(logits.data,vocab,'think',pcm,arm==='C');
 rows.push({arm,fixture,actual,target:'think',originalPcmSha256:originalSha,pcmSha256:await pcmSha256(pcm),
  decision:alignment.decision,old:arm==='C'?null:judge(decoded,'think'),decoded,alignment,inferenceMs,preprocessing:prep});
}
try{
 for(const actual of ['think','sink']){
  const clean=ref(actual);
  for(const noiseDb of [null,20,10]){
   // Synthetic white noise, 500ms quiet/background-only margins on each end.
   const pcm=new Int16Array(clean.length+16000);pcm.set(clean,8000);
   let seed=12345;
   if(noiseDb!==null){
    const rms=Math.sqrt(clean.reduce((sum,v)=>sum+v*v,0)/clean.length);
    const amplitude=rms*10**(-noiseDb/20)*Math.sqrt(3);
    for(let i=0;i<pcm.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pcm[i]=Math.round(Math.max(-32768,Math.min(32767,pcm[i]+(seed/2**32*2-1)*amplitude)));}
   }
   const originalSha=await pcmSha256(pcm),{pcm:processed,...prep}=prepareRecording(pcm);
   const fixture=noiseDb===null?'padded-clean':'white-noise-'+noiseDb+'dB';
   await analyze(pcm,'A',fixture,actual,originalSha);
   await analyze(processed,'B',fixture,actual,originalSha,prep);
  }
  if(carrierFolder){
   const say=readOgg('say','30c8b491be872cc91acf46d5076fe3c89799262d07c7a1169b8fc78760572743');
   const again=readOgg('again','b1190a67cd2525168ded0b8cfe294d5275f4f8224dcafb34d4bf25e3edbc3167');
   // Deliberately labeled as spliced word recordings, NOT natural continuous speech.
   const pcm=new Int16Array(say.length+clean.length+again.length+1600);
   pcm.set(say);pcm.set(clean,say.length+800);pcm.set(again,say.length+clean.length+1600);
   await analyze(pcm,'C','spliced-public-words',actual,await pcmSha256(pcm));
  }
 }
}finally{await session.release()}
console.log(JSON.stringify({model,notes:['A/B same synthetic-padded original PCM; white noise only, not actual room noise.','C is spliced word recordings, not natural continuous speech.'],rows},null,2));
