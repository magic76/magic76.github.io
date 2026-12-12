const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const strip=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function))/g,"");
function setup(){
 let owner="A",epoch=1,enabled=true,assessed=true;const data=new Map(),api={};
 const context={api,getAssessmentMemberId:()=>owner,coursePlacementStorageKey:()=>owner?"member:"+owner+":en":null,getPersonalMemoryEpoch:()=>epoch,personalMemoryEnabled:()=>enabled,loadEnglishAssessment:()=>assessed?{}:null,localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},useRef:value=>({current:value})};
 vm.runInNewContext(strip("personalizedProgress.ts")+"\n"+strip("usePersonalizedPractice.ts")+"\nObject.assign(api,{readPersonalizedProgress,recordPersonalizedExchange,usePersonalizedPractice,personalizedReviewDue,selectDuePersonalizedReview,summarizePersonalizedPractice,recordPersonalizedSession})",context);
 return {api,data,setOwner:v=>owner=v,setEpoch:v=>epoch=v,setEnabled:v=>enabled=v,setAssessment:v=>assessed=v};
}
test("partial practice is saved immediately and recap plus three exchanges advances without a mastery grade",()=>{
 const {api,data}=setup(),hook=api.usePersonalizedPractice("grammar_a2_past");
 hook.begin();hook.observe({input:"I went home",output:"Good"}, "A");
 hook.observe({input:"I went home",output:"Good"}, "A");
 hook.observe({input:"Hello",output:"Good"}, "A");
 assert.equal(api.readPersonalizedProgress().grammar_a2_past.exchanges,1);
 assert.equal(api.readPersonalizedProgress().grammar_a2_past.practiced,false);
 hook.observe({input:"I ate breakfast",output:"Next"}, "A");
 hook.stageReached(5);hook.observe({input:"I cooked rice",output:"Recap"}, "A");
 const result=api.readPersonalizedProgress().grammar_a2_past;
 assert.equal(result.exchanges,3);assert.equal(result.practiced,true);
 assert.equal([...data.values()].join("").includes("I went home"),false);
 assert.equal(Object.hasOwn(result,"score"),false);
});
test("recording rejects mismatched account, erased epoch, disabled memory and absent assessment",()=>{
 const h=setup(),{api}=h;assert.equal(api.recordPersonalizedExchange("lesson","A",1,false),true);
 h.setOwner("B");assert.deepEqual(Object.keys(api.readPersonalizedProgress()),[]);
 assert.equal(api.recordPersonalizedExchange("lesson","A",1,true),false);
 h.setOwner("A");h.setEpoch(2);assert.equal(api.recordPersonalizedExchange("lesson","A",1,true),false);
 h.setEnabled(false);assert.deepEqual(Object.keys(api.readPersonalizedProgress()),[]);
 assert.equal(api.recordPersonalizedExchange("lesson","A",2,true),false);
 h.setEnabled(true);h.setAssessment(false);assert.equal(api.recordPersonalizedExchange("lesson","A",2,true),false);
});
test("recap navigation alone and incomplete exchanges cannot complete practice",()=>{
 const {api}=setup(),hook=api.usePersonalizedPractice("lesson");
 hook.begin();hook.stageReached(5);hook.observe({input:"I went home",output:""},"A");
 assert.deepEqual(Object.keys(api.readPersonalizedProgress()),[]);
 hook.observe({input:"I went home",output:"Good"},"A");
 assert.equal(api.readPersonalizedProgress().lesson.practiced,false);
});
test("personal plan uses the existing Live callback for metered and BYOK practice and clears scoped progress",()=>{
 const live=fs.readFileSync("web-spa/src/live/useLiveSession.ts","utf8"),page=read("LivePage.tsx"),memory=read("speakingLevelMemory.ts");
 assert.match(live,/onObservedExchange\?\.\(observed,attempt.assessmentMemberId,feedback\?\.turn===observed\?feedback.type:undefined\)/);
 const hook=read("usePersonalizedPractice.ts");
 assert.ok(page.includes("planPractice.callbacks(inlineBoard.observeCourse,memory.config.onToolCall)"));
 assert.ok(hook.includes("onCourseExchange(turn);observe(turn,owner,feedback)"));
 assert.match(page,/onSessionStart:planPractice.begin/);
 assert.ok(hook.includes("call.name===COURSE_STAGE_FUNCTION&&result?.ok&&\"stage\" in result)stageReached(result.stage)"));
 assert.match(memory,/removeItem\(placement\+"_plan"\)/);
});

