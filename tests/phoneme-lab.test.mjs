import test from 'node:test';
import assert from 'node:assert/strict';
import {decode, input, judge, onset, pairs, practicePairs, pairEndings} from '../tools/phoneme-lab/phones.mjs';

test('CTC collapses repeated frames but preserves repeats separated by blank', () => {
  const r = decode([0,3,1, 0,8,1, 8,0,1, 0,7,1, 0,1,7], ['<pad>','θ','s']);
  assert.deepEqual(r.phones,['θ','θ','s']);
  assert.ok(Math.abs(r.confidence[0] - 1/(1+Math.exp(-8)+Math.exp(-7))) < 1e-9);
  assert.throws(() => decode([1,2,3], ['a','b']));
});

test('PCM validation and normalization reject silence, DC, clipping and invalid duration', () => {
  for (const x of [new Int16Array(3199),new Int16Array(64001),new Int16Array(5000),
    new Int16Array(4000).fill(900),Int16Array.from({length:5000},(_,i)=>i%2 ? 32767 : -32768)]) {
    assert.throws(() => input(x));
  }
  const pcm = Int16Array.from({length:8000},(_,i)=>i%2 ? 2000 : -1000);
  const out = input(pcm);
  assert.ok(Math.abs(out[1]-1)<0.001 && Math.abs(out[0]+1)<0.001);
  assert.equal(pcm[1],2000);
});

test('all supported pairs work both ways, independent of generic praise', () => {
  for (const [a,b,first,second,rhyme] of pairs) {
    for (const [target,other,heard] of [[a,b,first],[b,a,second]]) {
      const phones = [heard,...rhyme];
      const raw = {phones,confidence:phones.map(()=>0.93),flagged:false};
      assert.equal(judge(raw,target),'match');
      assert.equal(judge(raw,other),'contrast');
      assert.equal(judge({...raw,reliable:false},other),'uncertain');
    }
  }
});

test('skip missing evidence, low confidence, non-pair onsets and wrong rhymes', () => {
  const r = {phones:['s','ɪ','ŋ','k'],confidence:[0.94,0.9,0.91,0.74]};
  assert.equal(judge(r,'think'),'contrast');
  for (const changed of [{phones:[]},{confidence:[0.5,1,1,1]},{confidence:[NaN,1,1,1]},
    {phones:['ʃ','ɪ','ŋ','k']},{phones:['s','æ','ŋ','k']},{confidence:[]}]) {
    assert.equal(judge({...r,...changed},'think'),'uncertain');
  }
  assert.equal(judge(r,'unknown'),'uncertain');
  assert.equal(onset(r,'θ'),'contrast');
  assert.equal(onset({phones:['s'],confidence:[0.44]},'s'),'uncertain');
});

test('readable feedback preserves experimental decisions and teaches without false certainty', async()=>{
 const {describePhonemeResult}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 for(const [a,b,left,right,rhyme] of pairs){
  for(const [target,other,correct,contrast] of [[a,b,left,right],[b,a,right,left]]){
   const match={target,phones:[correct,...rhyme],confidence:Array(1+rhyme.length).fill(.95)};
   const wrong={...match,phones:[contrast,...rhyme]};
   const positive=describePhonemeResult({...match,decision:judge(match,target)});
   const correction=describePhonemeResult({...wrong,decision:judge(wrong,target)});
   assert.equal(positive.tone,'match');assert.match(positive.issue,/不代表整字/);
   assert.equal(correction.tone,'contrast');assert.ok(correction.heard.includes(other));assert.ok(correction.practice.includes(target));
  }
 }
 const unclear=describePhonemeResult({target:'think',phones:['ɪ','ŋ','k','o'],decision:'uncertain'});
 assert.equal(unclear.tone,'uncertain');assert.match(unclear.heard,/ink.*尚未確認/);assert.match(unclear.issue,/不代表你唸錯/);
 const noisy=describePhonemeResult({target:'think',phones:['a','s','t','ɪ','ŋ','k','ə'],decision:'uncertain'});
 assert.equal(noisy.tone,'uncertain');assert.match(noisy.heard,/開頭尚未確認/);assert.doesNotMatch(noisy.heard,/stink/);
 const other=describePhonemeResult({target:'hello world',phones:['h','ə'],decision:'uncertain'});
 assert.equal(other.tone,'uncertain');assert.match(other.title,/尚未支援/);assert.match(other.issue,/不能判定/);
});

