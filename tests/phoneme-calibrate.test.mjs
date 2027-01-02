import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

test('calibration keeps correct, substituted and uncertain samples separate',()=>{
 const dir=mkdtempSync(join(tmpdir(),'phoneme-'));
 try{
  const file=join(dir,'report.json');
  writeFileSync(file,JSON.stringify({probes:{compact:{rows:[
   {target:'θ',actual:'θ',heard:['θ'],conf:[0.95]},
   {target:'θ',actual:'s',heard:['s'],conf:[0.85]},
   {target:'θ',actual:'θ',heard:['s'],conf:[0.81]},
   {target:'θ',actual:'s',heard:['s'],conf:[0.6]}
  ]}}}));
  const output=execFileSync(process.execPath,['tools/phoneme-lab/calibrate.mjs',file],{encoding:'utf8'}).split('\n').filter(x=>x.startsWith('{')).map(x=>JSON.parse(x));
  assert.deepEqual(output.find(x=>x.threshold===0.8).phones['θ'],{correct:2,wrong:2,falsePositive:1,detected:1,uncertain:1});
 }finally{rmSync(dir,{recursive:true,force:true})}
});
