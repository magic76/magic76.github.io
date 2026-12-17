"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
function subject(data=new Map()){
 let memberId="A";
 const src=fs.readFileSync("web-spa/src/teacher/speakingLevelMemory.ts","utf8");
 const compiled=stripTypeScriptTypes(src,{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:function|const))/g,"");
 const storage={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),
  removeItem:k=>data.delete(k),key:i=>[...data.keys()][i]??null,get length(){return data.size}};
 const module={exports:{}};
 vm.runInNewContext(compiled+"\nObject.assign(exports,{verifiedSpeakingQuote,nextStableSpeakingLevel,recordSpeakingLevel,storedSpeakingLevel,effectiveSpeakingLevel,placementSpeakingLevel,clearSpeakingLevel,clearAllSpeakingLevels,clearLegacySpeakingLevels});",{module,exports:module.exports,localStorage:storage,getAssessmentMemberId:()=>memberId});
 return Object.assign(module.exports,{data,setMember:id=>{memberId=id}});
}
test("evidence from one student turn, not tutor or split turns",()=>{
 const p=subject();
 assert.equal(p.verifiedSpeakingQuote("I visited the museum yesterday",["I visited the museum yesterday"]),true);
 assert.equal(p.verifiedSpeakingQuote("I visited the museum yesterday",["I visited","the museum yesterday"]),false);
 assert.equal(p.verifiedSpeakingQuote("Yes",["Yes"]),false);
});
test("three sessions required and changes cannot leap multiple levels",()=>{
 const p=subject();
 assert.equal(p.nextStableSpeakingLevel(null,["B2","B2"]),null);
 assert.equal(p.nextStableSpeakingLevel("A1",["B2","B2","B2"]),"A2");
 assert.equal(p.nextStableSpeakingLevel("A2",["B2","B2","B2"]),"B1");
});
test("scoped, deduplicated and erasable with opt-out",()=>{
 const p=subject(),quote="I visited the museum yesterday";
 assert.equal(p.recordSpeakingLevel("英文","1",{level:"B1",quote},[quote],true),true);
 assert.equal(p.recordSpeakingLevel("英文","1",{level:"B1",quote},[quote],true),false);
 assert.equal(p.recordSpeakingLevel("英文","2",{level:"B1",quote},[quote],true),true);
 assert.equal(p.storedSpeakingLevel("英文"),null);
 assert.equal(p.recordSpeakingLevel("英文","3",{level:"B1",quote},[quote],true),true);
 assert.equal(p.storedSpeakingLevel("英文"),"B1");
 assert.equal(p.storedSpeakingLevel("日文"),null);
 assert.equal(p.effectiveSpeakingLevel("英文","A1"),"A1");
 assert.equal(p.recordSpeakingLevel("英文","4",{level:"A1",quote},[quote],false),false);
 assert.equal(p.storedSpeakingLevel("英文",false),null);
 p.clearSpeakingLevel("英文");
 assert.equal(p.storedSpeakingLevel("英文"),null);
});

test("member speaking levels survive logout and reload without cross-member reads, writes or erasure",()=>{
 const p=subject(),quote="I visited the museum yesterday",legacy="crew_teacher_speaking_level_v1_%E8%8B%B1%E6%96%87";
 const record=(s,level)=>{for(let i=0;i<3;i++)assert.equal(s.recordSpeakingLevel("英文",String(i),{level,quote},[quote],true),true)};
 p.data.set(legacy,JSON.stringify({sessions:[],stable:"B2"}));
 assert.equal(p.storedSpeakingLevel("英文"),null);record(p,"B1");
 p.setMember(null);p.clearLegacySpeakingLevels();assert.equal(p.data.has(legacy),false);
 assert.equal(p.storedSpeakingLevel("英文"),null);
 const before=[...p.data];assert.equal(p.recordSpeakingLevel("英文","anon",{level:"A2",quote},[quote],true),false);assert.deepEqual([...p.data],before);
 const reload=subject(p.data);reload.setMember("B");assert.equal(reload.storedSpeakingLevel("英文"),null);record(reload,"A2");
 reload.setMember("A");assert.equal(reload.storedSpeakingLevel("英文"),"B1");
 assert.equal(reload.storedSpeakingLevel("英文",false),null);assert.equal(reload.recordSpeakingLevel("英文","disabled",{level:"A1",quote},[quote],false),false);
 reload.clearAllSpeakingLevels();assert.equal(reload.storedSpeakingLevel("英文"),null);
 reload.setMember("B");assert.equal(reload.storedSpeakingLevel("英文"),"A2");reload.clearSpeakingLevel("英文");assert.equal(reload.storedSpeakingLevel("英文"),null);
});

test("free speech level: manual > three-session speaking > saved assessment > auto, and memory off ignores the assessment",()=>{
 const p=subject(),quote="I visited the museum yesterday",assessment="crew_teacher_speaking_level_v1_member:A:placement_en_assessment";
 assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
 p.data.set(assessment,JSON.stringify({level:"A2",grammar:"A2",vocabulary:"A2",interaction:"A2",focus:[],evidenceTurns:3}));
 assert.equal(p.placementSpeakingLevel("英文"),"A2");
 assert.equal(p.effectiveSpeakingLevel("英文","auto"),"A2");
 assert.equal(p.effectiveSpeakingLevel("English","auto"),"A2");
 assert.equal(p.effectiveSpeakingLevel("英文","auto",false),"auto");
 assert.equal(p.placementSpeakingLevel("英文",false),null);
 assert.equal(p.effectiveSpeakingLevel("英文","B2"),"B2");
 assert.equal(p.effectiveSpeakingLevel("日文","auto"),"auto");
 for(let i=0;i<3;i++)assert.equal(p.recordSpeakingLevel("英文",String(i),{level:"B1",quote},[quote],true),true);
 assert.equal(p.effectiveSpeakingLevel("英文","auto"),"B1");
 assert.equal(p.effectiveSpeakingLevel("英文","A1"),"A1");
 p.clearSpeakingLevel("英文");
 assert.equal(p.data.has(assessment),false);
 assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
});
test("saved assessment fallback clamps C1/C2 to B2 and rejects invalid or missing records",()=>{
 const p=subject(),assessment="crew_teacher_speaking_level_v1_member:A:placement_en_assessment";
 p.data.set(assessment,JSON.stringify({level:"C2"}));assert.equal(p.effectiveSpeakingLevel("英文","auto"),"B2");
 p.data.set(assessment,JSON.stringify({level:"Z9"}));assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
 p.data.set(assessment,"{not json");assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
 p.data.set(assessment,"null");assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
 p.data.set(assessment,JSON.stringify({level:"B1"}));p.setMember(null);
 assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
 p.setMember("A");p.clearAllSpeakingLevels();assert.equal(p.effectiveSpeakingLevel("英文","auto"),"auto");
});
