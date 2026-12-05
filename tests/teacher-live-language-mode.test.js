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

test("bilingual teacher resets pronunciation inside a sentence, including after reconnect or mode changes",()=>{
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/teacherLanguage.ts"),{mode:"strip"}).replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,"");
 const api=vm.runInNewContext("(function(){"+source+";return {teacherLanguageRule,teacherLanguageReminder,teacherLanguageTransition};})()",{
  friendSpokenLanguage:target=>({"英文":"English","日文":"Japanese"})[target]||target,
  nativeLanguageName:native=>({"zh-TW":"繁體中文","zh-CN":"简体中文",en:"English",ja:"日本語"})[native]
 });
 for(const build of [api.teacherLanguageRule,api.teacherLanguageReminder,api.teacherLanguageTransition]){
  for(const level of ["auto","A1","A2","B1","B2"]){
   for(const mode of ["beginner","bilingual"]){
    const prompt=build("英文","zh-TW",mode,level);
    assert.match(prompt,/single word or short phrase embedded in the same sentence/);
    assert.match(prompt,/native Taiwanese Mandarin pronunciation/);
    assert.match(prompt,/selected target-language accent only on English spans/);
    assert.match(prompt,/Never carry the previous language's accent into the next span/);
    assert.match(prompt,/Return to the selected target accent as soon as English resumes/);
    assert.match(prompt,/without extra pauses or separate turns/);
   }
   assert.doesNotMatch(build("英文","zh-TW","immersion",level),/BILINGUAL PRONUNCIATION/);
  }
  assert.match(build("英文","zh-CN","bilingual"),/native mainland Mandarin pronunciation/);
  assert.match(build("日文","en","bilingual"),/native pronunciation, rhythm and intonation appropriate to English/);
  assert.doesNotMatch(build("英文","en","bilingual"),/BILINGUAL PRONUNCIATION/);
 }
});
