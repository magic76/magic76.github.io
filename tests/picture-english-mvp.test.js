const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const sourceFiles=["web-spa/src/teacher/pictureEnglishTypes.ts","web-spa/src/teacher/pictureEnglishCoreLessons.ts","web-spa/src/teacher/pictureEnglishCoreLessonsB.ts","web-spa/src/teacher/pictureEnglishPrepositionLessons.ts","web-spa/src/teacher/pictureEnglishSeason2LessonsA.ts","web-spa/src/teacher/pictureEnglishSeason2LessonsB.ts","web-spa/src/teacher/pictureEnglishSeason3LessonsA.ts","web-spa/src/teacher/pictureEnglishSeason3LessonsB.ts","web-spa/src/teacher/pictureEnglishSeason2IntrosA.ts","web-spa/src/teacher/pictureEnglishSeason2IntrosB.ts","web-spa/src/teacher/pictureEnglishIntros.ts","web-spa/src/teacher/pictureEnglishSeason3Intros.ts","web-spa/src/teacher/pictureEnglishLocaleJAA.ts","web-spa/src/teacher/pictureEnglishLocaleJAB.ts","web-spa/src/teacher/pictureEnglishLocaleKOA.ts","web-spa/src/teacher/pictureEnglishLocaleKOB.ts","web-spa/src/teacher/pictureEnglishSeason3LocaleJAA.ts","web-spa/src/teacher/pictureEnglishSeason3LocaleJAB.ts","web-spa/src/teacher/pictureEnglishSeason3LocaleKOA.ts","web-spa/src/teacher/pictureEnglishSeason3LocaleKOB.ts","web-spa/src/teacher/pictureEnglishI18n.ts","web-spa/src/teacher/pictureEnglishAnchors.ts","web-spa/src/teacher/pictureEnglishMvp.ts"];
const source=sourceFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
function api(storage={}){const context=vm.createContext({localStorage:{getItem:key=>storage[key]??null}});vm.runInContext(source+"\nObject.assign(globalThis,{PICTURE_ENGLISH_LESSONS,PICTURE_ENGLISH_WORD_LESSONS,PICTURE_ENGLISH_PREPOSITION_LESSONS,PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson,pictureEnglishMaterial,PICTURE_ENGLISH_PHRASAL_VERB_LESSONS,PICTURE_ENGLISH_UNDERSTANDING_LESSONS,localizePictureEnglishLesson,getLocalizedPictureEnglishIntro})",context);return context}
const season1Ids=["get","take","by-with","to-for","in-on-at","give","put","keep","let","want","need","know","think","feel","ask","try","use","find","bring","hold","turn","run","move","play","help","from","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","of-vs-off"];
const season2Ids=["wake-up","put-on","try-on","pay-for","pick-up","put-off","turn-on","look-for","look-after","take-care-of","come-back","go-out","sit-down","stand-up","get-out","get-over","give-up","find-out","run-out-of","bring-back","keep-going","hang-out","cheer-up","calm-down","work-out"];
const season3Ids=["a-vs-the","ed-vs-ing","hard-vs-hardly","some-vs-any","say-vs-tell","borrow-vs-lend","fun-vs-funny","house-vs-home","job-vs-work","see-watch-look","listen-vs-hear","make-vs-do","will-vs-going-to","actually","bring-vs-take","come-vs-go","win-vs-beat","miss","right","mean","fine","free","light","check","point","match","present","date","cool","price-vs-cost"];
const ids=[...season1Ids,...season2Ids,...season3Ids];
test("Original localized Picture English catalog includes 89 lessons in sequence with 22/12/25/30 groups",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,PICTURE_ENGLISH_WORD_LESSONS:words,PICTURE_ENGLISH_PREPOSITION_LESSONS:prepositions}=api();
 assert.deepEqual(Array.from(lessons,x=>x.id),ids);assert.equal(words.length,22);assert.equal(prepositions.length,12);assert.equal(api().PICTURE_ENGLISH_PHRASAL_VERB_LESSONS.length,25);assert.equal(api().PICTURE_ENGLISH_UNDERSTANDING_LESSONS.length,30);assert.deepEqual(Array.from(api().PICTURE_ENGLISH_UNDERSTANDING_LESSONS,x=>x.id),season3Ids);for(const id of [...season2Ids,...season3Ids])assert.ok(fs.existsSync("web-spa/public/images/picture-english/"+id+".webp"),id);
 for(const lesson of lessons){assert.ok(lesson.core.length>2,lesson.id);assert.ok(lesson.firstQuestion.endsWith("?"),lesson.id);assert.ok(lesson.starter.length>2,lesson.id);assert.equal(lesson.blocks.length,3,lesson.id);assert.equal(lesson.dialogue.length,4,lesson.id);assert.ok(lesson.tip.length>3,lesson.id);assert.ok(lesson.correct.length>2,lesson.id);assert.ok(lesson.nextWord.length>1&&lesson.nextHook.length>2,lesson.id);assert.ok(lesson.teacherPoint.length>3,lesson.id);for(const block of lesson.blocks)assert.ok(block.text&&block.cue&&block.example&&block.swap,lesson.id)}
});
test("merged Picture English pairs appear as one contrasting lesson",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,readPictureEnglishProgress}=api({["koolo.picture-english.progress.v1"]:JSON.stringify({last:"go",completed:["go"]})});
 const byId=Object.fromEntries(lessons.map(item=>[item.id,item]));
 for(const [id,word,first,second] of [
  ["put-on","put on vs take off","put on a jacket","take off your shoes"],
  ["turn-on","turn on vs turn off","turn on the light","turn off the light"],
  ["come-back","come back vs go back","come back home","go back home"],
  ["go-out","go out vs come in","go out for dinner","come in"]
 ]){
  assert.equal(byId[id].word,word,id);
  assert.equal(byId[id].blocks[0].text,first,id);
  assert.equal(byId[id].blocks[1].text,second,id);
 }
 assert.equal(lessons.length,89);
 assert.equal(readPictureEnglishProgress().last,"come-vs-go");
 assert.deepEqual(Array.from(readPictureEnglishProgress().completed),[]);
});
test("the reading flow keeps Chinese scaffolding, English examples and repair before self-check",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 const chunksComponent=fs.readFileSync("web-spa/src/teacher/PictureEnglishChunks.tsx","utf8");
 for(const key of ["lesson.dialogue.map","lesson.tip","lesson.correct","lesson.incorrect","lesson.nextHook","renderIntro"] )assert.ok(page.includes(key),key);
 for(const key of ["block.example","block.swap"])assert.ok(chunksComponent.includes(key),key);
 assert.ok(page.indexOf("lesson.tip")<page.indexOf("picture-english-checks"));
 assert.doesNotMatch(page,/picture-english-sticky|lesson.firstQuestion|lesson.starter/);
 assert.match(page,/getLocalizedPictureEnglishIntro/);assert.match(page,/renderIntro\(getLocalizedPictureEnglishIntro\(lesson\.id,locale\),en\)/);assert.match(page,/picture-english-intro-bubble is-/);assert.match(page,/picture-english-intro-narration/);assert.match(css,/\.picture-english-intro-bubble\.is-left\{[^}]*background:var\(--accent-soft\)/);assert.match(css,/\.picture-english-intro-bubble\.is-right\{[^}]*background:#fff/);assert.match(css,/\.picture-english-intro-narration\{[^}]*color:var\(--muted\);font-size:14px/);assert.match(css,/picture-english-intro-bubble\{[^}]*max-width:88%[^}]*overflow-wrap:anywhere/);assert.match(page,/picture-english-sheet-grid/);assert.match(page,/PICTURE_ENGLISH_WORD_LESSONS/);assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS/);
 for(const rule of ["min-width:0","aspect-ratio:16/9","overflow-wrap:anywhere","font-size:18px","font-size:22px"])assert.ok(css.includes(rule),rule);
 assert.match(css,/@media\(max-width:520px\)/);
 const card=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");assert.match(card,/getNextPictureEnglishLesson/);assert.match(card,/lesson\.word/);assert.match(card,/今天：/);assert.match(card,/已打通/);assert.match(card,/PICTURE_ENGLISH_LESSONS\.length/);
});
test("all active course intros preserve supplied copy and include readable English story lines",()=>{
 const introSource=source;
 const context=vm.createContext({});vm.runInContext(introSource+"\nObject.assign(globalThis,{PICTURE_ENGLISH_INTROS,PICTURE_ENGLISH_SEASON2_INTROS_A,PICTURE_ENGLISH_SEASON2_INTROS_B,PICTURE_ENGLISH_SEASON3_INTROS,getPictureEnglishIntro})",context);
 assert.ok(season1Ids.every(id=>Object.hasOwn(context.PICTURE_ENGLISH_INTROS,id)));assert.equal(Object.keys(context.PICTURE_ENGLISH_SEASON2_INTROS_A).length,14);assert.equal(Object.keys(context.PICTURE_ENGLISH_SEASON2_INTROS_B).length,15);
 const introductions={...context.PICTURE_ENGLISH_INTROS,...context.PICTURE_ENGLISH_SEASON2_INTROS_A,...context.PICTURE_ENGLISH_SEASON2_INTROS_B,...context.PICTURE_ENGLISH_SEASON3_INTROS};assert.ok(ids.every(id=>Object.hasOwn(introductions,id)));for(const id of ids){assert.ok(introductions[id].zh.length>=60,id);assert.ok(introductions[id].en.length>60,id);assert.match(introductions[id].en,/[A-Za-z]{2,}/,id)}
 assert.equal(context.getPictureEnglishIntro("get","zh-TW"),context.PICTURE_ENGLISH_INTROS.get.zh);
 assert.equal(context.getPictureEnglishIntro("get","en"),context.PICTURE_ENGLISH_INTROS.get.en);assert.ok(context.getPictureEnglishIntro("wake-up","zh-TW").startsWith("六點鬧鐘響"));assert.ok(context.getPictureEnglishIntro("wake-up","en").startsWith("At six"));assert.ok(context.getPictureEnglishIntro("work-out","en").includes("Everything worked out well."));assert.ok(context.getLocalizedPictureEnglishIntro("a-vs-the","ja").includes("a dog"));assert.ok(context.getLocalizedPictureEnglishIntro("a-vs-the","ko").includes("a dog"));assert.ok(context.getLocalizedPictureEnglishIntro("a-vs-the","en").includes("I saw a dog"));
});
test("all 101 stories across Chinese, English, Japanese and Korean preserve copy and render English speech as bubbles",()=>{
 const introFiles=["web-spa/src/teacher/pictureEnglishIntroPresentation.ts"];
 const introSource=source+"\n"+introFiles.map(file=>stripTypeScriptTypes(fs.readFileSync(file,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
 const context=vm.createContext({});vm.runInContext(introSource+"\nObject.assign(globalThis,{splitPictureEnglishIntro,PICTURE_ENGLISH_LESSONS})",context);
 for(const id of ids)for(const locale of ["zh-TW","en","ja","ko"]){const original=context.getLocalizedPictureEnglishIntro(id,locale),parts=context.splitPictureEnglishIntro(original,locale==="en");assert.equal(parts.map(part=>part.text).join(""),original,id+" "+locale);if(locale!=="en"||/[“"][^”"]*[.!?][^”"]*[”"]|[“"][^”"]*\s[^”"]*[”"]/.test(original))assert.ok(parts.some(part=>part.kind==="bubble"),id+" "+locale);}
 for(const lesson of context.PICTURE_ENGLISH_LESSONS){for(const locale of ["ja","ko"]){const localized=context.localizePictureEnglishLesson(lesson,locale);assert.ok(localized.core.length>2,lesson.id+" "+locale);assert.ok(localized.blocks.every(block=>block.cue.length>0),lesson.id+" "+locale);assert.ok(localized.tip.length>2&&localized.nextHook.length>2&&localized.teacherPoint.length>2,lesson.id+" "+locale);const intro=context.getLocalizedPictureEnglishIntro(lesson.id,locale);assert.ok(intro.length>60,lesson.id+" "+locale)}}const japanese=context.localizePictureEnglishLesson(context.PICTURE_ENGLISH_LESSONS.find(item=>item.id==="a-vs-the"),"ja");assert.ok(japanese.core.includes("a＝"));assert.ok(japanese.blocks[0].cue.includes("公園"));assert.ok(japanese.teacherPoint.includes("同じもの"));
});
test("mobile lessons switch through five swipeable sections and expose an accessible grouped lesson sheet",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 assert.match(page,/const zones=\["story","chunks","dialogue","stuck","tomorrow"\]/);
 assert.match(page,/role="tablist"/);assert.match(page,/aria-selected=\{active===index\}/);assert.match(page,/aria-controls=\{"picture-english-panel-"\+index\}/);
 assert.match(page,/onPointerDown=\{onPointerDown\}/);assert.match(page,/onPointerMove=\{onPointerMove\}/);assert.match(page,/event\.currentTarget\.setPointerCapture/);assert.match(page,/Math\.round\(-projected\)/);assert.match(page,/Math\.abs\(start\.velocity\)>.65/);assert.match(css,/\.picture-english-zone-shell\{[^}]*min-height:420px[^}]*touch-action:pan-y/);assert.match(css,/touch-action:pan-y/);assert.match(css,/picture-english-zone-track\.is-dragging\{transition:none;/);
 assert.doesNotMatch(page,/picture-english-zone-controls|picture-english-dots/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.picture-english-zone-track\{transition:none\}\}/);
 assert.match(page,/aria-haspopup="dialog"/);assert.match(page,/role="dialog" aria-modal="true"/);assert.match(page,/labels\.foundations/);assert.match(page,/labels\.everyday/);assert.match(page,/labels\.aha/);assert.ok(page.includes("wordCount+prepCount}/{PICTURE_ENGLISH_WORD_LESSONS.length+PICTURE_ENGLISH_PREPOSITION_LESSONS.length"));assert.match(page,/PICTURE_ENGLISH_WORD_LESSONS\.map\(drawLesson\)/);assert.match(page,/PICTURE_ENGLISH_PREPOSITION_LESSONS\.map\(drawLesson\)/);assert.match(page,/PICTURE_ENGLISH_PHRASAL_VERB_LESSONS\.map\(drawLesson\)/);assert.match(page,/PICTURE_ENGLISH_UNDERSTANDING_LESSONS\.map\(drawLesson\)/);assert.match(page,/foundations:"Picture the meaning"/);assert.match(page,/everyday:"Everyday phrases"/);assert.match(page,/everyday:"生活裡會用"/);assert.match(page,/aha:"一聽就懂"/);assert.match(page,/aha:"なるほど"/);assert.match(page,/aha:"아하!"/);assert.ok(page.includes("lessonIndex+1}/{PICTURE_ENGLISH_LESSONS.length}"));assert.match(page,/role="progressbar"/);assert.doesNotMatch(page,/learnSlim\.pictureTitle|labels\.words\} \{wordCount\}/);assert.match(page,/PICTURE_ENGLISH_LESSONS\.find\(item=>item\.id===requested\)/);
 assert.match(page,/setActive\(0\);setSheetOpen\(false\)/);assert.match(page,/aria-current=\{item\.id===lesson\.id\?"true":undefined\}/);assert.match(page,/item\.id===next\.id/);assert.match(page,/localStorage\.setItem\(PICTURE_ENGLISH_PROGRESS_KEY/);assert.match(page,/completed:\[\.\.\.new Set/);
 assert.match(page,/picture-english-preview-line/);assert.match(page,/role="progressbar"/);const tomorrowStart=page.indexOf('{index===4&&<section className="picture-english-card picture-english-tomorrow">'),teaching=page.indexOf('<aside className="picture-english-teaching"'),nextLesson=page.indexOf('className="picture-english-next-lesson"'),tomorrowEnd=page.indexOf('</section>}',tomorrowStart);assert.ok(tomorrowStart>=0&&tomorrowStart<teaching&&teaching<nextLesson&&nextLesson<tomorrowEnd,"teacher and next lesson actions belong only to the Tomorrow section");assert.match(css,/picture-english-checks\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);assert.match(css,/picture-english-checks label\{[^}]*min-height:44px/);
 assert.doesNotMatch(page,/<select|跟老師說|picture-english-sticky/);assert.match(page,/picture-english-teaching-cta/);assert.match(page,/practiceWithTeacher:"跟老師練這課"/);assert.match(page,/state:\{pictureEnglishId:lesson\.id\}/);assert.match(page,/Ask the learner to use/);assert.match(page,/lesson\.teacherPoint/);assert.match(css,/picture-english-save\{[^}]*margin:8px 0 10px/);assert.match(css,/picture-english-teaching/);
 assert.doesNotMatch(css,/picture-english-zone-count|picture-english-zone-controls|picture-english-dots/);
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
test("reading story keeps its teaching text without mounting the shared diagram",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8"),diagrams=fs.readFileSync("web-spa/src/teacher/PictureEnglishDiagrams.tsx","utf8");
 assert.doesNotMatch(page,/PictureEnglishDiagram|image=\{lesson.anchor\?\.image\}/);
 assert.match(page,/<p className="picture-english-visual-label" lang="en">\{lesson.blocks\[0\]\.text\}<\/p>/);
 assert.match(page,/renderIntro\(storyIntro\(row,zh\),!zh\)/);
 assert.ok(diagrams.includes("/images/picture-english/${lessonId}.webp"));
 assert.ok(diagrams.includes('godotReadingCovers.has(id)?`/images/picture-english/godot-covers/${id}.webp`:image||`/images/picture-english/${lessonId}.webp`'));
 assert.match(diagrams,/loading="lazy"/);assert.match(diagrams,/alt=\{alt\}/);assert.match(diagrams,/onError=\{\(\)=>setFailed\(true\)\}/);
 assert.match(diagrams,/Scene\?<svg/);assert.match(diagrams,/picture-english-diagram-placeholder/);assert.match(diagrams,/picture-english-visual-label/);
});
test("teacher notes appear locally and reach the lesson-specific teacher context",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,pictureEnglishMaterial}=api();assert.equal(pictureEnglishMaterial("missing"),null);
 for(const lesson of lessons){const material=pictureEnglishMaterial(lesson.id);assert.ok(material.policy.includes(lesson.teacherPoint),lesson.id);assert.ok(material.opening.endsWith("Question: "+lesson.firstQuestion),lesson.id);assert.equal((material.opening.match(/\?/g)||[]).length,1,lesson.id)}const ja=pictureEnglishMaterial("a-vs-the","ja"),ko=pictureEnglishMaterial("a-vs-the","ko");assert.match(ja.policy,/同じもの/);assert.match(ja.policy,/公園/);assert.match(ko.policy,/머릿속에 같은 그림/);
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");assert.match(page,/teacherPoint/);assert.match(page,/pictureEnglishId:lesson\.id/);
});
test("direct links receive private noindex HTML shells and route coverage includes Picture English",()=>{
 const prepare=fs.readFileSync("scripts/prepare-cloudflare.mjs","utf8"),contract=fs.readFileSync("tests/cloudflare-deployment.test.js","utf8");
 assert.ok(prepare.includes('"/teacher/course/picture-english"'));assert.ok(contract.includes('"/teacher/course/picture-english"'));
});
test("local progress validates all 101 ids and preserves existing lesson progress",()=>{
 const {PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,getNextPictureEnglishLesson}=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:["get","bad"],last:"get"})});
 assert.equal(PICTURE_ENGLISH_PROGRESS_KEY,"koolo.picture-english.progress.v1");const progress=readPictureEnglishProgress();assert.deepEqual(Array.from(progress.completed),["get"]);assert.equal(progress.last,"get");
 assert.equal(getNextPictureEnglishLesson(progress).id,"take");
 const legacyApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:season1Ids,last:"of-vs-off"})});const legacy=legacyApi.readPictureEnglishProgress();assert.equal(legacy.completed.length,34);assert.equal(legacy.last,"of-vs-off");assert.equal(legacyApi.getNextPictureEnglishLesson(legacy).id,"wake-up");
 const mergedApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:["get-up"],last:"get-up"})});const merged=mergedApi.readPictureEnglishProgress();assert.deepEqual(Array.from(merged.completed),[]);assert.equal(merged.last,"wake-up");
 const season2Api=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:[...season1Ids,...season2Ids],last:"work-out"})});assert.equal(season2Api.getNextPictureEnglishLesson(season2Api.readPictureEnglishProgress()).id,"a-vs-the");
 const completeApi=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:ids,last:"work-out"})});assert.equal(completeApi.getNextPictureEnglishLesson(completeApi.readPictureEnglishProgress()).id,"get");
});

