const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("34 authored Chinese lessons with stable unique IDs, pinyin and English glosses",async()=>{
 const {CHINESE_LESSONS:lessons}=await import("../web-spa/src/teacher/chineseLessons.mjs");
 assert.equal(lessons.length,34);assert.equal(new Set(lessons.map(x=>x.id)).size,34);
 for(const [group,count] of [["pinyin",12],["grammar",12],["daily",10]])assert.equal(lessons.filter(x=>x.group===group).length,count);
 for(const l of lessons){assert.ok(l.title.zh&&l.title.en&&l.explanation.zh&&l.explanation.en);assert.ok(l.examples.length>=2);for(const e of l.examples){assert.equal(e.length,3);assert.ok(e.every(Boolean));assert.match(e[0],/[\u3400-\u9fff]/);assert.match(e[1],/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/)}}
});
test("Chinese materials are lazy, scoped to existing Chinese target and reuse local progress, speech and AI",()=>{
 const app=read("App.tsx"),hub=read("pages/LearnHubExtras.tsx"),page=read("teacher/ChineseLessonsPage.tsx");
 assert.ok(app.includes('lazy(()=>import("./teacher/ChineseLessonsPage")'));assert.ok(app.includes('path="chinese/:slug"'));
 assert.ok(hub.includes('target==="中文"'));assert.ok(!hub.includes("chineseLessons.mjs"));
 assert.ok(page.includes('speakLearningText(text,"zh-CN"'));assert.ok(page.includes('useManualStudyMarks("zh-lessons")'));assert.ok(page.includes('queueReviewFocus("中文"'));assert.ok(page.includes('language:"zh"'));
 assert.ok(page.includes("showPinyin"));assert.doesNotMatch(page,/useLiveSession|getUserMedia|fetch\(/);
 assert.match(read("teacher/learningSpeech.ts"),/\^zh-cn\$\/i\.test\(languageValue\)\?"zh-CN"/);
});