test("only recorded corrections schedule review of an actually practised curriculum lesson",()=>{
 const {api,data}=setup(),id="grammar_a2_past",day=86400000,now=1000;
 api.recordPersonalizedExchange(id,"A",1,false,{correction:true,now});
 api.recordPersonalizedExchange(id,"A",1,false,{correction:true,now:now+20});
 assert.equal(api.personalizedReviewDue(api.readPersonalizedProgress()[id],now+day),false);
 api.recordPersonalizedExchange(id,"A",1,true,{now:now+30});
 const progress=api.readPersonalizedProgress(),row=progress[id];
 assert.equal(row.corrections,2);assert.equal(row.reviewNeedsSupport,true);
 assert.equal(row.reviewDueAt,now+day);
 const catalog=[{id:"other"},{id}];
 assert.equal(api.selectDuePersonalizedReview(progress,catalog,now+day-1),null);
 assert.equal(api.selectDuePersonalizedReview(progress,catalog,now+day).id,id);
 assert.equal(api.selectDuePersonalizedReview(progress,[{id:"other"}],now+day),null);
 assert.equal([...data.values()].join("").includes("original"),false);
});
test("a review needs three fresh exchanges and recap; natural alternatives never count as errors",()=>{
 const {api}=setup(),id="grammar_a2_past",day=86400000;
 api.recordPersonalizedExchange(id,"A",1,false,{correction:true,now:1000});
 api.recordPersonalizedExchange(id,"A",1,false,{now:1001});
 api.recordPersonalizedExchange(id,"A",1,true,{now:1002});
 const hook=api.usePersonalizedPractice(id);hook.begin();
 hook.observe({input:"I went home",output:"Good"},"A","natural");
 hook.stageReached(5);
 hook.observe({input:"I ate breakfast",output:"Good"},"A");
 assert.equal(api.readPersonalizedProgress()[id].reviewDueAt,1000+day);
 hook.observe({input:"I ate breakfast",output:"Good"},"A");
 assert.equal(api.readPersonalizedProgress()[id].reviewDueAt,1000+day);
 const before=Date.now();
 hook.observe({input:"I cooked rice",output:"Recap"},"A");
 const result=api.readPersonalizedProgress()[id];
 assert.equal(result.corrections,1);
 assert.ok(result.reviewDueAt>=before+3*day&&result.reviewDueAt<=Date.now()+3*day);
 assert.equal(Object.hasOwn(result,"mastered"),false);
});
test("a review with a grounded grammar or wording correction comes back sooner",()=>{
 const {api}=setup(),id="grammar_a2_past",day=86400000;
 api.recordPersonalizedExchange(id,"A",1,false,{correction:true,now:1000});
 api.recordPersonalizedExchange(id,"A",1,false,{now:1001});
 api.recordPersonalizedExchange(id,"A",1,true,{now:1002});
 const hook=api.usePersonalizedPractice(id);hook.begin();
 hook.observe({input:"I go yesterday",output:"Use went"},"A","grammar");
 hook.observe({input:"I took train",output:"Use the train"},"A","wording");
 hook.stageReached(5);
 const before=Date.now();hook.observe({input:"I went home",output:"Recap"},"A");
 const result=api.readPersonalizedProgress()[id];
 assert.equal(result.corrections,3);assert.equal(result.reviewNeedsSupport,true);
 assert.ok(result.reviewDueAt>=before+day&&result.reviewDueAt<=Date.now()+day);
});
test("plan review uses transcript-bound feedback on the same authorized Live call",()=>{
 const live=fs.readFileSync("web-spa/src/live/useLiveSession.ts","utf8"),page=read("LivePage.tsx"),card=read("PersonalizedCoursePlanCard.tsx");
 assert.match(live,/const correction=feedbackQueue.current.complete\(turn.input,memoryConfig.language\)/);
 assert.match(live,/exchangeFeedback=\{turn:observed,type:correction.type\}/);
 assert.match(live,/const feedback=exchangeFeedback;exchangeFeedback=null/);
 assert.match(page,/learningFeedback:quiet\|\|personalized/);
 assert.match(page,/learningFeedback=\{quiet\|\|personalized\}/);
 assert.match(card,/const review=selectDuePersonalizedReview\(progress,COURSE_LESSONS\)/);
 assert.match(card,/selectPersonalizedLesson\(assessment,answers\?placementSummary\(answers\):\[\],COURSE_LESSONS,progress,review\)/);assert.match(read("personalizedCoursePlan.ts"),/const first=review\|\|batch\.plan\.find/);
});

test("growth counts recorded practice only, keeps days unique across topics, and finishes a session once",()=>{
 const {api}=setup(),day=86400000,now=Date.now(),catalog=[{id:"one"},{id:"two"},{id:"three"}];
 const old={one:{exchanges:3,practiced:true},missing:{exchanges:99,practiced:true}};
 const before=api.summarizePersonalizedPractice(old,catalog,now);
 assert.equal(before.topics,1);assert.equal(before.exchanges,3);assert.equal(before.days,0);assert.equal(before.durationMs,null);assert.equal(before.latest,null);
 const a=api.usePersonalizedPractice("one");a.begin();
 a.observe({input:"I went home",output:"Good"},"A","grammar");
 a.observe({input:"I went home",output:"Good"},"A","grammar");
 a.observe({input:"I ate lunch",output:"Good"},"A","natural");
 a.finish(61000);a.finish(61000);
 const b=api.usePersonalizedPractice("two");b.begin();b.observe({input:"I ate breakfast",output:"Good"},"A");b.finish(29000);
 const stats=api.summarizePersonalizedPractice(api.readPersonalizedProgress(),catalog,Date.now());
 assert.equal(stats.durationMs,90000);assert.equal(stats.days,1);assert.equal(stats.topics,0);assert.equal(stats.exchanges,3);
 assert.equal(api.readPersonalizedProgress().one.lastSession.exchanges,2);
 assert.equal(api.readPersonalizedProgress().one.lastSession.corrections,1);
 assert.equal(api.summarizePersonalizedPractice(api.readPersonalizedProgress(),catalog,now+366*day).days,0);
});
test("growth session completion rejects another member, erased epoch and disabled memory",()=>{
 const h=setup(),{api}=h;const hook=api.usePersonalizedPractice("lesson");hook.begin();
 hook.observe({input:"I went home",output:"Good"},"A");h.setOwner("B");hook.finish(60000);
 assert.deepEqual(Object.keys(api.readPersonalizedProgress()),[]);
 h.setOwner("A");assert.equal(api.readPersonalizedProgress().lesson.durationMs,undefined);
 assert.equal(api.recordPersonalizedSession("lesson","A",0,1000,1,0),false);
 h.setEnabled(false);assert.equal(api.recordPersonalizedSession("lesson","A",1,1000,1,0),false);
});
