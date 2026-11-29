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
test("topic routes use guided teaching, writing text, and English-only gating",()=>{
 assert.match(read("teacher/courseCatalog.ts"),/TOPIC_LESSONS/);
 assert.match(read("teacher/courseProgress.ts"),/if\(lesson.specialty\)return true/);
 assert.match(read("teacher/TopicCourseGate.tsx"),/lesson\?\.specialty&&target!=="英文"/);
 assert.match(read("teacher/liveCourseGuide.ts"),/roleplay = independent transfer/);
 assert.match(read("teacher/TeacherTextCourseChat.tsx"),/result.stars===3/);
 assert.match(read("teacher/courseEvaluation.ts"),/not keyword presence/);
 assert.match(read("pages/LearnHubExtras.tsx"),/專題教室/);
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
