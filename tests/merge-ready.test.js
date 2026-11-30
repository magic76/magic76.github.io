'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {RULES,match,plan,pilotScope,authorization,policy,assessRun,prTrigger,verifyTrigger,ciCandidate,additionalChecks,handoffSelected,handoffScope,handoffGate,squashWithToken}=require('../scripts/merge-ready.cjs');
const sha='a'.repeat(40),base='b'.repeat(40);
const files=[{filename:'web-spa/src/pages/Example.tsx',status:'modified'}];
const ownerCommand=(body,id=1,login='magic76')=>({id,body,user:{login,type:'User'},author_association:'OWNER',created_at:'2026-11-29T01:00:00Z'});
const pr={number:10,state:'open',draft:false,head:{sha,repo:{id:42}},base:{sha:base,ref:'master',repo:{id:42}},labels:[{name:'auto-merge'}],changed_files:1,mergeable:true,mergeable_state:'clean',requested_reviewers:[],requested_teams:[]};
const inputs={pr,files,comments:[ownerCommand('/merge-ready '+sha)],reviews:[],threads:[],moreThreads:false,headRepositoryId:42};
const run={id:123,event:'pull_request',head_sha:sha,head_repository:{id:42},pull_requests:[{number:10,head:{sha},base:{ref:'master',sha:base}}],status:'completed',conclusion:'success',run_number:1,run_attempt:1};
const rule={jobs:['build'],steps:['verify','build']};
const jobs=[{name:'build',conclusion:'success',steps:[{name:'verify',conclusion:'success'},{name:'build',conclusion:'success'}]}];

test('workflow path semantics: markdown only, mixed changes, targeted audits, rename',()=>{
  assert.equal(match('AGENTS.md','**/*.md'),true);
  assert.equal(match('nested/AGENTS.md','**/*.md'),true);
  assert.equal(match('scripts/sub/quality-debt-x.mjs','scripts/quality-debt-*.mjs'),false);
  assert.deepEqual(plan([{filename:'docs/example.md'}]),['crew-spa.yml']);
  assert.deepEqual(plan([{filename:'docs/test-audit.md'}]),['crew-spa.yml','koolo-full-regression.yml']);
  assert.deepEqual(plan([{filename:'scripts/quality-debt-x.mjs'}]),['crew-spa.yml','quality-debt-audit.yml']);
  assert.deepEqual(plan([{filename:'docs/x.md',previous_filename:'web-spa/src/pages/X.tsx'}]),['crew-spa.yml']);
  assert.deepEqual(plan([{filename:'tests/merge-ready.test.js'}]),['crew-spa.yml','merge-ready-tests.yml']);
});
test('pilot excludes generated assets, sensitive paths, workflow changes, renames and unknown files',()=>{
  assert.equal(pilotScope(files),true);
  for(const filename of ['crew-app/foo.js','web-spa/src/teacher/LivePage.tsx','web-spa/src/pages/Payment.tsx','.github/workflows/crew-spa.yml','workers/foo.ts','scripts/foo.mjs','AGENTS.md']){
    assert.equal(pilotScope([{filename}]),false,filename);
  }
  assert.equal(pilotScope([{filename:files[0].filename,status:'renamed'}]),false);
});
test('owner exact-head command required; old, foreign, and revoked approvals fail',()=>{
  assert.equal(authorization([ownerCommand('/merge-ready '+sha)],sha),true);
  assert.equal(authorization([ownerCommand('/merge-ready '+base)],sha),false);
  assert.equal(authorization([ownerCommand('/merge-ready '+sha,1,'other')],sha),false);
  assert.equal(authorization([{...ownerCommand('/merge-ready '+sha),author_association:'CONTRIBUTOR'}],sha),false);
  assert.equal(authorization([ownerCommand('/merge-ready '+sha),ownerCommand('/merge-hold '+sha,2)],sha),false);
  assert.equal(authorization([ownerCommand('/merge-ready '+sha),ownerCommand('/merge-hold '+base,2)],sha),false);
});
test('policy rejects missing authorization, blocked labels, draft, fork, incomplete files or review',()=>{
  assert.equal(policy(inputs).state,'success');
  for(const label of ['hold','needs-review','needs-fix'])assert.equal(policy({...inputs,pr:{...pr,labels:[...pr.labels,{name:label}]}}).state,'failure');
  for(const changes of [{labels:[]},{draft:true},{head:{...pr.head,repo:{id:43}}},{changed_files:2},{mergeable:false},{requested_reviewers:[{}]}])assert.equal(policy({...inputs,pr:{...pr,...changes}}).state,'failure');
  assert.equal(policy({...inputs,comments:[]}).state,'failure');
  assert.equal(policy({...inputs,threads:[{isResolved:false}]}).state,'failure');
  assert.equal(policy({...inputs,moreThreads:true}).state,'failure');
  assert.equal(policy({...inputs,reviews:[{state:'CHANGES_REQUESTED',user:{login:'reviewer'}}]}).state,'failure');
  assert.equal(policy({...inputs,pr:{...pr,mergeable:null}}).state,'pending');
});
test('workflow success requires same PR, exact head/base, latest attempt and executed required steps',()=>{
  assert.equal(assessRun(pr,rule,[run],jobs).state,'success');
  assert.equal(assessRun(pr,rule,[{...run,head_sha:base}],jobs).state,'pending');
  assert.equal(assessRun(pr,rule,[{...run,pull_requests:[]}],jobs).state,'pending');
  assert.equal(assessRun(pr,rule,[{...run,pull_requests:[{...run.pull_requests[0],base:{ref:'master',sha:sha}}]}],jobs).state,'pending');
  assert.equal(assessRun(pr,rule,[run,{...run,run_attempt:2,conclusion:'failure'}],jobs).state,'failure');
  assert.equal(assessRun(pr,rule,[run,{...run,run_number:2,status:'in_progress'}],jobs).state,'pending');
  assert.equal(assessRun(pr,rule,[run],[]).state,'failure');
  assert.equal(assessRun(pr,rule,[run],[{...jobs[0],steps:[{name:'verify',conclusion:'skipped'}]}]).state,'failure');
});
test('unknown PR workflows and changed path filters fail closed',()=>{
  const spa="on:\n  pull_request:\n    types: [opened, synchronize, reopened, ready_for_review]\n  push:\n    branches: [master]\njobs:\n";
  assert.deepEqual(prTrigger(spa),{paths:[],ignore:RULES['crew-spa.yml'].ignore});
  assert.doesNotThrow(()=>verifyTrigger('crew-spa.yml',spa));
  assert.throws(()=>verifyTrigger('crew-spa.yml',spa.replace('  push:',"    paths-ignore:\n      - 'docs/**'\n  push:")),/Unreviewed/);
  assert.throws(()=>verifyTrigger('new.yml','on:\n  pull_request:\njobs:\n'),/Unreviewed/);
  assert.throws(()=>prTrigger('on: [pull_request, push]'),/Unsupported/);
  assert.equal(prTrigger('on:\n  pull_request_target:\n    types: [opened]\njobs:\n'),null);
});

