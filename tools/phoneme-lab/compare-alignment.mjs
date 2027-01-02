// Offline comparison: exactly the same decoded PCM and logits for C old/new.
import {readFileSync,createReadStream} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import * as ort from 'onnxruntime-web';
import {decode,input,judge,pairs} from './phones.mjs';
import {alignmentThresholds,compareAlignedPair} from './alignment.mjs';
import {readExactPcmWav,pcmSha256} from './pcm-wav.mjs';

const directory=process.argv[2],model=process.argv[3]||'compact';
const [wav,target]=process.argv.slice(4);
if(Boolean(wav)!==Boolean(target)||process.argv.length>6)throw Error('Provide both exported WAV and target, or neither');
if(!directory||!['compact','large'].includes(model))throw Error('Usage: node tools/phoneme-lab/compare-alignment.mjs <prepared cache directory> [compact|large]');
const expectedModel={compact:'52103da71501481a503681ac90c6d6fcf01e08bfeeb14d155998cbf7dc6ea811',large:'74174710e34035bbb7f611601d016c32fc575de7a6f53b1078107dc10a84e7ae'}[model];
const hash=createHash('sha256');
for await(const chunk of createReadStream(join(directory,model+'.onnx')))hash.update(chunk);
const modelSha256=hash.digest('hex');
if(modelSha256!==expectedModel)throw Error('Model SHA mismatch; run prepare.py');
if(createHash('sha256').update(readFileSync(join(directory,'vocab.json'))).digest('hex')!=='d732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0')throw Error('Vocabulary SHA mismatch');
const vocab=Object.entries(JSON.parse(readFileSync(join(directory,'vocab.json'),'utf8'))).sort((a,b)=>a[1]-b[1]).map(([k])=>k);
ort.env.wasm.numThreads=1;
const modelInit=performance.now();
const session=await ort.InferenceSession.create(join(directory,model+'.onnx'),{executionProviders:['wasm']});
const initMs=Math.round(performance.now()-modelInit);
const rows=[],unrelated=[];
try{
 if(wav){
  const file=readFileSync(wav),audio=readExactPcmWav(Uint8Array.from(file).buffer);
  if(!audio)throw Error('Expected exact exported mono 16 kHz PCM16 WAV');
  const x=input(audio),started=performance.now();
  const {logits}=await session.run({input_values:new ort.Tensor('float32',x,[1,x.length])},['logits']);
  const inferenceMs=performance.now()-started,decoded=decode(logits.data,vocab),t=performance.now();
  const aligned=compareAlignedPair(logits.data,vocab,target,audio);
  rows.push({actual:null,target,sha256:createHash('sha256').update(file).digest('hex'),pcmSha256:await pcmSha256(audio),inferenceMs,old:judge(decoded,target),decoded,aligned,alignmentMs:performance.now()-t});
 }else for(const [a,b] of pairs)for(const actual of [a,b]){
  const file=join(directory,actual+'.ogg');
  const bytes=execFileSync('ffmpeg',['-v','error','-i',file,'-ac','1','-ar','16000','-f','s16le','-'],{maxBuffer:128000});
  const audio=new Int16Array(bytes.length/2);
  for(let i=0;i<audio.length;i++)audio[i]=bytes.readInt16LE(i*2);
  const x=input(audio),started=performance.now();
  const {logits}=await session.run({input_values:new ort.Tensor('float32',x,[1,x.length])},['logits']);
  const inferenceMs=performance.now()-started;
  const decoded=decode(logits.data,vocab);
  for(const target of [a,b]){
   const t=performance.now(),aligned=compareAlignedPair(logits.data,vocab,target,audio);
   rows.push({actual,target,sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),pcmSha256:createHash('sha256').update(bytes).digest('hex'),inferenceMs,old:judge(decoded,target),decoded,aligned,alignmentMs:performance.now()-t});
  }
  // Negative controls use the actual recording against unrelated pair prompts.
  for(const [unrelatedTarget,other] of pairs)if(actual!==unrelatedTarget&&actual!==other){
   unrelated.push({actual,target:unrelatedTarget,old:judge(decoded,unrelatedTarget),aligned:compareAlignedPair(logits.data,vocab,unrelatedTarget,audio)});
  }
 }
}finally{await session.release();}
function summarize(key){
 return {control:rows.filter(r=>r.target===r.actual).reduce((out,r)=>{const result=key==='old'?r.old:r.aligned.decision;out[result]=(out[result]||0)+1;return out;},{}),substitution:rows.filter(r=>r.target!==r.actual).reduce((out,r)=>{const result=key==='old'?r.old:r.aligned.decision;out[result]=(out[result]||0)+1;return out;},{})};
}
console.log(JSON.stringify({model,modelSha256,initMs,thresholds:alignmentThresholds,old:wav?null:summarize('old'),aligned:wav?null:summarize('aligned'),unrelated:wav?null:{count:unrelated.length,oldDecided:unrelated.filter(r=>r.old!=='uncertain').length,alignedDecided:unrelated.filter(r=>r.aligned.decision!=='uncertain').length,rows:unrelated},rows},null,2));
