const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("Teacher role settings show Chinese Pinyin only for the supported target",()=>{
 const source=read("web-spa/src/components/RolePreferencesDialog.tsx");
 assert.match(source,/<TeacherPinyinSetting targetLanguage=\{s.targetLanguage\}/);
 assert.doesNotMatch(read("web-spa/src/pages/SettingsPage.tsx"),/<TeacherPinyinSetting/);
 assert.match(read("web-spa/src/teacher/TeacherPinyinSetting.tsx"),/if\(!available&&!showWhenUnavailable\)return null/);
 assert.match(source,/pronunciationAidMode/);
 assert.match(source,/setPronunciationAidMode/);
 assert.match(read("web-spa/src/teacher/TeacherPinyinSetting.tsx"),/disabled={!available}/);
 assert.match(read("web-spa/src/teacher/TeacherPinyinSetting.tsx"),/isMandarinTarget\(targetLanguage\)/);
});

test("Pinyin preference is shared across role settings, pre-call and Live tools",()=>{
 for(const file of ["web-spa/src/components/RolePreferencesDialog.tsx","web-spa/src/teacher/TutorPage.tsx","web-spa/src/teacher/TeacherLiveTools.tsx"]){
  assert.match(read(file),/TeacherPinyinSetting/,file);
 }
 const cmp=read("web-spa/src/teacher/TeacherPinyinSetting.tsx");
 assert.match(cmp,/PINYIN_AID_OPTIONS/);
 assert.match(cmp,/onChange\(event\.target\.value/);
});

test("My settings remains accessible without duplicate Learn shortcuts",()=>{
 assert.match(read("web-spa/src/pages/MeSectionPage.tsx"),/<MyAccountGroups\/>/); assert.match(read("web-spa/src/pages/MyAccountGroups.tsx"),/to="\/settings"/);
 assert.doesNotMatch(read("web-spa/src/pages/LearnHubExtras.tsx"),/to="\/settings#settings-learning"/);
 assert.match(read("web-spa/src/pages/LearnSectionPage.tsx"),/<RolePreferenceSummary role="teacher"\/>/);
 assert.match(read("web-spa/src/pages/SettingsPage.tsx"),/id="settings-learning"/);
 assert.match(read("web-spa/src/pages/SettingsPage.tsx"),/\["#settings-learning"/);
 assert.match(read("web-spa/src/pages/SettingsPage.tsx"),/id="settings-interface"/);
});

test("Pronunciation entry points to pronunciation training, not vocabulary",()=>{
 const source=read("web-spa/src/pages/SettingsPage.tsx");
 assert.doesNotMatch(source,/to="\/teacher\/(?:pronunciation|vocabulary)"/);
 assert.match(read("web-spa/src/teacher/learnStartOptions.ts"),/if\(mode==="reading"\)\{\s*const common=\{href:"\/teacher\/pronunciation"/);
 assert.match(read("web-spa/src/pages/LearnStartCard.tsx"),/learnStartOption\(target,value,continuation\)/);
 assert.doesNotMatch(read("web-spa/src/pages/LearnHubExtras.tsx"),/tool\.to==="\/teacher\/pronunciation"/);
});