test('shadow requires real fast-path proof and retains full-path build requirements',()=>{
  const spa=RULES['crew-spa.yml'];
  const steps=(names,skipped=[])=>[...names.map(name=>({name,conclusion:'success'})),...skipped.map(name=>({name,conclusion:'skipped'}))];
  const build=['Run npm run build:web','Run npm run check:bundle'];
  const classify='Classify exact PR diff (trusted base)';
  const evidence=s=>[{name:'build',conclusion:'success',steps:s}];
  const docs=[{filename:'docs/tutorial.md',status:'modified'}];
  const phrases=[{filename:'web-spa/src/teacher/dailyPhrases.ts',status:'modified'}];
  const docSteps=steps([classify,'Install pinned Gitleaks CLI','Validate documentation fast path'],build);
  assert.equal(assessRun(pr,spa,[run],evidence(docSteps),docs).state,'success');
  assert.equal(assessRun(pr,spa,[run],evidence(docSteps),files).state,'failure');
  const phraseSteps=steps([classify,...spa.steps.filter(n=>!build.includes(n)),'Validate phrase-catalog fast path'],build);
  assert.equal(assessRun(pr,spa,[run],evidence(phraseSteps),phrases).state,'success');
  assert.equal(assessRun(pr,spa,[run],evidence(phraseSteps),files).state,'failure');
  assert.equal(assessRun(pr,spa,[run],evidence(steps([classify,...spa.steps])),files).state,'success');
  assert.equal(assessRun(pr,spa,[run],evidence(steps(spa.steps)),files).state,'failure');
});

test('CI candidate is independent of authorization, but rejects shared or incomplete heads',()=>{
  const manual={...pr,labels:[{name:'needs-review'}],mergeable_state:'blocked'};
  assert.equal(ciCandidate(manual,files,42,[manual]).state,'success');
  assert.equal(policy({...inputs,pr:manual}).state,'failure');
  assert.equal(ciCandidate(manual,files,42,[manual,{...manual,number:11}]).state,'failure');
  assert.equal(ciCandidate({...manual,changed_files:2},files,42,[manual]).state,'failure');
  assert.equal(ciCandidate({...manual,head:{sha,repo:{id:43}}},files,42,[manual]).state,'failure');
});
test('CI check ignores only its own informational status contexts',()=>{
  const status=(context,state)=>({context,state});
  assert.equal(additionalChecks([], [status('merge-ready','failure'),status('merge-ci-ready','pending')], []).state,'success');
  assert.equal(additionalChecks([], [status('external-preview','pending')], []).state,'failure');
  assert.equal(additionalChecks([{path:'.github/workflows/unreviewed.yml'}],[],[]).state,'failure');
  assert.equal(additionalChecks([],[],[{app:{slug:'github-actions'},status:'completed',conclusion:'failure'}]).state,'failure');
});
test('Shorts PR requires validate; only its master-only publish job may be skipped',()=>{
  const shorts=RULES['crew-shorts-pages.yml'];
  const validate={name:'validate',conclusion:'success'};
  const publish={name:'publish',conclusion:'skipped'};
  assert.equal(assessRun(pr,shorts,[run],[validate,publish]).state,'success');
  assert.equal(assessRun(pr,shorts,[run],[publish]).state,'failure');
  assert.equal(assessRun(pr,shorts,[run],[validate,{name:'other',conclusion:'skipped'}]).state,'failure');
  assert.equal(assessRun(pr,shorts,[run],[validate,{...publish,conclusion:'failure'}]).state,'failure');
});

