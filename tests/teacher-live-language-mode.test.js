const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
test("teacher live mode sends explicit control before persisting and locks roleplay",()=>{
 const page=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 assert.match(page,/if\(roleplay\|\|locked/);
 assert.match(page,/if\(connected&&!live\.sendControl\(teacherLanguageTransition/);
 assert.match(page,/setNote\("failed"\);return;\}/);
 assert.ok(page.indexOf("live.sendControl(teacherLanguageTransition")<page.indexOf("s.setTeachingMode(chosen)"));
 assert.match(page,/mode=roleplay\?"immersion":s\.teachingMode/);
 assert.match(read("web-spa/src/teacher/LivePage.tsx"),/<TeacherConversationSettings/);
 const policy=read("web-spa/src/teacher/teacherLanguage.ts");
 assert.match(policy,/latest UI selection supersedes ALL earlier teaching-language rules/);
 assert.match(policy,/teacherLanguageRule\(target,native,mode,level\)\+teacherLanguageReminder/);
 const live=read("web-spa/src/live/useLiveSession.ts");
 assert.match(live,/\(configRef\.current\.pageKey==="teacher"\|\|configRef\.current\.pageKey==="teacher_pronunciation"\|\|configRef\.current\.pageKey==="teacher_textbook"\)&&configRef\.current\.languageDirective/);
 assert.match(live,/\[TEACHER RECONNECT MODE — latest user setting supersedes earlier language rules; stay on topic, do not greet or restart\]/);
});
test("teacher language mode is available before starting and not duplicated in tools",()=>{
 const page=read("web-spa/src/teacher/TutorPage.tsx");
 assert.ok(page.indexOf('id="teacher-guidance"')<page.indexOf("teacher-advanced-section"));
 assert.doesNotMatch(read("web-spa/src/teacher/TeacherLiveTools.tsx"),/s\.setTeachingMode/);
});
test("zh-TW and English match bilingual and immersion labels across roles",()=>{
 for(const lang of ["zh-TW","en"]){
  const teacher=JSON.parse(read("web-spa/src/i18n/locales/"+lang+"/teacher.json")).tutor;
  const friend=JSON.parse(read("web-spa/src/i18n/locales/"+lang+"/friends.json"));
  assert.equal(teacher.guidance,friend.chatModeTitle);
  assert.equal(teacher.guidanceChoices.bilingual,friend.chatModeBilingual);
  assert.equal(teacher.guidanceChoices.immersion,friend.chatModeImmersion);
 }
});