test("picture English hides only the shared contact footer",()=>{
 const chrome=fs.readFileSync("web-spa/src/components/AppChrome.tsx","utf8");
 assert.match(chrome,/const hideContactFooter=\/\^.*picture-english.*\.test\(location\.pathname\)/);
 assert.match(chrome,/fortuneHome\?<footer className="fortune-home-footer"[^]*:hideContactFooter\?null:<footer className="crew-contact-footer shell"/);
});

test("picture English playback hides shared navigation but retains lesson controls and reading mode",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 const css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 const player=fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(page,/data-show=\{showMode\|\|undefined\}/);
 assert.match(page,/const showMode=params.get\("mode"\)==="show"/);
 assert.match(css,/body:has\(\.picture-english-page\[data-show\]\) :is\(\.app-header,\.crew-mobile-dock,\.global-nav\)\{display:none\}/);
 assert.doesNotMatch(player,/body:has\(\.picture-english-page\[data-show\]/);
 assert.match(page,/<header className="picture-english-head">/);
 assert.match(page,/className="picture-english-read"[^>]*onClick=\{\(\)=>setShowMode\(false\)\}/);
});

test("duck contrast anchors cover all 101 lessons",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons}=api();
 const anchored=lessons.filter(lesson=>lesson.anchor);
 assert.equal(anchored.length,89);
 for(const id of["get","take","make-vs-do","give","come-vs-go"])assert.ok(anchored.some(lesson=>lesson.id===id),id);
 for(const lesson of anchored){
  assert.equal(lesson.anchor.image,"/images/picture-english/duck/"+lesson.id+".webp",lesson.id);
  assert.ok(fs.existsSync("web-spa/public"+lesson.anchor.image),lesson.id);
  assert.ok(lesson.anchor.story.length>10,lesson.id);
  assert.equal(lesson.anchor.markers.length,3,lesson.id);
  for(const marker of lesson.anchor.markers){assert.ok(marker.x>=0&&marker.x<=100,lesson.id);assert.ok(marker.y>=0&&marker.y<=100,lesson.id)}
 }
 assert.equal(lessons.filter(lesson=>!lesson.anchor).length,0);
 const component=fs.readFileSync("web-spa/src/teacher/PictureEnglishChunks.tsx","utf8");
 assert.match(component,/anchor&&<>/);
 assert.match(component,/anchor\.markers\.map/);
 assert.match(component,/遮住文字，想起三句/);
 assert.doesNotMatch(component,/<img|src=\{anchor\.image\}|marker\.x|marker\.y/);
 assert.match(component,/picture-english-anchor-choices/);
 assert.match(component,/onClick=\{\(\)=>pick\(index\)\}/);
 assert.match(component,/Hide the words, recall three phrases/);
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 assert.match(page,/PictureEnglishChunks key=\{lesson\.id\}/);
 const css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8")+fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(css,/\.picture-english-anchor-dot\{[^}]*width:44px;height:44px/);
 assert.match(css,/\.picture-english-chunks article\.is-hidden[^{]*\{[^}]*filter:blur\(7px\)/);
});

