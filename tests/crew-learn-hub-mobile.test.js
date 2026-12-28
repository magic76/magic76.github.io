const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("Learn tab has exactly one primary recommendation and compact progress",()=>{
 const source=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(source,/<LearnSlimPrimaryAction target=\{shownTarget\}/);
 assert.match(read("web-spa/src/teacher/LearningFocusCard.tsx"),/<TodayLearningCard compact\/>/);
 assert.match(source,/className="learn-study-list"/);assert.match(source,/className="learn-slim-secondary"/);assert.match(source,/learnSlim\.sayGroup/);assert.match(source,/learnSlim\.studyGroup/);assert.match(source,/learnSlim\.practiceGroup/);
 assert.match(read("web-spa/src/pages/ChatSectionPage.tsx"),/className="crew-section-discover"/);
 assert.doesNotMatch(source,/section==="learn"&&<Link className="crew-section-card" to="\/teacher\/board"/);
});

test("Learning language changes the same teacher preference used by live",()=>{
 const source=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(source,/useTeacherStore\(s=>s\.targetLanguage\)/);
 const dialog=read("web-spa/src/components/RolePreferencesDialog.tsx");
 assert.match(source,/<RolePreferenceSummary/);
 assert.match(dialog,/TARGET_LANGUAGES\.map/);
 assert.match(dialog,/onChange=\{event=>s\.setTargetLanguage\(event\.target\.value\)\}/);
 assert.match(read("web-spa/src/teacher/LearningFocusCard.tsx"),/learningMaterialAvailable\("vocabulary",targetLanguage\)/);
});

