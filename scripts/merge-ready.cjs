'use strict';

// Build is the single CI decision; no custom commit statuses or owner SHA commands.
// Same-repository PRs merge by default. Explicit review/hold wins.
function eligible(pr, repoId, selection) {
  const labels=pr.labels.map(l=>l.name.toLowerCase());
  return (selection==='on'||selection==='pilot:'+pr.number) &&
    pr.state==='open' && !pr.draft && pr.base.ref==='master' &&
    pr.head.repo?.id===repoId && pr.base.repo?.id===repoId &&
    !labels.some(l=>['hold','needs-review'].includes(l)) &&
    !/do not merge/i.test(pr.title||'') &&
    !pr.requested_reviewers?.length && !pr.requested_teams?.length &&
    pr.mergeable!==false && pr.mergeable_state!=='dirty';
}
function latestBuild(pr,runs) {
  return runs.filter(r=>r.event==='pull_request' && r.head_sha===pr.head.sha &&
    r.head_repository?.id===pr.head.repo.id && r.pull_requests?.some(p=>p.number===pr.number &&
    p.head?.sha===pr.head.sha && p.base?.ref==='master'))
    .sort((a,b)=>b.run_number-a.run_number||b.run_attempt-a.run_attempt||b.id-a.id)[0];
}
function hasChangeRequest(reviews) {
  const latest=new Map();
  for(const r of reviews)if(['APPROVED','CHANGES_REQUESTED','DISMISSED'].includes(r.state))
    latest.set(r.user?.login,r.state);
  return [...latest.values()].includes('CHANGES_REQUESTED');
}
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
async function execute({github,context,core,selection,token}) {
  const {owner,repo}=context.repo,api=github.rest,e=context.payload;
  if(owner!=='magic76'||repo!=='magic76.github.io')throw Error('Unexpected repository');
  if(!token)throw Error('Dedicated environment merge token missing');
  const repository=(await api.repos.get({owner,repo})).data;
  const list=(method,args)=>github.paginate(method,{owner,repo,per_page:100,...args});
  let numbers=[];
  if(e.workflow_run){
    const run=e.workflow_run;
    if(run.event!=='pull_request'||run.conclusion!=='success'||run.head_repository?.id!==repository.id)return;
    const open=await list(api.pulls.list,{state:'open',base:'master',head:owner+':'+run.head_branch});
    numbers=open.filter(p=>p.head.sha===run.head_sha).map(p=>p.number);
  }else if(e.pull_request?.number)numbers=[e.pull_request.number];
  else if(context.eventName==='workflow_dispatch')numbers=[Number(e.inputs?.pr_number)];
  for(const pull_number of new Set(numbers)){
    if(!Number.isSafeInteger(pull_number)||pull_number<1)continue;
    const getPr=async()=>(await api.pulls.get({owner,repo,pull_number})).data;
    const pr=await getPr();
    if(!eligible(pr,repository.id,selection))continue;
    const [runs,reviews]=await Promise.all([
      list(api.actions.listWorkflowRuns,{workflow_id:'crew-spa.yml',event:'pull_request',head_sha:pr.head.sha}),
      list(api.pulls.listReviews,{pull_number})
    ]);
    const build=latestBuild(pr,runs);
    if(build?.status!=='completed'||build.conclusion!=='success'||hasChangeRequest(reviews)){
      core.notice('#'+pull_number+' retained: build not green or changes requested');continue;
    }
    const fresh=await getPr();
    if(fresh.head.sha!==pr.head.sha||!eligible(fresh,repository.id,selection))continue;
    const merged=await squashWithToken({token,number:pull_number,head:pr.head.sha});
    const confirmed=await getPr();
    if(!confirmed.merged||confirmed.merge_commit_sha!==merged)throw Error('Merge not confirmed');
    core.notice('#'+pull_number+' squash merged at '+merged);
  }
}
module.exports={eligible,latestBuild,hasChangeRequest,squashWithToken,execute};
