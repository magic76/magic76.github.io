import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {groups,plan,isLintSource,additions} from '../scripts/quality-plan.mjs';
const available=new Set(fs.readdirSync(new URL('.',import.meta.url)));
test('all mapped regression files exist',()=>{for(const group of Object.values(groups))for(const file of group)assert.ok(available.has(file),file);});
test('voice changes select live, friend and teacher tests independent of branch',()=>{const p=plan(['web-spa/src/live/useLiveSession.ts'],available);assert.deepEqual(p.groups,['friends','live','teacher']);assert.ok(p.tests.includes('tests/crew-live.lifecycle.test.js'));});
test('backend and locale changes select security and localization tests',()=>{const p=plan(['functions/api/token.js','web-spa/src/i18n/locales/en/common.json'],available);assert.ok(p.tests.includes('tests/guest-trial.test.js'));assert.ok(p.tests.includes('tests/web-i18n.test.js'));});
test('changed tests run directly and generated files are not linted',()=>{assert.deepEqual(plan(['tests/quality-gates.test.mjs'],available).tests,['tests/quality-gates.test.mjs']);assert.equal(isLintSource('crew-app/assets/index.js'),false);assert.equal(isLintSource('web-spa/src/App.tsx'),true);assert.equal(isLintSource('workers/guest-trial/index.js'),true);});
test('shared changes and dependency changes broaden coverage',()=>{assert.ok(plan(['web-spa/src/components/Button.tsx'],available).groups.includes('live'));assert.equal(plan(['package-lock.json'],available).full,true);});
test('baseline comparison preserves duplicates and blocks new identities',()=>{assert.deepEqual(additions(['a','a','b'],['a','a','a','c']),['a','c']);assert.deepEqual(additions(['a'],['a']),[]);});
test('docs only does not launch unrelated suites',()=>assert.deepEqual(plan(['docs/quality-gates.md'],available).tests,[]));

test('scoped checks do not depend on PR naming',()=>{
  for(const [file,required] of [
    ['functions/api/feedback/index.js','crew-feedback-telegram.test.js'],
    ['web-spa/src/analytics/usageExport.ts','crew-usage.test.js'],
    ['web-spa/src/fortune/FortunePage.tsx','koolo-ecpay-stage.test.mjs'],
    ['scripts/video-tts.mjs','video-tts.test.mjs'],
    ['web-spa/public/manifest.json','crew-pwa.test.js'],
    ['social/og/v2/home.jpg','seo-live.test.js'],
    ['web-spa/src/teacher/LivePage.tsx','teacher-inline-board.test.js']
  ]) assert.ok(plan([file],available).tests.includes('tests/'+required),file);
});
