const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const source=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function))/g,"");
const subject={};
vm.runInNewContext(source("topicCourseCatalog.ts")+"\n"+source("personalizedCoursePlan.ts")+"\nObject.assign(subject,{TOPIC_LESSONS,buildPersonalizedCoursePlan,selectPersonalizedBatch,selectPersonalizedLesson})",{subject});
const {TOPIC_LESSONS,buildPersonalizedCoursePlan,selectPersonalizedBatch}=subject;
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
 assert.match(card,/selectPersonalizedLesson\(assessment,answers\?placementSummary\(answers\):\[\],COURSE_LESSONS,progress,review\)/);
 assert.match(placement,/assessment&&personalMemoryEnabled\(\)&&<PersonalizedCoursePlanCard/);
 assert.doesNotMatch(card,/fetch\(|generateContent|useLiveSession/);
});

test("partial practice leaves the first batch unchanged; completing it opens a new non-overlapping batch",()=>{
 const assessment=profile("A2"),first=selectPersonalizedBatch(assessment,[],catalog,{});
 assert.equal(first.group,1);assert.equal(first.plan.length,5);
 const progress={[first.plan[0].id]:{exchanges:2,practiced:false}};
 assert.deepEqual(ids(selectPersonalizedBatch(assessment,[],catalog,progress).plan),ids(first.plan));
 for(const lesson of first.plan)progress[lesson.id]={exchanges:3,practiced:true};
 const next=selectPersonalizedBatch(assessment,[],catalog,progress);
 assert.equal(next.group,2);assert.ok(next.plan.length>0);assert.ok(next.plan.every(lesson=>!progress[lesson.id]));
});

test("home and full plan share the next lesson and fall back for an empty catalog",()=>{
 const assessment=profile("A2"),select=subject.selectPersonalizedLesson;
 const initial=select(assessment,[],catalog,{},null);
 assert.equal(initial.first.id,initial.plan[0].id);
 const progress={[initial.first.id]:{exchanges:3,practiced:true}};
 const continued=select(assessment,[],catalog,progress,null);
 assert.notEqual(continued.first.id,initial.first.id);
 assert.equal(select(assessment,[],catalog,progress,initial.first).first.id,initial.first.id);
 assert.equal(select(assessment,[],[],{},null).first,null);
});

 test("home and plan share actual background batch progress and review state without displaying completion ratios",()=>{
 const assessment=profile("A2"),select=subject.selectPersonalizedLesson;
 const first=select(assessment,[],catalog,{},null);
 assert.equal(first.done,0);assert.equal(first.total,first.plan.length);assert.equal(first.reviewing,false);
 const progress={[first.first.id]:{exchanges:2,practiced:false}};
 assert.equal(select(assessment,[],catalog,progress,null).done,0);
 progress[first.first.id]={exchanges:3,practiced:true};
 const next=select(assessment,[],catalog,progress,null);
 assert.equal(next.done,1);assert.equal(next.group,first.group);assert.notEqual(next.first.id,first.first.id);
 const review=select(assessment,[],catalog,progress,first.first);
 assert.equal(review.first.id,first.first.id);assert.equal(review.reviewing,true);assert.equal(review.done,1);
 for(const lesson of first.plan)progress[lesson.id]={exchanges:3,practiced:true};
 const later=select(assessment,[],catalog,progress,null);
 assert.equal(later.group,2);assert.equal(later.done,0);
 const empty=select(assessment,[],[],{},null);assert.equal(empty.first,null);assert.equal(empty.total,0);
 const entry=read("LearningPlanEntry.tsx"),card=read("PersonalizedCoursePlanCard.tsx");
 assert.match(entry,/planner\.selectPersonalizedLesson/);assert.match(card,/selectPersonalizedLesson/);
 assert.doesNotMatch(entry,/<progress|summary\.done/);
 assert.doesNotMatch(card,/<progress|\{done\}\/\{total\}/);
 assert.match(card,/summarizePersonalizedPractice\(progress,COURSE_LESSONS\)/);
 assert.match(card,/<EnglishAssessmentRadar result=\{assessment\} initial=\{initial\}/);
 assert.match(card,/<details className="crew-growth-topics">/);
 assert.match(entry,/getAssessmentMemberId\(\)!==owner/);assert.match(entry,/removeEventListener\("focus",refresh\)/);
 });

test("guest learning growth entry explains assessment and retains a public trial route",()=>{
 const fs=require("node:fs");
 const entry=fs.readFileSync("web-spa/src/teacher/LearningPlanEntry.tsx","utf8"),page=fs.readFileSync("web-spa/src/teacher/CoursePlacementCard.tsx","utf8");
 assert.match(entry,/t\(result\?"planTitle":"reportTitle"\)/);
 assert.match(entry,/t\(member\?"duration":"placementSignIn"\)/);
 assert.match(page,/to="\/account\?returnTo=%2Flearn%2Fplan"/);
 assert.match(page,/to="\/teacher\/course"/);
 assert.match(page,/if\(account\?\.user\)return <PlacementSession/);
});