test("Daily progress stays accessible in compact mode without duplicating large stats",()=>{
 const source=read("web-spa/src/teacher/TodayLearningCard.tsx");
 assert.match(source,/if\(compact\)return <section/);
 assert.match(source,/crew-today-progress-track/);
 assert.match(source,/role="progressbar"/);
 assert.match(source,/crew-today-compact-more/);
 assert.match(source,/getDailyGoalMinutes\(\)/);
 assert.match(source,/setDailyGoalMinutes\(next\)/);
 const css=read("web-spa/src/pages/crewSections.css");
 assert.match(css,/\.crew-section-learn \.crew-learn-tool-grid\{grid-template-columns:repeat\(2/);
 assert.match(css,/@media\(max-width:339px\)\{\.crew-section-learn \.crew-learn-tool-grid\{grid-template-columns:minmax\(0,1fr\)/);
});

test("Existing Learn center deep link redirects to the canonical dashboard",()=>{
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/path="learn" element=\{<Navigate to="\/learn" replace\/>\}/);
});


test("Learn removes duplicate secondary shortcuts while preserving canonical destinations and language gates",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx"),hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const me=read("web-spa/src/pages/MeSectionPage.tsx"),snapshot=read("web-spa/src/teacher/LearningSnapshot.tsx");
 assert.doesNotMatch(source,/crew-learn-secondary-links|speakingPath|crew-learn-three-minute/);
 assert.match(me,/<MyAccountGroups\/>/); assert.match(read("web-spa/src/pages/MyAccountGroups.tsx"),/to="\/settings"/);assert.doesNotMatch(me,/\/teacher\/reports/);
 assert.match(source,/to="\/teacher\/reports"/);
 assert.match(snapshot,/to="\/teacher\/reports"/);
 assert.doesNotMatch(source,/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?to="\/teacher\/live"[\s\S]*?<\/nav>/);
 const dialog=read("web-spa/src/pages/LearnHubDialog.tsx");
 assert.match(hub,/lazy\(\(\)=>import\("\.\/LearnHubDialog"\)\)/);
 assert.match(dialog,/target==="英文"\?\[\{to:"\/teacher\/vocabulary",icon:"cards"/);
 assert.match(dialog,/to="\/teacher\/textbook\?entry=camera"/);
 assert.match(dialog,/t\("lesson:textbook\.pickImagesAria"\)/);
 assert.match(dialog,/textbookFiles:files/);
 assert.match(dialog,/target!=="英文"&&study\.href/);
 assert.doesNotMatch(source,/to="\/teacher\/level-check"|tool=>tool.to==="\/teacher\/textbook"/);
 assert.match(source,/to="\/teacher\/phrasebook\?view=word-building"/);
 assert.match(hub,/learnHubHint=\{shownHint\}/);
 assert.match(dialog,/<LearnHubExtras tools=/);
});


test("Learn prioritizes teacher speaking and opens the daily dashboard only on demand",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const picker=read("web-spa/src/teacher/CurrentTeacherCard.tsx");
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 const focus=read("web-spa/src/teacher/LearningFocusCard.tsx");
 const extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 const entry=read("web-spa/src/teacher/LearningPlanEntry.tsx");
 assert.match(hub,/<LearningPlanEntry withTeacher learnHubHint=\{shownHint\} afterTeacher=\{content\}/);
 assert.match(entry,/<CurrentTeacherCard next=\{next\} mission=\{renderMission\?\.\(next\?\.continuation\?\?null\)\} learnHubHint=\{learnHubHint\}/);assert.match(entry,/Boolean\(result\),pending/);
 assert.match(hub,/className="learn-slim-secondary-links"[\s\S]*?setProgressOpen\(true\)/);
 assert.match(hub,/progressOpen&&<QuickDialog[\s\S]*?<LearningSnapshot compact\/>/);
 assert.match(picker,/<button[^>]+className="crew-learn-teacher-pick"[^>]+onClick=\{\(\)=>setPicker\(true\)\}/);
 assert.match(picker,/<TeacherProfilePicker onClose=\{closePicker\}/);
 assert.match(picker,/className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}/);
 assert.match(picker,/teacherHomeChoices\(learnHubHint!==undefined\?null:next,startPath,resume\)/);
 assert.match(picker,/const startPath="\/teacher\/live"/);
 assert.match(picker,/selected.id==="conversation"&&selected.href==="\/teacher\/live"\?\{learnAvatarBridge:teacher.id\}:undefined/);
 assert.match(picker,/saved&&saved.owner===\(account.user\?\.id\?\?null\)/);
 assert.match(picker,/\{resume&&<span className="crew-learn-resume"/);
 assert.match(picker,/crew-learn-teacher-portrait/);
 assert.match(tutor,/openTeacherPicker/);
 assert.doesNotMatch(focus,/TeacherAvatar/);
 assert.match(focus,/TodayLearningCard compact/);
 assert.match(extras,/to="\/teacher\/course"/);
 assert.match(css,/crew-learn-teacher-pick:focus-visible/);
 assert.match(css,/min-height:44px/);
});


test("Issue 811 reuses the existing plan and shows compact lesson/review counts",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const snapshot=read("web-spa/src/teacher/LearningSnapshot.tsx");
 assert.match(hub,/\{progressOpen&&<QuickDialog[\s\S]*?<LearningSnapshot compact\/>[\s\S]*?<\/QuickDialog>/);
 assert.match(snapshot,/COURSE_LESSONS\.length/);
 assert.match(snapshot,/dueDeckItems\(deck\)/);
 assert.match(snapshot,/to="\/teacher\/phrasebook\?view=review&due=1"/);
 assert.match(snapshot,/minHeight:100/);
 assert.match(snapshot,/minHeight:44/);
});


test("Vertical Learn tool cards override horizontal tracks and omit decorative arrows",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 assert.match(css,/\.crew-section-card>\.crew-section-card-copy\{grid-column:2;grid-row:1\}/);
 assert.match(css,/\.crew-section-learn \.crew-learn-tool\{[^}]*grid-template-columns:32px minmax\(0,1fr\)/);
 assert.match(css,/\.crew-learn-tool \.crew-section-card-copy\{gap:2px;overflow-wrap:anywhere\}/);
 assert.doesNotMatch(css,/\.crew-section-learn \.crew-learn-tool\{padding-bottom:34px\}/);
 assert.doesNotMatch(css,/crew-learn-tool-arrow/);
 const card=source.match(/tools\.filter\([^\n]*?\.map\(tool=><Link className="crew-section-card crew-learn-tool"[\s\S]*?<\/Link>/);
 assert.ok(card);
 assert.match(card[0],/crew-section-card-icon[\s\S]*crew-section-card-copy/);
 assert.doesNotMatch(source,/<Arrow\b|crew-learn-tool-arrow/);
 assert.doesNotMatch(source.slice(0,source.indexOf("export function")),/<Arrow\b/);
});

test("English scenarios have one material entry and retain AI course navigation",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx"),scenarios=read("web-spa/src/teacher/EnglishScenariosPage.tsx");
 assert.equal((source.match(/to="\/teacher\/scenarios"/g)||[]).length,1);
 assert.equal((source.match(/to="\/teacher\/course"/g)||[]).length,2);
 assert.match(source,/\{!englishSelfStudy&&!japaneseSelfStudy&&!chineseSelfStudy&&<Link className="crew-section-card crew-learn-scenario" to="\/teacher\/course"/);
 assert.match(source,/\{englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="\/teacher\/course"/);
 assert.ok(source.indexOf('tTeacher("hub.materials")')<source.indexOf('{englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/course"'));
 assert.doesNotMatch(source,/bestNextLesson|recommendedLesson|liveCourseHref/);
 assert.match(source,/tTeacher\("learn.course"\)/);
 assert.match(source,/tTeacher\("learn.courseDesc"\)/);
 assert.match(scenarios,/to="\/teacher\/course"/);
 const nav=source.match(/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<\/nav>/)[0];
 assert.doesNotMatch(nav,/to="\/teacher\/course"/);
});

test("Teacher shortcuts use distinct outlined SVGs with theme colors",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const nav=source.match(/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<\/nav>/)[0];
 assert.doesNotMatch(nav,/learn-speaking|hub\.speaking/);
 assert.match(source,/to="\/teacher\/scenarios"[^\n]*<Icon name="messages-square"\/>/);
 assert.match(nav,/<AiTalkLabEntry locale=\{locale\}\/>/);
 assert.doesNotMatch(nav,/\/teacher\/pronunciation|to="\/chat"/);
 assert.match(read("web-spa/src/pages/LearnStartCard.tsx"),/learnStartOption\(target,value,continuation\)/);
 assert.match(read("web-spa/src/labs/AiTalkLabEntry.tsx"),/<Icon name="learn-duet"\/>/);
 const icons=read("web-spa/src/components/Icon.tsx");
 for(const name of ["messages-square","audio-lines","book-open","learn-speaking","learn-duet","learn-pronunciation","learn-reading"])assert.ok(icons.includes('"'+name+'":'));
 const css=read("web-spa/src/pages/crewSections.css");
 const rule=css.match(/\.crew-section-card-icon svg\{([^}]+)\}/)[1];
 for(const style of ["fill:none","stroke:currentColor","stroke-linecap:round","stroke-linejoin:round"])assert.ok(rule.includes(style),style);
});

test("AI activities share one mobile grid and static route-specific colors",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 const nav=source.match(/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<\/nav>/)[0];
 assert.match(nav,/<AiTalkLabEntry locale=\{locale\}\/>/);
 assert.match(css,/@media\(max-width:700px\)\{\.crew-learn-teacher-shortcuts\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 for(const route of ["/teacher/textbook","/lab/ai-talk"])assert.ok(css.includes('a[href$="'+route+'"]{--learn-tile:'));
 assert.doesNotMatch(css,/crew-pronunciation-breathe/);
 assert.match(css,/\.crew-section-learn \.crew-learn-teacher-shortcuts \.crew-learn-tool\{[^}]*min-height:98px;[^}]*background:var\(--surface\)/);
 assert.match(css,/\.crew-section-learn \.crew-learn-teacher-shortcuts \.crew-section-card-icon\{[^}]*width:40px;height:40px;[^}]*background:var\(--learn-tile/);
 assert.match(css,/\.crew-learn-teacher-shortcuts \.crew-section-card-icon svg\{width:26px;height:26px;stroke-width:1\.8\}/);
 assert.match(css,/\.crew-section-learn \.crew-learn-teacher-shortcuts \.crew-learn-tool\{[^}]*grid-template-rows:auto auto;align-items:center;align-content:center;justify-items:center;text-align:center/);
 assert.match(css,/\.crew-learn-teacher-shortcuts \.crew-section-card-copy\{[^}]*justify-self:stretch;text-align:center/);
 assert.match(css,/\.crew-learn-teacher-shortcuts a:focus-visible/);
});

test("learning hub defers heavy progress and loads the single personalized recommendation only for assessed members",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 assert.doesNotMatch(hub,/from "\.\.\/teacher\/(LearningFocusCard|LearningSnapshot)"/);
 assert.match(hub,/lazy\(\(\)=>import\("\.\.\/teacher\/LearningSnapshot"\)/);
 assert.doesNotMatch(extras,/from "\.\.\/teacher\/(courseProgress|DailySelfStudyPanel)"/);
 const entry=read("web-spa/src/teacher/LearningPlanEntry.tsx");
 assert.doesNotMatch(extras,/courseProgress|recommendedLesson|bestNextLesson/);
 assert.match(entry,/if\(!key\|\|!owner\)return;[\s\S]*?import\("\.\/teacherCallMaterials"\)/);
 assert.match(entry,/const key=withTeacher&&result\?JSON\.stringify\(\[owner,locale,result,revision\]\):null/);
 assert.match(entry,/const next=key&&selection\?\.key===key\?selection\.lesson:null/); assert.doesNotMatch(entry,/<PersonalizedCoursePlanCard/);
 assert.doesNotMatch(extras,/DailySelfStudyPanel|crew-learn-daily-speaking/);
});

test("first speaking entry and core tools do not wait for optional picker, lesson translations or recommendations",()=>{
 const card=read("web-spa/src/teacher/CurrentTeacherCard.tsx"),extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 assert.match(card,/const TeacherProfilePicker=lazy\(\(\)=>import\("\.\/TeacherProfilePicker"\)/);
 assert.match(card,/\{picker&&<Suspense[^>]*[\s\S]*?<TeacherProfilePicker onClose=\{closePicker\}\/>/);
 assert.match(card,/<Link className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}>\s*<Icon name="mic"\/>/);
 assert.match(card,/try\{setScene\(localStorage\.getItem/);
 assert.doesNotMatch(extras,/useRouteNamespace\("lesson"\)|if\(!ready\)return null|from "\.\.\/teacher\/courseLocale"/);
 assert.doesNotMatch(extras,/courseProgress|courseLocale|recommendedLesson/);
 const rendered=extras.slice(extras.indexOf('return <section className="crew-learn-tools"'));
 assert.ok(rendered.indexOf('crew-learn-teacher-shortcuts')<rendered.indexOf('{structuredCourses}'));
 assert.doesNotMatch(rendered,/to="\/teacher\/live"/);
});

test("start speaking CTA bounds the direct microphone SVG and uses an outlined current-color icon",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 const rule=css.match(/\.crew-learn-teacher-start>svg\{([^}]+)\}/);
 assert.ok(rule);
 for(const property of ["width:20px","height:20px","flex:0 0 20px","fill:none","stroke:currentColor","stroke-linecap:round","stroke-linejoin:round"])assert.ok(rule[1].split(";").includes(property),property);
});

test("shared quick dialog opens and closes with bounded motion, native modal semantics and reduced-motion support",()=>{
 const dialog=read("web-spa/src/components/QuickDialog.tsx"),css=read("web-spa/src/components/quickDialog.css");
 assert.match(dialog,/dialog\.showModal\(\)/);
 assert.match(dialog,/aria-labelledby=\{titleId\}/);
 assert.match(dialog,/onCancel=\{event=>\{event\.preventDefault\(\);requestClose\(\)\}\}/);
 assert.match(dialog,/dataset\.closing="true"/);
 assert.match(dialog,/event\.animationName==="crew-quick-dialog-out"/);
 assert.match(dialog,/window\.setTimeout\(finish,200\)/);
 assert.match(dialog,/prefers-reduced-motion: reduce/);
 assert.match(dialog,/if\(focused\?\.isConnected\)focused\.focus\(\)/);
 assert.match(dialog,/document\.body\.style\.overflow=overflow/);
 assert.match(css,/\.crew-quick-dialog\[open\]\{[^}]*crew-quick-dialog-in 180ms/);
 assert.match(css,/\.crew-quick-dialog\[data-closing\]\{[^}]*crew-quick-dialog-out 140ms/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
 assert.match(css,/\.crew-quick-dialog-body\{[^}]*overflow:auto/);
});

test("teacher home recommends one action, with deliberate alternatives and safe resume scope",async()=>{
 const {teacherHomeChoices,selectTeacherHomeChoice}=await import("../web-spa/src/teacher/teacherHomeChoice.mjs");
 const course={href:"/teacher/live?lesson=grammar-1&mode=guided-course&plan=1",title:"Grammar",review:false};
 const ordinary="/teacher/live",scenario="/teacher/live?mission=hotel_checkin";
 for(const startPath of [ordinary,scenario])for(const next of [null,course])for(const resume of [false,true]){
  const choices=teacherHomeChoices(next,startPath,resume);
  const selected=selectTeacherHomeChoice(choices,null);
  assert.equal(selected.id,resume?"resume":next?"course":"conversation");
  if(!resume||startPath===scenario)assert.equal(selectTeacherHomeChoice(choices,"conversation").href,startPath);
  assert.equal(new Set(choices.map(c=>c.href)).size,choices.length,"no duplicate destinations");
  assert.equal(selectTeacherHomeChoice(choices,"missing"),selected);
  assert.equal(choices.some(c=>c.href===course.href),Boolean(next));
  assert.equal(choices.some(c=>c.id==="resume"),resume);
  if(startPath===scenario&&!resume)assert.equal(selectTeacherHomeChoice(choices,"free").href,"/teacher/live?intent=continue");
 }
 const card=read("web-spa/src/teacher/CurrentTeacherCard.tsx"),live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(card,/ready&&!loading&&!failed&&account\?\.enabled/);
 assert.match(card,/saved&&saved.owner===\(account.user\?\.id\?\?null\)/);
 assert.match(card,/personalMemoryEnabled\(\)\?String\(getPersonalMemoryEpoch\(\)\):null/);
 assert.match(card,/JSON.stringify\(\[teacher.id,targetLanguage,"",null,null,"",undefined\]\)/);
 const expression=live.match(/recoveryCaptionScope:homePhoto\.enteredWithPhoto\?"":(JSON\.stringify\(\[.*?\]\)),learningFeedback:/)[1];
 const scope=Function("profile","s","scene","p","fortuneKind","grammarId","news","return "+expression);
 const args=[{id:"emma"},{targetLanguage:"英文"},"",new URLSearchParams(),null,"",null];
 assert.equal(scope(...args),JSON.stringify(["emma","英文","",null,null,"",undefined]));
 assert.notEqual(scope(...args.slice(0,2),"Hotel",...args.slice(3)),scope(...args));
 assert.notEqual(scope(...args.slice(0,2),"Hotel",...args.slice(3)),scope(...args.slice(0,2),"Airport",...args.slice(3)));
 assert.match(card,/selection\?\.key===choiceKey\?selection.id:null/);
 assert.match(card,/choicesOpen&&<QuickDialog/);
 assert.doesNotMatch(card,/crew-learn-teacher-free|saved\.turns|writeCheckpoint/);
});

test("Learn first-screen teacher card keeps its compact 72px portrait and 48px primary action on phones",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 const card=css.match(/\.crew-learn-teacher-card\{([^}]+)\}/)[1];
 assert.match(card,/border:0;border-radius:var\(--koolo-radius\)/);
 assert.match(card,/background:linear-gradient\(135deg,/);
 const portrait=[...css.matchAll(/\.crew-learn-teacher-portrait\{([^}]+)\}/g)];
 assert.equal(portrait.length,2,"base portrait plus positioning in the horizontal intro");
 assert.match(portrait[1][1],/grid-column:1;grid-row:1\/3/);
 assert.doesNotMatch(portrait[1][1],/\b(?:width|height):/);
 assert.match(portrait[0][1],/width:72px;height:72px/);
 assert.match(portrait[0][1],/border-radius:var\(--koolo-radius-sm\)/);
 assert.match(portrait[0][1],/box-shadow:0 0 0 2px #dcd5ff/);
 const start=[...css.matchAll(/\.crew-learn-teacher-start\{([^}]+)\}/g)];
 assert.match(start[0][1],/min-height:48px/);
 assert.ok(start.slice(1).every(([,rule])=>!rule.includes("min-height")),"mobile must inherit the 48px target");
 assert.match(css,/\.crew-learn-teacher-card\{padding:9px 12px;gap:8px\}/);
 assert.match(css,/\.crew-learn-teacher-identity\{grid-template-columns:72px minmax\(0,1fr\) fit-content\(38%\);gap:8px\}/);
});

test("Learn disclosure uses lightweight artwork for the four existing learning destinations",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 for(const [route,name] of [["/lab/ai-talk","learn-duet"],["/teacher/textbook","learn-study"],["/teacher/level-check","learn-assessment"]]){
  assert.ok(css.includes('[href$="'+route+'"]{--learn-art:url("/assets/koolo-artwork/'+name+'.webp")}'));
 }
 assert.ok(css.includes('.crew-learning-plan-entry{--learn-art:url("/assets/koolo-artwork/learn-plan.webp")}'));
 for(const name of ["learn-duet","learn-study","learn-assessment","learn-plan"]){
  const bytes=fs.readFileSync(path.join(__dirname,"../assets/koolo-artwork",name+".webp"));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length<=120*1024);
 }
 assert.match(read("web-spa/src/teacher/LearningPlanEntry.tsx"),/result\?<strong>\{result\.level\}<\/strong>/);
});


test("Learn artwork and secondary cards remain readable in the two-column phone layout",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 assert.match(css,/\.crew-learn-teacher-card\[data-mission\]>\.crew-learn-teacher-intro\{display:grid;grid-template-columns:72px minmax\(0,1fr\) fit-content\(35%\)/);
 assert.match(css,/\.crew-section-learn \.crew-learn-tool-grid \.crew-learn-tool>\.crew-section-card-copy\{grid-column:1\/-1;grid-row:2\}/);
 assert.match(css,/\.crew-learn-scene-peek\{[^}]*grid-column:1;grid-row:1;[^}]*min-height:44px;width:100%;min-width:44px;height:100%;[^}]*background:transparent/);
 assert.match(css,/\.crew-learn-scene-strip\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.crew-learn-scene-dots\{grid-column:1;grid-row:2;display:flex;justify-content:center/);
 assert.doesNotMatch(css,/\.crew-learn-scene-peek\[data-scene=/);
 assert.match(css,/\.crew-learn-scene-dots button\{[^}]*width:44px;min-height:44px/);
 assert.match(css,/\.crew-learn-scene-art,\.crew-learn-mode-art\{[^}]*aspect-ratio:16\/9/);
 assert.match(css,/\.crew-learn-scene-art\{grid-column:1;grid-row:1;aspect-ratio:16\/9;max-height:240px/);
 assert.doesNotMatch(css,/\.crew-learn-scene-art,\.crew-learn-mode-art\{[^}]*mask-image/);
});


test("Teacher row keeps direct conversation, continuation and profile actions",()=>{
 const teacher=read("web-spa/src/teacher/CurrentTeacherCard.tsx"),css=read("web-spa/src/pages/learnHub.css");
 assert.match(teacher,/className="crew-learn-teacher-start" to=\{selected\.href\} state=\{avatarBridgeState\}/);
 assert.match(teacher,/hubActions\(selected\.href,avatarBridgeState\)/);assert.match(teacher,/learnHub\.openChat/);
 assert.match(teacher,/className="crew-learn-teacher-pick"[^>]+onClick=\{\(\)=>setPicker\(true\)\}/);
 assert.match(css,/crew-learn-hub-links/);assert.match(css,/min-height:44px/);
 assert.match(teacher,/className="crew-learn-mission-shortcut"[\s\S]*?<Arrow\/>/);
});

test("Learn secondary disclosure keeps only destinations that are not in Study or Practice",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx"),css=read("web-spa/src/pages/learnHub.css");
 assert.match(page,/<details className="learn-slim-secondary"><summary>[\s\S]*?learn-slim-chevron/);
 assert.match(page,/learnSlim\.specific/);
 for(const route of ["/teacher/course","/teacher/memory"])assert.ok(page.includes(route));
 assert.match(page,/learnHub\.pictures/);assert.match(page,/learnSlim\.progress/);assert.doesNotMatch(page,/lesson:voiceNotes\.(?:photo|title)/);assert.doesNotMatch(page,/VoiceNotes|captureOwner|camera\.current/);
 const notes=read("web-spa/src/pages/NotesPage.tsx"),wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(notes,/LearnCollectionWall target=/);assert.match(wall,/className="learn-collection-add"/);assert.match(wall,/<PhotoNoteClass target=\{target\} native=\{native\} openRequest=\{openRequest\}/);
 const secondary=page.slice(page.indexOf('<details className="learn-slim-secondary"'),page.indexOf('{panel&&'));
 assert.doesNotMatch(secondary,/to="\/teacher\/pronunciation"|to="\/teacher\/scenarios"|to="\/teacher\/vocabulary"/);
 assert.doesNotMatch(page,/learn-tutorial-track|learn-tutorial-card|learnSlim\.tutorials/);
 assert.match(css,/scroll-margin-bottom:calc\(96px \+ env\(safe-area-inset-bottom\)\)/);
 assert.match(css,/padding:8px 0 calc\(100px \+ env\(safe-area-inset-bottom\)\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("Learn paths and picture lesson use the updated names in both supported Chinese locales and English",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx");
 const entry=read("web-spa/src/teacher/PictureEnglishEntryCard.tsx");
 const course=read("web-spa/src/teacher/PictureEnglishPage.tsx");
 for(const locale of ["zh-TW","zh-CN","en"]){
  const teacher=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/teacher.json`));
  assert.ok(teacher.learnSlim.paths);
  assert.equal(teacher.learnSlim.myMaterial,locale==="en"?"AI Reading Tutor":locale==="zh-CN"?"AI 陪读":"AI 陪讀");
  assert.ok(teacher.learnSlim.myMaterialHint);
  assert.equal(teacher.learnSlim.pictureTitle,locale==="en"?"English Tips":locale==="zh-CN"?"英文小技巧":"英文小技巧");
 }
 assert.match(page,/learnSlim\.myMaterialHint/);
 assert.match(entry,/learnSlim\.pictureTitle/);
 assert.match(course,/PICTURE_ENGLISH_LESSONS\.length/);
 assert.doesNotMatch(entry,/畫面學英文|今天學一個詞/);
});

test("Learn Study entries are compact rows and preserve picture lesson progress",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx"),entry=read("web-spa/src/teacher/PictureEnglishEntryCard.tsx"),css=read("web-spa/src/pages/learnHub.css");
 assert.match(page,/className="learn-study-card" to="\/teacher\/textbook\?entry=camera"/);assert.match(page,/PictureEnglishEntryCard compactRow/);
 assert.match(entry,/className=\{"learn-slim-path-card picture-english-entry"\+\(compactRow\?/);assert.match(entry,/src=\{"\/images\/picture-english\/"\+lesson\.id\+"\.webp"\}/);assert.match(entry,/role="progressbar"/);assert.match(entry,/\{done\}/);
 assert.match(css,/learn-study-list>\.picture-english-entry/);assert.match(css,/grid-template-columns:36px minmax\(0,1fr\) 16px/);
});

test("Study and Practice icons have outlined styles and direct destinations",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx"),css=read("web-spa/src/pages/learnHub.css");
 for(const route of ["/teacher/pronunciation","/teacher/scenarios","/teacher/vocabulary"])assert.ok(page.includes('to="'+route+'"'));
 assert.match(page,/learnSlim\.practiceGroup/);assert.match(page,/learnSlim\.studyGroup/);
 assert.match(css,/learn-study-icon svg,\.crew-section-learn \.learn-practice-icon svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.doesNotMatch(page,/learn-tutorial-track|learn-tutorial-card/);assert.doesNotMatch(css,/learn-tutorial-track/);
});

test("Learn discovery shows the story first and both tips links play the same course",()=>{
 const src=name=>read("web-spa/src/"+name+".tsx");
 const hub=src("pages/LearnSectionPage");
 assert.ok(hub.indexOf("<PictureEnglishEntryCard compactRow")<hub.indexOf("<LearningPlanEntry withTeacher"));
 for(const view of [src("pages/LearnSlimPrimaryAction"),src("teacher/PictureEnglishEntryCard")]){
  assert.match(view,/pictureCourse\(/);
  assert.match(view,/picture-english\?lesson="\+\w+\.id\+"&mode=show"/);
 }
 const shelf=src("teacher/TheaterShelf");
 assert.match(shelf,/theaterPosition\(scenes\)/);
 assert.match(shelf,/scene.slug\+"\?mode=show"/);
 assert.match(shelf,/resolveScenarioStageTheme\(scene\)/);
 assert.match(shelf,/to="\/teacher\/scenarios"/);
});

test("The lazy theater shelf owns its horizontal layout and reserves scene space",()=>{
 const shelf=read("web-spa/src/teacher/TheaterShelf.tsx");
 const css=read("web-spa/src/teacher/theaterShelf.css");
 assert.match(shelf,/import "\.\/theaterShelf\.css"/);
 assert.match(css,/\.theater-strip\{[^}]*display:flex[^}]*overflow-x:auto/);
 assert.match(css,/\.theater-strip>a\{[^}]*flex:0 0 /);
 assert.match(css,/\.theater-still\{[^}]*position:relative[^}]*aspect-ratio:/);
 for(const [,asset] of css.matchAll(/url\("(\/images\/[^"]+)"\)/g)){
  assert.ok(fs.existsSync(path.join(__dirname,"../web-spa/public",asset)),asset);
 }
});
