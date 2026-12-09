const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const source=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function))/g,"");
const subject={};
vm.runInNewContext(source("topicCourseCatalog.ts")+"\n"+source("personalizedCoursePlan.ts")+"\nObject.assign(subject,{TOPIC_LESSONS,buildPersonalizedCoursePlan})",{subject});
const {TOPIC_LESSONS,buildPersonalizedCoursePlan}=subject;
const scenarios=["daily_u1_l1","travel_u1_l1","biz_u1_l1","teamwork_u1_l1","tickets_u1_l1","services_u1_l1"].map(id=>({id,trackId:id.split("_")[0]}));
const catalog=[...scenarios,...TOPIC_LESSONS];
const profile=(level,grammar=level,focus=[])=>({level,grammar,vocabulary:level,interaction:level,focus,evidenceTurns:3});
const ids=plan=>Array.from(plan,x=>x.id);
test("every valid band gets a stable five-lesson batch of real distinct lessons",()=>{
 for(const level of ["A1","A2","B1","B2"]){
  const first=buildPersonalizedCoursePlan(profile(level),[],catalog);
  assert.equal(first.length,5);assert.equal(new Set(ids(first)).size,5);
  assert.deepEqual(ids(first),ids(buildPersonalizedCoursePlan(profile(level),[],catalog)));
  assert.ok(first.every(lesson=>catalog.includes(lesson)&&lesson.specialty!=="writing"));
  assert.ok(first.some(lesson=>lesson.specialty==="grammar"&&lesson.level===level));
  assert.ok(first.some(lesson=>!lesson.specialty&&!lesson.level));
 }
});
test("weak grammar and missed prerequisite are prioritized without raising difficulty",()=>{
 const quiz=[{skill:"grammar",needsCheck:[{topic:"past-simple",level:"A2"},{topic:"relative-clauses",level:"B1"}]}];
 const plan=buildPersonalizedCoursePlan(profile("B1","A2",["tense"]),quiz,catalog);
 assert.equal(plan[0].id,"grammar_a2_past");
 assert.ok(plan.filter(x=>x.specialty==="grammar").every(x=>["A1","A2"].includes(x.level)));
 assert.equal(plan.filter(x=>x.specialty==="grammar").length,3);
});
test("speaking focus changes order and skipped quiz does not become a weakness",()=>{
 const plan=buildPersonalizedCoursePlan(profile("A2","A2",["vocabulary"]),[{skill:"grammar",needsCheck:[],attempted:0}],catalog);
 assert.equal(plan[0].id,"travel_u1_l1");assert.equal(plan.filter(x=>x.specialty==="grammar").length,2);
 assert.deepEqual(ids(plan),ids(buildPersonalizedCoursePlan(profile("A2","A2",["vocabulary"]),[],catalog)));
});
test("plan card uses actual guided-course links and appears only after a saved assessment",()=>{
 const card=read("PersonalizedCoursePlanCard.tsx"),placement=read("CoursePlacementCard.tsx");
 assert.match(card,/liveCourseHref\(first.id\)\+"\&plan=1"/);
 assert.match(card,/buildPersonalizedCoursePlan\(assessment,answers\?placementSummary\(answers\):\[\],COURSE_LESSONS\)/);
 assert.match(placement,/assessment&&personalMemoryEnabled\(\)&&<PersonalizedCoursePlanCard/);
 assert.doesNotMatch(card,/fetch\(|generateContent|useLiveSession/);
});
