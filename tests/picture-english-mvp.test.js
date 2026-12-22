const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const sourceFiles=["web-spa/src/teacher/pictureEnglishTypes.ts","web-spa/src/teacher/pictureEnglishCoreLessons.ts","web-spa/src/teacher/pictureEnglishCoreLessonsB.ts","web-spa/src/teacher/pictureEnglishPrepositionLessons.ts","web-spa/src/teacher/pictureEnglishMvp.ts"];
const source=sourceFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
function api(storage={}){const context=vm.createContext({localStorage:{getItem:key=>storage[key]??null}});vm.runInContext(source+"\nObject.assign(globalThis,{PICTURE_ENGLISH_LESSONS,PICTURE_ENGLISH_WORD_LESSONS,PICTURE_ENGLISH_PREPOSITION_LESSONS,PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson,pictureEnglishMaterial})",context);return context}
const ids=["get","take","make","by-with","to-for","in-on-at","give","go","come","put","keep","let","see","look","want","need","know","think","feel","say","tell","ask","try","use","find","bring","hold","turn","run","move","work","play","help","from","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","of-vs-off"];
test("Picture English includes all 42 supplied lessons in sequence with 30 words and 12 prepositions",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,PICTURE_ENGLISH_WORD_LESSONS:words,PICTURE_ENGLISH_PREPOSITION_LESSONS:prepositions}=api();
 assert.deepEqual(Array.from(lessons,x=>x.id),ids);assert.equal(words.length,30);assert.equal(prepositions.length,12);
 for(const lesson of lessons){assert.ok(lesson.core.length>2,lesson.id);assert.ok(lesson.firstQuestion.endsWith("?"),lesson.id);assert.ok(lesson.starter.length>2,lesson.id);assert.equal(lesson.blocks.length,3,lesson.id);assert.equal(lesson.dialogue.length,4,lesson.id);assert.ok(lesson.tip.length>3,lesson.id);assert.ok(lesson.correct.length>2,lesson.id);assert.ok(lesson.nextWord.length>1&&lesson.nextHook.length>2,lesson.id);assert.ok(lesson.teacherPoint.length>3,lesson.id);for(const block of lesson.blocks)assert.ok(block.text&&block.cue&&block.example&&block.swap,lesson.id)}
});
test("the reading flow keeps Chinese scaffolding, English examples and repair before self-check",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 for(const key of ["lesson.dialogue.map","block.example","block.swap","lesson.tip","lesson.correct","lesson.incorrect","lesson.nextHook","renderIntro"] )assert.ok(page.includes(key),key);
 assert.ok(page.indexOf("lesson.tip")<page.indexOf("picture-english-checks"));
 assert.doesNotMatch(page,/跟老師練|picture-english-sticky|lesson.firstQuestion|lesson.starter/);
 assert.match(page,/getPictureEnglishIntro/);assert.match(page,/picture-english-groups/);assert.match(page,/PICTURE_ENGLISH_WORD_LESSONS/);assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS/);
 for(const rule of ["min-width:0","aspect-ratio:16/9","overflow-wrap:anywhere","font-size:18px","font-size:22px"])assert.ok(css.includes(rule),rule);
 assert.match(css,/@media\(max-width:520px\)/);
 const card=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");assert.match(card,/getNextPictureEnglishLesson/);assert.match(card,/lesson\.word/);assert.match(card,/接著學/);assert.match(card,/\/42/);
});
test("all 42 vivid intros preserve supplied Traditional Chinese and include readable English story lines",()=>{
 const introSource=stripTypeScriptTypes(fs.readFileSync("web-spa/src/teacher/pictureEnglishIntros.ts","utf8"),{mode:"strip"}).replace(/^export /gm,"");
 const context=vm.createContext({});vm.runInContext(introSource+"\nObject.assign(globalThis,{PICTURE_ENGLISH_INTROS,getPictureEnglishIntro})",context);
 assert.deepEqual(Object.keys(context.PICTURE_ENGLISH_INTROS),ids);
 for(const id of ids){assert.ok(context.PICTURE_ENGLISH_INTROS[id].zh.length>60,id);assert.ok(context.PICTURE_ENGLISH_INTROS[id].en.length>60,id);assert.match(context.PICTURE_ENGLISH_INTROS[id].en,/[A-Za-z]{2,}/,id)}
 assert.equal(context.getPictureEnglishIntro("get","zh-TW"),context.PICTURE_ENGLISH_INTROS.get.zh);
 assert.equal(context.getPictureEnglishIntro("get","en"),context.PICTURE_ENGLISH_INTROS.get.en);
});
test("every lesson image is lazy, descriptive, fixed-ratio and falls back to its SVG scene",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),diagrams=fs.readFileSync("web-spa/src/teacher/PictureEnglishDiagrams.tsx","utf8");
 assert.ok(page.includes("id={lesson.id}"));assert.ok(diagrams.includes("/images/picture-english/${lessonId}.webp"));
 assert.ok(diagrams.includes('src={`/images/picture-english/${lessonId}.webp`}'));
 assert.match(diagrams,/loading="lazy"/);assert.match(diagrams,/alt=\{alt\}/);assert.match(diagrams,/onError=\{\(\)=>setFailed\(true\)\}/);
 assert.match(diagrams,/Scene\?<svg/);assert.match(diagrams,/picture-english-diagram-placeholder/);assert.match(diagrams,/picture-english-visual-label/);
});
test("all private teacher notes reach the lesson-specific teacher context without appearing on the page",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,pictureEnglishMaterial}=api();assert.equal(pictureEnglishMaterial("missing"),null);
 for(const lesson of lessons){const material=pictureEnglishMaterial(lesson.id);assert.ok(material.policy.includes(lesson.teacherPoint),lesson.id);assert.ok(material.opening.endsWith("Question: "+lesson.firstQuestion),lesson.id);assert.equal((material.opening.match(/\?/g)||[]).length,1,lesson.id)}
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");assert.doesNotMatch(page,/teacherPoint|Teacher focus/);
});
test("direct links receive private noindex HTML shells and route coverage includes Picture English",()=>{
 const prepare=fs.readFileSync("scripts/prepare-cloudflare.mjs","utf8"),contract=fs.readFileSync("tests/cloudflare-deployment.test.js","utf8");
 assert.ok(prepare.includes('"/teacher/course/picture-english"'));assert.ok(contract.includes('"/teacher/course/picture-english"'));
});
test("local progress validates all 42 ids and the learn entry points to the next unfinished lesson",()=>{
 const {PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson}=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:["get","bad"],last:"get"})});
 assert.equal(PICTURE_ENGLISH_PROGRESS_KEY,"koolo.picture-english.progress.v1");const progress=readPictureEnglishProgress();assert.deepEqual(Array.from(progress.completed),["get"]);assert.equal(progress.last,"get");
 assert.equal(getNextPictureEnglishLesson(progress).id,"take");
 const completeApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:ids,last:"of-vs-off"})});assert.equal(completeApi.getNextPictureEnglishLesson(completeApi.readPictureEnglishProgress()).id,"get");
});
