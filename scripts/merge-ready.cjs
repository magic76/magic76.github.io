'use strict';

// Trusted-base assessment; observation is read-only except informational statuses.
// The separately opted-in handoff may request a SHA-guarded squash using a dedicated token.
// Never executes PR code.
const OWNER = 'magic76';
const CONTEXT = 'merge-ready';
const CI_CONTEXT = 'merge-ci-ready';
const ownStatus = name => name === CONTEXT || name === CI_CONTEXT;
const RULES = {
  'crew-spa.yml': { ignore: [], jobs: ['build'], steps: [
    'Verify Web contract matches Android source of truth',
    'Validate shared role, Shorts and event contracts',
    'Install isolated quality toolchain', 'Install pinned Gitleaks CLI',
    'Incremental lint, secrets and path-selected regressions', 'Typecheck PR',
    'Validate UI translations (offline)', 'Review newly added UI literals (PR only)',
    'Run npm run build:web', 'Run npm run check:bundle'
  ] },
  'crew-shorts-pages.yml': { paths: ['content/crew-shorts/approved/**','content/schemas/**','scripts/publish-shorts-pages.mjs','scripts/shorts-v2.mjs','scripts/content-hub.mjs','scripts/check-content-hub.mjs','tests/content-hub.test.js','web-spa/src/teacher/shortsFeed.ts','web-spa/src/teacher/ShortsPage.tsx','.github/workflows/crew-shorts-pages.yml'], jobs: ['validate'], skippedJobs: ['publish'] },
  'quality-debt-audit.yml': { paths: ['scripts/quality-debt-*.mjs','scripts/debt-*.mjs','tests/quality-debt-audit.test.mjs','tests/helpers/shorts-archive.cjs','tests/shorts-content-5-39.test.js','tests/shorts-topic-precision.test.js','tests/live-sandbox.test.mjs','tests/crew-safe-update-journey.test.js','docs/quality-debt.md','.github/workflows/quality-debt-audit.yml'], jobs: ['audit'] },
  'koolo-full-regression.yml': { paths: ['docs/test-audit.md','.github/workflows/koolo-full-regression.yml'], jobs: ['full-regression'] },
  'crew-souls-native-tracker.yml': { paths: ['labs/crew-souls-native-tracker/**','.github/workflows/crew-souls-native-tracker.yml'], jobs: ['Test and build isolated Android tracking lab'] },
  'lean-home-browser.yml': { paths: ['web-spa/src/pages/HomePage.tsx','scripts/lean-home-browser.mjs','.github/workflows/lean-home-browser.yml'], jobs: ['browser'], steps: ['Build exact candidate and base','Compare browser and SSG behavior'], branchPrefix: 'chatgpt/perf-01-legacy-home-mount' },
  'merge-ready-tests.yml': { paths: ['.github/workflows/merge-ready-shadow.yml','.github/workflows/merge-ready-tests.yml','scripts/merge-ready.cjs','tests/merge-ready.test.js','scripts/ci-fast-path.cjs','tests/ci-fast-path.test.js','.github/workflows/crew-spa.yml'], jobs: ['policy-tests'] }
};

