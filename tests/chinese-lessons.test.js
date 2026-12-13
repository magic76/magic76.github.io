const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"../web-spa/src",p),"utf8");
test("60 authored Chinese lessons with stable unique IDs, pinyin and English glosses",async()=>{
 const {CHINESE_LESSONS:lessons}=await import("../web-spa/src/teacher/chineseLessons.mjs");
 assert.equal(lessons.length,60);assert.equal(new Set(lessons.map(x=>x.id)).size,60);
 for(const [group,count] of [["pinyin",12],["grammar",12],["daily",10],["travel",10],["vocab",8],["reading",8]])assert.equal(lessons.filter(x=>x.group===group).length,count);
 for(const l of lessons){assert.ok(l.title.zh&&l.title.en&&l.explanation.zh&&l.explanation.en);assert.ok(l.examples.length>=2);for(const e of l.examples){assert.equal(e.length,3);assert.ok(e.every(Boolean));assert.match(e[0],/[\u3400-\u9fff]/);assert.match(e[1],/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/)}}
});
test("Chinese materials are lazy, scoped to existing Chinese target and reuse local progress, speech and AI",()=>{
 const app=read("App.tsx"),hub=read("pages/LearnHubExtras.tsx"),page=read("teacher/ChineseLessonsPage.tsx");
 assert.ok(app.includes('lazy(()=>import("./teacher/ChineseLessonsPage")'));assert.ok(app.includes('path="chinese/:slug"'));
 assert.ok(hub.includes('target==="中文"'));assert.ok(!hub.includes("chineseLessons.mjs"));
 assert.ok(page.includes('speakLearningText(text,"zh-CN"'));assert.ok(page.includes('useManualStudyMarks("zh-lessons",lesson?.id??null)'));assert.ok(page.includes('setTargetLanguage("中文")'));assert.ok(page.includes('navigate("/teacher/live?intent=review&material=zh:"+encodeURIComponent(lesson.id))'));assert.ok(page.includes('language:"zh"'));
 assert.ok(page.includes("showPinyin"));assert.doesNotMatch(page,/useLiveSession|getUserMedia|fetch\(/);
 assert.match(read("teacher/learningSpeech.ts"),/\^zh-cn\$\/i\.test\(languageValue\)\?"zh-CN"/);
});

test("Advanced Chinese adds 26 lessons and preserves the original 34 IDs",async()=>{
 const {CHINESE_LESSONS:lessons}=await import("../web-spa/src/teacher/chineseLessons.mjs");
 assert.deepEqual(lessons.slice(0,34).map(x=>x.id),["tones","vowels","stops","tongue-tip","back","palatal","sibilants","retroflex","compound-finals","nasal-finals","neutral","sandhi","word-order","shi","questions","negation","measure","demonstratives","de","have-exist","le","modal","comparison","ba","greetings","introduce","family","time","hobbies","shopping","food","thanks","clarify","small-talk"]);
 for(const l of lessons.filter(x=>x.group==="reading")){assert.ok(l.examples[0][0].length>=40,l.id);assert.match(l.explanation.zh,/问题：/);assert.ok(l.examples[1][0]);}
 for(const group of ["travel","vocab","reading"])assert.ok(read("pages/LearnHubExtras.tsx").includes('id:"'+group+'"'));
 assert.ok(read("teacher/ChineseLessonsPage.tsx").includes('lesson.group==="reading"&&index>0?<details'));
});

test("Chinese learner-language copy covers all 60 IDs and falls back to English without changing target examples",async()=>{
 const {CHINESE_LESSONS:lessons}=await import("../web-spa/src/teacher/chineseLessons.mjs");
 const {chineseMaterialLanguage,chineseLessonCopy,chineseLearningOrder}=await import("../web-spa/src/teacher/chineseLessonCopy.mjs");
 for(const lesson of lessons){
  for(const lang of ["zh-TW","zh-CN","ja","en"]){
   const copy=chineseLessonCopy(lesson,lang);
   assert.ok(copy.title&&copy.explanation,lesson.id+" "+lang);
   assert.equal(copy.glosses.length,lesson.examples.length);
   assert.ok(copy.glosses.every(Boolean));
   if(lang==="ja")assert.match(copy.title,/[\u3040-\u30ff]/,lesson.id);
  }
  assert.deepEqual(chineseLessonCopy(lesson,"ko"),chineseLessonCopy(lesson,"en"));
 }
 assert.equal(chineseMaterialLanguage("vi"),"en");
 assert.equal(chineseLessonCopy(lessons.find(l=>l.id==="shi"),"en").title,"Introducing yourself with 是");
 const order=chineseLearningOrder(lessons);
 assert.equal(new Set(order.map(l=>l.id)).size,60);
 assert.equal(order[12].group,"daily");
 assert.equal(order.at(-1).id,"ba");
 const page=read("teacher/ChineseLessonsPage.tsx");
 assert.match(page,/preferred=ready\?native:detectNativeLanguage\(locale\)/);
 assert.match(page,/lang="zh-Latn"\>\{preview\(pinyin,72\)\}/);
 assert.match(page,/copy\.glosses\[0\]/);
 assert.match(page,/ui\.fallback/);
});