test('event handoff requires exact opt-in, low-risk scope, both successful verdicts and current base',()=>{
  const ok={selection:'pilot:10',pr,files,result:{state:'success'},ciResult:{state:'success'},baseRef:base,allowSquash:true};
  assert.equal(handoffGate(ok),true);
  assert.equal(handoffGate({...ok,allowSquash:undefined}),true);
  for(const allowSquash of [false,null,'true',1])assert.equal(handoffGate({...ok,allowSquash}),false);
  assert.equal(handoffGate({...ok,allowSquash:undefined,result:{state:'failure'}}),false);
  assert.equal(handoffGate({...ok,allowSquash:undefined,baseRef:sha}),false);
  assert.equal(handoffGate({...ok,allowSquash:undefined,selection:'off'}),false);
  assert.equal(handoffSelected('on',10),true);
  for(const selection of ['',undefined,'off','pilot:11','pilot:010','true'])assert.equal(handoffGate({...ok,selection}),false);
  for(const changes of [{allowSquash:false},{baseRef:sha},{result:{state:'failure'}},{ciResult:{state:'pending'}},{files:[{...files[0],status:'removed'}]},{files:[{filename:'docs/merge-ready-rollout.md',status:'modified'}]},{files:[{filename:'web-spa/src/pages/PrivacyPage.tsx',status:'modified'}]}])assert.equal(handoffGate({...ok,...changes}),false);
  assert.equal(handoffScope([{filename:'docs/tutorial.md',status:'modified'}]),true);
});
test('event squash sends only an exact-head squash request, rejects missing token, HTTP error and unconfirmed merge',async()=>{
  const token='fake-token',number=10,head=sha;
  let calls=0;
  const request=async(url,options)=>{
    calls++;
    assert.equal(url,'https://api.github.com/repos/magic76/magic76.github.io/pulls/10/merge');
    assert.equal(options.method,'PUT');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),{sha:head,merge_method:'squash'});
    return {ok:true,json:async()=>({merged:true,sha:base})};
  };
  assert.equal(await squashWithToken({token,number,head,request}),base);
  await assert.rejects(squashWithToken({token:'',number,head,request}),/Missing/);
  await assert.rejects(squashWithToken({token,number,head:'bad',request}),/Missing/);
  assert.equal(calls,1);
  await assert.rejects(squashWithToken({token,number,head,request:async()=>({ok:false,status:409})}),/409/);
  await assert.rejects(squashWithToken({token,number,head,request:async()=>({ok:false,status:405})}),/405/);
  await assert.rejects(squashWithToken({token,number,head,request:async()=>({ok:true,json:async()=>({merged:false})})}),/not confirmed/);
});

test('lean home workflow has exact path inventory and only reviewed non-pilot skip is permitted',()=>{
  const rule=RULES['lean-home-browser.yml'];
  assert.ok(plan([{filename:'web-spa/src/pages/HomePage.tsx'}]).includes('lean-home-browser.yml'));
  const normal={...pr,head:{...pr.head,ref:'chatgpt/ui-fix'}};
  const perf={...pr,head:{...pr.head,ref:'chatgpt/perf-01-legacy-home-mount-test'}};
  const skipped=[{name:'browser',conclusion:'skipped'}];
  const passed=[{name:'browser',conclusion:'success',steps:rule.steps.map(name=>({name,conclusion:'success'}))}];
  assert.equal(assessRun(normal,rule,[run],skipped).state,'success');
  assert.equal(assessRun(perf,rule,[run],skipped).state,'failure');
  assert.equal(assessRun(perf,rule,[run],passed).state,'success');
  assert.equal(assessRun(perf,rule,[run],[{name:'browser',conclusion:'success'}]).state,'failure');
  assert.equal(assessRun(pr,rule,[run],skipped).state,'failure');
  const source="on:\n  pull_request:\n    paths:\n"+rule.paths.map(p=>"      - '"+p+"'").join("\n")+"\njobs:\n  browser:\n    if: startsWith(github.head_ref, '"+rule.branchPrefix+"')\n";
  assert.doesNotThrow(()=>verifyTrigger('lean-home-browser.yml',source));
  assert.throws(()=>verifyTrigger('lean-home-browser.yml',source.replace(rule.branchPrefix,'other')), /Unreviewed branch condition/);
});
