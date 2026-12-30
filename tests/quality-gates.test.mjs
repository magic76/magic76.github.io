import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {category} from '../scripts/lean-baseline.mjs';
import {groups,plan,isLintSource,additions} from '../scripts/quality-plan.mjs';
const available=new Set(fs.readdirSync(new URL('.',import.meta.url)));
test('workflow permissions and notification guards match the release policy',()=>{
  const shorts=fs.readFileSync(new URL('../.github/workflows/crew-shorts-pages.yml',import.meta.url),'utf8');
  const [validate,publish]=shorts.split('\n  publish:');
  assert.match(validate,/^permissions:\n  contents: read$/m);
  assert.doesNotMatch(validate,/contents: write/);
  assert.match(publish,/^    permissions:\n      contents: write$/m);
  assert.equal(fs.existsSync(new URL('../.github/workflows/lean-home-browser.yml',import.meta.url)),false);
  const shadow=fs.readFileSync(new URL('../.github/workflows/merge-ready-shadow.yml',import.meta.url),'utf8');
  assert.ok(shadow.includes("['hold','needs-review'].includes(l.name.toLowerCase())"));
  assert.ok(shadow.includes("/do not merge/i.test(pr.title || '')"));
});
test('all mapped regression files exist',()=>{for(const group of Object.values(groups))for(const file of group)assert.ok(available.has(file),file);});
test('shared voice changes select live, friend, teacher and translation tests independent of branch',()=>{
  const p=plan(['web-spa/src/live/useLiveSession.ts'],available);
  assert.deepEqual(p.groups,['friends','live','teacher','translation']);
  for(const group of ['friends','live','teacher','translation']){
    for(const file of groups[group]) assert.ok(p.tests.includes('tests/'+file),file);
  }
  assert.ok(p.tests.includes('tests/crew-live.lifecycle.test.js'));
  assert.ok(p.tests.includes('tests/live-connection-quality.test.mjs'));
  assert.ok(p.tests.includes('tests/live-translation.test.mjs'));
  assert.deepEqual(p.missing,[]);
});
test('translation coverage follows its implementation and route entry points without expanding unrelated voice changes',()=>{
  for(const file of [
    'web-spa/src/translation/LiveTranslationPage.tsx',
    'web-spa/src/translation/interpreterPolicy.mjs',
    'web-spa/src/App.tsx',
    'web-spa/src/pages/ExploreSectionPage.tsx'
  ]){
    const p=plan([file],available);
    assert.deepEqual(p.groups,['friends','live','shared','teacher','translation'],file);
    assert.ok(p.tests.includes('tests/live-translation.test.mjs'),file);
    assert.deepEqual(p.missing,[],file);
  }
  for(const [file,expected] of [
    ['web-spa/src/friends/FriendsPage.tsx',['friends','live']],
    ['web-spa/src/teacher/LivePage.tsx',['live','teacher']],
    ['docs/quality-gates.md',[]]
  ]){
    const p=plan([file],available);
    assert.deepEqual(p.groups,expected,file);
    assert.ok(!p.tests.includes('tests/live-translation.test.mjs'),file);
  }
});
test('backend and locale changes select security and localization tests',()=>{const p=plan(['functions/api/token.js','web-spa/src/i18n/locales/en/common.json'],available);assert.ok(p.tests.includes('tests/guest-trial.test.js'));assert.ok(p.tests.includes('tests/web-i18n.test.js'));});
test('changed tests run directly and generated files are not linted',()=>{assert.deepEqual(plan(['tests/quality-gates.test.mjs'],available).tests,['tests/quality-gates.test.mjs']);assert.equal(isLintSource('crew-app/assets/index.js'),false);assert.equal(isLintSource('web-spa/src/App.tsx'),true);assert.equal(isLintSource('workers/guest-trial/index.js'),true);});
test('shared changes and dependency changes broaden coverage',()=>{assert.ok(plan(['web-spa/src/components/Button.tsx'],available).groups.includes('live'));assert.equal(plan(['package-lock.json'],available).full,true);});
test('baseline comparison preserves duplicates and blocks new identities',()=>{assert.deepEqual(additions(['a','a','b'],['a','a','a','c']),['a','c']);assert.deepEqual(additions(['a'],['a']),[]);});
test('retired Timeline selects only surviving mapped suites',()=>{
  const p=plan(['web-spa/src/timeline/portraitAssetPolicy.mjs'],available);
  assert.deepEqual(p.groups,['timeline']);
  assert.deepEqual(p.tests,['tests/timeline-characters.test.js','tests/timeline-contract.test.js','tests/timeline-experiences.test.js','tests/timeline-life-book.test.js']);
  assert.deepEqual(p.missing,[]);
});
test('docs only does not launch unrelated suites',()=>assert.deepEqual(plan(['docs/quality-gates.md'],available).tests,[]));

