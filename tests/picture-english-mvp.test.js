const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const sourceFiles=["web-spa/src/teacher/pictureEnglishTypes.ts","web-spa/src/teacher/pictureEnglishCoreLessons.ts","web-spa/src/teacher/pictureEnglishCoreLessonsB.ts","web-spa/src/teacher/pictureEnglishPrepositionLessons.ts","web-spa/src/teacher/pictureEnglishSeason2LessonsA.ts","web-spa/src/teacher/pictureEnglishSeason2LessonsB.ts","web-spa/src/teacher/pictureEnglishMvp.ts"];
const source=sourceFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
function api(storage={}){const context=vm.createContext({localStorage:{getItem:key=>storage[key]??null}});vm.runInContext(source+"\nObject.assign(globalThis,{PICTURE_ENGLISH_LESSONS,PICTURE_ENGLISH_WORD_LESSONS,PICTURE_ENGLISH_PREPOSITION_LESSONS,PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson,pictureEnglishMaterial,PICTURE_ENGLISH_PHRASAL_VERB_LESSONS})",context);return context}
const season1Ids=["get","take","make","by-with","to-for","in-on-at","give","go","come","put","keep","let","see","look","want","need","know","think","feel","say","tell","ask","try","use","find","bring","hold","turn","run","move","work","play","help","from","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","of-vs-off"];
const season2Ids=["get-up","wake-up","put-on","take-off","try-on","pay-for","pick-up","put-off","turn-on","turn-off","look-for","look-after","take-care-of","come-back","go-back","go-out","come-in","sit-down","stand-up","get-out","get-over","give-up","find-out","run-out-of","bring-back","keep-going","hang-out","cheer-up","calm-down","work-out"];
const ids=[...season1Ids,...season2Ids];
test("Picture English includes 72 supplied lessons in sequence with three 30/12/30 groups",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,PICTURE_ENGLISH_WORD_LESSONS:words,PICTURE_ENGLISH_PREPOSITION_LESSONS:prepositions}=api();
 assert.deepEqual(Array.from(lessons,x=>x.id),ids);assert.equal(words.length,30);assert.equal(prepositions.length,12);assert.equal(api().PICTURE_ENGLISH_PHRASAL_VERB_LESSONS.length,30);for(const id of season2Ids)assert.ok(fs.existsSync("web-spa/public/images/picture-english/"+id+".webp"),id);
 for(const lesson of lessons){assert.ok(lesson.core.length>2,lesson.id);assert.ok(lesson.firstQuestion.endsWith("?"),lesson.id);assert.ok(lesson.starter.length>2,lesson.id);assert.equal(lesson.blocks.length,3,lesson.id);assert.equal(lesson.dialogue.length,4,lesson.id);assert.ok(lesson.tip.length>3,lesson.id);assert.ok(lesson.correct.length>2,lesson.id);assert.ok(lesson.nextWord.length>1&&lesson.nextHook.length>2,lesson.id);assert.ok(lesson.teacherPoint.length>3,lesson.id);for(const block of lesson.blocks)assert.ok(block.text&&block.cue&&block.example&&block.swap,lesson.id)}
});
test("the reading flow keeps Chinese scaffolding, English examples and repair before self-check",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 for(const key of ["lesson.dialogue.map","block.example","block.swap","lesson.tip","lesson.correct","lesson.incorrect","lesson.nextHook","renderIntro"] )assert.ok(page.includes(key),key);
 assert.ok(page.indexOf("lesson.tip")<page.indexOf("picture-english-checks"));
 assert.doesNotMatch(page,/跟老師練|picture-english-sticky|lesson.firstQuestion|lesson.starter/);
 assert.match(page,/getPictureEnglishIntro/);assert.match(page,/renderIntro\(getPictureEnglishIntro\(lesson\.id,i18n\.language\),en\)/);assert.match(page,/picture-english-intro-bubble is-/);assert.match(page,/picture-english-intro-narration/);assert.match(css,/\.picture-english-intro-bubble\.is-left\{[^}]*background:var\(--accent-soft\)/);assert.match(css,/\.picture-english-intro-bubble\.is-right\{[^}]*background:#fff/);assert.match(css,/\.picture-english-intro-narration\{[^}]*color:var\(--muted\);font-size:14px/);assert.match(css,/picture-english-intro-bubble\{[^}]*max-width:88%[^}]*overflow-wrap:anywhere/);assert.match(page,/picture-english-sheet-grid/);assert.match(page,/PICTURE_ENGLISH_WORD_LESSONS/);assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS/);
 for(const rule of ["min-width:0","aspect-ratio:16/9","overflow-wrap:anywhere","font-size:18px","font-size:22px"])assert.ok(css.includes(rule),rule);
 assert.match(css,/@media\(max-width:520px\)/);
 const card=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");assert.match(card,/getNextPictureEnglishLesson/);assert.match(card,/lesson\.word/);assert.match(card,/接著學/);assert.match(card,/\/72/);
});
test("all 72 vivid intros preserve supplied Traditional Chinese and include readable English story lines",()=>{
 const introFiles=["web-spa/src/teacher/pictureEnglishSeason2IntrosA.ts","web-spa/src/teacher/pictureEnglishSeason2IntrosB.ts","web-spa/src/teacher/pictureEnglishIntroPresentation.ts","web-spa/src/teacher/pictureEnglishIntros.ts"];const introSource=introFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
 const context=vm.createContext({});vm.runInContext(introSource+"\nObject.assign(globalThis,{PICTURE_ENGLISH_INTROS,PICTURE_ENGLISH_SEASON2_INTROS_A,PICTURE_ENGLISH_SEASON2_INTROS_B,getPictureEnglishIntro,splitPictureEnglishIntro})",context);
 assert.deepEqual(Object.keys(context.PICTURE_ENGLISH_INTROS),season1Ids);assert.equal(Object.keys(context.PICTURE_ENGLISH_SEASON2_INTROS_A).length,15);assert.equal(Object.keys(context.PICTURE_ENGLISH_SEASON2_INTROS_B).length,15);
 const introductions={...context.PICTURE_ENGLISH_INTROS,...context.PICTURE_ENGLISH_SEASON2_INTROS_A,...context.PICTURE_ENGLISH_SEASON2_INTROS_B};assert.deepEqual(Object.keys(introductions),ids);for(const id of ids){assert.ok(introductions[id].zh.length>60,id);assert.ok(introductions[id].en.length>60,id);assert.match(introductions[id].en,/[A-Za-z]{2,}/,id)}
 assert.equal(context.getPictureEnglishIntro("get","zh-TW"),context.PICTURE_ENGLISH_INTROS.get.zh);
 assert.equal(context.getPictureEnglishIntro("get","en"),context.PICTURE_ENGLISH_INTROS.get.en);assert.ok(context.getPictureEnglishIntro("get-up","zh-TW").startsWith("冬天早上"));assert.ok(context.getPictureEnglishIntro("get-up","en").startsWith("At 6:30"));assert.ok(context.getPictureEnglishIntro("work-out","en").includes("Everything worked out well."));
});
test("all 72 stories split spoken English into bubbles without changing copy",()=>{
 const introFiles=["web-spa/src/teacher/pictureEnglishSeason2IntrosA.ts","web-spa/src/teacher/pictureEnglishSeason2IntrosB.ts","web-spa/src/teacher/pictureEnglishIntroPresentation.ts","web-spa/src/teacher/pictureEnglishIntros.ts"];
 const source=introFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
 const context=vm.createContext({});vm.runInContext(source+"\nObject.assign(globalThis,{PICTURE_ENGLISH_INTROS,PICTURE_ENGLISH_SEASON2_INTROS_A,PICTURE_ENGLISH_SEASON2_INTROS_B,getPictureEnglishIntro,splitPictureEnglishIntro})",context);
 const intros={...context.PICTURE_ENGLISH_INTROS,...context.PICTURE_ENGLISH_SEASON2_INTROS_A,...context.PICTURE_ENGLISH_SEASON2_INTROS_B};
 for(const id of ids)for(const locale of ["zh-TW","en"]){const original=context.getPictureEnglishIntro(id,locale),parts=context.splitPictureEnglishIntro(original,locale==="en");assert.equal(parts.map(part=>part.text).join(""),original,id+" "+locale);if(locale==="zh-TW"||/[“"][^”"]*[.!?][^”"]*[”"]|[“"][^”"]*\s[^”"]*[”"]/.test(original))assert.ok(parts.some(part=>part.kind==="bubble"),id+" "+locale);for(const part of parts.filter(part=>part.kind==="bubble")){assert.ok(part.side==="left"||part.side==="right",id);if(part.text.trim().replace(/[”"]$/,"").endsWith("?"))assert.equal(part.side,"left",id)}}
 assert.equal(intros["get-up"].en,context.PICTURE_ENGLISH_SEASON2_INTROS_A["get-up"].en);
});
test("mobile lessons switch through five swipeable sections and expose an accessible grouped lesson sheet",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 assert.match(page,/const zones=\["story","chunks","dialogue","stuck","tomorrow"\]/);
 assert.match(page,/role="tablist"/);assert.match(page,/aria-selected=\{active===index\}/);assert.match(page,/aria-controls="picture-english-panel"/);
 assert.match(page,/onPointerDown=\{onPointerDown\}/);assert.match(page,/Math\.abs\(dx\)>=40/);assert.match(page,/Math\.abs\(dx\)>Math\.abs\(dy\)\*1\.2/);
 assert.match(page,/picture-english-zone-controls/);assert.match(page,/aria-current=\{active===index\?"step":undefined\}/);assert.match(css,/@keyframes picture-english-slide-in/);
 assert.match(page,/aria-haspopup="dialog"/);assert.match(page,/role="dialog" aria-modal="true"/);assert.match(page,/PICTURE_ENGLISH_WORD_LESSONS\.map\(drawLesson\)/);assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS\.map\(drawLesson\)/);assert.match(page,/PICTURE_ENGLISH_PHRASAL_VERB_LESSONS\.map\(drawLesson\)/);assert.match(page,/phrasalVerbs:"Phrasal verbs"/);assert.match(page,/season2:"Season 2 · Phrasal verbs"/);assert.match(page,/season2:"第二季 · 片語動詞"/);assert.match(page,/lessonIndex\+1}\/72/);assert.match(page,/PICTURE_ENGLISH_LESSONS\.find\(item=>item\.id===requested\)/);
 assert.match(page,/setActive\(0\);setDirection\(-1\);setSheetOpen\(false\)/);assert.match(page,/aria-current=\{item\.id===lesson\.id\?"true":undefined\}/);assert.match(page,/item\.id===next\.id/);assert.match(page,/localStorage\.setItem\(PICTURE_ENGLISH_PROGRESS_KEY/);assert.match(page,/completed:\[\.\.\.new Set/);
 const footer=page.slice(page.indexOf('<footer className="picture-english-zone-controls"'),page.indexOf("</footer>"));assert.equal((footer.match(/<button/g)||[]).length,1);assert.doesNotMatch(footer,/zone-count|labels\.previous|labels\.next/);
 assert.doesNotMatch(page,/<select|跟老師練|picture-english-sticky/);
 assert.doesNotMatch(css,/picture-english-zone-count|picture-english-zone-controls>button/);assert.match(css,/picture-english-dots button\{[^}]*width:44px;height:44px/);
 assert.match(css,/max-height:min\(80vh,80dvh\)/);assert.match(css,/overflow-y:auto/);
 for(const rule of ["min-height:44px","min-height:48px"])assert.ok(css.includes(rule),rule);
});
test("lesson picker overlays fixed navigation and keeps the final lesson reachable",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8"),nav=fs.readFileSync("web-spa/src/components/mobileNavigation.css","utf8");
 assert.match(page,/createPortal\(/);assert.match(page,/document\.body\)/);
 const sheetZ=Number(css.match(/\.picture-english-sheet-layer\{[^}]*z-index:(\d+)/)?.[1]);const navZ=Number(nav.match(/\.crew-mobile-dock\{[^}]*z-index:(\d+)/)?.[1]);
 assert.ok(Number.isFinite(sheetZ)&&Number.isFinite(navZ)&&sheetZ>navZ,JSON.stringify({sheetZ,navZ}));
 assert.match(css,/\.picture-english-sheet-scroll\{[^}]*overflow-y:auto[^}]*padding-bottom:calc\(12px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS\.map\(drawLesson\)/);assert.match(page,/className="picture-english-sheet-lesson"[^]*onClick=\{\(\)=>choose\(item\)\}/);
 assert.match(page,/setSheetOpen\(false\)/);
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
test("local progress validates all 72 ids and preserves existing season-one progress",()=>{
 const {PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson}=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:["get","bad"],last:"get"})});
 assert.equal(PICTURE_ENGLISH_PROGRESS_KEY,"koolo.picture-english.progress.v1");const progress=readPictureEnglishProgress();assert.deepEqual(Array.from(progress.completed),["get"]);assert.equal(progress.last,"get");
 assert.equal(getNextPictureEnglishLesson(progress).id,"take");
 const legacyApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:season1Ids,last:"of-vs-off"})});const legacy=legacyApi.readPictureEnglishProgress();assert.equal(legacy.completed.length,42);assert.equal(legacy.last,"of-vs-off");assert.equal(legacyApi.getNextPictureEnglishLesson(legacy).id,"get-up");
 const completeApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:ids,last:"work-out"})});assert.equal(completeApi.getNextPictureEnglishLesson(completeApi.readPictureEnglishProgress()).id,"get");
});
