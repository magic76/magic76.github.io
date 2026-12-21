const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const source=stripTypeScriptTypes(fs.readFileSync("web-spa/src/teacher/pictureEnglishMvp.ts","utf8"),{mode:"strip"}).replace(/^export /gm,"");
function api(storage={}){const context=vm.createContext({localStorage:{getItem:key=>storage[key]??null}});vm.runInContext(source+"\nObject.assign(globalThis,{PICTURE_ENGLISH_LESSONS,PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress,pictureEnglishMaterial})",context);return context}

test("Picture English MVP has six authored scenes with chunks, output prompts and visual correction",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons}=api();
 assert.deepEqual(Array.from(lessons,x=>x.id),["get","take","make","by-with","to-for","in-on-at"]);
 for(const lesson of lessons){assert.equal(lesson.blocks.length,3,lesson.id);assert.equal(lesson.prompts.length,2,lesson.id);assert.ok(lesson.visual.length>20,lesson.id);assert.ok(lesson.correction.length>40,lesson.id);assert.ok(lesson.next.length>10,lesson.id)}
});

test("each Picture English lesson renders its own matching scene with visible English chunks and descriptive alt",()=>{
 const diagrams=fs.readFileSync("web-spa/src/teacher/PictureEnglishDiagrams.tsx","utf8");
 for(const pair of ["get:GetCoffee","take:TakeBook","make:MakeCake",'"by-with":ByWith','"to-for":ToFor','"in-on-at":InOnAt'])assert.ok(diagrams.includes(pair),pair);
 for(const item of ["get a coffee","take the book","make a cake","by bus · with a friend","give it to her · a gift for you","in the box · on the box · at the door"])assert.ok(diagrams.includes(item),item);
 assert.match(diagrams,/role="img"[^>]*aria-label=\{alt\}/);
 assert.match(diagrams,/picture-english-visual-label/);
 assert.match(diagrams,/markerEnd="url\(#flow\)"/);
 assert.ok(diagrams.includes('src={`/images/picture-english/${lessonId}.webp`}'));
 assert.ok(diagrams.includes('loading="lazy"'));
 assert.ok(diagrams.includes('onError={()=>setFailed(true)}'));
 const css=fs.readFileSync("web-spa/src/teacher/pictureEnglish.css","utf8");
 assert.ok(css.includes("aspect-ratio:16/9"));
 assert.ok(css.includes("overflow:hidden"));
});

test("a selected lesson supplies one validated teacher material context without translation tables",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,pictureEnglishMaterial}=api();
 assert.equal(pictureEnglishMaterial("missing"),null);
 const lesson=lessons[4],material=pictureEnglishMaterial(lesson.id);
 assert.match(material.opening,/Start with this one question and then wait/);
 assert.match(material.policy,/not a Chinese-English translation list/);
 assert.match(material.policy,new RegExp(lesson.word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
 assert.ok(material.returnHref.includes(lesson.id));
 assert.equal(material.picture,true);
 assert.doesNotMatch(material.opening,/3–5|at least two|preview/i);
 assert.match(material.policy,/reuse their person, object or situation/);
 assert.match(material.policy,/Accept a short answer/);
 assert.match(material.policy,/wrap up only when they ask to stop/);
 assert.match(material.policy,/optional, never as a required ending/);
 assert.match(material.policy,/only for a real error or a clearly useful natural alternative/);
 const page=fs.readFileSync("web-spa/src/teacher/LivePage.tsx","utf8");
 assert.match(page,/const guided=isGuidedCourse\|\|material\?\.picture/);
 assert.match(page,/guided\|\|mode==="natural"\?"silent-card"/);
 assert.match(page,/auxiliaryLearningFeedback:!fortuneKind&&!guided&&!isReview/);
});

test("openers ask about one detail without supplying the answer, and modeling hands the turn back",()=>{
 const {PICTURE_ENGLISH_LESSONS:lessons,pictureEnglishMaterial}=api();
 for(const lesson of lessons){
  const material=pictureEnglishMaterial(lesson.id);
  assert.ok(material.opening.endsWith("Question: "+lesson.firstQuestion),lesson.id);
  assert.equal((material.opening.match(/\?/g)||[]).length,1,lesson.id);
  assert.doesNotMatch(material.opening,new RegExp(lesson.scene.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.match(material.policy,/After modeling, give one clear next turn: invite the learner to change just one detail/);
  assert.match(material.policy,/Do not expect an echo unless you explicitly ask them to repeat/);
 }
 const commute=pictureEnglishMaterial("by-with");
 assert.match(commute.opening,/How did he get home\?$/);
 assert.doesNotMatch(commute.opening,/bus|key/i);
});

test("local progress safely defaults, filters unknown ids, and resumes the saved scene",()=>{
 const {PICTURE_ENGLISH_PROGRESS_KEY,readPictureEnglishProgress}=api({["koolo.picture-english.progress.v1"]:JSON.stringify({completed:["get","not-a-lesson"],last:"make"})});
 assert.equal(PICTURE_ENGLISH_PROGRESS_KEY,"koolo.picture-english.progress.v1");
 const progress=readPictureEnglishProgress();assert.deepEqual(Array.from(progress.completed),["get"]);assert.equal(progress.last,"make");
});
