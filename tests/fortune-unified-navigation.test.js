const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Explore exposes one Fortune destination including records, rather than a second Teacher hub",()=>{
 const sections=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const teacher=read("web-spa/src/teacher/PracticePage.tsx");
 const legacy=read("web-spa/src/teacher/TeacherFortunePage.tsx");
 assert.match(sections,/title:"命理探索 Fortune"/);
 assert.match(sections,/to:"\/fortune",icon:"fortune"/);
 assert.doesNotMatch(sections,/to:"\/teacher\/fortune"/);
 assert.doesNotMatch(teacher,/to="\/teacher\/fortune"/);
 assert.match(legacy,/if\(!nativeHost\)return <Navigate to="\/fortune" replace\/>/);
 assert.match(legacy,/nativeFortuneStartUrl\(kind,excerpt\)/,"native host must remain intact");
});
test("Original Fortune owns full history and new readings without a duplicate continuation card",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 assert.match(home,/readFortuneHistoryPreviews\(30\)/);
 assert.match(home,/to="\/fortune\/history"/);
 assert.match(home,/\/fortune\/reading\?history=/);
 assert.match(home,/\/fortune\/reading\?mode=bazi/);
 assert.match(home,/\/fortune\/reading\?mode=tarot/);
 assert.match(home,/\/fortune\/reading\?mode=vedic/);
 const helper=read("web-spa/src/fortune/prepareFriendExplanation.ts");
 assert.match(helper,/saveFortuneSpeakingContext\(reading,"overview",fortuneHandoffPhase\(reading\)\)/);
 assert.match(helper,/fortuneHandoffPhase/);
 assert.doesNotMatch(home,/fortune-journey-primary|prepareFriendExplanation/);
 assert.match(helper,/await ensureFortuneServices\(\)/);
 assert.doesNotMatch(home,/ensureFortuneServices|window\.CrewFortuneProfile/);
 assert.match(home,/className="fortune-history-row" to=\{readingUrl\(x.id\)\}/);
});
test("Reading maintains only one contextual Friend explanation action and never generates chart facts",()=>{
 const reading=read("web-spa/src/fortune/ReadingPage.tsx");
 assert.match(reading,/CrewFortuneBaZi\.calculate/);
 assert.match(reading,/CrewFortuneTarot\.calculate/);
 assert.match(reading,/CrewFortuneVedicEnrich\.enrich/);
 assert.match(reading,/teacherAction/);
 assert.doesNotMatch(reading,/onClick=\{askTeacher\}/);
 assert.match(reading,/\/fortune\/live\?from=reading/);
 const history=read("web-spa/src/fortune/HistoryPage.tsx");
 assert.match(history,/\/fortune\/reading\?history=/);
});

test("Fortune voice guide uses a dedicated fixed voice and no Friend identity or selection",()=>{
 const page=read("web-spa/src/fortune/LivePage.tsx");
 assert.match(page,/const FORTUNE_VOICE="Sadaltager"/);
 assert.match(page,/pageKey:"fortune",title:"命理解說",system,openingPrompt:opening,voice:FORTUNE_VOICE,language:spokenLanguage/);
 assert.doesNotMatch(page,/friendProfiles|CREW_FRIENDS|getCrewFriend|friend\.(?:name|avatar|voice|personality|interaction)|crew_web_selected_friend_v1|read\("voice"|setVoice|className="avatar"|<img/);
 assert.match(page,/className="live-orb" aria-hidden="true"><svg/);
 assert.match(page,/Koolo 的命理解說助手/);
 assert.match(page,/autoStartedRef\.current=true;\s*void live\.start\(\)/);
 assert.match(page,/LiveControls live=\{live\} interruptLabel="打斷解說"/);
 assert.match(page,/不可自行重算或補資料/);
 const zh=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/fortune.json"));
 const en=JSON.parse(read("web-spa/src/i18n/locales/en/fortune.json"));
 for(const locale of [zh,en]){
  for(const value of [locale.reading.askTeacherDesc,locale.reading.askTeacherAction,locale.reading.askTopic,locale.landing.missingKey,locale.landing.hearFriend,locale.landing.firstIntro])assert.doesNotMatch(value,/朋友|\bfriend\b/i);
 }
 const voices=read("web-spa/src/live/voiceIdentity.ts");
 assert.match(voices,/"Sadaltager"/);
 const roles=read("web-spa/src/live/characterVoicePolicy.mjs");
 assert.doesNotMatch(roles,/"Sadaltager"/);
});
