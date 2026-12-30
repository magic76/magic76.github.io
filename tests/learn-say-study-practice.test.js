const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

test('Learn renders one say, study and practice group with distinct direct entries',()=>{
 const page=read('web-spa/src/pages/LearnSectionPage.tsx');
 assert.match(page,/learnSlim\.sayGroup/);assert.match(page,/learnSlim\.studyGroup/);assert.match(page,/learnSlim\.practiceGroup/);
 assert.doesNotMatch(page,/LearnCollectionWall/);
 assert.match(page,/crew-learn-friend/);assert.match(page,/to="\/friend\/live\?id=zoe"/);
 assert.match(page,/to="\/teacher\/textbook\?entry=camera"/);
 assert.match(page,/PictureEnglishEntryCard compactRow/);
 assert.match(page,/to="\/teacher\/pronunciation"/);assert.match(page,/to="\/teacher\/scenarios"/);assert.match(page,/to="\/teacher\/vocabulary"/);
 const practice=page.slice(page.indexOf('<section className="learn-practice-group"'),page.indexOf('<details className="learn-slim-secondary"'));
 // Check the actual destinations in each branch, including English phrases and review.
 assert.deepEqual(Array.from(practice.matchAll(/className="learn-practice-card" to="([^"]+)"/g),m=>m[1]),[
  '/teacher/pronunciation','/teacher/scenarios','/teacher/vocabulary','/teacher/phrasebook',
  '/teacher/phrasebook?view=review','/teacher/japanese/vocab'
 ]);
 assert.match(practice,/shownTarget!=="英文"&&<Link [^>]*to="\/teacher\/scenarios"/);
 assert.match(practice,/shownTarget==="英文"\?<>[\s\S]*vocabulary[\s\S]*phrasebook[\s\S]*view=review[\s\S]*<\/>:[\s\S]*japanese\/vocab/);
 assert.doesNotMatch(practice,/setGuidesOpen/);
 assert.doesNotMatch(page,/learn-tutorial-track|learn-tutorial-card|learnSlim\.tutorials|LearnDailyMilestones/);
 const specific=page.slice(page.indexOf('<details className="learn-slim-secondary"'),page.indexOf('{panel&&'));
 assert.match(specific,/shownTarget==="英文"&&<button type="button" onClick=\{\(\)=>setGuidesOpen\(true\)\}/);
 assert.match(specific,/learnSlim\.guides/);
 for(const route of ['/teacher/pronunciation','/teacher/scenarios','/teacher/vocabulary'])assert.doesNotMatch(specific,new RegExp(route.replaceAll('/','\\/')));
 assert.match(specific,/learnSlim\.courseMap/);assert.match(specific,/learnSlim\.progress/);assert.match(specific,/my\.memory/);
});

test('Learn teacher row preserves the selected href/state, resume choices and profile picker',()=>{
 const card=read('web-spa/src/teacher/CurrentTeacherCard.tsx');
 assert.match(card,/teacherHomeChoices\(learnHubHint!==undefined\?null:next,startPath,resume\)/);
 assert.match(card,/className="crew-learn-teacher-start" to=\{selected\.href\} state=\{avatarBridgeState\}/);
 assert.match(card,/learnAvatarBridge:teacher\.id/);
 assert.match(card,/hubActions\(selected\.href,avatarBridgeState\)/);
 assert.match(card,/TeacherProfilePicker onClose=\{closePicker\}/);
 assert.match(card,/learnHub\.openChat/);
});