test("Picture English reading tutor uses canonical Godot outfit poses without loading legacy sprites",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 const buddy=fs.readFileSync("web-spa/src/components/KooloDuckBuddy.tsx","utf8");
 const entry=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");
 const readingBuddy=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckBuddy.tsx","utf8");
 const quiz=fs.readFileSync("web-spa/src/teacher/SelfStudyQuiz.tsx","utf8");
 const css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8")+fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(page,/lazy\(\(\)=>import\("\.\/PictureEnglishDuckBuddy"\)/);
 assert.match(page,/<PictureEnglishDuckBuddy /);
 assert.match(page,/picture-english-duck-check/);
 assert.match(readingBuddy,/useDuckOutfit/);
 assert.match(readingBuddy,/images\/duck-learn/);
 assert.doesNotMatch(readingBuddy,/export \{KooloDuckBuddy|duck-sprites|<canvas|useGodotStage/);
 assert.match(readingBuddy,/onClick=\{onPoke\}/);
 for(const outfit of ["star","berry","matcha","sunny","sakura"])for(const pose of ["point","think","celebrate"])assert.ok(fs.existsSync(`web-spa/public/images/duck-learn/${outfit}-${pose}.webp`));
 assert.match(buddy,/prefers-reduced-motion: reduce/);
 assert.match(buddy,/\/images\/picture-english\/duck-sprites/);
 assert.match(entry,/LearnDuckBadge/);
 assert.doesNotMatch(entry,/KooloDuckBuddy|useGodotStage|duck-sprites/);
 assert.match(quiz,/KooloDuckBuddy/);
 assert.match(css,/\.picture-english-duck-buddy\{/);
 const manifestPath="web-spa/public/images/picture-english/duck-sprites/manifest.json";
 assert.ok(fs.existsSync(manifestPath));
 const manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));
 for(const action of ["idle","blink","walk","point","aha","celebrate","think","sleep"]){
  assert.ok(manifest.actions[action],action);
  assert.ok(fs.existsSync("web-spa/public/images/picture-english/duck-sprites/"+manifest.actions[action].file),action);
 }
});

test("Picture English Duck Theater wires 2x2 watercolor props, box depth layers, and dynamic card fallback",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 const theater=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckTheater.tsx","utf8");
 const scenes=fs.readFileSync("web-spa/src/teacher/duckTheaterScenes.ts","utf8");
 assert.match(page,/lazy\(\(\)=>import\("\.\/PictureEnglishDuckTheater"\)/);
 assert.match(page,/<PictureEnglishDuckTheater /);
 assert.match(theater,/prop_box_back\.webp/);
 assert.match(theater,/prop_box_front\.webp/);
 assert.match(scenes,/resolveDuckTheaterScene/);
 const propManifestPath="web-spa/public/images/picture-english/duck-props/manifest.json";
 assert.ok(fs.existsSync(propManifestPath));
 const propManifest=JSON.parse(fs.readFileSync(propManifestPath,"utf8"));
 for(const key of ["box","box_back","box_front","coffee","book","key"]){
  assert.ok(propManifest.props[key],key);
  assert.ok(fs.existsSync("web-spa/public/images/picture-english/duck-props/"+propManifest.props[key].file),key);
 }
});

test("Picture English supports hands-free Duck Auto-Class with a manual lesson boundary and TTS fallback",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 const hook=fs.readFileSync("web-spa/src/teacher/useDuckAutoClass.ts","utf8");
 assert.match(page,/useDuckAutoClass/);
 assert.match(page,/picture-english-autoclass/);
 assert.match(page,/externalBeatIndex=\{autoClass\.theaterBeat\}/);
 assert.match(page,/externalActiveIndex=\{autoClass\.chunkIndex\}/);
 assert.match(hook,/buildLessonAutoClassSteps/);
 assert.doesNotMatch(hook,/onAdvanceLesson|autoChain|MAX_CHAIN_LESSONS/);
 assert.match(hook,/stop\(\);\s*callbacksRef.current.onDuckCue\("celebrate"/);
 assert.match(page,/onClick=\{\(\)=>choose\(following\)\}/);
 assert.match(hook,/speakLearningText/);
 assert.match(hook,/stopLearningSpeech/);
});

