import test from 'node:test';
import assert from 'node:assert/strict';
import {ctcAlign,compareAlignedPair,quietFrameWindow} from '../tools/phoneme-lab/alignment.mjs';
import {pairs,practicePairs,pairEndings,judge,decode} from '../tools/phoneme-lab/phones.mjs';

test('CTC forward sum agrees with brute force including repeated labels and blank paths',()=>{
 const width=3,probs=[[.3,.5,.2],[.6,.3,.1],[.2,.7,.1],[.4,.4,.2]],flat=Float64Array.from(probs.flat(),Math.log);
 for(const target of [[],[1],[1,1],[1,2],[2,1]]){
  let sum=0;
  for(let i=0;i<width**probs.length;i++){
   let n=i,p=1,last=-1;const path=[];
   for(let t=0;t<probs.length;t++){const id=n%width;n=Math.floor(n/width);p*=probs[t][id];if(id!==0&&id!==last)path.push(id);last=id}
   if(JSON.stringify(path)===JSON.stringify(target))sum+=p;
  }
  const result=ctcAlign(flat,width,target,0,true);
  assert.ok(Math.abs(Math.exp(result.logLikelihood)-sum)<1e-12);
  assert.equal(result.spans.length,target.length);
  assert.ok(result.spans.every((s,i)=>s.start<s.end&&(i===0||s.start>=result.spans[i-1].end)));
 }
});
const vocab=['<pad>','<unk>','θ','s','ɪ','ŋ','k','n','ɹ','l','aɪ','t','v','w','ɛ','i','f','o','eɪ','ə','ɡ','e','ɐ','ʌ','m','p','d'];
function logits(phones){
 const frames=['<pad>',...phones.flatMap(p=>[p,p,'<pad>']),'<pad>'];
 return Float32Array.from(frames.flatMap(p=>vocab.map(x=>x===p?9:-6)));
}
test('all 15 single-word pairs compare both directions and preserve the old strict judge',()=>{
 assert.equal(pairs.length,5);assert.equal(practicePairs.length,15);
 for(const [a,b,left,right,rhyme] of practicePairs)for(const [actual,other,head] of [[a,b,left],[b,a,right]]){
  const raw=logits([head,...pairEndings[rhyme]]);
  const pos=compareAlignedPair(raw,vocab,actual),neg=compareAlignedPair(raw,vocab,other);
  assert.equal(pos.decision,'match');assert.equal(neg.decision,'contrast');
  assert.equal(pos.aligned[0].expected,head);
  assert.ok(pos.margin>0&&neg.margin<0);
  assert.ok(pos.aligned.every(p=>p.peak>=.99&&Number.isFinite(p.gop)));
  assert.equal(judge(decode(raw,vocab),actual),'match');
 }
});
test('forced alignment does not imply a pass for unrelated, ambiguous, blank or malformed input',()=>{
 const unknown=compareAlignedPair(logits(['v','ɛ','s','t']),vocab,'think');
 assert.equal(unknown.decision,'uncertain');assert.equal(unknown.reason,'otherWord');
 const similar=compareAlignedPair(logits(['θ','ɪ','ŋ','k']),vocab,'thick');
 assert.equal(similar.reason,'otherWord');assert.equal(similar.decision,'uncertain');
 const outOfPair=compareAlignedPair(logits(['f','o','o']),vocab,'think');
 assert.equal(outOfPair.reason,'poorFit');
 const ambiguous=logits(['θ','ɪ','ŋ','k']);
 for(let i=0;i<ambiguous.length;i+=vocab.length)ambiguous[i+vocab.indexOf('s')]=ambiguous[i+vocab.indexOf('θ')];
 assert.equal(compareAlignedPair(ambiguous,vocab,'think').reason,'close');
 assert.equal(compareAlignedPair(logits([]),vocab,'think').reason,'noSpeech');
 assert.equal(compareAlignedPair(logits(['θ','ɪ','ŋ','k']),vocab,'house').decision,'unsupported');
 assert.equal(compareAlignedPair(Float32Array.of(NaN),vocab,'think').reason,'invalid');
});
test('quiet window retains a wide cushion for soft speech onsets; incompatible frame counts leave audio untouched',()=>{
 const audio=new Int16Array(32000);for(let i=8000;i<16000;i++)audio[i]=i%2?2000:-2000;
 const frames=Math.floor((audio.length-400)/320)+1;
 const w=quietFrameWindow(audio,frames);
 assert.ok(w.start>0&&w.start*320<=8000-3200);assert.ok(w.end*320>=16000+3000&&w.end<frames);
 assert.deepEqual(quietFrameWindow(audio,12),{start:0,end:12});
 assert.deepEqual(quietFrameWindow(new Int16Array(32000),frames),{start:0,end:frames});
});


test('carrier phrase aligns the middle word, not the initial Say consonant',()=>{
 const prefix=['s','eɪ'],tail=['ə','ɡ','ɛ','n'],rhyme=['ɪ','ŋ','k'];
 for(const [onset,expected] of [['θ','match'],['s','contrast']]){
  const raw=logits([...prefix,onset,...rhyme,...tail]);
  const r=compareAlignedPair(raw,vocab,'think',undefined,true);
  assert.equal(r.decision,expected);
  assert.equal(r.carrier,'say-again');
  assert.deepEqual(r.aligned.map(p=>p.expected),['θ',...rhyme]);
  assert.equal(r.contextAligned.length,6);
  assert.ok(r.aligned[0].startMs>=r.contextAligned[1].endMs);
  assert.ok(r.aligned.at(-1).endMs<=r.contextAligned[2].startMs);
 }
 // Without the carrier, the first s is not accepted as the word onset.
 assert.equal(compareAlignedPair(logits([...prefix,'θ',...rhyme,...tail]),vocab,'think').decision,'uncertain');
 // Neither unrelated middle words nor missing context should be accepted.
 for(const raw of [logits(['θ',...rhyme]),logits([...prefix,'t',...rhyme,...tail]),logits([...prefix,'v','ɛ','s','t',...tail])]){
  assert.equal(compareAlignedPair(raw,vocab,'think',undefined,true).decision,'uncertain');
 }
 assert.equal(compareAlignedPair(logits([...prefix,'θ',...rhyme,'ə','ɡ','eɪ','n']),vocab,'think',undefined,true).decision,'match');
 assert.equal(compareAlignedPair(logits([...prefix,'θ',...rhyme,'ɐ','ɡ','ɛ','n']),vocab,'think',undefined,true).decision,'match');
});
