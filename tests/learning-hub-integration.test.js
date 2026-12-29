const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("study navigation keeps original routes and shares the same collection",()=>{
 const nav=read("teacher/LearningStudyNav.tsx"),hub=read("pages/LearnSectionPage.tsx"),extras=read("pages/LearnHubExtras.tsx"),phrases=read("teacher/PhrasebookPage.tsx");
 for(const route of ["/teacher/vocabulary","/teacher/phrasebook","/teacher/phrasebook?view=word-building","/teacher/phrasebook?view=review"])assert.ok(nav.includes(route));
 const practice=hub.slice(hub.indexOf('className="learn-practice-grid"'),hub.indexOf('className="learn-slim-secondary"'));
 const english=practice.split('shownTarget==="英文"?<>')[1]?.split("</>:")[0];
 assert.ok(english,"only the English practice group should link to the English study decks");
 assert.deepEqual([...english.matchAll(/<Link [^>]*to="([^"]+)"/g)].map(m=>m[1]),["/teacher/vocabulary","/teacher/phrasebook","/teacher/phrasebook?view=review"]);
 assert.ok(practice.includes('to="/teacher/japanese/vocab"'));
 assert.doesNotMatch(practice,/mode=(?:speed|choice|context)/);
 assert.ok(extras.includes('to="/teacher/phrasebook?view=review&due=1"'));
 assert.ok(phrases.includes('to="/teacher/phrasebook?view=review"'),"all saved items remain accessible from direct due review");
 assert.ok(phrases.includes("dueOnly?dueDeckItems(items)"));
 assert.ok(phrases.includes('view==="word-building"'));
 assert.ok(phrases.includes('view==="listening"&&!params.get("set")'));
 assert.ok(!nav.includes("view=listening"));
 assert.ok(read("teacher/VocabularyPage.tsx").includes('category="vocab"'));
 assert.ok(read("teacher/CourseBriefing.tsx").includes("SaveStudyItem"));
 assert.ok(read("teacher/TopicCourseMaterial.tsx").includes("SaveStudyItem"));
 assert.ok(nav.includes("readLearningDeck();"));
 assert.ok(nav.includes("existing.some("));
 assert.ok(read("teacher/LearningSnapshot.tsx").includes("view=review&due=1"));
 assert.ok(!read("pages/MeSectionPage.tsx").includes("view=review"));
});

 test("English learning hub prioritizes teacher interaction and groups self-study materials",()=>{
 const hub=read("pages/LearnHubExtras.tsx");
 assert.match(hub,/englishSelfStudy=!clientReady\|\|target==="英文"/);
 const rendered=hub.slice(hub.indexOf('return <section className="crew-learn-tools"'));
 assert.doesNotMatch(hub,/topicHeading|crew-learn-secondary-links/);
 assert.doesNotMatch(hub,/debateAllowed|useAiTalkLabAccess|useAiTalkAvailability/);
 const ai=rendered.indexOf("hub.ai"),study=rendered.indexOf("hub.materials"),mine=rendered.indexOf("hub.myLearning");
 assert.ok(ai>=0&&study>ai&&mine>study);
 assert.equal((rendered.match(/<h2>/g)||[]).length,3);
 assert.match(rendered,/englishSelfStudy&&<Link[^>]+to="\/teacher\/scenarios"/);
 assert.equal((rendered.match(/to="\/teacher\/course"/g)||[]).length,1);
 assert.match(rendered,/\{englishSelfStudy&&<Link[^>]+to="\/teacher\/course"/);
 assert.match(read("teacher/EnglishScenariosPage.tsx"),/to="\/teacher\/course"/);
 assert.match(rendered,/crew-learn-teacher-shortcuts/);
 assert.doesNotMatch(rendered,/DailySelfStudyPanel|crew-learn-daily-speaking/);
 for(const heading of ["hub.ai","hub.materials","hub.myLearning"])assert.ok(rendered.includes(heading));
 assert.doesNotMatch(hub,/免費專題教室|免費自主練習|Free topic lessons|Free self-study/);
 assert.match(rendered,/\{structuredCourses\}/);
 assert.match(rendered,/tool\.to!=="\/teacher\/textbook"/);
 assert.doesNotMatch(rendered,/tool\.to==="\/teacher\/pronunciation"|to="\/chat"/);
 assert.doesNotMatch(rendered,/to="\/teacher\/(?:mixed-quiz|english-games|english-tools|irregular-verbs|confusing-words|pronunciation-practice|workplace-english)/);
 assert.doesNotMatch(hub,/bestNextLesson|recommendedLesson|liveCourseHref/);
 assert.match(rendered,/tTeacher\("hub.materials"\)[\s\S]*?englishSelfStudy&&<Link[^>]+to="\/teacher\/course"/);
 assert.match(rendered,/tTeacher\("learn.course"\)/);
 assert.match(rendered,/to=\{"\/teacher\/course\/"\+topic\.id\}/);
 });

test("learning hub exposes Japanese UI copy without changing study routes",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),section=read("pages/LearnSectionPage.tsx");
 const ja=JSON.parse(read("i18n/locales/ja/teacher.json")).hub;
 for(const [key,label] of Object.entries({ai:"AIと一緒に学ぶ",materials:"学習教材",englishGrammar:"英文法",englishWriting:"ライティング・投稿",myLearning:"マイ学習",scenarios:"場面別リスニング・読解クイズ",wordBuilding:"単語の成り立ち",saved:"保存した教材と復習"})){
  assert.ok(hub.includes(key),key);assert.equal(ja[key],label);
 }
 assert.match(section,/LearnHubDialog/);
 assert.match(read("pages/LearnHubDialog.tsx"),/t\("hub.words"\)/);
 assert.equal(ja.words,"単語・フレーズ");
 assert.ok(read("teacher/VocabularyPage.tsx").includes("間違えやすい英単語"));
 const debate=read("labs/AiTalkLabEntry.tsx");
 const aiTalk=JSON.parse(read("i18n/locales/ja/lesson.json")).aiTalk;
 assert.equal(aiTalk.title,"2人のAIと会話");
 assert.equal(aiTalk.entryDesc,"聞いてから会話に参加");
 assert.match(debate,/t\("aiTalk\.title",\{lng:locale\}\)/);
 assert.match(debate,/t\("aiTalk\.entryDesc",\{lng:locale\}\)/);
 assert.match(debate,/to="\/lab\/ai-talk"/);
 for(const [file,label] of [["TopicCourseMaterial.tsx","解答例を見る"],["EnglishScenariosPage.tsx","会話をすべて再生"],["ConfusingWordsPage.tsx","使い分け"],["SelfStudyQuiz.tsx","次の問題"],["WritingPracticePanel.tsx","セルフチェック"],["ReadingLibraryPage.tsx","この教材で音読する"]])assert.ok(read("teacher/"+file).includes(label),file);
});

test("optional teacher follow-up uses the existing review entry and only curated topics or actual mistakes",()=>{
 const quiz=read("teacher/SelfStudyQuiz.tsx"),follow=read("teacher/StudyTeacherFollowUp.tsx");
 assert.match(quiz,/teacherTopic&&<StudyTeacherFollowUp/);
 assert.match(quiz,/result\.incorrect\.includes\(item\.id\)/);
 assert.match(follow,/target!=="英文"/);
 assert.match(follow,/queueReviewFocus\(target,note\)/);
 assert.match(follow,/navigate\("\/teacher\/live\?intent=review"\)/);
 assert.match(follow,/onClick=\{start\}/);
 assert.doesNotMatch(follow,/fetch\s*\(|useLiveSession|getUserMedia|trackUsageEvent/);
 for(const file of ["TopicCourseMaterial.tsx","EnglishScenariosPage.tsx","ReadingComprehensionPanel.tsx","MixedQuizPage.tsx"])assert.match(read("teacher/"+file),/teacherTopic=\{/);
});

test("consolidated materials are discoverable by skill without duplicate hub cards",()=>{
 const grammar=read("teacher/CoursePage.tsx"),vocab=read("teacher/VocabularyPage.tsx"),scenarios=read("teacher/EnglishScenariosPage.tsx");
 for(const route of ["/teacher/irregular-verbs","/teacher/english-tools?group=prepositions","/teacher/english-tools?group=mistakes"])assert.ok(grammar.includes(route),route);
 for(const route of ["/teacher/confusing-words/","/teacher/english-tools?group=collocations","/teacher/workplace-english?view=vocabulary"])assert.ok(vocab.includes(route),route);
 assert.ok(read("teacher/PronunciationPage.tsx").includes("/teacher/pronunciation-practice"));
 assert.ok(read("teacher/EnglishListeningPractice.tsx").includes("/teacher/workplace-english?view=listening"));
 assert.ok(read("teacher/ReadingComprehensionPanel.tsx").includes("/teacher/workplace-english?view=reading"));
 for(const mode of ["vocabulary","reading","listening"])assert.ok(scenarios.includes("/teacher/workplace-english?view="+mode));
 const workplace=read("teacher/WorkplaceEnglishPage.tsx"),lookup=read("teacher/EnglishLookupToolsPage.tsx");
 assert.match(workplace,/WORKPLACE_PRACTICE_SETS\.filter\(item=>item\.mode===mode\)/);
 assert.match(workplace,/\{!mode&&<section>/);assert.match(workplace,/view!=="vocabulary"&&<section/);
 assert.match(lookup,/ENGLISH_LOOKUP_GROUPS\.find\(id=>id===params\.get\("group"\)\)/);
 assert.match(read("App.tsx"),/path="mixed-quiz" element=\{<MixedQuizPage\/>\}/);
});

test("curated material pages offer explicit AI topic practice before quizzes and retain mistake follow-up",()=>{
 const follow=read("teacher/StudyTeacherFollowUp.tsx");
 assert.match(follow,/if\(compact\)return <button[^>]+onClick=\{start\}/);
 assert.match(follow,/target!=="英文"/);
 for(const name of ["EnglishScenariosPage","ReadingComprehensionPanel","EnglishListeningPractice","WorkplaceEnglishPage","ConfusingWordsPage","IrregularVerbsPage","EnglishLookupToolsPage","TopicCourseMaterial"]){
  const source=read("teacher/"+name+".tsx");
  assert.match(source,/<StudyTeacherFollowUp[^>]+compact\/>/,name);
  assert.match(source,/<SelfStudyQuiz[^>]+teacherTopic=/,name);
  assert.ok(source.indexOf("<StudyTeacherFollowUp")<source.indexOf("<SelfStudyQuiz"),name);
 }
 const grammar=read("teacher/TopicCourseMaterial.tsx");
 assert.match(grammar,/grammar&&ready&&target==="英文"&&<div className="crew-grammar-teacher-action"/);
 assert.match(grammar,/navigate\(grammarExplainHref\(lesson.id,window.scrollY\)\)/);
 assert.doesNotMatch(grammar,/createPortal\(/);
 for(const name of ["EnglishScenariosPage","ReadingComprehensionPanel","ConfusingWordsPage","EnglishLookupToolsPage"])assert.match(read("teacher/"+name+".tsx"),/<SaveStudyItem[^>]+language="en"/,name);
 const lookup=read("teacher/EnglishLookupToolsPage.tsx");
 assert.doesNotMatch(lookup,/addDeckItem|learningDeck\(/);
 const save=read("teacher/LearningStudyNav.tsx");
 assert.match(save,/existing.length>=200\)\{setStatus\("full"\);return\}/);
 for(const name of ["ReadingComprehensionPanel","EnglishListeningPractice","WorkplaceEnglishPage"]){
  const source=read("teacher/"+name+".tsx");
  assert.match(source,/getDeviceCapabilities\(\).tts==="browser"/,name);
  assert.match(source,/speed:slow\?"slow":"normal"/,name);
  assert.match(source,/onClick=\{stop\}/,name);
 }
});

test("English assessment entry is visible in the main learning hub with clear assessment-first copy",()=>{
 const section=read("pages/LearnSectionPage.tsx"),entry=read("teacher/LearningPlanEntry.tsx"),dialog=read("pages/LearnHubDialog.tsx");
 const content=section.slice(section.indexOf("function content("),section.indexOf("return <SectionFrame"));
 const card=content.indexOf("learn-slim-assessment"),study=content.indexOf("learn-study-list");
 assert.ok(card>study&&study>=0,"assessment stays in the secondary section after the Study cards");
 assert.match(section,/LearningPlanEntry withTeacher learnHubHint=\{shownHint\} afterTeacher=\{content\}/);
 assert.match(entry,/<strong>\{t\(result\?"planTitle":"reportTitle"\)\}<\/strong>/);
 assert.match(entry,/member\?"duration":"placementSignIn"/);
 assert.match(entry,/to="\/learn\/plan"/);
 assert.doesNotMatch(section,/LearnHubDialog[^>]+banner=/);
 assert.doesNotMatch(dialog,/panel==="library"&&<>\{banner\}/);
});