function match(path, pattern) {
  // Only the glob syntax used by the reviewed workflow triggers is supported.
  let re = '^';
  for (let i=0; i<pattern.length; i++) {
    const c = pattern[i];
    if (pattern.slice(i,i+3)==='**/') { re += '(?:.*/)?'; i+=2; }
    else if (pattern.slice(i,i+2)==='**') { re += '.*'; i++; }
    else if (c==='*') re += '[^/]*';
    else re += /[a-zA-Z0-9_/-]/.test(c) ? c : '\\'+c;
  }
  return new RegExp(re+'$').test(path);
}
function plan(files) {
  const paths = files.flatMap(f => [f.filename, f.previous_filename].filter(Boolean));
  return Object.entries(RULES).filter(([,r]) => r.ignore
    ? paths.some(p=>!r.ignore.some(g=>match(p,g)))
    : paths.some(p=>r.paths.some(g=>match(p,g)))).map(([name])=>name);
}
function pilotScope(files) {
  // Only low-risk docs and isolated, ordinary UI files; sensitive and unknown paths
  // retain the current manual/manager release process during shadow rollout.
  return files.length>0 && files.every(f => f.status!=='renamed' &&
    !/(?:auth|payment|purchase|membership|quota|secret|token|admin|ecpay|fortune|contract|guest|billing|subscription|migration|live|voice|byok)/i.test(f.filename) &&
    (/^docs\/[a-zA-Z0-9_./-]+\.md$/.test(f.filename) ||
     /^web-spa\/src\/(?:pages|components|teacher)\/[a-zA-Z0-9_./-]+\.(?:tsx|ts|css)$/.test(f.filename) ||
     /^tests\/[a-zA-Z0-9_.-]+\.test\.(?:js|mjs)$/.test(f.filename)));
}
function authorization(comments, sha) {
  const commands = comments.filter(c=>c.user?.login===OWNER && c.user?.type==='User' &&
    c.author_association==='OWNER' && /^\/merge-(?:ready|hold) [a-f0-9]{40}$/.test((c.body||'').trim()))
    .sort((a,b)=>Date.parse(a.updated_at||a.created_at)-Date.parse(b.updated_at||b.created_at)||a.id-b.id);
  const latest=commands.at(-1);
  return latest?.body.trim()==='/merge-ready '+sha;
}
const verdict=(state,reason)=>({state,reason});
function policy({pr,files,comments,reviews,threads,moreThreads,headRepositoryId}) {
  if(pr.state!=='open' || pr.draft || pr.base.ref!=='master' ||
    pr.head.repo?.id!==headRepositoryId || pr.base.repo?.id!==headRepositoryId)
    return verdict('failure','Not an open same-repository master PR');
  const labels=pr.labels.map(l=>l.name);
  if(!labels.includes('auto-merge') || labels.some(l=>['hold','needs-review','needs-fix'].includes(l)))
    return verdict('failure','Merge policy absent or blocked');
  if(!authorization(comments,pr.head.sha)) return verdict('failure','No current owner exact-head command');
  if(files.length!==pr.changed_files || files.length>=3000 || !pilotScope(files))
    return verdict('failure','Outside shadow pilot or incomplete changed files');
  if(pr.requested_reviewers?.length || pr.requested_teams?.length || moreThreads ||
    threads.some(t=>!t.isResolved)) return verdict('failure','Outstanding or incomplete review evidence');
  const decisions=new Map();
  for(const r of reviews) if(['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(r.state))
    decisions.set(r.user?.login,r.state);
  if([...decisions.values()].includes('CHANGES_REQUESTED')) return verdict('failure','Changes requested');
  if(pr.mergeable===false || pr.mergeable_state==='dirty') return verdict('failure','Merge conflict');
  if(pr.mergeable!==true || ['unknown','draft','blocked'].includes(pr.mergeable_state))
    return verdict('pending','Mergeability or protections unresolved');
  return verdict('success','Policy checks passed');
}
function assessRun(pr, rule, runs, jobs, files=[]) {
  const current=runs.filter(r=>r.event==='pull_request' && r.head_sha===pr.head.sha &&
    r.head_repository?.id===pr.head.repo.id && r.pull_requests?.some(p=>p.number===pr.number &&
      p.head?.sha===pr.head.sha && p.base?.ref===pr.base.ref && p.base?.sha===pr.base.sha))
    .sort((a,b)=>b.run_number-a.run_number || b.run_attempt-a.run_attempt || b.id-a.id)[0];
  if(!current || current.status!=='completed') return verdict('pending','Missing or pending exact-head/base PR run');
  if(current.conclusion!=='success') return verdict('failure','PR workflow '+current.conclusion);
  if(rule.branchPrefix){
    if(typeof pr.head.ref!=='string')return verdict('failure','Missing PR branch identity');
    if(!pr.head.ref.startsWith(rule.branchPrefix)){
      if(Array.isArray(jobs)&&jobs.length===1&&jobs[0].name===rule.jobs[0]&&jobs[0].conclusion==='skipped')
        return verdict('success','Reviewed branch-conditional job skipped');
      // A successful run is also acceptable, but unexpected jobs or missing steps are not.
    }
  }
  if(!Array.isArray(jobs) || !jobs.length || jobs.some(j=>j.conclusion!=='success' && !(j.conclusion==='skipped' && (rule.skippedJobs||[]).includes(j.name))))
    return verdict('failure','Missing or non-successful workflow jobs');
  for(const name of rule.jobs||[]) if(!jobs.some(j=>j.name===name))
    return verdict('failure','Missing required job '+name);
  let required=rule.steps||[];
  if(rule===RULES['crew-spa.yml']){
    const step=name=>jobs.find(j=>j.name==='build')?.steps?.find(s=>s.name===name)?.conclusion;
    if(step('Classify exact PR diff (trusted base)')!=='success')
      return verdict('failure','Missing successful trusted-base classification');
    const docs=step('Validate documentation fast path')==='success';
    const phrases=step('Validate phrase-catalog fast path')==='success';
    if(docs&&phrases)return verdict('failure','Conflicting fast-path evidence');
    if(docs||phrases){
      const expected=docs
        ? files.length>0&&files.every(f=>['added','modified'].includes(f.status)&&/^docs\/[a-zA-Z0-9_./-]+\.md$/.test(f.filename))
        : files.length===1&&files[0].status==='modified'&&files[0].filename==='web-spa/src/teacher/dailyPhrases.ts';
      if(!expected||step('Run npm run build:web')!=='skipped'||step('Run npm run check:bundle')!=='skipped')
        return verdict('failure','Unexpected fast-path scope or build evidence');
      required=docs?['Install pinned Gitleaks CLI','Validate documentation fast path']
        :required.filter(n=>!['Run npm run build:web','Run npm run check:bundle'].includes(n)).concat('Validate phrase-catalog fast path');
    }
  }
  for(const name of required) if(!jobs.some(j=>j.steps?.some(s=>s.name===name && s.conclusion==='success')))
    return verdict('failure','Missing successful step '+name);
  return verdict('success','Exact-head/base workflow passed');
}
function latestRun(pr,runs) {
  return runs.filter(r=>r.event==='pull_request' && r.head_sha===pr.head.sha &&
    r.head_repository?.id===pr.head.repo.id && r.pull_requests?.some(p=>p.number===pr.number &&
      p.head?.sha===pr.head.sha && p.base?.ref===pr.base.ref && p.base?.sha===pr.base.sha))
    .sort((a,b)=>b.run_number-a.run_number || b.run_attempt-a.run_attempt || b.id-a.id)[0];
}

// Fail closed if a PR trigger is added or its path rules change. We intentionally
// accept only the simple block-style YAML used by the reviewed workflows.
// No general YAML execution or parsing of untrusted PR workflow source.
function prTrigger(source) {
  const lines=source.split(/\r?\n/);
  const start=lines.findIndex(l=>/^on:\s*(?:#.*)?$/.test(l));
  if(start<0) {
    if(/\bpull_request\b/.test(source)) throw Error('Unsupported workflow event syntax');
    return null;
  }
  const eventLines=[];
  for(let i=start+1;i<lines.length;i++){
    const l=lines[i];
    if(l.trim()&&!l.trim().startsWith('#')&&!/^\s/.test(l))break;
    eventLines.push(l);
  }
  const idx=eventLines.findIndex(l=>/^  pull_request:\s*(?:#.*)?$/.test(l));
  if(idx<0) {
    if(eventLines.some(l=>/\bpull_request\b/.test(l)&&!l.trim().startsWith('#')))throw Error('Unsupported PR trigger');
    return null;
  }
  const result={paths:[],ignore:[]};let key=null;
  for(const l of eventLines.slice(idx+1)){
    if(/^  \S/.test(l))break;
    if(!l.trim()||l.trim().startsWith('#'))continue;
    if(/^    types: \[[a-z_, ]+\]\s*$/.test(l)){key=null;continue;}
    const prop=l.match(/^    (paths|paths-ignore):\s*$/);
    if(prop){key=prop[1]==='paths'?'paths':'ignore';continue;}
    const item=l.match(/^      - ['"]([^'"]+)['"]\s*$/);
    if(item&&key){result[key].push(item[1]);continue;}
    throw Error('Unsupported PR trigger option: '+l.trim());
  }
  return result;
}
function sameList(a,b) {return JSON.stringify([...a].sort())===JSON.stringify([...b].sort());}
function verifyTrigger(name,source) {
  const parsed=prTrigger(source), rule=RULES[name];
  if(rule?.branchPrefix&&!source.includes("    if: startsWith(github.head_ref, '"+rule.branchPrefix+"')\n"))
    throw Error('Unreviewed branch condition: '+name);
  if(!parsed&&!rule)return;
  if(!parsed||!rule||!sameList(parsed.paths,rule.paths||[])||!sameList(parsed.ignore,rule.ignore||[]))
    throw Error('Unreviewed PR workflow trigger: '+name);
}
// CI evidence is independent of release authorization: manual/high-risk PRs
// must not be blocked solely because they have no auto-merge label or command.
function ciCandidate(pr, files, repositoryId, sameHeadPrs) {
  if(pr.state!=='open'||pr.base.ref!=='master'||pr.head.repo?.id!==repositoryId||pr.base.repo?.id!==repositoryId)
    return verdict('failure','Not an open same-repository master PR');
  if(files.length!==pr.changed_files||!files.length||files.length>=3000)
    return verdict('failure','Incomplete changed files');
  if(sameHeadPrs.length!==1||sameHeadPrs[0].number!==pr.number)
    return verdict('failure','Commit status cannot distinguish multiple PRs sharing a head');
  return verdict('success','CI candidate identified');
}
function additionalChecks(otherRuns,statuses,checks) {
  const latestStatus=new Map();
  for(const s of statuses)if(!ownStatus(s.context)&&!latestStatus.has(s.context))latestStatus.set(s.context,s.state);
  const unexpectedRun=otherRuns.find(r=>!Object.keys(RULES).some(n=>r.path?.split('@')[0]==='.github/workflows/'+n));
  const unknownCheck=checks.find(c=>c.app?.slug!=='github-actions'||(c.status!=='completed'||!['success','skipped','neutral'].includes(c.conclusion)));
  if(unexpectedRun||unknownCheck||[...latestStatus.values()].some(s=>s!=='success'))
    return verdict('failure','Additional/unknown check or status needs manual classification');
  return verdict('success','Applicable CI and additional checks passed');
}
// Only an explicit pilot PR or a separately approved rollout can request a merge.
function handoffSelected(selection, number) {
  return selection==='on'||selection==='pilot:'+number;
}
function handoffScope(files) {
  return pilotScope(files)&&files.every(f=>['added','modified'].includes(f.status)&&!f.previous_filename&&
    !/(?:release|rollout|security|policy|audit|privacy|credential|api[-_]?key|config|runtime|store|session|deploy|merge-ready|publisher)/i.test(f.filename));
}
function handoffBlocker({selection,pr,files,result,ciResult,baseRef,allowSquash}) {
  if(!handoffSelected(selection,pr.number))return 'Pilot selection does not match';
  if(pr.base.sha!==baseRef)return 'Base changed';
  if(result.state!=='success')return 'Policy: '+result.reason;
  if(ciResult.state!=='success')return 'CI: '+ciResult.reason;
  if(!handoffScope(files))return 'Outside handoff scope';
  // Read-only Actions metadata may omit merge settings. Explicitly disabled or
  // malformed settings block; omitted settings defer to GitHub's merge endpoint,
  // which enforces the enabled merge methods. Never try a different method.
  if(allowSquash!==undefined&&allowSquash!==true)return 'Squash merge disabled or invalid setting';
  return null;
}
function handoffGate(input) {return handoffBlocker(input)===null;}
async function squashWithToken({token,number,head,request=fetch}) {
  if(!token||!Number.isSafeInteger(number)||number<1||!/^[a-f0-9]{40}$/.test(head))
    throw Error('Missing merge credential or invalid candidate');
  const response=await request('https://api.github.com/repos/magic76/magic76.github.io/pulls/'+number+'/merge',{
    method:'PUT',redirect:'error',headers:{
      Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
      'Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'
    },body:JSON.stringify({sha:head,merge_method:'squash'})
  });
  if(!response.ok)throw Error('GitHub merge rejected (HTTP '+response.status+')');
  const data=await response.json();
  if(data.merged!==true||!/^[a-f0-9]{40}$/.test(data.sha||''))throw Error('Merge not confirmed');
  return data.sha;
}
async function execute({github,context,core,handoff=null}) {
  const {owner,repo}=context.repo, api=github.rest, e=context.payload;
  if(owner!==OWNER||repo!=='magic76.github.io')throw Error('Unexpected repository');
  const repository=(await api.repos.get({owner,repo})).data;
  const list=(method,args)=>github.paginate(method,{owner,repo,per_page:100,...args});
  let numbers=[];
  if(e.pull_request?.number) numbers=[e.pull_request.number];
  else if(e.issue?.pull_request && e.comment?.user?.login===OWNER &&
    /^\/merge-(?:ready|hold)\b/.test(e.comment.body||'')) numbers=[e.issue.number];
  else if(e.workflow_run) {
    const run=e.workflow_run;
    if(run.event!=='pull_request'||run.head_repository?.id!==repository.id)return;
    const open=await list(api.pulls.list,{state:'open',base:'master',head:OWNER+':'+run.head_branch});
    numbers=open.filter(p=>p.head.sha===run.head_sha).map(p=>p.number);
  } else if(context.eventName==='workflow_dispatch') {
    const number=Number(e.inputs?.pr_number);
    if(!Number.isSafeInteger(number)||number<1)throw Error('Specify a PR number');
    numbers=[number];
  }
  if(handoff)numbers=numbers.filter(n=>handoffSelected(handoff.selection,n));
  if(!numbers.length)return;
  const baseRef=(await api.repos.getBranch({owner,repo,branch:'master'})).data.commit.sha;
  // The workflow and this script must come from the trusted master commit, not
  // any PR head. If master has advanced since event creation, re-run instead.
  if(context.sha!==baseRef){core.notice('Trusted master advanced; dispatch a fresh assessment');return;}
  const sourceDir=(await api.repos.getContent({owner,repo,path:'.github/workflows',ref:baseRef})).data;
  if(!Array.isArray(sourceDir))throw Error('Workflow inventory unavailable');
  let triggerError=null;
  try{
    for(const item of sourceDir.filter(f=>/\.ya?ml$/.test(f.name))){
      const content=(await api.repos.getContent({owner,repo,path:item.path,ref:baseRef})).data;
      verifyTrigger(item.name,Buffer.from(content.content,'base64').toString('utf8'));
    }
    for(const name of Object.keys(RULES))if(!sourceDir.some(f=>f.name===name))throw Error('Missing workflow '+name);
  }catch(err){triggerError=String(err.message||err);}
  for(const pull_number of [...new Set(numbers)]) {
    const getPr=async()=>(await api.pulls.get({owner,repo,pull_number})).data;
    const pr=await getPr();
    if(pr.state!=='open'||pr.base.ref!=='master'||pr.head.repo?.id!==repository.id)continue;
    const head=pr.head.sha;
    const status=(name,state,description)=>api.repos.createCommitStatus({owner,repo,sha:head,state,
      context:name,description:description.slice(0,140),
      target_url:'https://github.com/'+owner+'/'+repo+'/actions/runs/'+context.runId});
    if(!handoff){
      await status(CONTEXT,'pending','Shadow assessment running (not auto-merge)');
      await status(CI_CONTEXT,'pending','CI evidence assessment running (informational)');
    }
    let result,ciResult,files;
    const readPolicy=async()=>{
      const [currentFiles,comments,reviews,threads,openPrs]=await Promise.all([
        list(api.pulls.listFiles,{pull_number}),list(api.issues.listComments,{issue_number:pull_number}),
        list(api.pulls.listReviews,{pull_number}),
        github.graphql('query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$number){reviewThreads(first:100){nodes{isResolved}pageInfo{hasNextPage}}}}}',{owner,repo,number:pull_number}),
        list(api.pulls.list,{state:'open'})
      ]);
      const t=threads.repository.pullRequest.reviewThreads;
      return {files:currentFiles,comments,reviews,threads:t.nodes,moreThreads:t.pageInfo.hasNextPage,openPrs};
    };
    try{
      if(triggerError)throw Error(triggerError);
      const evidence=await readPolicy();
      files=evidence.files;
      result=policy({pr,...evidence,headRepositoryId:repository.id});
      ciResult=ciCandidate(pr,files,repository.id,evidence.openPrs.filter(p=>p.head.sha===head));
      if(ciResult.state==='success'){
        for(const name of plan(files)){
          const runs=await list(api.actions.listWorkflowRuns,{workflow_id:name,event:'pull_request',head_sha:head});
          const current=latestRun(pr,runs);
          const jobs=current?.conclusion==='success' ? await list(api.actions.listJobsForWorkflowRunAttempt,{run_id:current.id,attempt_number:current.run_attempt}):[];
          ciResult=assessRun(pr,RULES[name],runs,jobs,files);
          if(ciResult.state!=='success'){ciResult.reason=name+': '+ciResult.reason;break;}
        }
        if(ciResult.state==='success'){
          // Any failed extra PR workflow or external status remains unresolved,
          // except our own status; do not infer an external preview is optional.
          const [otherRuns,statuses,checks]=await Promise.all([
            list(api.actions.listWorkflowRunsForRepo,{event:'pull_request',head_sha:head}),
            list(api.repos.listCommitStatusesForRef,{ref:head}),
            list(api.checks.listForRef,{ref:head,filter:'latest'})
          ]);
          ciResult=additionalChecks(otherRuns,statuses,checks);
        }
      }
      const [fresh,freshOpen]=await Promise.all([getPr(),list(api.pulls.list,{state:'open'})]);
      if(fresh.head.sha!==head||fresh.base.sha!==pr.base.sha||fresh.state!==pr.state||
        ciCandidate(fresh,files,repository.id,freshOpen.filter(p=>p.head.sha===head)).state!=='success')
        ciResult=verdict('pending','PR or shared head changed during assessment; re-run');
      if(result.state==='success'&&ciResult.state!=='success')result={...ciResult};
      if(fresh.head.sha!==head||fresh.base.sha!==pr.base.sha||fresh.state!==pr.state||fresh.draft!==pr.draft||
        JSON.stringify(fresh.labels.map(l=>l.name).sort())!==JSON.stringify(pr.labels.map(l=>l.name).sort()))
        result=verdict('pending','PR changed during assessment; re-run');
      if(result.state==='success')result.reason='Shadow policy and applicable CI passed; no merge action';
    }catch(err){
      core.warning(String(err.message||err));
      result=verdict('failure','Assessment incomplete; manual verification required');
      ciResult=verdict('failure','CI assessment incomplete; manual verification required');
    }
    if(!handoff){
      await status(CI_CONTEXT,ciResult.state,ciResult.reason);
      await status(CONTEXT,result.state,result.reason);
      core.notice('#'+pull_number+' '+head+' '+result.state+': '+result.reason);
      continue;
    }
    const blocker=handoffBlocker({selection:handoff.selection,pr,files,result,ciResult,baseRef,allowSquash:repository.allow_squash_merge});
    if(blocker){core.notice('#'+pull_number+' retained: '+blocker);continue;}
    if(repository.allow_squash_merge===undefined)core.notice('Squash setting omitted by read-only API; GitHub will enforce the explicit squash request');
    // Read authorization, reviews, current workflow attempts, and master again.
    // A status published by another run is never sufficient evidence to merge.
    const latest=await getPr(), evidence=await readPolicy();
    const freshPolicy=policy({pr:latest,...evidence,headRepositoryId:repository.id});
    if(latest.head.sha!==head||latest.base.sha!==baseRef||
      !handoffScope(evidence.files)||freshPolicy.state!=='success'||
      ciCandidate(latest,evidence.files,repository.id,evidence.openPrs.filter(p=>p.head.sha===head)).state!=='success'){
      core.notice('#'+pull_number+' retained: authorization, review, head or base changed');continue;
    }
    let currentCI=verdict('success','All current attempts passed');
    for(const name of plan(evidence.files)){
      const runs=await list(api.actions.listWorkflowRuns,{workflow_id:name,event:'pull_request',head_sha:head});
      const current=latestRun(latest,runs);
      const jobs=current?.conclusion==='success'?await list(api.actions.listJobsForWorkflowRunAttempt,{run_id:current.id,attempt_number:current.run_attempt}):[];
      currentCI=assessRun(latest,RULES[name],runs,jobs,evidence.files);
      if(currentCI.state!=='success')break;
    }
    const [otherRuns,statuses,checks,finalPr,finalBase,finalComments]=await Promise.all([
      list(api.actions.listWorkflowRunsForRepo,{event:'pull_request',head_sha:head}),
      list(api.repos.listCommitStatusesForRef,{ref:head}),
      list(api.checks.listForRef,{ref:head,filter:'latest'}),
      getPr(),api.repos.getBranch({owner,repo,branch:'master'}),
      list(api.issues.listComments,{issue_number:pull_number})
    ]);
    const finalPolicy=policy({pr:finalPr,...evidence,comments:finalComments,headRepositoryId:repository.id});
    if(finalPr.head.sha!==head||finalPr.base.sha!==baseRef||finalBase.data.commit.sha!==baseRef||
      finalPolicy.state!=='success'||currentCI.state!=='success'||additionalChecks(otherRuns,statuses,checks).state!=='success'){
      core.notice('#'+pull_number+' retained: final evidence changed');continue;
    }
    const merged=await squashWithToken({token:handoff.token,number:pull_number,head});
    const confirmed=await getPr();
    if(!confirmed.merged||confirmed.merge_commit_sha!==merged)throw Error('Merged result could not be independently confirmed');
    core.notice('#'+pull_number+' squash merged at '+merged+'; deployment verification remains separate');
  }
}
module.exports={RULES,match,plan,pilotScope,authorization,policy,assessRun,prTrigger,verifyTrigger,ciCandidate,additionalChecks,handoffSelected,handoffScope,handoffGate,squashWithToken,execute};
