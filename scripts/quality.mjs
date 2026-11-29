import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { plan, isLintSource, additions } from './quality-plan.mjs';

const root = path.resolve(import.meta.dirname,'..');
process.chdir(root);
const args=process.argv.slice(2), mode=args.shift(), opt=args[0];
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
const run=(cmd,a,cwd=root)=>{const r=spawnSync(cmd,a,{cwd,stdio:'inherit',shell:false});if(r.error)throw r.error;if(r.status!==0)throw Error(cmd+' failed ('+r.status+')');};
const npm=(...a)=>run(process.platform==='win32'?'npm.cmd':'npm',a);
const exists=(ref,p)=>spawnSync('git',['cat-file','-e',ref+':'+p],{cwd:root,stdio:'ignore'}).status===0;
const content=(ref,p)=>exists(ref,p)?git('show',ref+':'+p):null;
const split=s=>s.split('\0').filter(Boolean);
const staged=()=>split(git('diff','--cached','--name-only','--no-renames','-z'));
const mergeBase=ref=>git('merge-base',ref||'origin/master','HEAD').trim();
const changed=base=>split(git('diff','--name-only','--no-renames','-z',base,'HEAD'));
const require=createRequire(path.join(root,'tools/quality/package.json'));
const eslint=()=>{try{return new (require('eslint').ESLint)({cwd:root,overrideConfigFile:path.join(root,'tools/quality/eslint.config.mjs')});}catch(e){throw Error('Install quality tools: npm run quality:setup ('+e.message+')');}};
function secretScan(base, index=false) {
  const check=spawnSync('gitleaks',['version'],{stdio:'ignore'});
  if(check.status!==0)throw Error('Gitleaks CLI is required. See docs/quality-gates.md for installation.');
  run('gitleaks',['git',...(index?['--staged']:['--log-opts='+base+'..HEAD']),'--redact','--no-banner','.']);
}
async function lintDiff(paths,base,index=false) {
  const candidates=paths.filter(isLintSource); if(!candidates.length){console.log('Lint: no changed source files');return;}
  const engine=eslint(); let bad=0;
  const messages=async (code,p)=>code===null?[]:(await engine.lintText(code,{filePath:p}))[0].messages;
  const key=m=>JSON.stringify([m.ruleId,m.message,m.severity,Boolean(m.fatal)]);
  for(const p of candidates) {
    const after=content(index?'': 'HEAD',p); if(after===null)continue;
    const before=content(base,p), old=await messages(before,p), now=await messages(after,p);
    const extra=additions(old.map(key),now.map(key));
    for(const m of now) if(extra.includes(key(m))){console.error(p+':'+m.line+':'+m.column+' '+m.message+' ('+(m.ruleId||'parse')+')');bad++;}
    // A new parse error must always block, even if an old parse error has the same text.
    if(now.some(m=>m.fatal)&&!extra.length&&before!==after){console.error(p+': existing parser failure on modified source');bad++;}
  }
  if(bad)throw Error('New lint diagnostics: '+bad);
  console.log('Lint: zero new diagnostics across '+candidates.length+' changed paths');
}
function testRun(cwd, tests) {
  if(!tests.length)return [];
  const r=spawnSync(process.execPath,['--test','--test-reporter='+path.join(root,'scripts/quality-reporter.mjs'),...tests],{cwd,encoding:'utf8',maxBuffer:64*1024*1024,timeout:360000});
  if(r.error||![0,1].includes(r.status))throw Error('Test infrastructure failure: '+(r.error||r.signal||r.status));
  const events=r.stdout.split('\n').filter(Boolean).map(line=>JSON.parse(line));
  if(!events.length)throw Error('No test results emitted');
  const failures=events.filter(e=>e.type==='test:fail').map(e=>JSON.stringify([e.file,e.name,e.nesting,e.errorType]));
  console.log(cwd+': '+events.filter(e=>e.type==='test:pass').length+' passed events, '+failures.length+' failed events');
  if(r.status!==0&&!failures.length)throw Error('Test runner failed without failure events');
  if(r.status===0&&failures.length)throw Error('Unexpected successful test exit with failure events');
  return failures;
}
function testsFor(base, paths) {
  const available=new Set(fs.readdirSync(path.join(root,'tests')));
  // A package scripts-only change should not trigger full regression; dependencies/config changes do.
  if(paths.includes('package.json')&&content(base,'package.json')) {
    const old=JSON.parse(content(base,'package.json')), now=JSON.parse(content('HEAD','package.json'));
    delete old.scripts;delete now.scripts;
    if(JSON.stringify(old)===JSON.stringify(now))paths=paths.filter(p=>p!=='package.json');
  }
  const selected=plan(paths,available);
  if(selected.missing.length)throw Error('Regression map points to missing tests: '+selected.missing.join(', '));
  console.log('Regression groups: '+selected.groups.join(', ')+'; '+selected.tests.length+' test files');
  const failures=testRun(root,selected.tests);
  if(!failures.length)return;
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'koolo-quality-')), work=path.join(temp,'base');
  try {
    git('worktree','add','--detach',work,base);
    if(content(base,'package-lock.json')===content('HEAD','package-lock.json'))fs.symlinkSync(path.join(root,'node_modules'),path.join(work,'node_modules'),process.platform==='win32'?'junction':'dir');
    else run(process.platform==='win32'?'npm.cmd':'npm',['ci','--no-audit','--no-fund'],work);
    const old=testRun(work,selected.tests.filter(p=>fs.existsSync(path.join(work,p))));
    const extra=additions(old,failures);
    if(extra.length)throw Error('New failing test events:\n'+extra.join('\n'));
    console.warn('No new test failures relative to '+base+'; existing failures remain: '+failures.join('\n'));
  } finally {try{git('worktree','remove','--force',work);}finally{fs.rmSync(temp,{recursive:true,force:true});}}
}
function clean() {
  if(git('status','--porcelain','--untracked-files=no').trim())throw Error('Commit tracked changes first; push verification tests the committed snapshot.');
}
async function main() {
  if(mode==='install-hooks'){
    const r=spawnSync('git',['config','--get','core.hooksPath'],{encoding:'utf8'});
    if(r.status===0&&r.stdout.trim()!=='.githooks')throw Error('Existing core.hooksPath detected; integrate manually rather than overwrite.');
    const hooks=git('rev-parse','--git-path','hooks').trim();
    if(r.status!==0&&['pre-commit','pre-push'].some(h=>fs.existsSync(path.join(hooks,h))))throw Error('Existing Git hooks detected; integrate manually.');
    git('config','--local','core.hooksPath','.githooks');console.log('Installed repository Git hooks');return;
  }
  if(mode==='fix'){
    if(!args.length)throw Error('Supply explicit source files: npm run lint:fix -- path/to/file.tsx');
    if(!args.every(isLintSource))throw Error('Fix accepts only explicit source paths');
    const {ESLint}=require('eslint');const fixer=new ESLint({cwd:root,overrideConfigFile:path.join(root,'tools/quality/eslint.config.mjs'),fix:true});
    const result=await fixer.lintFiles(args);await ESLint.outputFixes(result);console.log('Review the diff; run npm run verify:commit after staging.');return;
  }
  if(mode==='commit'){
    run('git',['diff','--cached','--check']);await lintDiff(staged(),'HEAD',true);secretScan(null,true);return;
  }
  if(!['lint','push','verify','ci','test-changed'].includes(mode))throw Error('Unknown quality mode: '+mode);
  const base=mergeBase(opt);
  const paths=changed(base);
  if(mode==='test-changed'){clean();testsFor(base,paths);return;}
  clean();run('git',['diff','--check',base,'HEAD']);await lintDiff(paths,base);
  if(mode==='lint')return;
  secretScan(base);npm('run','test:quality');
  if(mode==='ci'){testsFor(base,paths);return;}
  npm('run','check:web');npm('run','check:i18n');
  if(paths.some(p=>/^(?:crew-live|web-spa\/src\/(?:live|teacher|friends)\/|contracts\/|features\/teacher\/)/.test(p))){
    run(process.execPath,['scripts/verify-teacher-contract.cjs']);
    run(process.execPath,['scripts/verify-teacher-interfaces.cjs']);
  }
  testsFor(base,paths);
  if(mode==='verify'){npm('run','build:web');npm('run','check:bundle');}
}
main().catch(e=>{console.error('Quality gate: '+e.message);process.exitCode=1;});
