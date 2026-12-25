"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
function subject(storage=new Map()){
 let memberId="A";
 const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k),key:i=>[...storage.keys()][i]??null,get length(){return storage.size}};
 const src=name=>stripTypeScriptTypes(fs.readFileSync("web-spa/src/teacher/"+name+".ts","utf8"),{mode:"strip"}).replace(/^(?:import|export\s+\{[^}]*\}\s+from) .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:function|const))/g,"");
 const ctx={localStorage,getAssessmentMemberId:()=>memberId,setMember:id=>{memberId=id},storage};
 vm.runInNewContext(src("coursePlacementBank")+"\n"+src("speakingLevelMemory")+"\n"+src("coursePlacementContext")+"\n"+src("coursePlacement").replace(/^const isEnglishPlacement=.*$/m,"").replace(/^const answered=.*$/m,"")+"\nObject.assign(globalThis,{COURSE_PLACEMENT_BANK,COURSE_PLACEMENT_TOPICS,PLACEMENT_SKILLS,nextPlacementItem,placementOptions,validPlacementAnswers,placementSummary,storeCoursePlacement,loadCoursePlacement,coursePlacementContext,clearSpeakingLevel,clearAllSpeakingLevels});",ctx);
 return ctx;
}
function run(p,answer){const history=[];while(history.length<12){const q=p.nextPlacementItem(history,0);assert.ok(q);history.push({id:q.id,answer});}return history;}
test("120 fixed unique items cover every skill and level with four distinct choices",()=>{
 const p=subject(),bank=p.COURSE_PLACEMENT_BANK;assert.equal(bank.length,120);assert.equal(new Set(bank.map(x=>x.id)).size,120);
 assert.equal(Object.keys(p.COURSE_PLACEMENT_TOPICS).length,bank.length);
 for(const q of bank){assert.equal(p.COURSE_PLACEMENT_TOPICS[q.id],q.topic,q.id);assert.ok(q.id.startsWith(q.level+"-"+q.skill+"-"),q.id);}
 for(const skill of p.PLACEMENT_SKILLS)for(const level of ["A1","A2","B1","B2"])assert.ok(bank.filter(q=>q.skill===skill&&q.level===level).length>=7);
 for(const q of bank){assert.equal(new Set(q.answers).size,4);assert.equal(p.placementOptions(q).find(x=>x.index===0).label,q.answers[0]);}
});
test("adaptive levels rise and fall independently, skip remains unassessed",()=>{
 const p=subject();const good=run(p,0),bad=run(p,1),skip=run(p,null);
 assert.ok(good.slice(4,8).every(a=>a.id.startsWith("B1")));assert.ok(good.slice(8).every(a=>a.id.startsWith("B2")));
 assert.ok(bad.slice(4).every(a=>a.id.startsWith("A1")));assert.ok(skip.every(a=>a.id.startsWith("A2")));
 assert.ok(p.placementSummary(skip).every(s=>s.attempted===0));assert.equal(p.nextPlacementItem(good),null);
 assert.equal(p.validPlacementAnswers([...good.slice(0,11),good[0]]),false);
});
test("only complete validated English results enter memory; opt-out and erasure prevent reuse",()=>{
 const p=subject(),answers=run(p,0);
 assert.equal(p.storeCoursePlacement("英文",answers.slice(0,4),true),false);
 assert.equal(p.storeCoursePlacement("日文",answers,true),false);assert.equal(p.storeCoursePlacement("英文",answers,false),false);
 assert.equal(p.storeCoursePlacement("英文",answers,true),true);assert.equal(p.loadCoursePlacement("英文",false),null);
 assert.equal(p.coursePlacementContext("日文",true),"");assert.equal(p.coursePlacementContext("英文",false),"");
 assert.match(p.coursePlacementContext("英文",true),/NOT independent speech/);
 p.clearSpeakingLevel("英文");assert.equal(p.loadCoursePlacement("英文",true),null);
 p.storeCoursePlacement("英文",answers,true);p.clearAllSpeakingLevels();assert.equal(p.loadCoursePlacement("英文",true),null);
});
test("regular teacher context reads placement under the existing memory gate",()=>{
 const src=fs.readFileSync("web-spa/src/teacher/useTeacherMemory.ts","utf8");
 assert.match(src,/topicMemoryContext:\(\)=>personalMemoryEnabled\(\)\?\(enabled\?.*coursePlacementContext\(language,true\)/);
});

test("placement is isolated by confirmed member including reload, logout, disabled memory and legacy records",()=>{
 const a=subject(),good=run(a,0),bad=run(a,1),legacy="crew_teacher_speaking_level_v1_placement_en";
 a.storage.set(legacy,JSON.stringify(good));assert.equal(a.loadCoursePlacement("英文",true),null);
 assert.equal(a.storeCoursePlacement("英文",good,true),true);
 a.setMember(null);assert.equal(a.loadCoursePlacement("英文",true),null);assert.equal(a.storeCoursePlacement("英文",bad,true),false);
 const b=subject(a.storage);b.setMember("B");assert.equal(b.loadCoursePlacement("英文",true),null);assert.equal(b.storeCoursePlacement("英文",bad,true),true);
 b.setMember("A");assert.equal(JSON.stringify(b.loadCoursePlacement("英文",true)),JSON.stringify(good));
 assert.equal(b.loadCoursePlacement("英文",false),null);assert.equal(b.storeCoursePlacement("英文",bad,false),false);
 b.clearSpeakingLevel("英文");assert.equal(b.storage.has(legacy),false);assert.equal(b.loadCoursePlacement("英文",true),null);
 b.setMember("B");assert.equal(JSON.stringify(b.loadCoursePlacement("英文",true)),JSON.stringify(bad));
});
