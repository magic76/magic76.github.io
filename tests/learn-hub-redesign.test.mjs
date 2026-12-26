import test from 'node:test';
import assert from 'node:assert/strict';
import {learnStartOption,unfinishedPracticeBriefing} from '../web-spa/src/teacher/learnStartOptions.ts';

test('learn modes use language-specific destinations and real continuations',()=>{
 const expected=[['英文','/teacher/course/travel?briefing=travel_u1_l1','/teacher/course/grammar?briefing=grammar_a1_be'],['日文','/teacher/japanese/ramen','/teacher/japanese/hira-1'],['中文','/teacher/chinese/travel','/teacher/chinese/pinyin'],['韓文','/teacher/live?intent=continue','/teacher/textbook']];
 for(const [language,scenario,study] of expected){
  assert.equal(learnStartOption(language,'scenario',null).href,scenario);
  assert.equal(learnStartOption(language,'study',null).href,study);
  assert.equal(learnStartOption(language,'reading',null).href,'/teacher/pronunciation');
 }
 const continuation=unfinishedPracticeBriefing({id:'travel_u1_l1',trackId:'travel'},'Cafe',{exchanges:2,practiced:false});
 assert.equal(learnStartOption('英文','scenario',continuation).title,'Cafe');
 assert.equal(learnStartOption('日文','scenario',continuation).href,'/teacher/japanese/ramen');
 assert.equal(unfinishedPracticeBriefing({id:'travel_u1_l1',trackId:'travel'},'Cafe',{exchanges:0,practiced:false}),null);
});

test('slim Learn groups one teacher entry, study cards and practice shortcuts',async()=>{
 const fs=await import('node:fs');
 const page=fs.readFileSync(new URL('../web-spa/src/pages/LearnSectionPage.tsx',import.meta.url),'utf8');
 const primary=fs.readFileSync(new URL('../web-spa/src/pages/LearnSlimPrimaryAction.tsx',import.meta.url),'utf8');
 const app=fs.readFileSync(new URL('../web-spa/src/App.tsx',import.meta.url),'utf8');
 const menu=fs.readFileSync(new URL('../web-spa/src/components/CrewFeatureMenuPanel.tsx',import.meta.url),'utf8');
 assert.match(page,/learnSlim\.sayGroup/);assert.match(page,/learnSlim\.studyGroup/);assert.match(page,/learnSlim\.practiceGroup/);
 assert.match(page,/to="\/teacher\/textbook\?entry=camera"/);
 assert.match(page,/PictureEnglishEntryCard compactRow/);
 assert.doesNotMatch(page,/LearnDailyMilestones|progressOnly|learn-tutorial-track|learnSlim\.tutorials/);
 assert.match(page,/className="learn-slim-secondary"/);
 assert.match(primary,/hasAssessment&&personalized/);
 assert.match(primary,/fallback\.kind==="textbook"/);
 assert.match(primary,/fallback\.kind==="picture"/);
 assert.match(app,/path="\/teacher" element=\{<TeacherLayout\/>\}><Route index element=\{<LearnSectionPage teacherEntry languageGate=\{languageGate\}\/>\}/);
 assert.match(app,/path="course\/:slug"/);
 assert.match(menu,/id:"learn",icon:"graduation",items:\[/);
 assert.doesNotMatch(menu,/id:"phrasebook",to:"\/teacher\/phrasebook"/);
});
