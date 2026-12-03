'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const script=path.join(root,'scripts/stage-publisher.sh');
function fixture(t,files,advance=false){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'publisher-stage-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const remote=path.join(dir,'remote.git'), work=path.join(dir,'work');
  function git(...args){
    const r=spawnSync('git',['-C',work,...args],{encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);return r.stdout.trim();
  }
  fs.mkdirSync(work);
  assert.equal(spawnSync('git',['init','--bare',remote]).status,0);
  git('init','-b','master');git('config','user.name','Test');git('config','user.email','test@example.invalid');
  git('commit','--allow-empty','-m','base');git('remote','add','origin',remote);git('push','-u','origin','master');
  const base=git('rev-parse','HEAD');
  for(const file of files){const p=path.join(work,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'test\n');}
  git('add','-A');git('commit','--allow-empty','-m','generated');
  if(advance){const generated=git('rev-parse','HEAD');git('checkout','--detach',base);git('commit','--allow-empty','-m','new master');git('push','origin','HEAD:master');git('checkout','--detach',generated);}
  const run=(publisher,selection,overrides={})=>spawnSync('bash',[script,publisher],{cwd:work,encoding:'utf8',env:{...process.env,KOOLO_PUBLISH_STAGE:selection,GITHUB_REF:'refs/heads/master',GITHUB_RUN_ID:'123',GITHUB_RUN_ATTEMPT:'1',GITHUB_STEP_SUMMARY:'',...overrides}});
  const refs=()=>git('ls-remote','--heads','origin');
  return {run,refs,base,git};
}
test('all four publishers stage only their allowed paths, never master',t=>{
  for(const [publisher,files] of [
    ['spa',['crew-app/assets/a.js','package-lock.json']],
    ['shorts-pages',['features/teacher/shorts/posts.json']],
    ['briefing',['web-spa/public/briefings/a.json','crew-app/briefings/a.json']],
    ['shorts-ai',['content/crew-shorts/approved/posts.json','features/teacher/shorts/posts.json']]
  ]){
    const f=fixture(t,files);
    const r=f.run(publisher,publisher);assert.equal(r.status,0,r.stderr);
    assert.match(f.refs(),new RegExp(f.base+'\\s+refs/heads/master'));
    assert.ok(f.refs().includes('refs/heads/publish-stage/'+publisher+'/123-1'));
  }
});
test('off or unselected returns only explicit legacy signal, bad config fails closed',t=>{
  const f=fixture(t,['crew-app/a']);
  for(const selection of ['','briefing'])assert.equal(f.run('spa',selection).status,3);
  assert.equal(f.run('spa','typo').status,1);
  assert.equal(f.run('unknown','all').status,1);
  assert.doesNotMatch(f.refs(),/publish-stage/);
});
test('scope, stale master, non-master workflow, empty and bad run identity block staging',t=>{
  const bad=fixture(t,['crew-app/a','.github/workflows/x.yml']);
  assert.equal(bad.run('spa','all').status,1);
  assert.doesNotMatch(bad.refs(),/publish-stage/);
  const stale=fixture(t,['crew-app/a'],true);assert.equal(stale.run('spa','all').status,1);
  const valid=fixture(t,['crew-app/a']);
  assert.equal(valid.run('spa','all',{GITHUB_REF:'refs/heads/other'}).status,1);
  assert.equal(valid.run('spa','all',{GITHUB_RUN_ID:'oops'}).status,1);
  assert.doesNotMatch(valid.refs(),/publish-stage/);
  const empty=fixture(t,[]);assert.equal(empty.run('spa','all').status,1);
});
test('remaining content publishers call stage helper before direct push and never fall back on error',()=>{
  const retired=fs.readFileSync(path.join(root,'.github/workflows/crew-spa.yml'),'utf8');
  assert.doesNotMatch(retired,/stage-publisher\.sh|git push origin HEAD:master/);
  for(const [name,publisher] of [['crew-shorts-pages','shorts-pages'],['crew-briefing-daily','briefing'],['crew-shorts-daily-generate','shorts-ai']]){
    const yaml=fs.readFileSync(path.join(root,'.github/workflows',name+'.yml'),'utf8');
    assert.ok(yaml.includes('bash scripts/stage-publisher.sh '+publisher));
    assert.ok(yaml.includes('KOOLO_PUBLISH_STAGE:'));
    assert.match(yaml,/\[\[ "\$stage_status" == 3 \]\] \|\| exit "\$stage_status"/);
    assert.ok(yaml.indexOf('bash scripts/stage-publisher.sh '+publisher)<yaml.indexOf('git push origin HEAD:master'));
  }
});
