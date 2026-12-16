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
 assert.match(card,/data-mode=\{value\}/);
 assert.match(card,/state=\{option.phrase\?\{phrase:option.phrase,language:option.language\}:undefined\}/);
 assert.doesNotMatch(card+code,/startVoice|fetch\(|getUserMedia|localStorage/);
 assert.match(hub,/<details className="crew-learn-more crew-learn-all">[\s\S]*?<summary>[\s\S]*?\{banner\}<LearnHubExtras tools=/);
 assert.match(entry,/ready&&!loading&&!failed&&account\?\.enabled\?account.user\?\.id:null/);
 assert.match(entry,/if\(!active\|\|getAssessmentMemberId\(\)!==owner\)return/);
 assert.match(entry,/first&&!reviewing\?unfinishedPracticeBriefing\(first,title,progress\[first.id\]\):null/);
 assert.match(entry,/\.catch\(\(\)=>\{if\(active\)setSelection\(\{key,lesson:null\}\)\}\)/);
 assert.match(css,/\.crew-learn-start-panel\{display:grid;[^}]*min-width:0/);
 assert.match(css,/\.crew-learn-start-action\{[^}]*min-height:48px/);
 assert.match(css,/\.crew-learn-all>summary\{min-height:48px/);
 assert.doesNotMatch(css,/crew-learn-start-in|crew-learn-start-panel\[data-switched\]/);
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
 assert.match(card,/\{modes.map\(value=>\{[\s\S]*?learnStartOption\(target,value,continuation\)[\s\S]*?data-mode=\{value\}/);
 assert.doesNotMatch(card+css,/hidden=\{mode!==value\}|crew-learn-start-modes|crew-learn-start-panel\[hidden\]/);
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

test("Learn separates teacher and three visible practice choices while preserving direct destinations",()=>{
 const hub=read("pages/LearnSectionPage.tsx"),entry=read("teacher/LearningPlanEntry.tsx"),teacher=read("teacher/CurrentTeacherCard.tsx"),card=read("pages/LearnStartCard.tsx"),css=read("pages/crewSections.css");
 assert.match(hub,/renderMission=\{continuation=><LearnStartCard target=\{shownTarget\} continuation=\{continuation\}\/>\}/);
 assert.match(entry,/<CurrentTeacherCard mission=\{renderMission\?\.\(null\)\}\/>/);
 assert.match(entry,/<CurrentTeacherCard next=\{next\} mission=\{renderMission\?\.\(next\?\.continuation\?\?null\)\}\/>/);
 assert.match(teacher,/<section className="crew-learn-teacher-card" data-mission=\{mission\?true:undefined\}[\s\S]*?<TeacherAvatar profile=\{teacher\} decorative\/>[\s\S]*?<Link className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}>[\s\S]*?<\/section>\{mission\}/);
 assert.match(teacher,/const extraChoices=mission\?choices.filter\(choice=>choice.id!==selected.id\):\[\]/);
 assert.match(teacher,/\{extraChoices.map\(choice=><Link key=\{choice.id\} className="crew-learn-mission-shortcut" to=\{choice.href\} state=\{ready&&[\s\S]*?choice.id==="conversation"&&choice.href==="\/teacher\/live"\?\{learnAvatarBridge:teacher.id\}:undefined\}/);
 assert.match(teacher,/!mission&&choices.length>1&&<button/);
 assert.match(card,/const modes=\["scenario","reading","study"\] as const/);
 assert.match(card,/data-mode=\{value\}/);
 assert.match(card,/<span className="crew-learn-mode-label">\{t\(value\)\}<\/span>/);
 assert.doesNotMatch(card,/crew_learn_mode_v1|selectMode|hidden=\{/);
 assert.match(card,/coffee\?"challengeAction":option.actionKey/);
 assert.match(card,/coffee\?"coffeeMission":ramen\?"ramenMission":option.detailKey/);
 assert.match(card,/state=\{option.phrase\?\{phrase:option.phrase,language:option.language\}:undefined\}/);
 assert.doesNotMatch(card,/startVoice|useLiveSession|getUserMedia|onTouch|localStorage|recordPersonalized/);
 assert.match(css,/\.crew-section-learn \.crew-learn-start\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)[^}]*background:transparent/);
 assert.match(css,/\.crew-learn-mission-shortcut\{[^}]*min-height:44px;[^}]*background:transparent/);
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\] \.crew-learn-teacher-start\{[^}]*grid-column:2\/-1;grid-row:2;[^}]*background:var\(--accent-soft\)/);
 assert.match(css,/\.crew-learn-start-panel\[data-mode="scenario"\]\{grid-column:1\/-1;[^}]*background:#282546/);
 assert.match(css,/\.crew-learn-start-panel:not\(\[data-mode="scenario"\]\) \.crew-learn-start-action\{background:#fff/);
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

test("daily focus practice uses existing local question banks, due reviews and a resumable bounded flow",()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const source=name=>stripTypeScriptTypes(read("teacher/"+name+".ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const load=(name,exports,dependencies={})=>Function(...Object.keys(dependencies),source(name)+"\nreturn {"+exports+"}")(...Object.values(dependencies));
 const quiz=load("selfStudyQuiz","validateQuiz,quizResult");
 const history=load("selfStudyHistory","emptyStudyHistory,recordStudyAnswer,dueStudyAnswers",quiz);
 const bank=load("topicCourseQuizzes","TOPIC_COURSE_QUIZZES");
 const listening=load("englishListening","ENGLISH_LISTENING_SETS");
 const order=load("grammarOrder","grammarOrderItem,shuffledGrammarChunks");
 const confusing=load("confusingWords","CONFUSING_WORDS_TOPICS");
 const api=load("focusPractice","focusCatalog,buildFocusRun,openFocusRun,decodeFocusRun,answerFocusRun,advanceFocusRun,nextFocusLevel,focusDay",{...history,...bank,...listening,...order,...confusing});
 const catalog=api.focusCatalog(),byId=new Map(catalog.map(item=>[item.question.id,item]));
 assert.equal(catalog.length,byId.size);
 assert.ok(catalog.every(item=>quiz.validateQuiz([item.question])));
 const now=Date.UTC(2026,11,16,4),empty=history.emptyStudyHistory();
 for(const level of ["A1","A2","B1","B2"]){
  const run=api.buildFocusRun(empty,level,now);
  assert.equal(run.ids.length,6);
  assert.deepEqual(run.ids.map(id=>byId.get(id).kind),["choice","listening","order","match","listening","choice"]);
  assert.equal(byId.get(run.ids[3]).pairs.length,2);
  assert.ok(run.ids.every(id=>byId.get(id).level===level));
  assert.ok(run.ids.filter(id=>byId.get(id).kind==="listening").every(id=>byId.get(id).transcript));
 }
 let run=api.buildFocusRun(empty,"A1",now);
 const first=byId.get(run.ids[0]);
 assert.equal(api.advanceFocusRun(run),run);
 assert.equal(api.answerFocusRun(run,-1,first),run);
 run=api.answerFocusRun(run,first.question.correctIndex,first);
 assert.equal(api.answerFocusRun(run,0,first),run);
 assert.deepEqual(api.decodeFocusRun(JSON.stringify(run)),run);
 assert.deepEqual(api.openFocusRun(run,empty,now+86400000),run);
 for(let i=0;i<6;i++){
  if(i>0){const item=byId.get(run.ids[i]);run=api.answerFocusRun(run,item.question.correctIndex,item)}
  run=api.advanceFocusRun(run,now);
 }
 assert.equal(run.index,6);
 assert.equal(api.nextFocusLevel(run),"A1");
 assert.equal(api.nextFocusLevel({...run,recentScores:[6]}),"A2");
 assert.equal(api.openFocusRun(run,empty,now),run);
 assert.equal(api.openFocusRun(run,empty,now+86400000).level,"A1");
 assert.equal(api.openFocusRun({...run,recentScores:[6]},empty,now+86400000).level,"A2");
 const placed=api.openFocusRun(null,empty,now,"B1");
 assert.equal(placed.level,"B1");
 assert.equal(placed.ids.length,6);
 assert.ok(placed.ids.slice(0,5).every(id=>byId.get(id).level==="B1"));
 assert.equal(byId.get(placed.ids[5]).level,"B2");
 assert.deepEqual(api.openFocusRun(placed,empty,now,"A2"),placed);
 assert.equal(api.nextFocusLevel({...run,recentScores:[0],answers:run.ids.map(id=>(byId.get(id).question.correctIndex+1)%byId.get(id).question.options.length),level:"B1"}),"A2");
 assert.equal(api.decodeFocusRun(JSON.stringify({...run,ids:Array(6).fill("invalid")})),null);
 assert.equal(api.decodeFocusRun(JSON.stringify({...run,answers:[99]})),null);
 const due=catalog.find(item=>item.kind==="listening"&&item.level==="B2");
 const wrong=(due.question.correctIndex+1)%due.question.options.length;
 const recorded=history.recordStudyAnswer(empty,due.question,wrong,"",now,[due.question],{index:0,answers:{[due.question.id]:wrong}});
 const review=api.buildFocusRun(recorded,"A1",now);
 assert.equal(review.ids[1],due.question.id);
 assert.ok(byId.get(review.ids[1]).transcript);
 const hub=read("pages/LearnSectionPage.tsx"),ui=read("teacher/FocusPractice.tsx");
 assert.match(hub,/focusOpen&&shownTarget==="英文"&&<QuickDialog/);
 assert.match(hub,/lazy\(\(\)=>import\("\.\.\/teacher\/FocusPractice"\)/);
 assert.match(ui,/saveCurrentStudyAnswer\(/);
 assert.match(ui,/state=\{\{phrase,language:"en"\}\}/);
 assert.doesNotMatch(ui,/useLiveSession|getUserMedia|fetch\(/);
});