test('strong first decoded phone is actionable without claiming the uncertain whole word passed',async()=>{
 const {describePhonemeResult}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 // Synthetic fragments: an extra low-peak ending or wrong rhyme cannot hide
 // the first phone, but must not convert the strict decision to a match.
 const raw={phones:['s','ɪ','ŋ','k','ə'],confidence:[.96,.74,.82,.9,.31]};
 for(const [target,title] of [['sink','首音接近目標'],['think','首音可能不同']]){
  const decision=judge(raw,target);assert.equal(decision,'uncertain');
  const result=describePhonemeResult({...raw,target,decision});
  assert.equal(result.title,title);assert.equal(result.wordCheck,'尚未確認');assert.equal(result.tone,'uncertain');
  assert.match(result.heard,/s 音/);
 }
 for(const altered of [
  {...raw,confidence:[.79,.74,.82,.9,.31]},
  {...raw,phones:['a',...raw.phones],confidence:[.2,...raw.confidence]},
  {...raw,confidence:[1.01,.74,.82,.9,.31]},
  {...raw,confidence:[.96]}
 ]){
  const result=describePhonemeResult({...altered,target:'think',decision:'uncertain'});
  assert.equal(result.title,'這次還不能判定');
 }
 const unsupported=describePhonemeResult({...raw,target:'house',decision:'uncertain'});
 assert.equal(unsupported.wordCheck,'此單字無對比規則');
});

test('exact 16 kHz PCM WAV export preserves signed samples and PCM hash on re-import',async()=>{
 const {encodePcmWav,readExactPcmWav,pcmSha256}=await import('../tools/phoneme-lab/pcm-wav.mjs');
 const {createHash}=await import('node:crypto');
 const pcm=Int16Array.from({length:64000},(_,i)=>[0,-32768,32767,-123,456][i%5]);
 const wav=encodePcmWav(pcm);
 assert.equal(wav.byteLength,44+pcm.byteLength);
 assert.deepEqual(readExactPcmWav(wav),pcm);
 assert.equal(await pcmSha256(pcm),createHash('sha256').update(Buffer.from(wav,44)).digest('hex'));
 const altered=wav.slice(0);new DataView(altered).setUint32(24,44100,true);
 assert.equal(readExactPcmWav(altered),null);
 assert.equal(readExactPcmWav(wav.slice(0,-2)),null);
 assert.throws(()=>encodePcmWav(new Int16Array(3199)));
 assert.throws(()=>encodePcmWav(new Int16Array(64001)));
});

test('the two licensed reference WAVs are the pinned corpus PCM, without decoder changes',async()=>{
 const {readExactPcmWav,pcmSha256}=await import('../tools/phoneme-lab/pcm-wav.mjs');
 const {readFileSync}=await import('node:fs');
 for(const [word,sha] of [['think','5dcf799aa25766740f2f073f6c36c620974c653d3595cafdf79f28e19a98f1e6'],['sink','bd9e1a9a8d58287e65f5cb94e1c7a316c7368a054177422ae663a8bde6335f78']]){
  const file=readFileSync(new URL('../web-spa/src/analytics/phonemeLabReferences/'+word+'.wav',import.meta.url));
  const pcm=readExactPcmWav(Uint8Array.from(file).buffer);
  assert.ok(pcm);assert.equal(await pcmSha256(pcm),sha);
 }
});

test('conservative A/B prep retains 250ms of leading/trailing weak sounds and does not modify the input',async()=>{
 const {inspectRecording,prepareRecording}=await import('../tools/phoneme-lab/recording-quality.mjs');
 const pcm=new Int16Array(48000);
 // Edge silence, a quiet consonant before/after a stronger vowel.
 for(let i=10000;i<12800;i++)pcm[i]=i%2?55:-55;
 for(let i=12800;i<28000;i++)pcm[i]=i%2?3000:-3000;
 for(let i=28000;i<30400;i++)pcm[i]=i%2?50:-50;
 const original=pcm.slice(),q=inspectRecording(pcm),result=prepareRecording(pcm);
 assert.deepEqual(pcm,original);assert.ok(q.noiseDbfs!==null);
 assert.ok(result.applied);assert.equal(result.reason,'trimOnly');
 assert.ok(q.startSample<=12800-4000&&q.endSample>=28000+4000);
 assert.deepEqual(result.pcm,pcm.slice(q.startSample,q.endSample));
 assert.ok(result.pcm.includes(55)&&result.pcm.includes(50));
 const loud=Int16Array.from({length:8000},(_,i)=>i%2?32767:-32768);
 assert.equal(prepareRecording(loud).reason,'clipping');
 const constant=Int16Array.from({length:10000},(_,i)=>i%2?1000:-1000);
 assert.equal(prepareRecording(constant).applied,false);
 assert.deepEqual(prepareRecording(constant).pcm,constant);
});

