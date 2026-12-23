const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(require("node:path").join(__dirname,"..","web-spa/src",p),"utf8");
const ctx={};vm.runInNewContext(stripTypeScriptTypes(read("teacher/topicCourseCatalog.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=const)/g,"")+"\nObject.assign(this,{TOPIC_TRACKS,TOPIC_UNITS,TOPIC_LESSONS})",ctx);
test("English-only original topic catalog has 36 unique lessons, 8 units and explicit evidence goals",()=>{
 assert.equal(ctx.TOPIC_TRACKS.length,2);assert.ok(ctx.TOPIC_TRACKS.every(t=>t.englishOnly));
 assert.equal(ctx.TOPIC_UNITS.length,8);assert.equal(ctx.TOPIC_LESSONS.length,36);
 assert.equal(new Set(ctx.TOPIC_LESSONS.map(l=>l.id)).size,36);
 for(const level of ["A1","A2","B1","B2"]){
  assert.equal(ctx.TOPIC_LESSONS.filter(l=>l.specialty==="grammar"&&l.level===level).length,6);
  assert.equal(ctx.TOPIC_LESSONS.filter(l=>l.specialty==="writing"&&l.level===level).length,3);
 }
 for(const l of ctx.TOPIC_LESSONS){assert.equal(l.missions.length,2);assert.match(l.scene,/independent task:/);assert.ok(ctx.TOPIC_UNITS.some(u=>u.id===l.unitId));assert.ok(l.missions.every(m=>m.titleEn&&m.titleZh&&!m.keywords.length));}
});
test("topic routes use guided voice teaching, static materials, and English-only gating",()=>{
 assert.match(read("teacher/courseCatalog.ts"),/TOPIC_LESSONS/);
 assert.match(read("teacher/courseProgress.ts"),/function lessonUnlocked\(id:string\)\{\s*return Boolean\(courseLesson\(id\)\)/);
 assert.match(read("teacher/TopicCourseGate.tsx"),/lesson\?\.specialty&&target!=="英文"/);
 const guide=read("teacher/liveCourseGuide.ts");
 assert.match(guide,/independent application at the learner's pace/);
 assert.match(guide,/Never give away an independent task before the learner attempts it/);
 assert.match(guide,/no fixed stage, forced sequence, exchange quota or stage advancement tool/);
 assert.match(read("teacher/TopicCourseGate.tsx"),/#teaching-material/);
 assert.doesNotMatch(read("teacher/liveCourseGuide.ts"),/chat=text/);
 assert.match(read("teacher/CourseBriefing.tsx"),/閱讀教學文件/);
 assert.match(read("teacher/LivePage.tsx"),/course\?\.specialty==="writing"/);
 assert.match(read("teacher/courseEvaluation.ts"),/not keyword presence/);
 assert.match(read("pages/LearnHubExtras.tsx"),/hub\.materials/);
});
const grading={};vm.runInNewContext(stripTypeScriptTypes(read("teacher/courseEvaluation.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:async )?function)/g,"")+"\nthis.parseTopicAssessment=parseTopicAssessment",grading);
test("topic assessment requires exact ordered evidence and a separate writing revision",()=>{
 const grammar=ctx.TOPIC_LESSONS.find(l=>l.specialty==="grammar"),writing=ctx.TOPIC_LESSONS.find(l=>l.specialty==="writing");
 const turns=[{input:"Start lesson",output:"Task"},{input:"I goes home",output:"Correct the verb"},{input:"I go home",output:"New task"},{input:"She works here",output:"Feedback"}];
 const rows=[{completed:true,evidence_quote:"I go home",turn_index:2},{completed:true,evidence_quote:"She works here",turn_index:3}];
 const assess=(l,rs)=>grading.parseTopicAssessment({mission_results:rs},l,turns);
 assert.equal(assess(grammar,rows).stars,3);
 assert.equal(assess(grammar,[rows[1],rows[0]]).stars,0);
 assert.equal(assess(grammar,[rows[0],{...rows[1],turn_index:2}]).stars,0);
 assert.equal(assess(grammar,[rows[0],{...rows[1],evidence_quote:"New task"}]).stars,0);
 assert.equal(assess(writing,rows).stars,0);
 assert.equal(assess(writing,[{...rows[0],draft_turn_index:1,draft_quote:"I goes home"},rows[1]]).stars,3);
 assert.equal(assess(writing,[{...rows[0],draft_turn_index:2,draft_quote:"I go home"},rows[1]]).stars,0);
});

const materials={};vm.runInNewContext(stripTypeScriptTypes(read("teacher/topicCourseMaterials.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\nObject.assign(this,{topicCourseMaterial,TOPIC_MATERIAL_IDS,FREE_GRAMMAR_TOPICS})",materials);
test("every topic has one substantive offline bilingual material with exercise and sample answer",()=>{
 assert.equal(materials.TOPIC_MATERIAL_IDS.length,52);
 assert.equal(new Set(materials.TOPIC_MATERIAL_IDS).size,52);
 assert.equal(materials.FREE_GRAMMAR_TOPICS.length,16);
 for(const lesson of [...ctx.TOPIC_LESSONS,...materials.FREE_GRAMMAR_TOPICS]){
  const item=materials.topicCourseMaterial(lesson.id);assert.ok(item,lesson.id);
  for(const field of ["ruleZh","ruleEn","contrast","exerciseZh","exerciseEn","answer"])assert.ok(item[field]?.length>10,lesson.id+" "+field);
 }
 assert.equal(materials.topicCourseMaterial("unknown"),null);
 assert.doesNotMatch(read("teacher/TopicCourseMaterial.tsx"),/fetch\(|CrewAI|geminiKey|useLiveSession/);
});

test("opening an article resets scroll even when only the lesson query changes, while explicit material links reach the material heading",()=>{
 const page=read("teacher/CoursePage.tsx"),briefing=read("teacher/CourseBriefing.tsx"),material=read("teacher/TopicCourseMaterial.tsx"),css=read("teacher/learningFlow.css");
 assert.match(page,/if\(briefing&&lessonUnlocked\(briefing.id\)\)return <CourseBriefing lesson=\{briefing\}\/>/);
 assert.match(briefing,/useLayoutEffect\(\(\)=>\{[\s\S]*?else window\.scrollTo\(\{top:0,left:0,behavior:"instant"\}\);\s*\},\[lesson\.id,lesson\.specialty,location\.key,location\.hash,location\.state\?\.grammarScroll\]\)/);
 assert.match(briefing,/if\(location\.hash==="#teaching-material"&&lesson\.specialty\)/);
 assert.match(briefing,/getElementById\("teaching-material"\)\?\.scrollIntoView\(\{block:"start",behavior:"instant"\}\)/);
 assert.match(briefing,/to=\{\{pathname:location\.pathname,search:location\.search,hash:"#teaching-material"\}\}/);
 assert.match(material,/id="teaching-material"/);
 assert.match(css,/\.crew-topic-material\{scroll-margin-top:80px/);
});

test("free grammar extension is independent of guided courses",()=>{
 const ui=read("teacher/FreeGrammarPanel.tsx");const reader=read("teacher/TopicCourseMaterial.tsx");assert.match(ui,/<TopicCourseMaterial key=\{topic.id\}/);assert.match(reader,/topicCourseMaterial\(lesson.id\)/);assert.match(reader,/topicCourseQuiz\(lesson.id\)/);assert.doesNotMatch(ui,/CrewAI|fetch\(|useLiveSession|saveLessonProgress/);assert.match(read("teacher/CoursePage.tsx"),/params.has\("study"\)/);
});

test("grammar overview prioritizes the next lesson and uses complete compact grid rows",()=>{
 const page=read("teacher/CoursePage.tsx"),ui=read("teacher/FreeGrammarPanel.tsx"),css=read("teacher/learningFlow.css");
 assert.ok(page.indexOf('className="crew-course-resume"')<page.indexOf('className="crew-course-map"'));
 assert.ok(page.indexOf('className="crew-course-map"')<page.indexOf('<FreeGrammarPanel locale={locale}/>'));
 assert.match(ui,/<summary>\s*<span className="crew-course-unit-number">\{level\}<\/span>\s*<span className="crew-course-unit-title">/);
 assert.match(ui,/crew-course-unit-chevron/);
 assert.match(ui,/crew-course-lesson-index[\s\S]*crew-course-lesson-copy[\s\S]*crew-course-lesson-action/);
 for(const label of ["入門","基礎","中級","中高級"])assert.ok(ui.includes(label));
 assert.match(css,/\.crew-grammar-extension \.crew-course-unit>summary\{min-height:48px;[^}]*minmax\(0,1fr\)/);
});

const grammarNotes={};vm.runInNewContext(stripTypeScriptTypes(read("teacher/grammarReaderNotes.ts"),{mode:"strip"}).replace(/\bexport\s+(?=function)/g,"")+"\nthis.grammarReaderNote=grammarReaderNote",grammarNotes);
const explain={grammarReaderNote:grammarNotes.grammarReaderNote,courseLesson:id=>ctx.TOPIC_LESSONS.find(lesson=>lesson.id===id),FREE_GRAMMAR_TOPICS:materials.FREE_GRAMMAR_TOPICS,topicCourseMaterial:materials.topicCourseMaterial};
vm.runInNewContext(stripTypeScriptTypes(read("teacher/grammarExplanation.ts"),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=function)/g,"")+"\nObject.assign(this,{grammarExplanation,grammarExplainHref,grammarScroll,grammarExplanationPolicy})",explain);
test("all 40 grammar topics resolve curated explanation context and canonical return routes",()=>{
 const topics=[...ctx.TOPIC_LESSONS.filter(lesson=>lesson.specialty==="grammar"),...materials.FREE_GRAMMAR_TOPICS];
 assert.equal(topics.length,40);
 for(const topic of topics){
  const context=explain.grammarExplanation(topic.id);assert.ok(context,topic.id);
  assert.equal(context.material.ruleEn,materials.topicCourseMaterial(topic.id).ruleEn);
  assert.ok(context.note?.every(value=>value.length>0),topic.id);
  assert.match(explain.grammarExplanationPolicy(context),/Pattern:/);
  assert.ok(context.opening.includes(context.titleEn));
  assert.match(context.opening,/No greeting or diagnostic question/);
  assert.equal(context.returnHref,"/teacher/course/grammar?"+(topic.specialty?"briefing=":"study=")+topic.id);
  assert.match(explain.grammarExplanationPolicy(context),/Explain the rule immediately/);
 }
 assert.equal(explain.grammarExplanation("writing_a1_intro"),null);
 assert.equal(explain.grammarExplanation("https://example.com"),null);
 assert.equal(explain.grammarExplainHref("grammar_a1_be",123.6),"/teacher/live?intent=review&grammar=grammar_a1_be&scroll=124");
 for(const value of [null,"",{},-1,"Infinity","NaN","1.5",1000001])assert.equal(explain.grammarScroll(value),null);
 assert.equal(explain.grammarScroll("124"),124);
});
test("grammar reader keeps its dedicated teacher action and restores the source scroll without grading",()=>{
 const reader=read("teacher/TopicCourseMaterial.tsx"),live=read("teacher/LivePage.tsx"),brief=read("teacher/CourseBriefing.tsx"),extra=read("teacher/FreeGrammarPanel.tsx");
 assert.match(reader,/grammarExplainHref\(lesson.id,window.scrollY\)/);
 assert.match(reader,/className="crew-grammar-teacher-action"/);assert.doesNotMatch(reader,/createPortal\(/);
 assert.match(read("teacher/teacherCallMaterials.ts"),/grammarExplanationPolicy\(grammar\)/);
 assert.match(live,/grammarReturn\)\{[\s\S]*?live.stop\(true\)[\s\S]*?returnFromGrammar\(\)/);
 assert.match(live,/!material\)markReviewPracticed/);
 for(const source of [brief,extra])assert.match(source,/grammarScroll\(location.state\?\.grammarScroll\)/);
 assert.match(extra,/\[selectedId,location\.key,location\.state\?\.grammarScroll\]\)/);
 assert.match(read("teacher/TopicCourseGate.tsx"),/params.has\("grammar"\)&&target!=="英文"/);
});

test("free course recommendations label the track and number unverified goals",()=>{
 const page=read("teacher/CoursePage.tsx");
 assert.match(page,/title\(track\)\} · \{tLesson\("learnToday\.trackProgress"/);
 assert.match(page,/\{index\+1\}\. \{courseDisplayMission\(next,index,locale\)\}/);
 assert.doesNotMatch(page,/✓ \{courseDisplayMission\(next/);
});

test("course overview lazy-loads PictureEnglishPage, CourseBriefing and FreeGrammarPanel",()=>{
 const page=read("teacher/CoursePage.tsx");
 assert.doesNotMatch(page,/import\s+[^;]*from\s+["']\.\/(?:PictureEnglishPage|CourseBriefing|FreeGrammarPanel)["']/);
 assert.match(page,/lazy\(\(\)=>import\("\.\/PictureEnglishPage"\)\)/);
 assert.match(page,/lazy\(\(\)=>import\("\.\/CourseBriefing"\)/);
 assert.match(page,/lazy\(\(\)=>import\("\.\/FreeGrammarPanel"\)/);
});
