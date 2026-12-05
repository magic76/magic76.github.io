const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("Japanese self-study contains 40 distinct authored lessons in the three promised groups",async()=>{
 const {JAPANESE_LESSONS:lessons}=await import("../web-spa/src/teacher/japaneseLessons.mjs");
 assert.equal(lessons.length,40);
 assert.equal(new Set(lessons.map(x=>x.id)).size,40);
 for(const [group,count] of [["kana",10],["grammar",18],["travel",12]])assert.equal(lessons.filter(x=>x.group===group).length,count);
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
 for(const group of ["kana","grammar","travel"])assert.ok(hub.includes('"/teacher/japanese/'+group+'"'));
 assert.ok(!hub.includes("japaneseLessons.mjs"));
 assert.ok(learn.includes("setTargetLanguage"));
 assert.ok(page.includes('speakLearningText(text,"ja")'));
 assert.ok(page.includes('state={{phrase:jp,language:"ja"}}'));
 assert.ok(page.includes('queueReviewFocus("日文"'));
 assert.ok(page.includes('navigate("/teacher/live?intent=review")'));
 assert.ok(page.includes('useManualStudyMarks("ja-lessons")'));
 assert.doesNotMatch(page,/useLiveSession|getUserMedia|fetch\(/);
});
