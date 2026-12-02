const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("Learn tab has exactly one primary recommendation and compact progress",()=>{
 const source=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(source,/<LearningFocusCard\/>/);
 assert.match(read("web-spa/src/teacher/LearningFocusCard.tsx"),/<TodayLearningCard compact\/>/);
 assert.match(source,/crew-learn-tool-grid/);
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
 assert.match(css,/\.crew-section-learn \.crew-learn-tool-grid\{grid-template-columns:repeat\(4/);
 assert.match(css,/@media\(max-width:700px\)\{\.crew-section-learn \.crew-learn-tool-grid\{grid-template-columns:repeat\(2/);
});

test("Existing Learn center deep link redirects to the canonical dashboard",()=>{
 const app=read("web-spa/src/App.tsx");
 assert.match(app,/path="learn" element=\{<Navigate to="\/learn" replace\/>\}/);
});


test("Friend speaking remains a compact secondary link with language-gated destinations and bounded icons",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 const nav=source.match(/<nav className="crew-learn-secondary-links"[\s\S]*?<\/nav>/);
 assert.ok(nav);
 for(const [destination,icon] of [['to={speakingPath}','chat'],['to="/teacher/reports"','history'],['to="/settings#settings-learning"','settings']]){
  assert.ok(nav[0].includes(destination+'><Icon name="'+icon+'"/><span>'));
 }
 // Three static entries plus up to two language-dependent tool links.
 assert.equal((nav[0].match(/<Link /g)||[]).length,4);
 assert.match(nav[0],/tools\.filter\(tool=>tool\.to==="\/teacher\/textbook"\|\|\(englishSelfStudy&&tool\.to==="\/teacher\/pronunciation"\)\)\.map\(tool=><Link key=\{tool\.to\} to=\{tool\.to\}/);
 assert.match(source,/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?to="\/teacher\/live"[\s\S]*?to="\/teacher\/course"[\s\S]*?<\/nav>/);
 assert.match(source,/<Link className="crew-section-card crew-learn-tool" to="\/teacher\/reading-library"><span className="crew-section-card-icon"><Icon name="book"/);
 assert.doesNotMatch(nav[0],/\/teacher\/course/);
 assert.doesNotMatch(source,/className="crew-learn-three-minute"/);
 assert.match(css,/\.crew-learn-secondary-links a\{display:inline-flex;align-items:center;gap:6px;min-height:44px/);
 assert.match(css,/\.crew-learn-secondary-links a svg\{display:block;width:18px;height:18px;flex:0 0 18px;stroke:currentColor;fill:none/);
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 // Base learning cards are language-gated; listening/phrasebook and board
 // now live in dedicated extras rather than duplicate global navigation entries.
 for(const [route,icon] of [['vocabulary','cards'],['pronunciation','mic'],['textbook','book']]){
  assert.ok(hub.includes('to:"/teacher/'+route+'",icon:"'+icon+'"'));
 }
 assert.match(source,/to="\/teacher\/phrasebook\?view=listening"/);
 assert.match(hub,/LearnHubExtras tools=\{learnTools\.filter\(tool=>learningRouteAvailable\(tool\.to,shownTarget\)\)\}/);
 assert.match(hub,/<p className="meta crew-learn-native-help" role="note">\{shownHint\}<\/p>/);
});


test("Learn prioritizes teacher speaking and keeps the daily dashboard collapsed",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const picker=read("web-spa/src/teacher/CurrentTeacherCard.tsx");
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 const focus=read("web-spa/src/teacher/LearningFocusCard.tsx");
 const extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 assert.ok(hub.indexOf("<CurrentTeacherCard/>")<hub.indexOf("<LearnHubExtras tools="));
 assert.ok(hub.indexOf("<LearnHubExtras tools=")<hub.indexOf("<LearningFocusCard/>"));
 assert.ok(hub.indexOf("<LearningFocusCard/>")<hub.indexOf("<LearningSnapshot compact/>"));
 assert.match(hub,/<details className="crew-learn-progress-details" onToggle=\{event=>setProgressOpen\(event.currentTarget.open\)\}>/);
 assert.match(hub,/\{progressOpen&&<div className="crew-learn-progress-content">/);
 assert.match(hub,/<summary>\{tTeacher\("my\.kicker"\)\}<\/summary>/);
 assert.match(picker,/<button[^>]+className="crew-learn-teacher-pick"[^>]+onClick=\{\(\)=>setPicker\(true\)\}/);
 assert.match(picker,/<TeacherProfilePicker onClose=\{closePicker\}/);
 assert.ok(picker.includes('className="crew-learn-teacher-start" to={startPath}'));
 assert.match(picker,/const startPath="\/teacher\/live"/);
 assert.ok(picker.includes('t("tutor.start",{name:teacher.name})'));
 assert.match(picker,/<div className="crew-learn-teacher-identity">[\s\S]*?teacher\.name[\s\S]*?crew-learn-teacher-pick[\s\S]*?<\/div>\s*<Link className="crew-learn-teacher-start"/);
 assert.match(picker,/crew-learn-teacher-identity/);
 assert.ok(css.includes('.crew-learn-teacher-start{display:flex'));
 assert.ok(css.includes('min-height:48px'));
 assert.doesNotMatch(picker,/crew-learn-teacher-actions/);
 assert.match(picker,/crew-learn-teacher-portrait/);
 assert.doesNotMatch(picker,/className="kicker"/);
 assert.match(tutor,/openTeacherPicker/);
 assert.doesNotMatch(focus,/TeacherAvatar/);
 assert.match(focus,/TodayLearningCard compact/);
 assert.ok(extras.includes('to="/teacher/course"'));
 assert.ok(!extras.includes('to="/teacher"'));
 assert.match(css,/crew-learn-teacher-pick:focus-visible/);
 assert.match(css,/min-height:44px/);
});


test("Issue 811 reuses the existing plan and shows compact lesson/review counts",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const snapshot=read("web-spa/src/teacher/LearningSnapshot.tsx");
 assert.match(hub,/<details className="crew-learn-progress-details"[^>]*>[\s\S]*?\{progressOpen&&<div[\s\S]*?<LearningFocusCard\/>\s*<LearningSnapshot compact\/>[\s\S]*?<\/details>/);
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

test("Scenario lessons have one independent full-width entry before the practice grid",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const css=read("web-spa/src/pages/crewSections.css");
 assert.match(source,/<Link className="crew-section-card crew-learn-scenario" to="\/teacher\/course">[\s\S]*?learn\.courseDesc[\s\S]*?<\/Link>/);
 // One browse link and one mutually exclusive fallback in structured courses;
 // the teacher shortcut is a separate deliberate navigation entry.
 const structured=source.slice(source.indexOf("const structuredCourses="),source.indexOf("return <section"));
 assert.equal((structured.match(/to="\/teacher\/course"/g)||[]).length,2);
 assert.equal((source.match(/to="\/teacher\/course"/g)||[]).length,3);
 assert.match(source,/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<Link to="\/teacher\/course"><Icon name="messages-square"\/>[\s\S]*?<\/nav>/);
 assert.match(source,/\{lesson&&<div className="crew-live-course-recommendation"/);
 assert.match(source,/\{!lesson&&<Link className="crew-section-card crew-learn-scenario"/);
 assert.ok(source.indexOf("crew-learn-scenario")<source.indexOf("crew-learn-tool-grid"));
 assert.match(css,/\.crew-section-learn \.crew-learn-scenario\{grid-template-columns:40px minmax\(0,1fr\)/);
});

test("Teacher shortcuts use distinct outlined SVGs with theme colors",()=>{
 const source=read("web-spa/src/pages/LearnHubExtras.tsx");
 const nav=source.match(/<nav className="crew-learn-teacher-shortcuts"[\s\S]*?<\/nav>/)[0];
 assert.ok(nav.includes('<Icon name="mic"/>'));
 assert.ok(nav.includes('<Icon name="messages-square"/>'));
 assert.ok(nav.includes('tool.to==="/teacher/pronunciation"?"audio-lines":"book-open"'));
 const icons=read("web-spa/src/components/Icon.tsx");
 for(const name of ["messages-square","audio-lines","book-open"])assert.ok(icons.includes('"'+name+'":<'));
 const css=read("web-spa/src/pages/crewSections.css");
 const rule=css.match(/\.crew-learn-teacher-shortcuts a svg,\.crew-learn-daily-speaking svg\{([^}]+)\}/)[1];
 for(const style of ["fill:none","stroke:currentColor","stroke-width:1.8","stroke-linecap:round","stroke-linejoin:round","background:var(--accent-soft)"])assert.ok(rule.includes(style),style);
});

test("only the existing AI pronunciation entry receives the featured frame",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 assert.match(css,/\.crew-learn-teacher-shortcuts a\[href\$="\/teacher\/pronunciation"\]/);
 assert.match(css,/\.crew-learn-tool\[href\$="\/teacher\/pronunciation"\]\{[^}]*border-color:var\(--accent\)/);
});

test("AI pronunciation breathes only its decorative border and respects reduced motion",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 const frame=css.match(/\.crew-section-learn :is\(\.crew-learn-teacher-shortcuts a,\.crew-learn-tool\)\[href\$="\/teacher\/pronunciation"\]::after\{([^}]+)\}/)?.[1];
 assert.ok(frame);
 for(const declaration of ["position:absolute","border-radius:inherit","pointer-events:none","animation:crew-pronunciation-breathe 3s ease-in-out infinite"])assert.ok(frame.includes(declaration),declaration);
 assert.match(css,/@keyframes crew-pronunciation-breathe\{0%,100%\{opacity:\.15\}50%\{opacity:\.75\}\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\s*\.crew-section-learn :is\(\.crew-learn-teacher-shortcuts a,\.crew-learn-tool\)\[href\$="\/teacher\/pronunciation"\]::after\{animation:none;opacity:\.35\}/);
});

test("learning hub defers heavy progress, course recommendation and daily study modules",()=>{
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 const extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 assert.doesNotMatch(hub,/from "\.\.\/teacher\/(LearningFocusCard|LearningSnapshot)"/);
 assert.match(hub,/lazy\(\(\)=>import\("\.\.\/teacher\/LearningFocusCard"\)/);
 assert.match(hub,/lazy\(\(\)=>import\("\.\.\/teacher\/LearningSnapshot"\)/);
 assert.doesNotMatch(extras,/from "\.\.\/teacher\/(courseProgress|DailySelfStudyPanel)"/);
 assert.match(extras,/useEffect\(\(\)=>\{[\s\S]*?import\("\.\.\/teacher\/courseProgress"\)/);
 assert.match(extras,/lazy\(\(\)=>import\("\.\.\/teacher\/DailySelfStudyPanel"\)/);
 assert.match(extras,/<Suspense fallback=\{[\s\S]*?englishSelfStudy&&<DailySelfStudyPanel/);
});
