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