test('mild spectral attenuation uses only reliably quiet boundary blocks, with finite bounded output',async()=>{
 const {prepareRecording}=await import('../tools/phoneme-lab/recording-quality.mjs');
 let seed=123;
 const pcm=Int16Array.from({length:48000},(_,i)=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=(seed/2**32-.5)*300;
  return Math.round(noise+(i>=12000&&i<30000?6000*Math.sin(i*2*Math.PI*220/16000):0));
 });
 const p=prepareRecording(pcm);
 assert.equal(p.reason,'softSpectral');assert.equal(p.applied,true);
 assert.ok(p.stats.noiseDbfs<-35&&p.stats.noiseDbfs>-65);
 const raw=pcm.slice(p.stats.startSample,p.stats.endSample);
 assert.equal(p.pcm.length,raw.length);
 const energy=x=>x.reduce((sum,v)=>sum+v*v,0);
 assert.ok(energy(p.pcm.slice(400,1800))<energy(raw.slice(400,1800)));
 const speechSliceStart=12000-p.stats.startSample+1200;
 const ratio=energy(p.pcm.slice(speechSliceStart,speechSliceStart+2000))/energy(raw.slice(speechSliceStart,speechSliceStart+2000));
 assert.ok(ratio>.9&&ratio<1.05);
});

test('guided feedback uses C target alignment, never the sentence first sound or forced uncertain alignment',async()=>{
 const {describeCarrierPractice}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 const row={target:'think',phones:['s','eɪ','s','ɪ','ŋ','k','ə','ɡ','ɛ','n'],alignment:{carrier:'say-again',decision:'contrast',reason:'evidence',alternate:'sink',aligned:[{expected:'θ',heard:'s',peak:.003},{expected:'ɪ',heard:'ɪ',peak:.89},{expected:'ŋ',heard:'ŋ',peak:.91},{expected:'k',heard:'k',peak:.23}]}};
 const wrong=describeCarrierPractice(row);
 assert.equal(wrong.tone,'contrast');assert.match(wrong.title,/th 音.*s 音/);assert.match(wrong.tip,/門牙/);
 assert.deepEqual(wrong.phones.map(p=>p.tone),['contrast','match','match','uncertain']);
 const right=describeCarrierPractice({...row,alignment:{...row.alignment,decision:'match',aligned:[{expected:'θ',heard:'θ',peak:.8}]}});
 assert.equal(right.tone,'match');assert.equal(right.phones[0].tone,'match');
 for(const reason of ['carrierMissing','poorFit','weakPhone','close','noSpeech','invalid','otherWord']){
  const unclear=describeCarrierPractice({...row,alignment:{...row.alignment,decision:'uncertain',reason}});
  assert.equal(unclear.tone,'uncertain');assert.equal(unclear.phones.length,0);assert.match(unclear.heard,/s eɪ/);
 }
 assert.equal(describeCarrierPractice({...row,alignment:{...row.alignment,carrier:undefined}}).tone,'uncertain');
});

test('guided round accepts retries, skips without rewarding uncertain attempts, and reviews missed targets',async()=>{
 const {createPronunciationRound,addPronunciationAttempt,advancePronunciationRound}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 let round=createPronunciationRound(['think','sink','right']);
 const attempt=(sampleId,tone)=>({sampleId,model:'compact',tone});
 round=addPronunciationAttempt(round,attempt('1','contrast'));
 round=addPronunciationAttempt(round,attempt('1','match'));assert.equal(round.attempts.length,1);
 round=addPronunciationAttempt(round,attempt('2','uncertain'));assert.equal(round.attempts.length,2);
 round=advancePronunciationRound(round);assert.deepEqual(round.review,['think']);assert.equal(round.queue[round.index],'sink');assert.deepEqual(round.attempts,[]);
 round=addPronunciationAttempt(round,attempt('3','match'));round=advancePronunciationRound(round);
 assert.deepEqual(round.review,['think']);round=advancePronunciationRound(round);assert.equal(round.index,3);assert.deepEqual(round.review,['think','right']);
 round=createPronunciationRound(round.review,round.review);round=addPronunciationAttempt(round,attempt('4','match'));round=advancePronunciationRound(round);
 assert.deepEqual(round.review,['right']);assert.equal(round.queue[round.index],'right');
});

