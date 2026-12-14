const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");

test("Learn no longer mounts the retired daily English checklist or its extra speaking entry",()=>{
 const hub=read("pages/LearnHubExtras.tsx");
 assert.doesNotMatch(hub,/DailySelfStudyPanel|crew-learn-daily-speaking|今日英文自學/);
 for(const file of ["DailySelfStudyPanel.tsx","dailySelfStudy.ts","dailySelfStudy.css"])assert.equal(fs.existsSync("web-spa/src/teacher/"+file),false,file);
 assert.doesNotMatch(read("pages/crewSections.css"),/crew-learn-daily-speaking/);
});

test("Removing the checklist preserves direct learning, speaking and review entry points",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),section=read("pages/LearnSectionPage.tsx");
 for(const route of ['/teacher/scenarios','/teacher/course','/teacher/phrasebook?view=review&due=1'])assert.ok(hub.includes('to="'+route+'"'),route);
 const entry=read("teacher/LearningPlanEntry.tsx"),teacher=read("teacher/CurrentTeacherCard.tsx");
 assert.match(section,/<LearningPlanEntry withTeacher afterTeacher=/);
 assert.match(entry,/<CurrentTeacherCard next=\{next\} mission=\{renderMission\?\.\(next\?\.continuation\?\?null\)\}\/>/);
 assert.match(teacher,/const startPath="\/teacher\/live"\+/);
 assert.match(teacher,/<Link className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}>/);
 // The mission card replaces the chooser with direct links; the fallback retains it.
 assert.match(teacher,/\{!mission&&choices.length>1&&<button[^>]*className="crew-learn-teacher-mode"/);
 assert.match(teacher,/\{!mission&&choicesOpen&&<QuickDialog title=\{t\("practice.choose"\)\}/);
 assert.match(teacher,/const choices=teacherHomeChoices\(next,startPath,resume\)/);
 assert.match(teacher,/const extraChoices=mission\?choices.filter\(choice=>choice.id!==selected.id\):\[\]/);
 assert.match(teacher,/\{extraChoices.map\(choice=><Link key=\{choice.id\} className="crew-learn-mission-shortcut" to=\{choice.href\}/);
 const choicesSource=read("teacher/teacherHomeChoice.mjs").replace(/\bexport\s+(?=function)/g,"");
 const {teacherHomeChoices,selectTeacherHomeChoice}=Function(choicesSource+"\nreturn {teacherHomeChoices,selectTeacherHomeChoice}")();
 const extraChoices=Function("mission","choices","selected","return "+teacher.match(/const extraChoices=([^;]+);/)[1]);
 const course={href:"/teacher/live?lesson=travel_u1_l1&plan=1"};
 for(const startPath of ["/teacher/live","/teacher/live?mission=hotel_checkin"]){
  for(const next of [null,course])for(const resume of [false,true]){
   const choices=teacherHomeChoices(next,startPath,resume);
   assert.ok(choices.some(choice=>choice.href==="/teacher/live"||choice.href==="/teacher/live?intent=continue"));
   if(next)assert.ok(choices.some(choice=>choice.id==="course"&&choice.href===next.href));
   if(resume)assert.ok(choices.some(choice=>choice.id==="resume"));
   for(const choice of choices){
    const selected=selectTeacherHomeChoice(choices,choice.id);
    const direct=[selected,...extraChoices(true,choices,selected)];
    assert.deepEqual(direct.map(item=>item.id).sort(),choices.map(item=>item.id).sort());
    assert.deepEqual(direct.map(item=>item.href).sort(),choices.map(item=>item.href).sort());
    assert.deepEqual(extraChoices(false,choices,selected),[]);
   }
  }
 }
 assert.doesNotMatch(teacher,/crew-learn-teacher-free/);
 assert.doesNotMatch(hub,/to="\/teacher\/live"/);
 assert.match(hub,/to=\{"\/teacher\/course\/"\+topic\.id\}/);
 assert.match(section,/to:"\/teacher\/vocabulary"/);
 assert.match(section,/<LearningSnapshot compact\/>/);
});

test("Learn start modes open existing public material or preparation without voice autostart",()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const code=stripTypeScriptTypes(read("teacher/learnStartOptions.ts")).replace(/\bexport\s+(?=function)/g,"");
 const {learnStartOption,unfinishedPracticeBriefing}=Function(code+"\nreturn {learnStartOption,unfinishedPracticeBriefing}")();
 for(const [target,scenario,study,phrase,language] of [
  ["英文","/teacher/course/travel?briefing=travel_u1_l1","/teacher/scenarios/cafe-order","Could I have a small latte, please?","en"],
  ["日文","/teacher/japanese/ramen","/teacher/japanese/hira-1","これを一つお願いします。","ja"]
 ]){
  assert.equal(learnStartOption(target,"scenario",null).href,scenario);
  assert.equal(learnStartOption(target,"study",null).href,study);
  assert.equal(learnStartOption(target,"study",null).actionKey,"startLesson");
  assert.equal(learnStartOption(target,"study",null).detailKey,target==="英文"?"studyHint":"kanaStudyHint");
  assert.equal(learnStartOption(target,"scenario",null).actionKey,"scenarioAction");
  const reading=learnStartOption(target,"reading",null);
  assert.deepEqual([reading.href,reading.phrase,reading.language],["/teacher/pronunciation",phrase,language]);
 }
 const lesson={id:"travel_u1_l1",trackId:"travel"};
 for(const row of [null,{}, {marked:["travel_u1_l1"]},{exchanges:0,practiced:false},{exchanges:"1",practiced:false},{exchanges:1},{exchanges:3,practiced:true},{exchanges:-1,practiced:false}])assert.equal(unfinishedPracticeBriefing(lesson,"Coffee",row),null);
 const continuation=unfinishedPracticeBriefing(lesson,"Coffee",{exchanges:1,practiced:false});
 assert.deepEqual(continuation,{href:"/teacher/course/travel?briefing=travel_u1_l1",title:"Coffee",mode:"scenario"});
 assert.equal(learnStartOption("英文","scenario",continuation).actionKey,"continue");
 assert.equal(learnStartOption("日文","scenario",continuation).href,"/teacher/japanese/ramen");
 assert.notEqual(learnStartOption("英文","study",continuation).actionKey,"continue");
 assert.equal(unfinishedPracticeBriefing({...lesson,specialty:"grammar"},"Grammar",{exchanges:2,practiced:false}).mode,"study");
 assert.equal(learnStartOption("中文","scenario",null).href,"/teacher/chinese/travel");
 assert.equal(learnStartOption("中文","study",null).href,"/teacher/chinese/pinyin");
 for(const target of ["韓文","法文","西班牙文"]){
  assert.equal(learnStartOption(target,"scenario",continuation).href,"/teacher/live?intent=continue");
  assert.equal(learnStartOption(target,"study",continuation).href,"/teacher/textbook");
  assert.equal(learnStartOption(target,"reading",continuation).phrase,undefined);
 }
 const card=read("pages/LearnStartCard.tsx"),hub=read("pages/LearnSectionPage.tsx"),entry=read("teacher/LearningPlanEntry.tsx"),css=read("pages/crewSections.css");
 assert.match(card,/role="group" aria-labelledby="crew-learn-start-title"/);
 assert.match(card,/aria-pressed=\{mode===value\} onClick=\{\(\)=>selectMode\(value\)\}/);
 assert.match(card,/state=\{option.phrase\?\{phrase:option.phrase,language:option.language\}:undefined\}/);
 assert.doesNotMatch(card+code,/startVoice|fetch\(|getUserMedia|localStorage/);
 assert.match(hub,/<details className="crew-learn-more crew-learn-all">[\s\S]*?<summary>[\s\S]*?\{banner\}<LearnHubExtras tools=/);
 assert.match(entry,/ready&&!loading&&!failed&&account\?\.enabled\?account.user\?\.id:null/);
 assert.match(entry,/if\(!active\|\|getAssessmentMemberId\(\)!==owner\)return/);
 assert.match(entry,/first&&!reviewing\?unfinishedPracticeBriefing\(first,title,progress\[first.id\]\):null/);
 assert.match(entry,/\.catch\(\(\)=>\{if\(active\)setSelection\(\{key,lesson:null\}\)\}\)/);
 assert.match(css,/\.crew-learn-start-modes button\{[^}]*min-height:44px/);
 assert.match(css,/\.crew-learn-start-action\{[^}]*min-height:48px/);
 assert.match(css,/\.crew-learn-all>summary\{min-height:48px/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\.crew-learn-start-panel\[data-switched\]\{animation:crew-learn-start-in 160ms ease-out both\}\}/);
 const config=JSON.parse(fs.readFileSync("config/ui-locales.json","utf8")),english=JSON.parse(read("i18n/locales/en/teacher.json")).learnStart;
 for(const {code} of config.locales){
  const strings=JSON.parse(read("i18n/locales/"+code+"/teacher.json")).learnStart;
  assert.deepEqual(Object.keys(strings).sort(),Object.keys(english).sort());
  for(const value of Object.values(strings))assert.ok(typeof value==="string"&&value.trim(),code);
  for(const key of ["study","coffeeStudy","kana","studyHint","kanaStudyHint","startLesson","coffeeFirstStep","kanaFirstStep","kanaFirstPlay"])assert.ok(strings[key]?.trim(),code+"/"+key);
  assert.ok(strings.coffeeFirstStep.includes("{{questionCount}}"),code);
  if(code==="zh-TW"){assert.equal(strings.study,"跟著教材練");assert.equal(strings.startLesson,"開始這一課");assert.equal(strings.coffeeStudy,"咖啡店點餐");assert.equal(strings.kana,"平假名：あ・か・さ行")}
 }
});

test("Learn directory keeps native disclosure, accessible modes and nonduplicate public routes",()=>{
 const hub=read("pages/LearnSectionPage.tsx"),card=read("pages/LearnStartCard.tsx"),extras=read("pages/LearnHubExtras.tsx"),css=read("pages/crewSections.css"),explore=read("pages/ExploreSectionPage.tsx");
 assert.match(hub,/<details className="crew-learn-more crew-learn-all">\s*<summary><span className="crew-learn-all-label"><Icon name="book-open"\/>\{tTeacher\("learnStart.all"\)\}<\/span><span className="crew-learn-all-status" aria-hidden="true"><span>\{tTeacher\("learnStart.expand"\)\}<\/span><span>\{tTeacher\("learnStart.collapse"\)\}<\/span><\/span><\/summary>/);
 assert.doesNotMatch(hub,/⌄|to:"\/teacher\/pronunciation"/);
 assert.match(card,/\{modes.map\(value=>\{[\s\S]*?learnStartOption\(target,value,continuation\)[\s\S]*?hidden=\{mode!==value\}/);
 assert.match(css,/\.crew-learn-start-panel\[hidden\]\{display:none\}/);
 assert.match(css,/\.crew-section-learn \.crew-learn-all\{border:0;border-radius:14px\}/);
 assert.match(css,/\.crew-learn-all>summary\{min-height:48px;[^}]*border-radius:14px;background:#efedf5/);
 assert.match(css,/\.crew-learn-more>summary:focus-visible\{outline:2px solid var\(--accent\);outline-offset:-3px\}/);
 assert.match(css,/\.crew-learn-all\[open\] \.crew-learn-all-status>span:last-child\{display:inline\}/);
 assert.doesNotMatch(css,/\.crew-learn-more\[open\]>summary span:last-child\{transform:rotate/);
 assert.doesNotMatch(extras,/to="\/chat"|tool\.to==="?\/teacher\/pronunciation/);
 assert.match(explore,/\{kind:"friends",to:"\/chat",detail:"friend"\}/);
 assert.match(extras,/<AiTalkLabEntry locale=\{locale\}\/>/);
 assert.match(extras,/tools\.filter\(tool=>tool\.to==="\/teacher\/textbook"\)/);
 assert.match(extras,/to="\/teacher\/reports"/);
});

test("Learn mission combines the teacher and real task, preserves direct choices and tab-local mode preference",()=>{
 const hub=read("pages/LearnSectionPage.tsx"),entry=read("teacher/LearningPlanEntry.tsx"),teacher=read("teacher/CurrentTeacherCard.tsx"),card=read("pages/LearnStartCard.tsx"),css=read("pages/crewSections.css");
 assert.match(hub,/renderMission=\{continuation=><LearnStartCard target=\{shownTarget\} continuation=\{continuation\}\/>\}/);
 assert.match(entry,/<CurrentTeacherCard mission=\{renderMission\?\.\(null\)\}\/>/);
 assert.match(entry,/<CurrentTeacherCard next=\{next\} mission=\{renderMission\?\.\(next\?\.continuation\?\?null\)\}\/>/);
 assert.match(teacher,/<section className="crew-learn-teacher-card" data-mission=\{mission\?true:undefined\}[\s\S]*?<TeacherAvatar profile=\{teacher\} decorative\/>[\s\S]*?<Link className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}>[\s\S]*?<\/Link>\s*<\/div>\s*\{mission\}/);
 assert.match(teacher,/const extraChoices=mission\?choices.filter\(choice=>choice.id!==selected.id\):\[\]/);
 assert.match(teacher,/\{extraChoices.map\(choice=><Link key=\{choice.id\} className="crew-learn-mission-shortcut" to=\{choice.href\} state=\{ready&&[\s\S]*?choice.id==="conversation"&&choice.href==="\/teacher\/live"\?\{learnAvatarBridge:teacher.id\}:undefined\}/);
 assert.match(teacher,/!mission&&choices.length>1&&<button/);
 assert.match(card,/storageKey="crew_learn_mode_v1:"\+target/);
 assert.match(card,/const mode=selected\[target\]\?\?"scenario"/);
 assert.match(card,/if\(!ready\)return;[\s\S]*?sessionStorage.getItem\(storageKey\)[\s\S]*?saved==="scenario"\|\|saved==="reading"\|\|saved==="study"/);
 assert.match(card,/sessionStorage.setItem\(storageKey,value\)/);
 assert.match(card,/coffee\?"challengeAction":option.actionKey/);
 assert.match(card,/coffee\?"coffeeMission":ramen\?"ramenMission":option.detailKey/);
 assert.match(card,/state=\{option.phrase\?\{phrase:option.phrase,language:option.language\}:undefined\}/);
 assert.doesNotMatch(card,/startVoice|useLiveSession|getUserMedia|onTouch|localStorage|recordPersonalized/);
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\] \.crew-learn-start\{background:transparent;padding:0/);
 assert.match(css,/\.crew-learn-mission-shortcut\{[^}]*min-height:44px;[^}]*background:transparent/);
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\] \.crew-learn-teacher-start\{[^}]*grid-column:2\/-1;grid-row:2;[^}]*background:linear-gradient/);
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\] \.crew-learn-start-panel\{[^}]*grid-template-columns:minmax\(0,1fr\) clamp\(132px,42%,240px\)/);
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\] \.crew-learn-start-action\{grid-column:1\/-1;grid-row:2\}/);
});