test('Learn icons are outlined and compact actions remain touch-sized with reduced motion support',()=>{
 const css=read('web-spa/src/pages/learnHub.css');
 assert.match(css,/\.photo-note-class-camera svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.match(css,/\.learn-study-icon svg,\.crew-section-learn \.learn-practice-icon svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.match(css,/\.crew-section-learn \.photo-note-class-open\{[^}]*background:var\(--koolo-primary\);color:#fff/);
 assert.match(css,/crew-learn-hub-compact>\.crew-learn-teacher-start\{[^}]*min-height:44px/);
 assert.match(css,/learn-study-card[^}]*min-height:68px/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.crew-section-learn \.picture-english-entry-progress>span\{transition:none\}/);
 assert.doesNotMatch(css,/learn-tutorial-track/);
});

test('Learn group labels and chat action are translated as string leaves in all UI locales',()=>{
 const locales=JSON.parse(read('config/ui-locales.json')).locales;
 for(const {code} of locales){const teacher=JSON.parse(read(`web-spa/src/i18n/locales/${code}/teacher.json`));for(const key of ['sayGroup','studyGroup','practiceGroup'])assert.ok(typeof teacher.learnSlim[key]==='string'&&teacher.learnSlim[key].trim(),`${code}:${key}`);assert.ok(typeof teacher.learnHub.openChat==='string'&&teacher.learnHub.openChat.trim(),`${code}:openChat`)}
});

test("Learn shows teacher before friend, keeps avatar actions and in-flow first-language selection",()=>{
 const page=read('web-spa/src/pages/LearnSectionPage.tsx');
 const teacher=read('web-spa/src/teacher/CurrentTeacherCard.tsx');
 const plan=read('web-spa/src/teacher/LearningPlanEntry.tsx');
 assert.match(page,/afterTeacher=\{content\}/);
 assert.match(plan,/<CurrentTeacherCard [^>]*[\s\S]*?afterTeacher\(banner/);
 assert.match(page,/function content\([\s\S]*?crew-learn-friend[\s\S]*?learn-study-group/);
 assert.match(page,/className="learn-avatar-switch" to="\/chat" aria-label=/);
 assert.match(teacher,/className="learn-avatar-switch" aria-label=\{t\("tutor.change"\)\}[^>]*aria-haspopup="dialog" onClick=\{\(\)=>setPicker\(true\)\}/);
 assert.match(page,/<\/header>\s*\{languageGate\}\s*\{shownTarget==="英文"&&<div className="learn-discovery">[\s\S]*?<\/div>\}\s*<section className="learn-say-group"/);
 assert.match(read('web-spa/src/onboarding/learningLanguage.css'),/\.crew-section-learn \.crew-learning-language-banner\{\s*position:static/);
});

test('the quick question and recall share real episode answers without advancing a lesson or starting a call',()=>{
 const card=read('web-spa/src/teacher/PictureEnglishEntryCard.tsx');
 assert.match(card,/compactRow&&pictureStory\(lesson.id\)/);
 assert.equal((card.match(/<StoryQuestion /g)||[]).length,2);
 assert.match(card,/story.examples.map/);
 assert.match(card,/choice===story.answer/);
 assert.match(card,/aria-pressed=\{choice===i\}/);
 assert.match(card,/role="status" aria-atomic="true"/);
 assert.match(card,/correct&&<Link [^>]*to="\/teacher\/live" state=\{\{pictureEnglishId:story.id,confirmVoiceStart:true\}\}/);
 assert.doesNotMatch(card,/saveProgress\(|setTimeout|startVoice:true|localStorage\.setItem/);
 const page=read('web-spa/src/pages/LearnSectionPage.tsx');
 assert.match(page,/clientReady&&<ResumePractice/);
 assert.match(page,/if\(!items.length\)return null/);
 assert.match(page,/to=\{to\} state=\{state\}/);
 for(const {code} of JSON.parse(read('config/ui-locales.json')).locales){
  const strings=JSON.parse(read('web-spa/src/i18n/locales/'+code+'/lesson.json')).quickLesson;
  for(const key of ['watchLesson','practiceLine','continuePractice','trickyWords','latestPhoto','correct','tryAgain','yesterdayRecall','recall'])assert.ok(strings[key]?.trim(),code+':'+key);
 }
});
