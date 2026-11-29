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
