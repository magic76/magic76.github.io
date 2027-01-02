import test from 'node:test';
import assert from 'node:assert/strict';
import {decode, input, judge, onset, pairs} from '../tools/phoneme-lab/phones.mjs';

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
