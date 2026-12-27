const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("Japanese self-study contains 60 distinct authored lessons in the six promised groups",async()=>{
 const {JAPANESE_LESSONS:lessons}=await import("../web-spa/src/teacher/japaneseLessons.mjs");
 assert.equal(lessons.length,60);
 assert.equal(new Set(lessons.map(x=>x.id)).size,60);
 for(const [group,count] of [["kana",10],["grammar",18],["travel",12],["daily",8],["vocab",6],["reading",6]])assert.equal(lessons.filter(x=>x.group===group).length,count);
 for(const lesson of lessons){
  for(const lang of ["zh","en","ja"]){assert.ok(lesson.title[lang]);assert.ok(lesson.explanation[lang])}
  assert.ok(lesson.examples.length>=2);
  for(const example of lesson.examples){assert.equal(example.length,3);assert.ok(example.every(Boolean));assert.match(example[0],/[ぁ-ヿ一-龯]/)}
  assert.equal(Boolean(lesson.kana),lesson.group==="kana");
 }
});
test("Japanese materials are lazy, explicitly scoped and reuse Japanese speech and existing AI entry points",()=>{
 const app=read("App.tsx"),hub=read("pages/LearnHubExtras.tsx"),learn=read("pages/LearnSectionPage.tsx"),page=read("teacher/JapaneseLessonsPage.tsx");
 assert.match(app,/lazy\(\(\)=>import\("\.\/teacher\/JapaneseLessonsPage"\)/);
 assert.ok(app.includes('path="japanese/:slug"'));
 assert.ok(hub.includes('target==="日文"'));
 for(const group of ["kana","grammar","travel","daily","vocab","reading"])assert.ok(hub.includes('"/teacher/japanese/'+group+'"'));
 assert.ok(!hub.includes("japaneseLessons.mjs"));
 assert.match(learn,/<RolePreferenceSummary role="teacher"\/>/);
 assert.match(learn,/shownTarget==="英文"\?/);assert.match(learn,/"\/teacher\/japanese"/);
 assert.match(learn,/<LearningPlanEntry withTeacher learnHubHint=\{shownHint\} afterTeacher=\{content\}/);
 const entry=read("teacher/LearningPlanEntry.tsx"),dialog=read("pages/LearnHubDialog.tsx");
 assert.match(entry,/isEnglishPlacement\(ready\?language:"英文"\)/);
 assert.match(entry,/<CurrentTeacherCard mission=\{renderMission\?\.\(null\)\} learnHubHint=\{learnHubHint\}/);
 assert.match(dialog,/learnStartOption\(target,"scenario",continuation\)/);
 assert.match(dialog,/learnStartOption\(target,"study",continuation\)/);
 assert.match(dialog,/target==="日文"&&item\("\/teacher\/japanese\/restaurant"/);
 assert.match(dialog,/target==="日文"&&item\("\/teacher\/japanese\/travel",t\("hub\.japaneseTravel"\)/);
 assert.match(read("teacher/coursePlacement.ts"),/export const isEnglishPlacement=.*?\/\^\(英文\|英語\|英语\|english\|en\(\?:\[-_\]\(\?:us\|gb\)\)\?\)\$\/i\.test\(language\.trim\(\)\)/);
 assert.match(hub,/const japaneseSelfStudy=clientReady&&target==="日文";/);
 assert.match(hub,/\{japaneseSelfStudy&&\[\{to:"\/teacher\/japanese\/kana"/);
 assert.doesNotMatch(learn,/setTargetLanguage|\["英文","日文"\]\.map/);
 assert.match(learn,/useTeacherStore\(s=>s\.targetLanguage\)/);
 assert.match(dialog,/target==="英文"\?\[\{to:"\/teacher\/vocabulary"/);
 assert.match(app,/<LearningLanguageGate pathname=\{pathname\}\/>/);
 assert.match(read("onboarding/LearningLanguageGate.tsx"),/if\(applySelection&&draft!==target\)setTargetLanguage\(draft\)/);
 assert.match(read("components/ConversationPreferences.tsx"),/open&&<Suspense[^>]*[\s\S]*?<RolePreferencesDialog role=\{role\}/);
 assert.match(read("components/RolePreferencesDialog.tsx"),/s\.setTargetLanguage\(event\.target\.value\)/);
 assert.match(read("pages/SettingsPage.tsx"),/setTarget=useTeacherStore\(s=>s\.setTargetLanguage\)/);
 assert.ok(page.includes('speakLearningText(text,"ja")'));
 assert.ok(page.includes('state={{phrase:jp,language:"ja"}}'));
 assert.ok(page.includes('setTargetLanguage("日文")'));
 assert.ok(page.includes('navigate("/teacher/live?intent=review&material=ja:"+encodeURIComponent(lesson.id))'));
 assert.ok(page.includes('useManualStudyMarks("ja-lessons",lesson?.id??null)'));
 assert.doesNotMatch(page,/useLiveSession|getUserMedia|fetch\(/);
});
test("P1 preserves original P0 lesson IDs and includes real reading passages and suggested answers",async()=>{
 const {JAPANESE_LESSONS:lessons}=await import("../web-spa/src/teacher/japaneseLessons.mjs");
 assert.deepEqual(lessons.slice(0,40).map(x=>x.id),["hira-1","hira-2","hira-3","kata-1","kata-2","kata-3","voicing","yoon","long","small-tsu","desu","questions","kosoa","wa-ga","wo","ni-de","no-mo","masu","negative","past","i-adj","na-adj","exist","te-form","request","permission","want","invitation","airport","train","directions","hotel","hotel-help","ramen","restaurant","convenience","shopping","payment","pharmacy","help"]);
 for(const material of lessons.filter(x=>x.group==="reading")){
  assert.ok(material.examples[0][0].length>=45,material.id);
  assert.ok(material.examples[1][0].length>0,material.id);
  assert.ok(material.explanation.ja.includes("答え")||material.explanation.ja.includes("練習")||material.explanation.ja.includes("読み取り"),material.id);
 }
 const page=read("teacher/JapaneseLessonsPage.tsx");
 assert.match(page,/lesson\.group==="reading"&&index>0\?<details/);
 assert.match(page,/lesson\.group==="reading"&&index===0\?<details/);
 assert.ok(page.includes('state={{phrase:jp,language:"ja"}}'));
});

test("kana characters and rows share playback and selected character uses existing pronunciation route",()=>{
 const page=read("teacher/JapaneseLessonsPage.tsx"),css=read("teacher/learningFlow.css");
 assert.ok(page.includes('void toggle(id,kana)'));
 assert.ok(page.includes('play("kana-"+index,row)'));
 assert.ok(page.includes('state={{phrase:selectedKana,language:"ja"}}'));
 assert.ok(page.includes('aria-pressed={activeId===id}'));
 assert.ok(page.includes('{!slug&&<p>{copy.intro}</p>}'));
 assert.match(css,/crew-kana-character\{min-width:44px;min-height:44px/);
});

test("First hiragana lesson guides the original first example playback without starting AI",async()=>{
 const {JAPANESE_LESSONS:lessons}=await import("../web-spa/src/teacher/japaneseLessons.mjs");
 const first=lessons.find(x=>x.id==="hira-1");assert.equal(first.title.zh,"平假名：あ・か・さ行");assert.equal(first.examples[0][0],"あさ");assert.equal(lessons[lessons.indexOf(first)+1].id,"hira-2");
 const page=read("teacher/JapaneseLessonsPage.tsx");
 assert.match(page,/firstStep=lesson.id==="hira-1"&&lesson.group==="kana"/);
 assert.match(page,/\{firstStep&&<p className="crew-study-first-step" id="crew-kana-first-step">\{t\("kanaFirstStep"\)\}/);
 assert.match(page,/play\("example-"\+index,jp,firstStep&&index===0\)/);
 assert.match(page,/slowLabel=\{first\?\(activeId===id\?copy.stop:t\("kanaFirstPlay"\)\):undefined\} onClick=\{\(\)=>void toggle\(id,text\)\}/);
 assert.match(page,/\{!firstStep&&<><p>\{lesson.explanation\[key\]\}<\/p>\{kanaPractice\}<\/>\}/);
 assert.match(page,/\{firstStep&&<><p>\{lesson.explanation\[key\]\}<\/p>\{kanaPractice\}<\/>\}/);
 assert.ok(page.indexOf('id="crew-kana-first-step"')<page.indexOf('play("example-"+index,jp,firstStep&&index===0)'));
 assert.ok(page.indexOf('play("example-"+index,jp,firstStep&&index===0)')<page.indexOf('{firstStep&&<><p>'));
 assert.match(page,/to=\{root\+"\/"\+next.id\}/);
 assert.doesNotMatch(page,/useEffect\([^;]*\b(?:toggle|speakLearningText|practice)\(/);
});

test("first kana lesson offers a tap-first five-kana challenge using the lesson playback owner",()=>{
 const page=read("teacher/JapaneseLessonsPage.tsx"),ui=read("teacher/KanaTouchChallenge.tsx");
 assert.match(page,/firstStep&&<KanaTouchChallenge locale=\{locale\} activeId=\{activeId\} toggle=\{toggle\}/);
 assert.ok(page.indexOf("<KanaTouchChallenge")<page.indexOf('id="crew-kana-first-step"'));
 assert.match(ui,/\[\["あ","a"\],\["い","i"\],\["う","u"\],\["え","e"\],\["お","o"\]\]/);
 assert.match(ui,/if\(i!==target\)\{setWrong\(i\);return\}/);
 assert.match(ui,/if\(!correct\)return/);
 assert.match(ui,/disabled=\{revealed.length!==kana.length\}/);
 assert.doesNotMatch(ui,/useLiveSession|localStorage|getUserMedia|fetch\(/);
});
