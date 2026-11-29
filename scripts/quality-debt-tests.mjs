import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {additions} from './quality-plan.mjs';
const root=path.resolve(import.meta.dirname,'..');
const output=path.resolve(process.argv[2]||'artifacts/quality-debt/tests.json');
const base=process.argv[3];
function audit(cwd){
 const files=fs.readdirSync(path.join(cwd,'tests')).filter(p=>/\.test\.(?:js|mjs)$/.test(p)).sort().map(p=>'tests/'+p);
 const run=spawnSync(process.execPath,['--test','--test-reporter='+path.join(root,'scripts/debt-test-reporter.mjs'),...files],{cwd,encoding:'utf8',maxBuffer:64*1024*1024,timeout:480000});
 if(run.error||![0,1].includes(run.status))throw Error('Test infrastructure failure '+(run.error||run.signal||run.status));
 const events=run.stdout.split('\n').filter(Boolean).map(line=>JSON.parse(line));
 const summaries=events.filter(e=>e.type==='test:summary');
 const summary=summaries.at(-1);
 const failures=events.filter(e=>e.type==='test:fail');
 if(!summary?.counts||summary.counts.tests<1||summary.success!==(run.status===0)||(run.status===1&&!failures.length))throw Error('Incomplete test summary at '+cwd);
 return {sha:execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim(),files:files.length,summary,failures};
}
const head=audit(root),before=base?audit(path.resolve(base)):null;
const key=e=>JSON.stringify([e.file,e.name,e.nesting,e.errorType]);
const added=before?additions(before.failures.map(key),head.failures.map(key)):[],resolved=before?additions(head.failures.map(key),before.failures.map(key)):[];
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),head,base:before,newFailures:added,resolvedFailures:resolved},null,2)+'\n');
console.log(JSON.stringify({head:head.sha,counts:head.summary.counts,base:before?.sha,baseCounts:before?.summary.counts,newFailureEvents:added.length,resolvedFailureEvents:resolved.length}));
if(added.length){console.error('New failure events:\n'+added.join('\n'));process.exitCode=1;}
