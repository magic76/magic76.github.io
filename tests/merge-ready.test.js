'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {eligible,latestBuild,hasChangeRequest,squashWithToken}=require('../scripts/merge-ready.cjs');
const sha='a'.repeat(40),base='b'.repeat(40);
const pr={number:10,state:'open',draft:false,head:{sha,repo:{id:42}},base:{sha:base,ref:'master',repo:{id:42}},labels:[{name:'auto-merge'}],mergeable:true,requested_reviewers:[],requested_teams:[]};
const run={id:123,event:'pull_request',head_sha:sha,head_repository:{id:42},pull_requests:[{number:10,head:{sha},base:{ref:'master',sha:base}}],status:'completed',conclusion:'success',run_number:1,run_attempt:1};
test('ordinary PRs merge by default without an opt-in label, owner command, or base sync',()=>{
  assert.equal(eligible(pr,42,'on'),true);
  assert.equal(eligible({...pr,labels:[]},42,'on'),true);
  assert.equal(eligible({...pr,labels:[{name:'needs-fix'}]},42,'on'),true);
  assert.equal(eligible(pr,42,'pilot:10'),true);
  assert.equal(eligible({...pr,base:{...pr.base,sha:'c'.repeat(40)}},42,'on'),true);
  assert.equal(eligible({...pr,labels:[...pr.labels,{name:'needs-fix'}]},42,'on'),true);
  for(const selection of ['off','pilot:11','',undefined])assert.equal(eligible(pr,42,selection),false);
  for(const changes of [{labels:[{name:'hold'}]},{labels:[{name:'Hold'}]},{labels:[{name:'needs-review'}]},{labels:[{name:'NEEDS-REVIEW'}]},{labels:[...pr.labels,{name:'hold'}]},{labels:[...pr.labels,{name:'needs-review'}]},{title:'WIP: Do Not Merge'},{title:'[DO NOT MERGE] experiment'},{draft:true},{state:'closed'},{mergeable:false},{mergeable_state:'dirty'},{requested_reviewers:[{}]},{requested_teams:[{}]},{head:{sha,repo:{id:43}}},{base:{...pr.base,ref:'other'}}])assert.equal(eligible({...pr,...changes},42,'on'),false);
});
test('only latest exact-head associated SPA build counts; no forced latest-base requirement',()=>{
  assert.equal(latestBuild(pr,[run]),run);
  assert.equal(latestBuild({...pr,base:{...pr.base,sha:'c'.repeat(40)}},[run]),run);
  assert.equal(latestBuild(pr,[{...run,head_sha:base}]),undefined);
  assert.equal(latestBuild(pr,[{...run,pull_requests:[]}]),undefined);
  assert.equal(latestBuild(pr,[{...run,head_repository:{id:43}}]),undefined);
  assert.equal(latestBuild(pr,[run,{...run,run_attempt:2,conclusion:'failure'}]).conclusion,'failure');
  assert.equal(latestBuild(pr,[run,{...run,run_number:2,status:'in_progress',conclusion:null}]).status,'in_progress');
});
test('explicit requested changes remain a hold until superseded',()=>{
  const review={user:{login:'reviewer'},state:'CHANGES_REQUESTED'};
  assert.equal(hasChangeRequest([review]),true);
  assert.equal(hasChangeRequest([review,{...review,state:'COMMENTED'}]),true);
  assert.equal(hasChangeRequest([review,{...review,state:'APPROVED'}]),false);
});
test('exact-head squash only, no credential or failed merge fallback',async()=>{
  const input={token:'fake-token',number:10,head:sha};
  const request=async(url,options)=>{
    assert.equal(url,'https://api.github.com/repos/magic76/magic76.github.io/pulls/10/merge');
    assert.equal(options.method,'PUT');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body),{sha,merge_method:'squash'});
    return {ok:true,json:async()=>({merged:true,sha:base})};
  };
  assert.equal(await squashWithToken({...input,request}),base);
  await assert.rejects(squashWithToken({...input,token:'',request}),/Missing/);
  for(const status of [405,409,403])await assert.rejects(squashWithToken({...input,request:async()=>({ok:false,status})}),new RegExp(String(status)));
  await assert.rejects(squashWithToken({...input,request:async()=>({ok:true,json:async()=>({merged:false})})}),/not confirmed/);
});
