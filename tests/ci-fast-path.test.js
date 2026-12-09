'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {modeFor,parsePhrases,parseRaw,PHRASES}=require('../scripts/ci-fast-path.cjs');
const phrase=fs.readFileSync(PHRASES,'utf8');
const modified=path=>({path,status:'M',oldMode:'100644',mode:'100644'});
const choose=(paths,head=phrase,base=phrase)=>modeFor(paths,which=>which==='base'?base:head);
test('documentation only: regular Markdown, no policy or generated files',()=>{
  assert.equal(choose([modified('docs/tutorial.md')]),'docs');
  for(const path of ['AGENTS.md','docs/quality-gates.md','docs/merge-ready-rollout.md','docs/test-audit.md','docs/quality-debt.md','docs/x.html','crew-app/index.html','README.md','web-spa/src/App.tsx','workers/guest-trial/worker.mjs']){
    assert.equal(choose([modified(path)]),'full',path);
  }
  assert.equal(choose([modified('docs/tutorial.md'),modified(PHRASES)]),'full');
  for(const changes of [{status:'D',mode:'000000'},{mode:'120000'},{mode:'100755'},{status:'T'}]){
    assert.equal(choose([{...modified('docs/tutorial.md'),...changes}]),'full');
  }
  assert.equal(choose([]),'full');
});
test('only validated English literal strings with unchanged row count and skeleton qualify',()=>{
  assert.ok(parsePhrases(phrase));
  const next=phrase.replace('我覺得可以。','我覺得沒問題。');
  assert.notEqual(next,phrase);
  assert.equal(choose([modified(PHRASES)],next),'phrases');
  for(const candidate of [
    phrase.replace('const englishBatch=10','const englishBatch=11'),
    phrase.replace('translation:"我覺得可以。"','translation:fetch("x")'),
    phrase.replace('translation:"我覺得可以。"','translation:""'),
    phrase.replace('Give me a second.','Sounds good to me.'),
    phrase.replace('Give me a second.','  SOUNDS GOOD TO ME.  '),
    phrase.replace(/  \{text:"Give me a second\.",translation:"[^"]*"\},\n/,''),
    phrase.replace('const CATALOG','const /* altered */ CATALOG'),
    phrase.replace('我覺得可以。','\\n'),
    phrase+'\n// logic outside the catalog'
  ]) assert.equal(choose([modified(PHRASES)],candidate),'full');
  assert.equal(choose([modified(PHRASES),modified('tests/learning-material-language.test.js')],next),'full');
});
test('raw NUL diff preserves path, status, and mode; malformed records fail',()=>{
  assert.deepEqual(parseRaw(':100644 100644 abcdef0 1234567 M\0docs/a.md\0'),[modified('docs/a.md')]);
  assert.throws(()=>parseRaw(':100644 100644 abcdef0 1234567 M\0docs/a.md'),/Incomplete/);
});
test('workflow keeps stable PR build job; only fast paths skip build',()=>{
  const y=fs.readFileSync('.github/workflows/crew-spa.yml','utf8');
  assert.match(y,/pull_request:\n    types: \[opened, synchronize, reopened, ready_for_review\]\n\n/);
  assert.match(y,/git show "\$BASE_SHA:scripts\/ci-fast-path\.cjs"/);
  assert.match(y,/mode=full/);
  assert.match(y,/Validate documentation fast path[\s\S]*?git diff --check "\$base" HEAD[\s\S]*?gitleaks git/);
  assert.match(y,/Validate phrase-catalog fast path[\s\S]*?node --test tests\/learning-material-language\.test\.js/);
  for(const command of ['build:web','check:bundle']){
    assert.ok(y.includes("run: npm run "+command+"\n        if: steps.route.outputs.mode != 'docs' && steps.route.outputs.mode != 'phrases'"));
  }
  assert.doesNotMatch(y,/^\s{2}push:|Commit Crew Pages build|git push origin HEAD:master/m);
  assert.match(y,/permissions:\n  contents: read/);
});

test('ordinary PR CI has no historical branch-name gates or remote Android dependency',()=>{
  const y=fs.readFileSync('.github/workflows/crew-spa.yml','utf8');
  assert.doesNotMatch(y,/github\.event\.pull_request\.head\.ref|--upstream|CREW_CONTRACT_READ_TOKEN/);
  assert.match(y,/node scripts\/verify-teacher-contract\.cjs\n\s+node scripts\/verify-teacher-interfaces\.cjs/);
  assert.match(y,/node scripts\/quality\.mjs ci "\$BASE_SHA"/);
  assert.match(y,/Validate Cloudflare deployment when relevant[\s\S]*?steps\.route\.outputs\.cloudflare == 'true'[\s\S]*?npm run build:cloudflare[\s\S]*?npm run test:cloudflare/);
  assert.match(y,/git diff --name-only --no-renames "\$base" HEAD/);
});

test('daily Cloudflare bundle check targets the freshly built dist output',()=>{
  const y=fs.readFileSync('.github/workflows/koolo-full-regression.yml','utf8');
  assert.match(y,/      - name: Cloudflare build and contract checks\n        run: \|\n          npm run build:cloudflare\n          npm run test:cloudflare\n          npm run check:bundle -- dist(?:\n|$)/);
});
