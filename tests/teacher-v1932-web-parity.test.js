const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");

test("teacher home matches native direct-entry UX instead of nested tutor settings",()=>{
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 assert.match(tutor,/teacher-home-identity/);
 assert.match(tutor,/t\("tutor\.change"\)/);
 assert.match(tutor,/t\("tutor\.listen"\)/);
 assert.match(tutor,/teacher-home-start/);
 assert.match(tutor,/teacher-segmented/);
 for(const value of ['"natural"','"practice"','"scenario"'])
  assert.ok(tutor.includes(value),value);
 for(const value of ['value="beginner"','value="bilingual"','value="immersion"'])
  assert.ok(tutor.includes(value),value);
});
test("voice selection stays inside active profile and next-session accent and pace policy",()=>{
 const store=read("web-spa/src/store/teacherStore.ts");
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 const live=read("web-spa/src/teacher/LivePage.tsx");
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx");
 const preview=read("web-spa/src/teacher/teacherVoicePreview.ts");
 for(const key of ["speakingPace","accentStrength","customAccent"])
  assert.ok(store.includes(key)&&tutor.includes("s."+key)&&live.includes("s."+key),key);
 assert.match(live,/const pace=fortuneKind\?s\.speakingPace:"normal"/);
 assert.match(live,/speakingPace:pace/);
 assert.match(picker,/detail\.id===active\?activeVoice:detail\.recommendedVoice/);
 assert.match(preview,/const selectedVoice=catalogVoice\|\|customVoice\|\|await resolveCharacterVoice\("teacher:"\+profile\.id,normalizeLiveVoice\(opts\?\.voice\|\|profile\.recommendedVoice\),selectedModel\)/);
 assert.match(preview,/voiceName:selectedVoice/);
});
test("manual interrupt remains in its dock position but can only be used while speaking",()=>{
 const controls=read("web-spa/src/live/LiveControls.tsx");
 const live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(live,/prominentInterrupt interruptLabel=\{t\("live\.myTurn"\)\}/);
 assert.match(controls,/prominentInterrupt&&<button/);
 assert.match(controls,/disabled={live\.state!=="speaking"}/);
 assert.match(controls,/crew-voice-dock/);
 assert.match(controls,/crew-voice-end/);
});
test("roleplay changes only through scene setting and fresh session instead of silent text prompt",()=>{
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 const live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(tutor,/conversationMode==="scenario"/);
 assert.match(tutor,/\?mission=/);
 assert.match(read("web-spa/src/teacher/TeacherLiveQuickActions.tsx"),/t\("live\.setMode"\)/);
 assert.match(read("web-spa/src/i18n/locales/zh-TW/lesson.json"),/設定聊天／情境模式/);
 assert.doesNotMatch(live,/live\.sendText\("現在進入角色扮演/);
});