test("Learn scene gestures only change the selected scenario and preserve existing practice modes",()=>{
 const card=read("pages/LearnStartCard.tsx");
 assert.match(card,/value==="scenario"&&alternate!==null&&!option.title/);
 assert.match(card,/crew_learn_scene_v1:"\+target/);
 assert.match(card,/onPointerUp=\{event=>\{[\s\S]*?selectScene\(dx<0\?1:0\);\s*\}\}/);
 assert.match(card,/event.key!=="ArrowLeft"&&event.key!=="ArrowRight"/);
 assert.match(card,/to=\{second\?\.href\?\?option.href\}/);
 assert.match(card,/travel\?briefing=travel_u1_l2/);
 assert.match(card,/teacher\/japanese\/restaurant/);
});

test("Learn modes use compact decorative WebP art and retain scene switching without a second thumbnail",()=>{
 const card=read("pages/LearnStartCard.tsx"),css=read("pages/crewSections.css");
 assert.ok(card.includes('className="crew-learn-mode-art" data-mode={value} aria-hidden="true"'));
 assert.ok(card.includes('className="crew-learn-scene-peek"'));
 assert.match(card,/className="crew-learn-scene-peek"\s+aria-label=\{scene===0\?secondTitle:firstTitle\} onClick=\{\(\)=>selectScene\(scene===0\?1:0\)\}/);
 assert.match(card,/aria-pressed=\{scene===index\} onClick=\{\(\)=>selectScene\(index===0\?0:1\)\}/);
 assert.doesNotMatch(css,/\.crew-learn-scene-peek\[data-scene=/);
 for(const mode of ["scenario","reading","study"]){
  const file="assets/koolo-artwork/learn-"+mode+".webp",bytes=fs.readFileSync(file);
  assert.ok(css.includes("/"+file));assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");assert.ok(bytes.length<=120*1024);
 }
});