test('single-word guided practice teaches local onset independently of complete word alignment',async()=>{
 const {describeTargetPractice,practiceTarget}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 const raw=(phones,confidence,reason='poorFit')=>({target:'think',phones,confidence,alignment:{decision:'uncertain',reason}});
 // vowel differs, but two ordered tail anchors identify a plausible attempt.
 const correct=raw(['θ','i','ŋ','k'],[.88,.8,.9,.91]);
 assert.equal(judge(correct,'think'),'uncertain');
 const result=describeTargetPractice(correct);
 assert.equal(result.tone,'match');assert.equal(result.phones.length,1);
 assert.match(result.message,/不要求整個單字/);
 const s=describeTargetPractice(raw(['s','ɪ','ŋ','k'],[.92,.7,.8,.9]));
 assert.equal(s.tone,'contrast');assert.match(s.tip,/牙齒後面/);
 const t=describeTargetPractice(raw(['t','i','ŋ','k'],[.46,.43,.58,.93]));
 assert.equal(t.tone,'uncertain');assert.equal(t.phones[0].heard,'t');
 assert.match(t.title,/偏向 \/t\//);assert.match(t.tip,/持續吹出來/);
 const weak=describeTargetPractice(raw(['s','ɪ','ŋ','k'],[.53,.74,.78,.96],'weakPhone'));
 assert.equal(weak.tone,'uncertain');assert.equal(weak.phones[0].heard,'s');
 assert.match(weak.tip,/舌尖/);
 const strict=describeTargetPractice({...raw(['θ','ɪ','ŋ','k'],[.65,.8,.9,.9]),alignment:{decision:'match',reason:'evidence'}});
 assert.equal(strict.tone,'match');
 assert.equal(practiceTarget('right').phone,'ɹ');
 const {createPronunciationRound}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 assert.equal(createPronunciationRound().queue.length,30);
 assert.equal(new Set(createPronunciationRound().queue).size,30);
 for(const p of practicePairs)for(const [word,phone] of [[p[0],p[2]],[p[1],p[3]]]){
  assert.equal(practiceTarget(word).phone,phone);
  const phones=[phone,...pairEndings[p[4]]];
  assert.equal(describeTargetPractice({target:word,phones,confidence:phones.map(()=>.95)}).tone,'match');
 }
 for(const bad of [
  raw(['θ','a','b'],[.99,.9,.9]),
  raw(['θ','ɪ','ŋ','k'],[.99,.9,.9,.9],'otherWord'),
  raw(['θ','ɪ','ŋ','k'],[.1,.9,.9,.9]),
  raw(['θ','ɪ','ŋ','k'],[.9]),
  raw(['θ','ɪ','ŋ','k','a','b','c'],[.9,.9,.9,.9,.9,.9,.9]),
  {...correct,alignment:{carrier:'say-again',decision:'match',reason:'evidence'}},
  raw([],[],'noSpeech')
 ]){
  const feedback=describeTargetPractice(bad);
  assert.equal(feedback.tone,'uncertain');assert.equal(feedback.phones[0].heard,'?');
  assert.match(feedback.tip,/門牙/);
 }
});

test('strong local evidence confirms only the target sound despite non-target vowel or ending differences',async()=>{
 const {describeTargetPractice}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 const row=(target,phones,confidence,reason,aligned,margin,winningOnsetPeak)=>({
  target,phones,confidence,alignment:{decision:'uncertain',reason,aligned,margin,winningOnsetPeak}
 });
 const p=(expected,heard,peak)=>({expected,heard,peak});
 const sum=row('sum',['s','ɑ','ŋ'],[.91,.65,.84],'poorFit',[p('s','s',.91),p('ʌ','ɑ',.1),p('m','ŋ',.03)],7,.91);
 const result=describeTargetPractice(sum);
 assert.equal(judge(sum,'sum'),'uncertain');
 assert.equal(result.tone,'match');
 assert.deepEqual(result.otherSounds,[{expected:'ʌ',heard:'ɑ'},{expected:'m',heard:'ŋ'}]);
 const west=row('west',['w','eɪ','s','t'],[.79,.31,.82,.93],'weakPhone',[p('w','w',.79),p('ɛ','eɪ',.05),p('s','s',.82),p('t','t',.93)],4,.79);
 assert.equal(describeTargetPractice(west).tone,'match');
 const theme=row('theme',['s','n'],[.9,.76],'weakPhone',[p('θ','s',.003),p('i','i',.1),p('m','n',.05)],-5,.9);
 assert.equal(describeTargetPractice(theme).tone,'contrast');
 const weak=describeTargetPractice({...west,confidence:[.54,.31,.82,.93],alignment:{...west.alignment,aligned:[p('w','w',.54),...west.alignment.aligned.slice(1)]}});
 assert.equal(weak.tone,'uncertain');assert.equal(weak.phones[0].heard,'w');
 const vest=row('vest',['f','ɛ','s','t'],[.73,.4,.8,.9],'weakPhone',[p('v','f',.02),p('ɛ','ɛ',.4),p('s','s',.8),p('t','t',.9)],4,.02);
 const cue=describeTargetPractice(vest);assert.equal(cue.tone,'uncertain');assert.equal(cue.phones[0].heard,'f');assert.match(cue.tip,/摸喉嚨.*聲帶振動/);
 for(const invalid of [
  {...sum,alignment:{...sum.alignment,reason:'otherWord'}},
  {...sum,alignment:{...sum.alignment,reason:'noSpeech'}},
  {...sum,alignment:{...sum.alignment,carrier:'say-again'}},
  {...sum,alignment:{...sum.alignment,aligned:[p('s','ʃ',.91)]}},
  {...sum,phones:['s','ɑ','ŋ','k','t','s'],confidence:[.91,.8,.8,.9,.9,.9]},
  {...sum,confidence:[.91,.8]},
  {...sum,alignment:{...sum.alignment,margin:0}},
 ])assert.equal(describeTargetPractice(invalid).tone,'uncertain');
});

test('coach prompts give one short physical action without changing uncertain evidence or claiming a pass',async()=>{
 const {practiceCoachCopy,describeTargetPractice}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 const row=(target,phones,confidence,reason='weakPhone')=>({
  target,phones,confidence,alignment:{decision:'uncertain',reason}
 });
 const faint=describeTargetPractice(row('think',['θ','ɪ','ŋ','k'],[.42,.6,.8,.9]));
 assert.equal(faint.tone,'uncertain');
 const a=practiceCoachCopy('think',faint);
 assert.equal(a.part,'th');assert.match(a.heading,/有聽到目標音的跡象/);assert.match(a.cue,/舌尖.*門牙.*吹氣/);assert.doesNotMatch(a.heading,/通過|正確/);
 const s=practiceCoachCopy('think',describeTargetPractice(row('think',['s','ɪ','ŋ','k'],[.6,.6,.8,.9])));
 assert.match(s.cue,/往前移/);
 const v=practiceCoachCopy('vest',describeTargetPractice(row('vest',['f','ɛ','s','t'],[.7,.6,.8,.9])));
 assert.match(v.cue,/摸喉嚨.*振動/);
 const good=practiceCoachCopy('sink',describeTargetPractice(row('sink',['s','ɪ','ŋ','k'],[.95,.8,.9,.9])));
 assert.match(good.heading,/接近/);assert.equal(good.part,'s');
 const missing=practiceCoachCopy('thin',describeTargetPractice(row('thin',[],[],'noSpeech')));
 assert.match(missing.heading,/沒有聽清楚/);
 assert.equal(practiceCoachCopy('right').part,'r');
 const labial=practiceCoachCopy('vest',describeTargetPractice(row('vest',['b','ɛ','s','t'],[.6,.5,.8,.9])));
 assert.match(labial.heading,/\/b\//);assert.match(labial.cue,/雙唇閉起來.*上門牙輕碰下唇/);
});

test('guided onset skips one leading noise phone when CTC alignment agrees with decoded[1]',async()=>{
 const {describeTargetPractice}=await import('../web-spa/src/analytics/phonemeFeedback.mjs');
 const p=(expected,heard,peak)=>({expected,heard,peak});
 const sin=describeTargetPractice({
  target:'sin',phones:['aɪ','s̪','ɪ','n'],confidence:[.63,.62,.5,.7],
  alignment:{decision:'uncertain',reason:'weakPhone',margin:7.7,winningOnsetPeak:.62,aligned:[p('s','s̪',.62),p('ɪ','ɪ',.5),p('n','n',.7)]}
 });
 assert.equal(sin.tone,'match');assert.equal(sin.phones[0].heard,'s');
 const vestSign=describeTargetPractice({
  target:'vest',phones:['s','v','eː','s','t'],confidence:[.7,.5,.25,.56,.67],
  alignment:{decision:'uncertain',reason:'weakPhone',margin:5.08,winningOnsetPeak:.5,aligned:[p('v','v',.5),p('ɛ','eː',.08),p('s','s',.56),p('t','t',.67)]}
 });
 assert.equal(vestSign.tone,'uncertain');assert.equal(vestSign.phones[0].heard,'v');
 assert.match(vestSign.title,/部分證據/);
});

test('whole-word IPA parser, allophone-pooled alignment, and coaching work on multi-syllable words',async()=>{
 const {parseIpaPhones,alignWord}=await import('../tools/phoneme-lab/alignment.mjs');
 const {lookupWordPhones,describeWholeWord}=await import('../web-spa/src/analytics/wordCoach.mjs');
 assert.deepEqual(parseIpaPhones('/ˈækˌtʃuəɫi/'),['æ','k','tʃ','u','ə','l','i']);
 assert.deepEqual(parseIpaPhones('/ˈænsɝ/'),['æ','n','s','ɚ']);
 assert.deepEqual(parseIpaPhones('/ˈhɑspɪtəl/'),['h','ɑ','s','p','ɪ','t','l']);
 const found=lookupWordPhones('comfortable');
 assert.ok(found&&found.phones.length>=6);
 // Simulate wav2vec2 outputting r instead of ɹ for 'right': allophone pooling credits ɹ.
 const vocab=['<pad>','ɹ','r','aɪ','t','f'];
 const frame=(scores)=>{const a=new Array(vocab.length).fill(-6);for(const [k,v] of Object.entries(scores))a[vocab.indexOf(k)]=v;return a;};
 const logits=Float32Array.from([
  ...frame({'<pad>':4}),
  ...frame({r:3.5,'ɹ':2.0}),
  ...frame({aɪ:5}),
  ...frame({t:5}),
  ...frame({'<pad>':4})
 ]);
 const aligned=alignWord(logits,vocab,['ɹ','aɪ','t']);
 assert.equal(aligned.status,'ok');
 assert.equal(aligned.aligned[0].expected,'ɹ');
 assert.equal(aligned.aligned[0].heard,'ɹ');
 assert.ok(aligned.aligned[0].peak>0.9);
 const good=describeWholeWord('right',aligned);
 assert.equal(good.tone,'match');assert.equal(good.goodCount,3);assert.ok(good.score>=85&&good.score<=100);
 // Coaching picks the consonant mismatch (v -> f) over a minor vowel weakness.
 const partial=describeWholeWord('available',{
  status:'ok',
  aligned:[
   {expected:'ə',heard:'ə',peak:.6,meanPosterior:.5,gop:-.1,startMs:0,endMs:40},
   {expected:'v',heard:'f',peak:.05,meanPosterior:.05,gop:-3.2,startMs:40,endMs:80},
   {expected:'eɪ',heard:'e',peak:.28,meanPosterior:.25,gop:-1.1,startMs:80,endMs:120},
   {expected:'l',heard:'l',peak:.85,meanPosterior:.8,gop:-.05,startMs:120,endMs:160},
   {expected:'ə',heard:'ə',peak:.5,meanPosterior:.45,gop:-.2,startMs:160,endMs:200},
   {expected:'b',heard:'b',peak:.9,meanPosterior:.85,gop:-.02,startMs:200,endMs:240},
   {expected:'ə',heard:'ə',peak:.5,meanPosterior:.45,gop:-.2,startMs:240,endMs:280},
   {expected:'l',heard:'l',peak:.85,meanPosterior:.8,gop:-.05,startMs:280,endMs:320}
  ]
 });
 assert.equal(partial.tone,'partial');
 assert.equal(partial.focus?.expected,'v');
 assert.match(partial.tip,/聲帶振動/);
 const jaGood=describeWholeWord('right',aligned,'ja');
 assert.match(jaGood.tip,/リズム/);
 const jaFocus=describeWholeWord('available',{status:'ok',aligned:[{expected:'ɡ',heard:'k',peak:.05,meanPosterior:.05,gop:-3,startMs:0,endMs:40}]},'ja');
 assert.match(jaFocus.tip,/軟口蓋/);
 for(const loc of ['zh-TW','zh-CN','en','ja','ko','es','fr','de','pt-BR','th','vi','id']){
  const out=describeWholeWord('available',{status:'ok',aligned:[{expected:'ɡ',heard:'k',peak:.05,meanPosterior:.05,gop:-3,startMs:0,endMs:40}]},loc);
  assert.ok(out.tip.length>8&&out.headline.length>4,loc);
 }
});