test("Picture English Cinema Show puts English on the board and keeps immediate translation optional",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 const show=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 const canvas=fs.readFileSync("web-spa/src/teacher/useDuckShowCanvas.ts","utf8");
 const cinema=show+"\n"+canvas;
 const css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8")+fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(page,/lazy\(\(\)=>import\("\.\/PictureEnglishDuckShow"\)/);
 assert.match(page,/<PictureEnglishDuckShow /);
 assert.match(show,/showSubtitles&&stageBeat\.subtitleZh\?/);
 assert.match(show,/duck-show-subtitle-toggle/);
 assert.match(canvas,/cur\.subtitleZh/);
 assert.match(cinema,/const bw=344,bh=224/);
 assert.ok(cinema.includes("fontSize*(weight===700?1.23:1.15)"));
 assert.ok(cinema.includes("slateY+38,slateW,translation?18:22"));assert.ok(cinema.includes("text.split(/\\r?\\n/)"));
 assert.ok(cinema.includes("patrick-hand-latin.woff2")&&fs.existsSync("web-spa/public/fonts/patrick-hand-latin.woff2"));
 assert.ok(cinema.includes("storyCardImg")&&cinema.includes("boardWipe"));
 assert.ok(css.includes(".duck-show-shell{display:flex;flex-direction:column;gap:8px"));
 assert.ok(css.includes(".duck-show-shell[data-focus]"));
 assert.match(cinema,/fitWrappedLines/);
 assert.match(cinema,/minSize:number/);
 assert.ok(cinema.includes('last+"…"'));
 assert.match(show,/aria-label=\{stageBeat\.subtitleEn\}/);
 assert.match(cinema,/prop_chalkboard\.webp/);
 assert.match(cinema,/bg_classroom\.webp/);
 assert.match(cinema,/prop_cat_act_f6_220x220\.webp/);
 assert.match(show,/catPokeRef/);
 assert.doesNotMatch(show,/duck-show-seasons|duck-show-topbar|duck-class-tools/);
 assert.ok(page.includes("showMode&&courseProgress")&&page.includes("!showMode&&courseProgress"));
 assert.ok(page.includes('className="picture-english-read"')&&page.includes('mode:"show"'));
 assert.ok(show.includes("useDuckFocus(")&&show.includes("fullscreen?toggleControls:togglePlayback"));
 const controls=show.slice(show.indexOf('<div className="duck-show-controls">'),show.indexOf('{more&&<div className="duck-more">'));
 assert.match(controls,/onPrevLesson\(\)[^>]*Previous lesson/);
 assert.match(controls,/onClick=\{restartLesson\}[^>]*Restart lesson/);
 assert.match(controls,/onNextLesson\(\)[^>]*Next lesson/);
 assert.doesNotMatch(controls,/Previous line|Next line|Replay line|disabled=\{!beatIdx\}/);
 const restart=show.slice(show.indexOf('  const restartLesson='),show.indexOf('  const togglePlayback='));
 assert.match(restart,/setPartState\(\{lessonId:lesson.id,index:0\}\)/);
 assert.match(restart,/setAnswerPick\(null\)/);
 assert.match(restart,/setFinishedConsequence\(null\)/);
 assert.match(restart,/playLine\(0\)/);
 assert.match(show,/if\(finished\)restartLesson\(\)/);
 assert.match(show,/if\(speechBlocked\)playLine\(beatIdx\)/);
 assert.ok(show.includes('finished&&<div className="duck-recap"')&&show.includes('finished&&<button type="button" className="duck-show-teacher-cta"'));
 assert.ok(show.includes("answerChoices.map"));
 assert.ok(show.includes("Correct. Say the full sentence"));
 assert.ok(show.includes("DUCK_CLASS_PART_BOUNDARIES[lesson.id]??[0,5,11,allBeats.length]"));
 assert.match(show,/playDuckSfx/);
 assert.match(show,/humanizeDuckSpeech\(/);
 assert.match(show,/catBanterForBeat\(/);
 assert.match(show,/PIPER_CAT_VOICE_ID/);
 const sfx=fs.readFileSync("web-spa/src/teacher/duckShowSfx.ts","utf8");
 assert.match(sfx,/AudioContext/);
 const entry=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");
 assert.match(entry,/&mode=show/);
 const sm=JSON.parse(fs.readFileSync("web-spa/public/images/picture-english/duck-sprites/manifest.json","utf8"));
 for(const a of ["talk","write"]){
  assert.ok(sm.actions[a],a);
  assert.ok(fs.existsSync("web-spa/public/images/picture-english/duck-sprites/"+sm.actions[a].file),a);
 }
 const pm=JSON.parse(fs.readFileSync("web-spa/public/images/picture-english/duck-props/manifest.json","utf8"));
 for(const k of ["chalkboard","pointer","apple","star","cat_student"]){
  assert.ok(pm.props[k],k);
  assert.ok(fs.existsSync("web-spa/public/images/picture-english/duck-props/"+pm.props[k].file),k);
 }
});

test("Retired sentence links fall through to Picture English while Duck Show stays available",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 assert.doesNotMatch(page,/DuckRestaurant|DuckSentences|小鴨組句|["']sentences["']/);
 assert.match(page,/params.get\("mode"\)==="show"/);
 assert.match(page,/<PictureEnglishDuckShow /);
 assert.doesNotMatch(page,/<PictureEnglishDiagram /);
 assert.match(page,/className="picture-english-card picture-english-hero"/);
 assert.match(page,/<PictureEnglishDuckTheater /);
});

test("All 101 Duck classes keep English speech, concise pacing, and chapter boundaries",()=>{
 const file=fs.readFileSync("web-spa/src/teacher/duckClassScripts.ts","utf8");
 const js=stripTypeScriptTypes(file,{mode:"strip"}).replace(/^export /gm,"");
 const {duckClass,DUCK_CLASS_PART_BOUNDARIES}=vm.runInNewContext(js+"\n;({duckClass,DUCK_CLASS_PART_BOUNDARIES})");
 const pilots=["get","in-on-at","pick-up","wake-up"];
 const lessons=Array.from(api().PICTURE_ENGLISH_LESSONS);
 assert.equal(lessons.length,89);
 const packs={};
 for(const [group,name] of Object.entries({words:"Word",prepositions:"Place",phrasalVerbs:"Phrase",understanding:"Contrast"})){
  const source=fs.readFileSync('web-spa/src/teacher/duck'+name+'Stories.ts',"utf8");
  packs[group]=vm.runInNewContext(stripTypeScriptTypes(source,{mode:"strip"}).replace(/^export /gm,"")+"\n;"+name.toLowerCase()+"Stories");
  assert.ok(lessons.filter(l=>l.group===group&&!(["get","in-on-at","pick-up"].includes(l.id))).every(l=>Object.hasOwn(packs[group],l.id)));
 }
 for(const lesson of lessons){
  const {id,group}=lesson;
  const story=packs[group][id];
  const beats=duckClass(id,"zh-TW",story,lesson);
  assert.equal(duckClass(id,"ja",story,lesson),null);
  assert.equal(duckClass(id,"en",story,lesson),null);
  if(!pilots.includes(id)){
   assert.equal(story.length,16,id);
   if(pilots.includes(id))assert.ok(beats.filter(x=>x.cue==="answer").length>=3,id);
  else assert.equal(beats.filter(x=>x.cue==="answer").length,4,id);
   assert.equal(beats.filter(x=>x.cue==="repeat").length,1,id);
   assert.equal(beats.length,16,id);
   const [first,second]=lesson.blocks;
   assert.equal(beats[1].cue,"teach",id);
   assert.equal(beats[1].cardText,first.text+" ↔ "+second.text,id);
   assert.ok(beats[1].subtitleEn.includes(first.text)&&beats[1].subtitleEn.includes(second.text),id);
   assert.ok(beats[1].subtitleZh.includes(first.cue)&&beats[1].subtitleZh.includes(second.cue),id);
  }
  if(pilots.includes(id))assert.equal(beats.length,({get:20,"in-on-at":20,"pick-up":21,"wake-up":20})[id],id);
  else assert.equal(beats.length,16,id);
  assert.equal(beats.at(-1).cue,"recap");
  assert.equal(beats.filter(x=>x.cue==="cat").length,0,id);
  assert.ok(beats.filter(x=>x.cue==="answer").length>=3,id);
  for(const [beatIndex,beat] of beats.entries()){
   assert.equal(beat.speechLang,"en");
   if(!(id==="wake-up"&&beatIndex===0))assert.equal(beat.speechText,beat.subtitleEn);
   assert.doesNotMatch(beat.speechText,/[\u3400-\u9fff…]/);
   assert.match(beat.subtitleZh,/[\u3400-\u9fff]/);
   assert.ok(beat.holdMs>=beat.pauseMs+2500);
   if(beat.cue==="repeat")assert.equal(beat.pauseMs,3000);
   if(beat.cue==="answer")assert.equal(beat.pauseMs,beat.answerChoices?8000:4500);
  }
 }
 const wakeUp=duckClass("wake-up","zh-TW");
 assert.equal(wakeUp.length,20);
 assert.ok(wakeUp.filter(x=>x.cue==="answer").length>=3);
 assert.ok(wakeUp.some(x=>x.subtitleEn.includes("wake me up")));
 assert.ok(wakeUp.some(x=>x.subtitleEn.includes("get up")));
 assert.equal(wakeUp.filter(x=>x.answerChoices).length,3);
 assert.deepEqual(Array.from(wakeUp[2].answerChoices,x=>x.correct),[true,false]);
 assert.deepEqual(Array.from(wakeUp[8].answerChoices,x=>x.correct),[false,true]);
 assert.deepEqual(wakeUp[0].subtitleEn.split("\n"),["wake up = eyes open","get up = feet on floor"]);
 assert.deepEqual(wakeUp[0].subtitleZh.split("\n"),["wake up：醒來，眼睛睜開","get up：起床，腳踩地板"]);
 assert.match(wakeUp[3].subtitleEn,/still in bed/);
 assert.match(wakeUp[5].subtitleEn,/get up.*leave the bed/);
 assert.match(wakeUp[7].subtitleEn,/wake up at six.*get up at six ten/);
 assert.match(wakeUp[13].subtitleEn,/wake you up/);
 assert.match(wakeUp[16].subtitleEn,/person goes in the middle/);
 assert.match(wakeUp[18].subtitleEn,/still in bed/);
 assert.match(wakeUp[0].speechText,/Wake up.*Get up/);
 assert.ok(wakeUp.every(x=>x.subtitleEn.length<=80&&x.subtitleZh.length<=44));
 assert.ok(wakeUp[0].subtitleEn.length>30,"the opening hook keeps enough detail to explain both phrases");
 assert.equal(wakeUp[0].speechText,"Wake up: your eyes open. Get up: your feet hit the floor.");assert.ok(wakeUp.slice(1).every(x=>x.speechText===x.subtitleEn));
 assert.deepEqual(JSON.parse(JSON.stringify(DUCK_CLASS_PART_BOUNDARIES)),{get:[0,7,14,20],"in-on-at":[0,7,14,20],"pick-up":[0,7,14,21],"wake-up":[0,7,14,20]});
 for(const [id,boundaries] of Object.entries(DUCK_CLASS_PART_BOUNDARIES)){
  assert.equal(boundaries[0],0,id);
  assert.equal(boundaries.at(-1),({get:20,"in-on-at":20,"pick-up":21,"wake-up":20})[id],id);
  assert.equal(boundaries.length,4,id);
  for(let i=0;i<boundaries.length-1;i++)assert.ok(boundaries[i+1]-boundaries[i]<=12,id);
 }
 const show=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 const canvas=fs.readFileSync("web-spa/src/teacher/useDuckShowCanvas.ts","utf8");
 const cinema=show+"\n"+canvas;
 assert.match(show,/wakeWaitRef\.current\?\.\(\)/);
 assert.match(show,/className="duck-show-next-lesson"/);
 assert.doesNotMatch(show,/nextCbRef|continuousRef|autoNext|setAutoNext/);
 assert.match(show,/onClick=\{part\+1<partCount\?continuePart:onNextLesson\}/);
 assert.match(show,/onClick=\{onDone\}/);
 assert.match(show,/onClick=\{\(\)=>\{stopLearningSpeech\(\);onPracticeTeacher\(\)\}\}/);
 assert.match(show,/await wait\(needsButton\?null:cur.pauseMs\)/);
 assert.match(show,/if\(ms!==null\)timer=window.setTimeout/);
 assert.doesNotMatch(cinema,/cat_talk|cue==="cat"/);
 assert.match(cinema,/cat_student/);
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 assert.match(page,/nextLessonTitle=\{following\.word\}/);
 const box=duckClass("in-on-at","zh-TW");
 for(const pose of ["in_box","on_box","at_box"])assert.ok(box.some(x=>x.cue==="answer"&&x.pose===pose));
});

test("55 story lessons cover all previous links, bilingual scenes and quizzes",()=>{
 const strip=name=>stripTypeScriptTypes(fs.readFileSync("web-spa/src/teacher/"+name,"utf8"),{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"");
 const oldIds=[...ids,"get-up","go","come","see","look","say","tell","make","work","take-off","turn-off","go-back","come-in"];
 const context=vm.createContext({original:api(),localStorage:{getItem:()=>JSON.stringify({last:"find-out",completed:[...oldIds,"missing"]})}});
 vm.runInContext(strip("pictureStoryData.ts")+"\n"+strip("pictureStoryCourse.ts")+"\nObject.assign(globalThis,{pictureStories,pictureCourse,pictureStory,pictureEnglishMaterial})",context);
 assert.deepEqual(context.pictureStories.flatMap(row=>[row.id,...row.aliases]).sort().join(","),oldIds.sort().join(","));
 const baseline=context.pictureCourse("en").PICTURE_ENGLISH_LESSONS;
 for(const locale of ["zh-TW","zh-CN","en","ja","ko","fr","es","de","it","pt","vi","id","th","ar","ru","hi","tr","ms","und"]){
  const course=context.pictureCourse(locale);
  assert.equal(course.PICTURE_ENGLISH_LESSONS.length,55);
  assert.deepEqual(course.PICTURE_ENGLISH_LESSONS.map(l=>[l.id,l.blocks.map(b=>b.example),l.firstQuestion,l.correct]),baseline.map(l=>[l.id,l.blocks.map(b=>b.example),l.firstQuestion,l.correct]),locale);
  assert.equal(course.readPictureEnglishProgress().last,"find");
  assert.equal(course.readPictureEnglishProgress().completed.length,55);
  for(const lesson of course.PICTURE_ENGLISH_LESSONS){
   const row=context.pictureStory(lesson.id);
   assert.equal(new Set(row.examples.map(e=>e[0])).size,3,row.id);
   assert.ok(row.question.endsWith("?")&&row.questionZh.includes("？"),row.id);
   assert.equal(lesson.correct,row.examples[row.answer][1]);
   assert.ok(context.pictureEnglishMaterial(row.id,locale).policy.includes(row.hook));
   assert.ok(context.pictureEnglishMaterial(row.id,locale).opening.endsWith(row.question));
   for(const alias of row.aliases)assert.equal(context.pictureStory(alias),row);
  }
 }
});

test("Duck board and subtitles translate every story beat without changing spoken English",()=>{
 const read=file=>fs.readFileSync("web-spa/src/teacher/"+file,"utf8");
 const strip=code=>stripTypeScriptTypes(code,{mode:"strip"}).replace(/^export /gm,"");
 const show=read("PictureEnglishDuckShow.tsx");
 const beatsMod=read("pictureEnglishShowBeats.ts");
 const script=beatsMod.slice(beatsMod.indexOf("export function storyBeats("),beatsMod.indexOf("type Series="));
 const {pictureStories,storyBeats,takeChoiceLesson}=vm.runInNewContext(strip(read("pictureStoryData.ts")+"\n"+read("takeChoiceLesson.ts")+"\n"+script)+"\n;({pictureStories,storyBeats,takeChoiceLesson})");
 const locales=JSON.parse(fs.readFileSync("config/ui-locales.json","utf8")).locales;
 const loader=read("pictureStorySubtitles.ts");
 assert.ok(show.includes("use(subtitles)[lesson.id]"));
 assert.ok(show.includes("storyBeats(row,zh,lines,locale)"));
 for(const {code} of locales){
  if(code==="en"||code==="zh-TW")continue;
  assert.ok(loader.includes('import("./storySubtitles/'+code+'.json")'),code);
  const pack=JSON.parse(read("storySubtitles/"+code+".json"));
  assert.equal(Object.keys(pack).length,55,code);
  for(const row of pictureStories){
   const lines=pack[row.id],key=code+"/"+row.id;
   const authoredSlots={"take":[6,1,7,2,8,3,9,10],"put":[6,7,1,8,2,9,3,10],"keep":[6,7,1,8,2,9,3,10],"want":[6,7,1,2,8,3,9,10],"think":[6,1,7,2,8,3,9,10],"feel":[6,7,1,8,2,9,3,10],"bring-vs-take":[6,1,7,2,8,3,9,10],"turn":[6,1,7,2,8,3,9,10],"make-vs-do":[6,1,7,2,8,3,9,10],"job-vs-work":[6,7,1,8,2,9,3,10],"by-with":[6,1,7,2,8,3,9,10],"to-for":[6,1,7,2,8,3,9,10],"pick-up":[6,7,1,8,2,9,3,10],"go-out":[6,1,7,2,8,3,9,10],"give-up":[6,1,7,2,8,3,9,10],"look-after":[6,1,7,2,8,3,9,10],"sit-down":[6,1,7,2,8,11,9,10],"run":[6,1,7,2,8,3,9,10],"ask":[6,7,8,2,9,10,11,12],"try":[6,7,8,9,10,11,12,13],"find":[6,7,8,9,10,11,12,13],"play":[6,1,7,8,9,10,11,12],"put-on":[6,7,8,9,10,3,11,12],"pay-for":[6,1,7,2,8,9,3,10],"put-off":[6,1,7,2,8,3,9,10],"turn-on":[6,7,8,9,10,11,12,13],"come-back":[6,7,8,9,10,11,12,13],"get-out":[6,7,8,9,10,11,12,13],"get-over":[6,7,1,8,9,10,11,12],"run-out-of":[6,1,7,8,9,10,11,12],"work-out":[6,1,7,2,8,9,3,10],"in-on-at":[6,1,7,2,8,3,9,10],"into-vs-out-of":[6,1,7,2,8,3,9,10],"over-vs-under":[6,1,7,2,8,3,9,10],"behind-vs-in-front-of":[6,1,7,2,8,3,9,10],"between":[6,1,7,2,8,3,9,10],"through":[6,1,7,2,8,3,9,10],"about":[6,1,7,2,8,3,9,10],"before-vs-after":[6,1,7,2,8,3,9,10],"a-vs-the":[6,1,7,2,8,3,9,10],"ed-vs-ing":[6,1,7,2,8,3,9,10],"say-vs-tell":[6,1,7,2,8,3,9,10],"borrow-vs-lend":[6,1,2,7,8,3,9,10],"house-vs-home":[6,1,7,2,8,3,9,10],"see-watch-look":[6,1,2,7,8,3,9,10],"listen-vs-hear":[6,1,7,2,8,3,9,10],"will-vs-going-to":[6,1,7,2,8,3,9,10],"win-vs-beat":[6,1,7,2,8,3,9,10],"miss":[6,1,7,2,8,3,9,10],"right":[1,6,7,2,8,3,9,10],"fine":[6,1,7,2,8,3,9,10],"light":[6,1,7,2,8,3,9,10],"wake-up":[8,1,9,2,10,3,11,12]};
   assert.equal(lines.length,row.id==="get"?12:row.id==="hard-vs-hardly"?21:authoredSlots[row.id]?Math.max(6,...authoredSlots[row.id])+1:6,key);
   assert.ok(lines.every(s=>typeof s==="string"&&s.trim()),key);
   const beats=storyBeats(row,code==="zh-CN",lines,code);
   const expected=row.id==="get"?lines.map((_,i)=>i):row.id==="hard-vs-hardly"?lines.slice(6).map((_,i)=>i+6):authoredSlots[row.id]?[...authoredSlots[row.id],...(row.id==="wake-up"?[6,7]:[]),4,1+row.answer,5]:[0,...(row.id==="wake-up"?[6,7]:[]),1,2,3,4,1+row.answer,5];
   assert.deepEqual(Array.from(beats,b=>b.subtitleZh),expected.map((i,j)=>row.id==="take"&&beats[j].id==="take-scene-quiz"?takeChoiceLesson(code).translation:lines[i]),key);
   assert.deepEqual(beats.map(b=>b.speechText),storyBeats(row,true).map(b=>b.subtitleEn),key);
   for(const beat of beats){
    assert.equal(beat.speechLang,"en",key);
    assert.notEqual(beat.subtitleZh,beat.cardText,key);
   }
   if(code==="ja"&&row.id==="get")assert.match(beats[6].subtitleZh,/ピザの耳/);
  }
 }
});

test("pizza pilot authors natural actor turns, stable cues and a transfer quiz without generic chatter",()=>{
 const read=file=>fs.readFileSync("web-spa/src/teacher/"+file,"utf8");
 const strip=code=>stripTypeScriptTypes(code,{mode:"strip"}).replace(/^export /gm,"");
 const source=read("pictureEnglishShowBeats.ts");
 const script=source.slice(source.indexOf("export function storyBeats("),source.indexOf("type Series="));
 const humanizers=source.slice(source.indexOf("export function seedFor("),source.indexOf("export function buildShowBeats("));
 const {pictureStories,storyBeats,humanizeDuckSpeech,catBanterForBeat}=vm.runInNewContext(strip(read("pictureStoryData.ts")+"\n"+read("takeChoiceLesson.ts")+"\n"+script+"\n"+humanizers)+"\n;({pictureStories,storyBeats,humanizeDuckSpeech,catBanterForBeat})");
 const row=pictureStories.find(r=>r.id==="get"),beats=storyBeats(row,true);
 assert.equal(beats.length,12);
 assert.equal(new Set(beats.map(b=>b.id)).size,12);
 assert.equal(beats.filter(b=>b.speaker==="cat").length,5);
 assert.deepEqual(Array.from(beats.slice(0,4),b=>b.speaker),["cat","duck","cat","duck"]);
 for(const [index,b] of beats.entries()){
  assert.ok(b.id.startsWith("pizza-"));
  assert.equal(humanizeDuckSpeech(b,index,row.id,true),b.speechText);
  assert.equal(catBanterForBeat(b,index,row.id,true),null);
  assert.ok(b.speechText.split(/\s+/).length<=16,b.id);
 }
 const quiz=beats.find(b=>b.cue==="answer");
 assert.equal(quiz.id,"pizza-quiz");
 assert.match(quiz.speechText,/pencil/);
 assert.equal(quiz.answerChoices.filter(c=>c.correct).length,1);
 assert.equal(quiz.answerChoices.find(c=>c.correct).label,"give back");
 assert.equal(beats.find(b=>b.cue==="repeat").cardText,"give back");
 const spokenOverrides={"ask":{"1":"I came to ask for help.","3":"Of course. Help yourself!"},"try":{"1":"I'm trying to open the can, but it's stuck.","2":"Try using a spoon.","3":"Let's use the can opener. Dinner!"},"find":{"1":"I'm looking for my keys everywhere.","2":"I found them in my shoe!","3":"Let's check the camera to find out who hid them."},"play":{"2":"Maybe he wants to play the guitar while we practise.","3":"It just wants to play with the ball."},"put-on":{"1":"I put on my coat before I left home.","2":"Yes! Can I try on this jacket?"},"turn-on":{"1":"I turned on the TV by mistake.","2":"I'll turn down the volume.","3":"One song. Then I'll turn off the TV."},"come-back":{"1":"Yes! The barista said, 'Can you come back to the café?'","2":"I need to go back to the café.","3":"Bring back a brownie!"},"get-out":{"1":"I got in a taxi with my suitcase.","2":"I got out of the taxi without it.","3":"I got on a bus."},"get-over":{"2":"You always cheer me up with that silly dance.","3":"A little. It takes time to get over a loss."},"run-out-of":{"2":"Oh no! I've run out of power.","3":"Thanks! I'll charge up my phone."}};
 const authoredIds=["take","put","keep","want","think","feel","bring-vs-take","turn","make-vs-do","job-vs-work","by-with","to-for","pick-up","go-out","give-up","look-after","sit-down","run","ask","try","find","play","put-on","pay-for","put-off","turn-on","come-back","get-out","get-over","run-out-of","work-out","in-on-at","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","a-vs-the","ed-vs-ing","say-vs-tell","borrow-vs-lend","house-vs-home","see-watch-look","listen-vs-hear","will-vs-going-to","win-vs-beat","miss","right","fine","light","wake-up"];
 for(const id of authoredIds){
  const scene=pictureStories.find(r=>r.id===id),turns=storyBeats(scene,true);
  assert.equal(turns.length,id==="wake-up"?13:11,id);
  assert.equal(new Set(turns.map(b=>b.id)).size,turns.length,id);
  assert.ok(turns.every(b=>b.id.startsWith(id+"-scene-")&&b.speaker&&b.subtitleZh&&b.speechText.split(/\s+/).length<=24),id);
  assert.ok(turns.slice(0,8).every((b,i,a)=>!i||b.speaker!==a[i-1].speaker),id);
  assert.ok(scene.examples.every(([label,en],i)=>turns.slice(0,8).some(b=>b.cardText===label&&b.speechText===(spokenOverrides[id]?.[i+1]??(id==="make-vs-do"?en.replace(/^I make /,"I made "):id==="sit-down"&&en===scene.examples[2][1]?"Can I stay seated for this round?":en)))),id);
  const question=turns.find(b=>b.id===id+"-scene-quiz");
  if(id==="wake-up")assert.deepEqual(Array.from(turns.filter(b=>b.cue==="answer"),b=>b.answerChoices.find(c=>c.correct).label),["wake up","stay in bed","get up"]);
  if(id==="take"){
   assert.match(question.speechText,/both hands.*stay right here, untouched/);
   assert.deepEqual(Array.from(question.answerChoices,c=>c.consequence.id),["take-carry","take-hold","take-bite"]);
  }else assert.equal(question.speechText,scene.question,id);
  assert.equal(question.answerChoices.filter(c=>c.correct).length,1,id);
  assert.equal(question.answerChoices.find(c=>c.correct).label,id==="take"?"Could you hold this for me?":scene.examples[scene.answer][0],id);
  assert.equal(turns.find(b=>b.cue==="repeat").speechText,scene.examples[scene.answer][1],id);
  for(const [i,b] of turns.entries()){
   assert.equal(humanizeDuckSpeech(b,i,id,true),b.speechText,id);
   assert.equal(catBanterForBeat(b,i,id,true),null,id);
  }
 }
 assert.equal(authoredIds.length,53);
 assert.deepEqual(new Set(["get","hard-vs-hardly",...authoredIds]),new Set(pictureStories.map(r=>r.id)));
 assert.ok(pictureStories.every(r=>storyBeats(r,true).every(b=>b.speaker)));
 const show=read("PictureEnglishDuckShow.tsx");
 assert.match(show,/stageClockPlaying=stagePlaying&&\(!beat.speechText\|\|muted\|\|stageStartedKey===voiceCueKey\)/);
 assert.match(show,/onPlayback:audio=>\{if\(current\(\)\)\{playbackStarted=true;speaking.current=true;setStageSpeaker\(cur.speaker\?\?"duck"\);setStageStartedKey\(voiceCueKey\)/);
});

test("hard vs hardly pilot keeps the approved B dialogue and a real quiz before the answer",()=>{
 const read=file=>fs.readFileSync("web-spa/src/teacher/"+file,"utf8");
 const strip=code=>stripTypeScriptTypes(code,{mode:"strip"}).replace(/^export /gm,"");
 const source=read("pictureEnglishShowBeats.ts");
 const script=source.slice(source.indexOf("export function storyBeats("),source.indexOf("type Series="));
 const humanizers=source.slice(source.indexOf("export function seedFor("),source.indexOf("export function buildShowBeats("));
 const {pictureStories,storyBeats,humanizeDuckSpeech,catBanterForBeat}=vm.runInNewContext(strip(read("pictureStoryData.ts")+"\n"+read("takeChoiceLesson.ts")+"\n"+script+"\n"+humanizers)+"\n;({pictureStories,storyBeats,humanizeDuckSpeech,catBanterForBeat})");
 const row=pictureStories.find(r=>r.id==="hard-vs-hardly"),beats=storyBeats(row,true);
 const lines=[
  ["duck","Hey! How's your new job going?"],
  ["cat","Great! I'm a security guard."],
  ["duck","The other guards work hard all night."],
  ["cat","So do I!"],
  ["duck","You hardly work. You sleep on the monitor!"],
  ["cat","Actually, I caught a mouse."],
  ["duck","A mouse?"],
  ["cat","Yep. It had a USB cable."],
  ["duck","That's a computer mouse!"],
  ["cat","Well, I work hard at sleeping."],
  ["duck","Work hard means you put in effort. Hardly work means you do almost nothing."],
  ["duck","Quick check. If I sleep all day at work, do I work hard or hardly work?"],
  ["cat","Hardly work!"],
  ["duck","Exactly! And actually helps you correct someone."],
  ["cat","Actually, I'm very good at sleeping."]
 ];
 assert.deepEqual(Array.from(beats,b=>[b.speaker,b.speechText]),lines);
 assert.equal(new Set(beats.map(b=>b.id)).size,15);
 for(const [index,b] of beats.entries()){
  assert.ok(b.id.startsWith("hardly-"));
  assert.equal(humanizeDuckSpeech(b,index,row.id,true),b.speechText);
  assert.equal(catBanterForBeat(b,index,row.id,true),null);
  assert.equal(b.speechLang,"en");
  assert.ok(b.subtitleZh.trim());
  if(b.cue!=="answer")assert.ok(b.pauseMs>0&&b.pauseMs<500,b.id);
 }
 const quiz=beats.find(b=>b.cue==="answer");
 assert.equal(quiz.id,"hardly-quiz");
 assert.ok(quiz.pauseMs>0);
 assert.deepEqual(Array.from(quiz.answerChoices,c=>[c.label,c.correct]),[["work hard",false],["hardly work",true]]);
 assert.equal(beats[beats.indexOf(quiz)+1].id,"hardly-answer");
 assert.equal(beats.at(-1).cue,"recap");
 assert.equal(beats.at(-1).cardText,"work hard / hardly work / actually");
 assert.ok(storyBeats(row,false).every(b=>!b.subtitleZh));
});

test("compact English tip quiz uses the actual rendered Godot duck poses and current outfit",()=>{
 const root="web-spa/public/images/duck-learn/";
 const entry=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");
 assert.match(entry,/const \[duckOutfit\]=useDuckOutfit\(\)/);
 assert.match(entry,/pose=\{choice===null\?"point":correct\?"celebrate":"think"\}/);
 assert.match(entry,/\/images\/duck-learn\/\$\{outfit\}-\$\{pose\}\.webp/);
 assert.match(entry,/storyQuickQuizLines\(story.id,rows\[story.id\]\)/);
 for(const outfit of ["star","berry","matcha","sunny","sakura"]){
  for(const pose of ["point","think","celebrate"]){
   const image=fs.readFileSync(root+outfit+"-"+pose+".webp");
   assert.equal(image.toString("ascii",0,4),"RIFF");
   assert.equal(image.toString("ascii",8,12),"WEBP");
   assert.ok(image.length<28*1024,outfit+"-"+pose);
  }
 }
 const file=fs.readFileSync("web-spa/src/teacher/pictureStorySubtitles.ts","utf8");
 const fn=stripTypeScriptTypes(file.slice(file.indexOf("export function storyQuickQuizLines")), {mode:"strip"}).replace("export function","function");
 const quick=vm.runInNewContext(fn+";storyQuickQuizLines");
 for(const code of ["ja","ko","vi","es","pt-BR","de","fr","id","th","zh-CN"]){
  const pack=JSON.parse(fs.readFileSync("web-spa/src/teacher/storySubtitles/"+code+".json","utf8"));
  assert.deepEqual(Array.from(quick("get",pack.get)),[0,1,3,6,9,11].map(index=>pack.get[index]),code);
  assert.deepEqual(Array.from(quick("hard-vs-hardly",pack["hard-vs-hardly"])),pack["hard-vs-hardly"].slice(0,6),code);
  assert.deepEqual(Array.from(quick("wake-up",pack["wake-up"])),pack["wake-up"].slice(0,8),code);
  for(const id of ["take","put","keep","want","think","feel","bring-vs-take","turn","make-vs-do","job-vs-work","by-with","to-for","pick-up","go-out","give-up","look-after","sit-down","run","ask","try","find","play","put-on","pay-for","put-off","turn-on","come-back","get-out","get-over","run-out-of","work-out","in-on-at","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","a-vs-the","ed-vs-ing","say-vs-tell","borrow-vs-lend","house-vs-home","see-watch-look","listen-vs-hear","will-vs-going-to","win-vs-beat","miss","right","fine","light"])assert.deepEqual(Array.from(quick(id,pack[id])),pack[id].slice(0,id==="wake-up"?8:6),code);
 }
});

test("board types English with timed audio playback; translation no longer waits for typing",()=>{
 const show=fs.readFileSync("web-spa/src/teacher/useDuckShowCanvas.ts","utf8");
 const helpers=show.slice(show.indexOf("function boardProgress("),show.indexOf("type DuckShowAnimState="));
 const {boardLetterCount,boardProgress,chalkSpans,boardTokens}=vm.runInNewContext(stripTypeScriptTypes(helpers+fs.readFileSync("web-spa/src/teacher/duckChalk.ts","utf8").replace("export function","function"),{mode:"strip"})+"\n;({boardLetterCount,boardProgress,chalkSpans,boardTokens})");
 const line="He gives the crust back to me.";
 assert.deepEqual(Array.from(chalkSpans(line,["","","give back"]),hit=>line.slice(hit.start,hit.end)),["gives","back"]);
 assert.ok(boardTokens("我用 give back。").includes("give"));
 assert.equal(boardLetterCount(10,boardProgress(0,-Infinity,500,null)),0);
 assert.equal(boardLetterCount(10,boardProgress(0,250,500,null)),5);
 assert.equal(boardLetterCount(10,boardProgress(0,999,500,{duration:4,currentTime:1})),2);
 assert.equal(boardProgress(.5,10,500,null),.5);
 assert.equal(boardLetterCount(10,.999),9);
 assert.equal(boardLetterCount(10,boardProgress(0,501,500,null)),10);
 assert.doesNotMatch(show,/setRevealed/);
 assert.match(show,/latest.current.showTranslation\?cur.subtitleZh/);
 assert.match(show,/drawBoardTranslation\(ctx,translation/);
 const dom=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 assert.doesNotMatch(dom,/revealed===beat|setRevealed|duck-godot-board-translation/);
 assert.match(dom,/showSubtitles&&stageBeat\.subtitleZh\?/);
 assert.match(dom,/<span className="duck-board-translation"[^>]*>\{stageBeat\.subtitleZh\}<\/span>/);
 assert.doesNotMatch(dom,/duck-show-board-translation/);
 assert.match(dom,/\[showSubtitles,setShowSubtitles\]=useState\(true\)/);
 assert.match(dom,/onClick=\{\(\)=>setShowSubtitles\(value=>!value\)\}/);
});

test("Godot blackboard emphasizes whole contrasting phrases; CC does not duplicate English",()=>{
 const matchSource=fs.readFileSync("web-spa/src/teacher/duckChalk.ts","utf8").replace("export function","function");
 const chalkSpans=vm.runInNewContext(stripTypeScriptTypes(matchSource,{mode:"strip"})+";chalkSpans");
 const line="I work hard, but you hardly work. Actually, she works hardly at all.";
 const hits=Array.from(chalkSpans(line,["work hard","hardly work","actually"])).sort((a,b)=>a.start-b.start);
 assert.deepEqual(hits.map(({start,end,color})=>[line.slice(start,end),color]),[["work hard","#ffdf75"],["hardly work","#82f3da"],["Actually","#ffb9d4"]]);
 assert.equal(chalkSpans("Hardly!",["hard"]).length,0);
 assert.equal(chalkSpans("I got the last slice!",["get"]).length,1);
 assert.equal(chalkSpans("I made dinner for two.",["make dinner"]).length,1);
 assert.equal(chalkSpans("You’re giving it back?",["give back"]).length,2);
 const split="Can you give the cake back?";
 assert.deepEqual(Array.from(chalkSpans(split,["give back"]),hit=>split.slice(hit.start,hit.end)),["give","back"]);
 const component=fs.readFileSync("web-spa/src/teacher/DuckChalkText.tsx","utf8");
 assert.match(component,/if\(quiz\)return text/);
 assert.match(component,/chalkSpans\(text,phrases\)\.sort/);
 assert.match(component,/<mark[^>]*data-tone=\{tone\}/);
 const show=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 assert.match(show,/const focusPhrases=lesson.blocks.map/);
 assert.match(show,/quiz=\{beat.cue==="answer"&&!consequence\}/);
 assert.match(show,/className="duck-godot-board-en" lang="en">\{chalkText\}/);
 assert.doesNotMatch(show,/className="duck-show-sub-en"|revealed===beat/);
 assert.match(show,/:<span className="duck-godot-caption"><span lang="en">\{chalkText\}<\/span>\{translation\}/);
 const css=fs.readFileSync("web-spa/src/teacher/duckChalk.css","utf8")+fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(css,/@keyframes duck-chalk-sweep/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.duck-chalk-highlight\{animation:none\}\}/);
 assert.match(css,/\.duck-godot-board-en\{[^}]*overflow-wrap:anywhere/);
 assert.match(css,/\.duck-board-translation\{[^}]*white-space:pre-line;overflow-wrap:anywhere/);
 assert.match(show,/data-translated=\{!!translation\|\|undefined\}/);
 assert.doesNotMatch(css,/data-board-cc/);
});

test("manual recall and speaking prompts wait for the learner without a timer",async()=>{
 const show=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 const piece=show.slice(show.indexOf("let timer:number|undefined;"),show.indexOf("const current=()=>runIdRef"));
 const wakeWaitRef={current:null};
 const wait=vm.runInNewContext(stripTypeScriptTypes(piece,{mode:"strip"})+"\n;wait",{wakeWaitRef,window:{clearTimeout(){},setTimeout(){throw Error("unexpected timer")}}});
 let advanced=false;
 const waiting=wait(null).then(()=>{advanced=true});
 await Promise.resolve();
 assert.equal(advanced,false);
 wakeWaitRef.current();
 await waiting;
 assert.equal(advanced,true);
 assert.equal(wakeWaitRef.current,null);
 const card=fs.readFileSync("web-spa/src/teacher/PictureEnglishEntryCard.tsx","utf8");
 assert.match(card,/const \[open,setOpen\]=useState\(false\)/);
 assert.match(card,/open&&<fieldset>/);
 assert.match(card,/correct&&<span lang="en">/);
 assert.doesNotMatch(card,/setTimeout|navigate\(|localStorage.setItem/);
});

test("manual recall prefers yesterday's last completed story without dating navigation or legacy records",()=>{
 const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
 const strip=code=>stripTypeScriptTypes(code,{mode:"strip"}).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"");
 const page=read("PictureEnglishPage.tsx");
 const save=page.slice(page.indexOf("const saveProgress="),page.indexOf("const choose="));
 let clock=new Date(2026,11,31,23,55);
 class Clock extends Date{constructor(...args){super(...(args.length?args:[clock.getTime()]))}}
 let stored=JSON.stringify({completed:["get"],last:"get"});
 const original=api();
 const env=vm.createContext({Date:Clock,original,PICTURE_ENGLISH_PROGRESS_KEY:original.PICTURE_ENGLISH_PROGRESS_KEY,
  localStorage:{getItem:()=>stored,setItem:(_,value)=>{stored=value}},setProgress(){}});
 vm.runInContext(strip(read("pictureStoryData.ts"))+"\n"+strip(read("pictureStoryCourse.ts"))+"\n"+strip(save)+"\nObject.assign(globalThis,{saveProgress,recallStory,pictureCourse})",env);
 const readProgress=env.pictureCourse("zh-TW").readPictureEnglishProgress;
 const recall=()=>JSON.parse(JSON.stringify(env.recallStory(readProgress())));
 const complete=id=>env.saveProgress({completed:[id],last:id},id);
 assert.deepEqual(recall(),{id:"get",yesterday:false});
 complete("get");
 complete("take");
 clock=new Date(2027,0,1,0,5);
 env.saveProgress({completed:[],last:"get"});
 assert.deepEqual(recall(),{id:"take",yesterday:true});
 complete("get");
 assert.deepEqual(recall(),{id:"take",yesterday:true});
 assert.equal(readProgress().completed.length,2);
 clock=new Date(2027,0,2,0,5);
 assert.deepEqual(recall(),{id:"get",yesterday:true});
 complete("take");
 assert.equal(Object.keys(JSON.parse(stored).daily).length,2);
 clock=new Date(2027,0,5);
 assert.equal(recall().yesterday,false);
 stored=JSON.stringify({completed:["get"],daily:{"2027-1-4":"missing"}});
 assert.deepEqual(recall(),{id:"get",yesterday:false});
 stored="{";
 assert.equal(recall().yesterday,false);
 assert.match(page,/onEpisodeCompleted=\{id=>saveProgress\(.*?last:id\},id\)/);
 assert.match(page,/last:lesson.id\},lesson.id\);triggerDuck/);
});

// Fullscreen keeps the cinematic stage but uses readable theme surfaces in the dock.
test("fullscreen duck dock and recap chips pair foreground with their own surfaces",()=>{
 const player=fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 const tips=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 assert.match(player,/\.duck-show-shell\[data-focus\] \.duck-deck\{[^}]*background:var\(--surface\);color:var\(--text\)/);
 assert.match(player,/\.duck-recap-item\{[^}]*background:var\(--surface\);color:var\(--text\)/);
 assert.match(tips,/\.duck-show-subtitles \.duck-show-part-label\{[^}]*color:#f7d26a/);
});

test("lesson landing projects the original story, bilingual prompt and chunks without bundling the catalog",()=>{
 const context=vm.createContext({});
 const project=["web-spa/src/teacher/duckWordStories.ts","scripts/lessonLandings.ts"].map(file=>
  stripTypeScriptTypes(fs.readFileSync(file,"utf8")).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
 vm.runInContext(source+"\n"+project+"\nglobalThis.entries=landings",context);
 const [take]=context.entries;
 const original=api().PICTURE_ENGLISH_LESSONS.find(item=>item.id==="take");
 assert.equal(take.path,"/learn/take");
 assert.equal(take.image,original.anchor.image);
 assert.equal(take.story,original.anchor.story);
 assert.equal(take.prompt+" "+take.reply,"Take your time. I'll take a seat.");
 assert.match(take.choices[take.answer],/慢慢來/);
 assert.deepEqual(Array.from(take.blocks,b=>b.text),["take a seat","take a break"]);
 assert.ok(fs.existsSync("web-spa/public"+take.image));
 assert.ok(JSON.stringify(take).length<1600);
});

test("lesson OAuth return is short-lived, single-use and limited to published slugs",()=>{
 const store=new Map();
 const context=vm.createContext({__LESSON_SLUGS__:["take"],sessionStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k),removeItem:k=>store.delete(k)}});
 vm.runInContext(stripTypeScriptTypes(fs.readFileSync("web-spa/src/lib/lessonContinuation.ts","utf8")).replace(/^export /gm,""),context);
 context.rememberLesson("take");
 assert.equal(context.takeLesson(),"/learn/take?step=speak");
 assert.equal(context.takeLesson(),undefined);
 context.rememberLesson("//example.org");
 assert.equal(context.takeLesson(),undefined);
 context.rememberLesson("take");
 store.forEach((v,k)=>store.set(k,JSON.stringify({slug:"take",at:Date.now()-610000})));
 assert.equal(context.takeLesson(),undefined);
});


test("Shared Godot story assets are preserved even though the reading page no longer mounts them",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/PictureEnglishPage.tsx","utf8");
 assert.doesNotMatch(page,/PictureEnglishDiagram|godot-covers|picture-english-diagram-frame/);
 const diagrams=fs.readFileSync("web-spa/src/teacher/PictureEnglishDiagrams.tsx","utf8");
 assert.match(diagrams,/const godotReadingCovers=new Set\(\["light","pay-for"\]\)/);
 for(const id of ["light","pay-for"]){
  const bytes=fs.readFileSync(`web-spa/public/images/picture-english/godot-covers/${id}.webp`);
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.ok(bytes.length<45000,id);
 }
 assert.match(diagrams,/image\|\|/);
});

test("Godot wrong-answer mark appears only for a selected incorrect answer and remains alongside the stage",()=>{
 const show=fs.readFileSync("web-spa/src/teacher/PictureEnglishDuckShow.tsx","utf8");
 const css=fs.readFileSync("web-spa/src/teacher/duckShowPlayer.css","utf8");
 assert.match(show,/godotStage\.ready&&responding&&pickedState==="incorrect"&&<span[^>]+className="duck-godot-wrong-mark"[^>]+role="img"/);
 assert.match(show,/key=\{beat\.id\+":"\+consequenceReplay\}/);
 assert.doesNotMatch(show,/consequenceRunning&&<span[^>]+className="duck-godot-wrong-mark"/);
 assert.match(css,/\.duck-godot-wrong-mark\{[^}]*pointer-events:none[^}]*animation:duck-wrong-pop/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.duck-godot-wrong-mark\{animation:none\}/);
});

test("each installed outcome batch has unique natural choices, visible directions and eleven complete translations",()=>{
 const dir="web-spa/src/teacher/quizOutcomes";
 const files=fs.readdirSync(dir).filter(name=>/^batch[1-6]\.json$/.test(name));
 assert.ok(files.includes("batch1.json"));
 const ids=new Set();
 const allowed=new Set("move hand carry open close consume raise lower on off quiet walk point look listen think sleep sit stand jump celebrate shake talk wait work rest show turn drop".split(" "));
 const locations=new Set("duck cat left right middle top bottom inside outside near behind front".split(" "));
 const locales=["zh-TW","zh-CN","ja","ko","es","fr","de","id","pt-BR","th","vi"];
 for(const file of files){
  const batch=JSON.parse(fs.readFileSync(dir+"/"+file,"utf8"));
  assert.equal(Object.keys(batch).length,9,file);
  for(const [id,q] of Object.entries(batch)){
   assert.ok(!ids.has(id),id);ids.add(id);
   assert.ok(q.question.trim().length>25,id);
   assert.equal(q.choices.length,3,id);
   assert.equal(q.choices.filter(c=>c.correct===true).length,1,id);
   assert.equal(new Set(q.choices.map(c=>c.label)).size,3,id);
   assert.equal(new Set(q.choices.map(c=>c.reply)).size,3,id);
   assert.equal(new Set(q.choices.map(c=>{const {caption,...visual}=c.visual;return JSON.stringify(Object.entries(visual).sort())})).size,3,id);
   for(const c of q.choices){
    assert.ok(c.label.trim().split(/\s+/).length>=2,id);
    assert.ok(c.reply.trim().length>3,id);
    assert.ok(allowed.has(c.visual.action),id);
    assert.ok(typeof c.visual.prop==="string"&&c.visual.prop.length>0,id);
    for(const slot of ["from","to"])if(c.visual[slot])assert.ok(locations.has(c.visual[slot]),id);
   }
   for(const locale of locales){
    assert.equal(q.translations[locale].length,4,id+":"+locale);
    assert.ok(q.translations[locale].every(line=>typeof line==="string"&&line.trim().length>0),id+":"+locale);
   }
  }
 }
 assert.equal(ids.size,files.length*9);
});
