const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");

const read=path=>fs.readFileSync(path,"utf8");

test("the vocabulary learner auto-advances correct answers but lets learners review incorrect ones",()=>{
 const src=read("web-spa/src/teacher/VocabularyPage.tsx");
 const answer=src.indexOf("function answer(");
 const next=src.indexOf("function nextQuestion(");
 const jsx=src.indexOf("return <div",next);
 assert.ok(answer>=0&&next>answer&&jsx>next);
 assert.match(src,/if\(answerLockRef\.current\|\|revealed\|\|showCompletion\)return/);
 assert.match(src,/answerLockRef\.current=true/);
 assert.match(src,/answerLockRef\.current=false/);
 assert.match(src,/recordPlacement\(word,correct,language\)/);
 assert.match(src,/incrementTodayVocabulary\(language\)/);
 assert.match(src,/recordVocab\(word\[0\],correct,language\)/);
 assert.match(src,/onClick=\{nextQuestion\}/);
 assert.match(src,/if\(correct\)\{/);
 assert.match(src,/autoNextTimeoutRef\.current=setTimeout/);
 assert.match(src,/advanceToQuestion\(nextPlacement\.score,nextDone\)/);
 assert.match(src,/advanceToQuestion\(nextPlacement\.score,nextDone\);\s*\},350\);/,"Correct answers advance after a brief 350ms confirmation");
 assert.match(src,/clearTimeout\(autoNextTimeoutRef\.current\)/);
 assert.match(src,/revealed&&picked!==word\[1\]&&<button/);
 assert.match(src,/\{revealed&&<div className="crew-learning-answer-feedback"/);
 // Revealed examples still render in full for every language; English words now open the coach.
 assert.match(src,/\{word\[2\]&&<p>\{language==="en"\?<TappableEnglishText text=\{word\[2\]\} highlight=\{word\[0\]\} onPickWord=\{w=>setCoachTarget\(\{word:w,ipa:vocabularyIpa\(w\),meaning:w===word\[0\]\.toLowerCase\(\)\?word\[1\]:undefined\}\)\}\/>:word\[2\]\}<\/p>\}/);
 assert.match(src,/<WordCoachModal target=\{coachTarget\} onClose=\{\(\)=>setCoachTarget\(null\)\}\/>/);
 assert.match(src,/\{word\[2\]&&<div className="crew-vocab-example-actions">/);
 assert.match(src,/setShowCompletion\(true\)/);
 assert.match(src,/setContinueAfterGoal\(true\)/);
 assert.match(src,/disabled=\{revealed\}/);
 assert.doesNotMatch(src,/window\.setTimeout\(\(\)=>\{setWord/);
});

test("tappable English example retains original text and selects an actual dictionary word",()=>{
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const {transformSync}=require("rolldown/experimental");
 const {stripTypeScriptTypes}=require("node:module");
 const {lookupWordPhones}=require("../web-spa/src/analytics/wordCoach.mjs");
 const ipaSource=read("web-spa/src/teacher/vocabularyIpa.ts").replace(/\bexport\s+/g,"");
 const dictionary=new Function(stripTypeScriptTypes(ipaSource)+"\nreturn VOCABULARY_IPA;")();
 const component=read("web-spa/src/teacher/WordCoachModal.tsx").split("export function TappableEnglishText")[1];
 assert.ok(component);
 const {code}=transformSync("TappableEnglishText.tsx","function TappableEnglishText"+component,{lang:"tsx",jsx:{runtime:"classic"}});
 const TappableEnglishText=new Function("React","lookupWordPhones","VOCABULARY_IPA",code+"\nreturn TappableEnglishText;")(React,lookupWordPhones,dictionary);
 const example="Think, zzzunlisted!";let picked="";
 const fragment=TappableEnglishText({text:example,highlight:"think",onPickWord:word=>{picked=word}});
 const html=renderToStaticMarkup(fragment);
 assert.equal(html.replace(/<[^>]*>/g,""),example);
 assert.match(html,/<button[^>]*class="wc-tappable"[^>]*><mark>Think<\/mark><\/button>/);
 assert.match(html,/<span>zzzunlisted<\/span>/);
 const button=React.Children.toArray(fragment.props.children).find(child=>child?.type==="button");
 assert.ok(button);
 let stopped=false;
 button.props.onClick({stopPropagation(){stopped=true}});
 assert.equal(picked,"think");assert.equal(stopped,true);
});

test("course track has featured next lesson and accessible expandable units instead of a long default list",()=>{
 const src=read("web-spa/src/teacher/CoursePage.tsx");
 assert.match(src,/nextUnlockedLesson\(track\.id\)/);
 assert.match(src,/role="group" aria-label=\{t\("course.selectTrack"\)\}/);
 assert.match(src,/aria-pressed=\{item\.id===track\.id\}/);
 assert.match(src,/<details className="crew-course-unit"/);
 assert.match(src,/open=\{expandedUnits\.includes\(unit\.id\)\}/);
 assert.match(src,/onToggle=\{event=>/);
 assert.match(src,/requested\?\.trackId===track\.id\?requested\.unitId/);
 assert.match(src,/const unlocked=lessonUnlocked\(lesson\.id\)/);
 assert.match(src,/return unlocked\s*\?<Link key=\{lesson\.id\}/);
 assert.match(src,/aria-disabled="true"/);
 assert.match(src,/localStorage\.setItem\(TRACK_KEY,id\)/);
 const css=read("web-spa/src/teacher/learningFlow.css");
 assert.match(css,/\.crew-course-track-tabs\{display:flex;[^}]*overflow-x:auto/);
 assert.match(css,/\.crew-learning-question \.quiz-list\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.crew-learning-question \.quiz-choice\{[^}]*min-height:96px/);
});

test("course completion uses local practice and keeps prior scores without generating new ones",()=>{
 const live=read("web-spa/src/teacher/LivePage.tsx")+"\n"+read("web-spa/src/teacher/TeacherLiveResults.tsx");
 const method=live.slice(live.indexOf(" const endAndReturn=async(preserve=false)=>{"),live.indexOf(" const sessionActive="));
 const stop=method.indexOf("await live.stop(true,preserve)");
 const save=method.indexOf("saveVoicePracticeProgress(course.id,saved.turns)");
 const finished=method.indexOf("setCourseResult({durationMs:");
 assert.ok(stop>=0&&save>stop&&finished>save);
 assert.match(method,/setEndingCourse\(true\)/);
 assert.doesNotMatch(live,/evaluateCourseSession|live\.evaluating|live\.course\.score|overall_score/);
 assert.match(live,/nextUnlockedLesson\(course\.trackId\)/);
 assert.match(live,/role="alert"/);
 const progress=read("web-spa/src/teacher/courseProgress.ts");
 assert.match(progress,/Math\.max\(old\.stars,stars\)/);
 assert.match(progress,/old\.completed\|\|stars>=1/);
 assert.match(progress,/data\[id\]=\{\.\.\.old,completed:true,lastCompletedTime:Date\.now\(\)\}/);
});

test("the new learning UI is localized in both existing languages",()=>{
 for(const language of ["en","zh-TW"]){
  const dict=JSON.parse(read("web-spa/src/i18n/locales/"+language+"/teacher.json"));
  for(const key of ["pickMeaning","nextQuestion","goalComplete","goalCompleteDesc","keepGoing"])
   assert.ok(dict.vocabulary[key],language+" vocabulary."+key);
  for(const key of ["nextLesson","continue","trackComplete","trackCompleteDesc","selectTrack","courseMap","progress"])
   assert.ok(dict.course[key],language+" course."+key);
 }
});

test("all Today entry points use the shared priority and do not invent duration",()=>{
 const focus=read("web-spa/src/teacher/LearningFocusCard.tsx");
 const next=read("web-spa/src/teacher/ContinueLearningCard.tsx");
 const planner=read("web-spa/src/teacher/learningCoordinator.ts");
 const course=read("web-spa/src/teacher/CoursePage.tsx");
 const hub=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(planner,/export function todayStep/);
 assert.match(planner,/learningMaterialAvailable\("vocabulary",targetLanguage\)&&dueVocabulary>0/);
 assert.match(planner,/if\(reviewFocus\)/);
 assert.match(planner,/learningMaterialAvailable\("vocabulary",targetLanguage\)&&practicedVocabularyToday===0&&unseenVocabulary>0/);
 assert.match(planner,/targetLanguage==="英文"&&nextLesson/);
 assert.match(planner,/lessonsForTrack\(nextLesson\.trackId\)\.findIndex/);
 assert.match(planner,/\/teacher\/course\?briefing=/);
 assert.match(planner,/to:"\/teacher\/live"/);
 assert.match(focus,/buildDailyLearningPlan\(\)/);
 assert.match(next,/buildDailyLearningPlan\(\)/);
 assert.match(course,/bestNextLesson\(\)\?\.trackId/);
 assert.match(focus,/className="crew-action-primary"/);
 assert.match(focus,/plan\?<Link className="crew-action-primary" to=\{plan\.action==="course"&&lesson&&!otherCourse\?liveCourseHref\(lesson\.id\):plan\.to\}/);
 assert.match(focus,/<button className="crew-action-primary"[^>]*disabled/);
 assert.doesNotMatch(focus,/to=\{plan\?\.to\|\|"\/teacher\/live"\}/);
 assert.match(focus,/<TodayLearningCard compact\/>/);
 assert.match(hub,/<LearnSlimPrimaryAction/);
 assert.doesNotMatch(focus,/suggestedTime|Suggested: 5 min|\/teacher\/roles\?mode=teacher"\s*:\s*"/);
});

test("course list separates opened material from real voice practice",()=>{
 const page=read("web-spa/src/teacher/CoursePage.tsx"),progress=read("web-spa/src/teacher/courseProgress.ts");
 assert.match(page,/useManualStudyMarks\("en-course-reading",ready&&!otherLanguage\?briefing\?\.id\?\?null:null\)/);
 assert.match(page,/<ManualStudyStatus marks=\{reading\} id=\{lesson.id\}/);
 assert.match(page,/progress.completed&&/);
 assert.match(progress,/function lessonUnlocked\(id:string\)\{\s*return Boolean\(courseLesson\(id\)\)/);
 assert.match(progress,/list.find\(lesson=>!done\(lesson.id\)\)/);
 assert.match(progress,/completedVoiceExchanges\(turns\)<1/);
});
