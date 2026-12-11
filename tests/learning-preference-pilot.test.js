const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function fixture({memory=true,mode="natural",items=[]}={}){
 const calls=[],state={targetLanguage:"英文",learnerSpeakingLevel:"auto",conversationMode:mode,speakingPace:"normal",setLearnerSpeakingLevel:v=>calls.push(["level",v]),setConversationMode:v=>calls.push(["mode",v]),setSpeakingPace:v=>calls.push(["pace",v])};
 const context={useTeacherStore:{getState:()=>state},personalMemoryEnabled:()=>memory,studentMemories:()=>items,saveStudentMemory:(...args)=>calls.push(["goal",...args]),updateStudentMemory:(...args)=>calls.push(["update",...args]),api:{}};
 const strip=name=>stripTypeScriptTypes(read(name),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/^export /gm,"");
 vm.runInNewContext(strip("learningPreferencePilotCopy.ts")+"\n"+strip("learningPreferencePilotState.ts")+"\nObject.assign(api,{readPilotPreferences,applyPilotPreferences,LEARNING_GOALS})",context);
 return {calls,...context.api};
}
test("opening the pilot reads current preferences without writes; applying uses existing teacher settings",()=>{
 const f=fixture({mode:"scenario"});
 const draft=f.readPilotPreferences();
 assert.equal(draft.correction,null);assert.equal(draft.level,"auto");assert.deepEqual(f.calls,[]);
 f.applyPilotPreferences({...draft,level:"B1",pace:"slow",goal:"travel",correction:"practice"});
 assert.deepEqual(f.calls.map(c=>c[0]),["goal","level","mode","pace"]);
 assert.equal(f.calls[0][3],f.LEARNING_GOALS.travel);
});
test("memory opt-out and no correction selection leave existing memory and scenario untouched",()=>{
 const f=fixture({memory:false,mode:"scenario"});
 f.applyPilotPreferences({...f.readPilotPreferences(),goal:"work"});
 assert.deepEqual(f.calls.map(c=>c[0]),["level","pace"]);
});
test("changing a known preset updates that goal without editing other memories",()=>{
 const f=fixture({items:[{id:"unrelated",type:"goal",active:true,detail:"Prepare for a specific meeting"},{id:"preset",type:"goal",active:true,detail:"Practice speaking for travel"}]});
 assert.equal(f.readPilotPreferences().goal,"travel");
 f.applyPilotPreferences({...f.readPilotPreferences(),goal:"work"});
 assert.equal(f.calls[0][0],"update");assert.equal(f.calls[0][2],"preset");assert.equal(f.calls[0][3].detail,f.LEARNING_GOALS.work);
});
