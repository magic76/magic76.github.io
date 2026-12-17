import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {stripTypeScriptTypes} from "node:module";
import {readFileSync} from "node:fs";

const source=name=>stripTypeScriptTypes(readFileSync(`web-spa/src/teacher/${name}.ts`,"utf8"),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/^export /gm,"");
const context={Date,history:()=>[],localStorage:{getItem:()=>null,setItem:()=>{}}};
vm.runInNewContext(source("learningToday")+"\n"+source("dailyMilestones")+"\nglobalThis.logic={calculateMilestoneLearning,calculateTodayLearning,localDay,completedFocusToday,milestoneState,updateMilestoneStreak,nextMilestoneOption}",context);
const milestones=context.logic,learning=context.logic;
const today=new Date(2026,11,17,12);
const record=(minutes,turns=1,when=today)=>({ts:when.toISOString(),durationMs:minutes*60000,turns:Array.from({length:turns},()=>({input:"hello"}))});

test("milestones count three histories, retain eligibility rules and count learner turns",()=>{
 const data=learning.calculateMilestoneLearning([[record(2,2),record(5,1,new Date(2026,11,16,12))],[record(1),{...record(7),turns:[{input:" "}]}],[record(2,2),record(1,1,new Date(2026,11,18,12))]],today);
 assert.equal(data.practiceSeconds,300);
 assert.equal(data.learnerTurns,5);
 assert.equal(data.sessionCount,3);
 assert.equal(learning.calculateTodayLearning([record(2)],15,today).practiceSeconds,120);
});

test("focus completion matches local calendar date and requires a complete run",()=>{
 const day=milestones.localDay(today);
 assert.equal(milestones.completedFocusToday({day,index:6},today),true);
 assert.equal(milestones.completedFocusToday({day,index:5},today),false);
 assert.equal(milestones.completedFocusToday({day:"2026-12-16",index:6},today),false);
 const original=process.env.TZ;
 process.env.TZ="America/Los_Angeles";
 try{
  const boundary=new Date("2026-12-17T07:30:00Z");
  assert.equal(milestones.localDay(boundary),"2026-12-16");
  assert.equal(milestones.completedFocusToday({day:"2026-12-17",index:6},boundary),false);
  assert.equal(milestones.completedFocusToday({day:"2026-12-16",index:6},boundary),true);
 }finally{if(original===undefined)delete process.env.TZ;else process.env.TZ=original}
});

test("warmup, daily goal and bonus thresholds are independent",()=>{
 for(const [seconds,turns,focus,warmup,goal,bonus] of [[0,0,false,false,false,false],[0,3,false,true,false,false],[0,0,true,true,false,false],[120,0,false,true,false,false],[300,0,false,true,true,false],[600,0,false,true,true,true]]){
  const state=milestones.milestoneState(seconds,turns,focus);
  assert.equal(state.warmup,warmup);assert.equal(state.goal,goal);assert.equal(state.bonus,bonus);
 }
});

test("streak increments once per day, resets after interruption, and bonus is irrelevant",()=>{
 const yesterday={lastGoalDay:"2026-12-16",streak:4};
 let result=milestones.updateMilestoneStreak(yesterday,true,today);
 assert.equal(result.streak,5);
 result=milestones.updateMilestoneStreak(result.stored,true,today);
 assert.equal(result.streak,5);
 assert.equal(milestones.updateMilestoneStreak({lastGoalDay:"2026-12-15",streak:4},false,today).streak,0);
 assert.equal(milestones.updateMilestoneStreak({lastGoalDay:"2026-12-15",streak:4},true,today).streak,1);
 assert.equal(milestones.updateMilestoneStreak(yesterday,false,today).streak,4);
});

test("topic rotation wraps safely",()=>{
 assert.equal(milestones.nextMilestoneOption(0,3),1);
 assert.equal(milestones.nextMilestoneOption(2,3),0);
 assert.equal(milestones.nextMilestoneOption(0,0),0);
});