test('scoped checks do not depend on PR naming',()=>{
  for(const [file,required] of [
    ['functions/api/feedback/index.js','crew-feedback-telegram.test.js'],
    ['web-spa/src/analytics/usageExport.ts','crew-usage.test.js'],
    ['web-spa/src/fortune/FortunePage.tsx','koolo-payment-provider-retirement.test.mjs'],
    ['scripts/video-tts.mjs','video-tts.test.mjs'],
    ['web-spa/public/manifest.json','crew-pwa.test.js'],
    ['scripts/prepare-cloudflare-boot-recovery.mjs','crew-boot-recovery.test.mjs'],
    ['social/og/v2/home.jpg','seo-live.test.js'],
    ['web-spa/src/teacher/LivePage.tsx','teacher-inline-board.test.js']
  ]) assert.ok(plan([file],available).tests.includes('tests/'+required),file);
});

test('Crew SPA checks the exact private PR history without persisting checkout credentials',()=>{
  const workflow=fs.readFileSync(new URL('../.github/workflows/crew-spa.yml',import.meta.url),'utf8');
  const build=workflow.split('\n  notify-build-failure:')[0];
  assert.match(build,/permissions:\s*\n  contents: read\s*\njobs:/);
  assert.match(build,/ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
  assert.match(build,/persist-credentials: false/);
  assert.match(build,/fetch-depth: 0/);
  assert.match(build,/test "\$\(git rev-parse HEAD\)" = "\$HEAD_SHA"/);
  assert.match(build,/git cat-file -e "\$BASE_SHA\^\{commit\}"/);
  assert.match(build,/git show "\$BASE_SHA:scripts\/ci-fast-path\.cjs"/);
  assert.doesNotMatch(build,/\bgit fetch\b/);
  assert.match(build,/run: node scripts\/check-ui-locales\.mjs --changed-ui\s+env:\s+UI_I18N_BASE_SHA: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
});

test('high-value security, schema, bundle and content tests are mapped to owning changed paths',()=>{
  for(const [file,required] of [
    ['migrations/0092_unify_billing_orders.sql','crew-auth-schema.test.mjs'],
    ['functions/api/admin/status.js','admin-display-access.test.js'],
    ['web-spa/src/i18n/locales/en/common.json','account-quota-i18n.test.js'],
    ['web-spa/src/i18n/locales/en/common.json','bundle-i18n-scope.test.js'],
    ['web-spa/src/pages/HomePage.tsx','bundle-route-css.test.js'],
    ['web-spa/src/pages/HomePage.tsx','cold-entry-resources.test.js'],
    ['web-spa/public/brand/koolo-wordmark-sticker.png','koolo-logo.test.js'],
    ['web-spa/public/brand/koolo-loading-sticker.svg','koolo-loader.test.js'],
    ['web-spa/public/icons/koolo-source-v5.png','koolo-logo.test.js'],
    ['content/crew-shorts/approved/posts.json','content-hub.test.js'],
    ['scripts/verify-teacher-contract.cjs','teacher-contract-parity.test.js'],
    ['scripts/verify-teacher-interfaces.cjs','teacher-contract-parity.test.js']
  ]) assert.ok(plan([file],available).tests.includes('tests/'+required),file+' -> '+required);
});

test('paid book changes select both paid book suites alongside backend coverage',()=>{
  const p=plan(['server/koolo-paid-book.mjs'],available);
  assert.deepEqual(p.groups,['backend','fortune']);
  for(const file of ['koolo-paid-book.test.mjs','koolo-paid-book-modes.test.mjs']) assert.ok(p.tests.includes('tests/'+file),file);
  // The backend account-linking addition also applies: 43 + 40 = 83 after sandbox suite retirement.
  assert.equal(p.tests.length,83);
  assert.deepEqual(p.missing,[]);
});

test('auth code and account migration changes select account linking coverage',()=>{
  for(const file of ['server/crew-auth.mjs','migrations/crew-auth/0101_admin_free_voice_limit.sql']){
    const p=plan([file],available);
    assert.deepEqual(p.groups,['backend'],file);
    assert.ok(p.tests.includes('tests/koolo-account-linking.test.mjs'),file);
    assert.equal(p.tests.length,43,file);
    assert.deepEqual(p.missing,[],file);
  }
});

test('retired story regression coverage follows teacher and shared UI changes, not unrelated backend or docs',()=>{
  for(const file of ['web-spa/src/teacher/EnglishScenariosPage.tsx','web-spa/src/teacher/TeacherLiveEntry.tsx','web-spa/src/teacher/teacherPolicy.ts','web-spa/src/teacher/LivePage.tsx','web-spa/src/pages/LearnHubExtras.tsx','web-spa/src/components/Button.tsx','web-spa/src/analytics/SoulsUsagePanel.tsx']){
    const p=plan([file],available);
    assert.ok(p.tests.includes('tests/retired-emperor-story.test.js'),file);
    assert.deepEqual(p.missing,[],file);
  }
  for(const file of ['docs/quality-gates.md','server/koolo-voice-credits.mjs']) assert.ok(!plan([file],available).tests.includes('tests/retired-emperor-story.test.js'),file);
});

test('Soul usage analytics retains its current feature test coverage',()=>{
  const p=plan(['web-spa/src/analytics/SoulsUsagePanel.tsx'],available);
  assert.deepEqual(p.groups,['backend','friends','live','shared','souls','teacher']);
  for(const required of ['souls-conversation-metrics.test.js','souls-reliability.test.js'])
    assert.ok(p.tests.includes('tests/'+required));
  assert.deepEqual(p.missing,[]);
});

test('Android shell back regression follows its actual router, platform and call owners only',()=>{
  const suite='android-shell-back.test.js';
  const owners=[
    'web-spa/src/App.tsx',
    'web-spa/src/runtime/androidBack.ts',
    'web-spa/src/runtime/primaryNavigation.ts',
    'web-spa/src/lib/platform.ts',
    'web-spa/src/friends/FriendCallControls.tsx',
    'web-spa/src/live/LiveControls.tsx',
    'web-spa/src/teacher/EnglishAssessmentPage.tsx'
  ];
  for(const file of owners){
    const p=plan([file],available);
    assert.ok(p.tests.includes('tests/'+suite),file);
    assert.deepEqual(p.missing,[],file);
    const without=new Set(available);without.delete(suite);
    const missing=plan([file],without);
    assert.deepEqual(missing.missing,[suite],file);
    assert.deepEqual(missing.tests,p.tests.filter(t=>t!=='tests/'+suite),file);
  }
  for(const file of [
    'web-spa/src/analytics/SoulsUsagePanel.tsx',
    'web-spa/src/components/Button.tsx','web-spa/src/live/useLiveSession.ts',
    'web-spa/src/i18n/locales/zh-TW/common.json','server/koolo-voice-credits.mjs',
    'docs/quality-gates.md'
  ]) assert.ok(!plan([file],available).tests.includes('tests/'+suite),file);
  assert.equal(plan(owners,available).tests.filter(t=>t==='tests/'+suite).length,1);
  assert.deepEqual(plan(['tests/'+suite],available).tests,['tests/'+suite]);
});

test('unrelated changes retain their existing selection scope',()=>{
  for(const [file,expectedGroups,count] of [
    ['docs/quality-gates.md',[],0],
    ['web-spa/src/components/Button.tsx',['friends','live','shared','teacher'],131],
    // Backend coverage retains account linking; the retired sandbox lifecycle suite is removed.
    ['server/koolo-voice-credits.mjs',['backend'],43]
  ]){
    const p=plan([file],available);
    assert.deepEqual(p.groups,expectedGroups,file);
    assert.equal(p.tests.length,count,file);
    assert.deepEqual(p.missing,[],file);
  }
});

test('backend runtime files are lint sources but declarations are not',()=>{
  for(const file of ['server/crew-auth.mjs','server/koolo-newebpay-orders.mjs','server/koolo-paid-book.mjs']) assert.equal(isLintSource(file),true,file);
  assert.equal(isLintSource('server/koolo-fortune-lab-html.d.mts'),false);
});
test('backend runtime files count as production source but declarations do not',()=>{
  for(const file of ['server/crew-auth.mjs','server/koolo-newebpay-orders.mjs','server/koolo-paid-book.mjs']) assert.equal(category(file),'production-source',file);
  for(const file of ['server/koolo-fortune-lab-html.d.mts','server/example.d.cts','web-spa/src/example.d.ts']) assert.equal(category(file),'other-review',file);
});

test("voice contract is selected for the runtime declarations and all three legacy scripts",()=>{
  for(const file of ['web-spa/src/lib/runtime.ts','crew-live.js','crew-live-ui.js','crew.js']){
    const p=plan([file],available);
    assert.ok(p.tests.includes('tests/voice-engine-contract.test.js'),file);
    assert.deepEqual(p.missing,[],file);
  }
});

test("voice event replay remains in the engine and policy regression path",()=>{
  for(const file of ['crew-live.js','web-spa/src/lib/runtime.ts','web-spa/src/live/readingOpeningPolicy.ts','web-spa/src/teacher/PronunciationPage.tsx']){
    const p=plan([file],available);
    assert.ok(p.tests.includes('tests/voice-event-replay.test.js'),file);
    assert.deepEqual(p.missing,[],file);
  }
});

test('learning screens select their own follow-up checks without expanding unrelated UI changes',()=>{
  const unrelated=plan(['web-spa/src/components/Button.tsx'],available);
  for (const [source,check] of [
    ['pages/PhotoMoment.tsx','home-orb-photo.test.js'],
    ['pages/LearnCollectionWall.tsx','learn-collection-wall.test.mjs'],
    ['components/mobileNavigation.css','bottom-nav-frost.test.js'],
    ['pages/LearnSectionPage.tsx','learn-say-study-practice.test.js'],
    ['teacher/PictureEnglishEntryCard.tsx','picture-english-mvp.test.js'],
    ['teacher/practiceResume.ts','english-vocabulary-review.test.js'],
    ['teacher/SwipeVocabularyChallenge.tsx','english-vocabulary-review.test.js']
  ]){
    const result=plan(['web-spa/src/'+source],available);
    assert.ok(result.tests.includes('tests/'+check),source);
    assert.deepEqual(result.missing,[],source);
    assert.ok(!unrelated.tests.includes('tests/'+check),source);
  }
});
