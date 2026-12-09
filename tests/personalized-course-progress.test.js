const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
const strip=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function))/g,"");
function setup(){
 let owner="A",epoch=1,enabled=true,assessed=true;const data=new Map(),api={};
 const context={api,getAssessmentMemberId:()=>owner,coursePlacementStorageKey:()=>owner?"member:"+owner+":en":null,getPersonalMemoryEpoch:()=>epoch,personalMemoryEnabled:()=>enabled,loadEnglishAssessment:()=>assessed?{}:null,localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},useRef:value=>({current:value})};
 vm.runInNewContext(strip("personalizedProgress.ts")+"\n"+strip("usePersonalizedPractice.ts")+"\nObject.assign(api,{readPersonalizedProgress,recordPersonalizedExchange,usePersonalizedPractice})",context);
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
 assert.match(live,/onObservedExchange\?\.\(observed,attempt.assessmentMemberId\)/);
 assert.match(page,/onObservedExchange:planPractice.observe/);
 assert.match(page,/onSessionStart:planPractice.begin/);
 assert.match(page,/planPractice.stageReached\(result.stage\)/);
 assert.match(memory,/removeItem\(placement\+"_plan"\)/);
});
