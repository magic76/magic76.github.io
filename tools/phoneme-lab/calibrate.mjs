#!/usr/bin/env node
// Analyze an exported, labelled phoneme report. This does not tune production thresholds.
import {readFileSync} from 'node:fs';

const filename=process.argv[2];
if(!filename) throw Error('Usage: node tools/phoneme-lab/calibrate.mjs report.json');
const report=JSON.parse(readFileSync(filename,'utf8'));
const normalize=s=>String(s||'').replaceAll('ː','').replace(/^r$/,'ɹ').replace(/^ɫ$/,'l');
const thresholds=[0.5,0.65,0.8,0.9];
for(const [name,probe] of Object.entries(report.probes||{})){
 const rows=probe.rows;
 if(!Array.isArray(rows)||!rows.length)continue;
 console.log(`\n${name} (${rows.length} samples)`);
 for(const threshold of thresholds){
  const groups=new Map();
  for(const row of rows){
   if(typeof row.target!=='string'||typeof row.actual!=='string'||!Array.isArray(row.heard)||!Array.isArray(row.conf))throw Error('Invalid labelled row');
   const key=normalize(row.target), group=groups.get(key)||{correct:0,wrong:0,falsePositive:0,detected:0,uncertain:0};
   const correct=normalize(row.target)===normalize(row.actual);
   group[correct?'correct':'wrong']++;
   const heard=normalize(row.heard[0]),confidence=row.conf[0];
   if(!heard||!Number.isFinite(confidence)||confidence<threshold)group.uncertain++;
   else if(heard!==key)group[correct?'falsePositive':'detected']++;
   groups.set(key,group);
  }
  console.log(JSON.stringify({threshold,phones:Object.fromEntries(groups)}));
 }
}
