const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("study navigation keeps original routes and shares the same collection",()=>{
 const nav=read("teacher/LearningStudyNav.tsx"),hub=read("pages/CrewSectionPage.tsx"),extras=read("pages/LearnHubExtras.tsx"),phrases=read("teacher/PhrasebookPage.tsx");
 for(const route of ["/teacher/vocabulary","/teacher/phrasebook","/teacher/phrasebook?view=listening","/teacher/phrasebook?view=review"])assert.ok(nav.includes(route));
 assert.ok(!hub.includes('{to:"/teacher/phrasebook",icon:'));
 assert.ok(extras.includes("view=review&due=1"));
 assert.ok(phrases.includes("dueOnly?dueDeckItems(items)"));
 assert.ok(phrases.includes("view===\"listening\""));
 assert.ok(read("teacher/VocabularyPage.tsx").includes('category="vocab"'));
 assert.ok(read("teacher/CourseBriefing.tsx").includes("SaveStudyItem"));
 assert.ok(read("teacher/TopicCourseMaterial.tsx").includes("SaveStudyItem"));
 assert.ok(nav.includes("readLearningDeck();"));
 assert.ok(nav.includes("existing.some("));
 assert.ok(read("teacher/LearningSnapshot.tsx").includes("view=review&due=1"));
 assert.ok(read("teacher/MyPage.tsx").includes("view=review"));
});

 test("English learning hub prioritizes topic materials and separates AI pronunciation from self-study",()=>{
 const hub=read("pages/LearnHubExtras.tsx");
 assert.match(hub,/englishSelfStudy=clientReady&&target==="英文"/);
 const rendered=hub.slice(hub.indexOf('return <section className="crew-learn-tools"'));
 assert.match(hub,/const topicHeading=zh\?"專題教室與口說":ja\?"テーマ別レッスンとスピーキング":"Topic lessons & speaking";/);
 assert.doesNotMatch(hub,/debateAllowed|useAiTalkLabAccess|useAiTalkAvailability/);
 const topics=rendered.indexOf("aria-label={topicHeading}"),study=rendered.indexOf("自主練習"),ai=rendered.indexOf("{englishSelfStudy&&structuredCourses}");
 assert.ok(topics>=0&&study>topics&&ai>study);
 assert.doesNotMatch(hub,/免費專題教室|免費自主練習|Free topic lessons|Free self-study/);
 assert.match(rendered,/\{!englishSelfStudy&&structuredCourses\}/);
 assert.match(rendered,/tool\.to!=="\/teacher\/textbook"&&\(!englishSelfStudy\|\|tool\.to!=="\/teacher\/pronunciation"\)/);
 assert.match(rendered,/tool\.to==="\/teacher\/textbook"\|\|\(englishSelfStudy&&tool\.to==="\/teacher\/pronunciation"\)/);
 assert.match(hub,/to=\{liveCourseHref\(lesson\.id\)\}/);
 assert.match(rendered,/to=\{"\/teacher\/course\/"\+topic\.id\}/);
 });

test("learning hub exposes Japanese UI copy without changing study routes",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),section=read("pages/CrewSectionPage.tsx");
 assert.match(hub,/ja=locale\.startsWith\("ja"\)/);
 for(const label of ["テーマ別レッスン","テーマ別レッスンとスピーキング","英文法","ライティング・投稿","自主学習","シーン別英会話","間違えやすい英単語","リスニング練習","保存した教材と復習"])assert.ok(hub.includes(label),label);
 assert.ok(section.includes("単語・フレーズ"));
 const debate=read("labs/AiTalkLabEntry.tsx");
 for(const label of ["あなたはどう思う？","2人のAIと英語で意見交換"])assert.ok(debate.includes(label),label);
 for(const [file,label] of [["TopicCourseMaterial.tsx","解答例を見る"],["EnglishScenariosPage.tsx","会話をすべて再生"],["ConfusingWordsPage.tsx","使い分け"],["SelfStudyQuiz.tsx","次の問題"],["WritingPracticePanel.tsx","セルフチェック"],["ReadingLibraryPage.tsx","この教材で音読する"]])assert.ok(read("teacher/"+file).includes(label),file);
});
