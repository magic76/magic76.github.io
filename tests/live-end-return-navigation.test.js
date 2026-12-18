const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const source=p=>fs.readFileSync(path.join(root,p),"utf8");

test("friend End and toolbar Back both close after saving conversation",()=>{
 const live=source("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(live,/const endAndReturn=async\(preserve=false\)=>/);
 assert.match(live,/await live\.stop\(true,preserve\)/);
 assert.match(live,/shortsReturnTo=shortsPost\?"\/teacher\/shorts\?post="\+encodeURIComponent\(shortsPost\.id\)/);
 assert.match(live,/finally\{finishPostCall\(preserve\)\}/);
 assert.match(live,/closingRef.current=true;setLeavingCall\(true\)/);
 assert.match(live,/if\(leavingCall\)return <main/);
 assert.match(live,/to=\{shortsReturnTo\|\|/);
 assert.match(live,/onEnd=\{endAndReturn\}/);
 assert.match(live,/preventDefault\(\);void endAndReturn\(true\)/);
 assert.match(live,/recordFriendChat\(sessionId,language,item\.turns,item\.durationMs\)/);
});

test("teacher End uses local practice data without requesting a report or assessment",()=>{
 const live=source("web-spa/src/teacher/LivePage.tsx");
 assert.match(live,/const endAndReturn=async\(preserve=false\)=>/);
 assert.match(live,/await live\.stop\(true,preserve\)/);
 assert.match(live,/recordCompletedTutorSession\(profile\.id/);
 assert.match(live,/teacherReport:false/);
 assert.match(live,/saveVoicePracticeProgress\(course\.id,saved\.turns\)/);
 assert.match(live,/onEnd=\{endAndReturn\}/);
 assert.match(live,/if\(!course\)finishPostCall\(preserve\)/);
 assert.match(live,/setEndingCourse\(true\)/);
 assert.match(live,/if\(leavingCall\)return <main/);
 assert.match(live,/!voiceConnected&&!endingCourse&&<div className="live-identity">/);
 assert.doesNotMatch(live,/evaluateCourseSession|saved\.completion|Promise\.race\(\[/);
});

test("end control allows navigation on conversation pages without changing inline reading",()=>{
 const controls=source("web-spa/src/live/LiveControls.tsx");
 const reading=source("web-spa/src/teacher/PronunciationPage.tsx");
 const session=source("web-spa/src/live/useLiveSession.ts");
 assert.match(controls,/onEnd\?:\(\)=>void\|Promise<unknown>/);
 assert.match(controls,/onEnd\?onEnd\(\):live\.stop\(\)/);
 assert.match(reading,/<LiveControls live=\{live\}[^>]*onEnd=\{endCall\}/);
 assert.match(reading,/try\{await live\.stop\(true\)\}finally\{if\(!debug\)navigate\("\/learn"\)\}/);
 assert.match(reading,/if\(leavingCall\)return <main/);
 // The textbook owns completion and shared call end control;
 // the presentational board delegates topic ending to the controller.
 const textbook=source("web-spa/src/teacher/TextbookPage.tsx");
 assert.match(textbook,/async function completeMaterial\(\)\{if\(!session\)return;await live\.stop\(true\)/);
 assert.match(textbook,/navigate\("\/learn",\{replace:true\}\)/);
 const camera=source("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.match(textbook,/const endAndReturn=async\(\)=>\{[^\n]*await live\.stop\(true\)\}finally\{navigate\("\/learn",\{replace:true\}\)\}/);
 assert.match(textbook,/<TextbookCallPanel[^>]*onEnd=\{endAndReturn\}/);
 const textbookView=source("web-spa/src/teacher/TextbookCallView.tsx");
 assert.match(textbookView,/<FriendCallControls live=\{live\} onEnd=\{onEnd\}/);
 assert.match(camera,/return\(\)=>\{document.removeEventListener\("visibilitychange",hide\);stopCamera\(\)\}/);
 const board=source("web-spa/src/teacher/TeacherBoardView.tsx");
 assert.match(board,/<BoardQuickControls/);
 assert.match(board,/onEnd=\{endTopic\}/);
 assert.match(session,/const completion=finish\(item,attempt,finishedConfig,guestMode\)/);
 assert.match(session,/if\(!deferReport\)await completion/);
 assert.match(session,/return \{turns:\(item\?\.turns\|\|\[\]\)/);
});

test("call exit replaces the current entry and retains the allowlisted portal and grammar state",()=>{
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 const journey=stripTypeScriptTypes(source("web-spa/src/pages/portalJourney.ts").replace(/^import .*;$/gm,"").replace(/\bexport\s+/g,""))+"\nmodule.exports.usePortalNavigate=usePortalNavigate;";
 const module={exports:{}},history=["/","/teacher/live"];let mode={portalMode:"free"};
 const navigate=(to,options)=>{if(options?.replace)history[history.length-1]=to;else history.push(to);return options};
 vm.runInNewContext(journey,{module,exports:module.exports,useCallback:fn=>fn,useLocation:()=>({state:mode}),useNavigate:()=>navigate});
 const exit=()=>module.exports.usePortalNavigate();
 assert.equal(exit()("/learn").replace,true);
 assert.deepEqual(history,["/","/"]);
 assert.equal(history.includes("/teacher/live"),false);
 history[1]="/teacher/live";mode=null;
 assert.equal(exit()("/learn").replace,true);
 assert.deepEqual(history,["/","/learn"]);
 history[1]="/teacher/live";mode={portalMode:"free"};
 const options=exit()("/learn",{state:{grammarScroll:30}});
 assert.equal(options.state.grammarScroll,30);
 assert.equal(options.replace,true);
 assert.equal(history[1],"/learn");
 const results=source("web-spa/src/teacher/TeacherLiveResults.tsx");
 assert.match(results,/to="\/" state=\{journey\} replace/);
 assert.match(results,/to="\/learn" replace/);
 assert.match(results,/state=\{journey\} replace>\{t\("live.course.map"\)/);
});

// Execute the actual page exit handler and the shared hook's state/recap decision.
// The JSX is covered by the source assertions; no network, keys or storage are used.
function guestManualExit(role,captionTurns,options={}){
 const vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module");
 const page=source(role==="teacher"?"web-spa/src/teacher/LivePage.tsx":"web-spa/src/friends/FriendLiveConversation.tsx");
 const shared=source("web-spa/src/live/GuestTrialExperience.tsx");
 const recap=shared.slice(shared.indexOf("type RecapTurn="),shared.indexOf("/** Keep the recap"));
 const hook=shared.slice(shared.indexOf(" const [postCall,setPostCall]"),shared.indexOf(" return [postCall?<PostCallReturn"));
 assert.match(shared,/return \[postCall\?<PostCallReturn sentence=\{postCall\.sentence\}[^\n]*exitTo=\{exitTo\}.*:null,finish\]/);
 const navigation=[],postCalls=[],stops=[],leaving=[],rewardCalls=[];
 const live={guestMode:true,paidVoice:false,captionTurns,turns:[{input:"Not an in-session caption"}],state:"listening",durationMs:1000,stop:async(...args)=>{stops.push(args);return null}};
 const navigate=(to,opts)=>navigation.push([to,opts?.replace??false]);
 let saved={collection:{},stars:0,relationshipDates:[],milestones:[],pending:[],today:"2026-12-18",dailyBoxes:0,dailySeconds:0,lastDropDate:""};
 const completeGiftCall=(state,turns,duration)=>{rewardCalls.push({turns,duration});saved={...state,relationshipDates:["2026-12-18"],pending:[{id:"pending-gift",kind:"daily",createdAt:"2026-12-18"}]};return {state:saved,milestone:undefined,cameBack:false,added:saved.pending}};
 const voiceExchange=turns=>turns.some(turn=>Boolean(turn.input?.trim()&&turn.output?.trim()));
 const usePostCallReturn=vm.runInNewContext(stripTypeScriptTypes(recap)+"\n(live,nameOrProfile,langOrSettings,exitOrFortune,navigate)=>{"+stripTypeScriptTypes(hook)+"return [postCall,finish]}",{useState:value=>[value,value=>postCalls.push(value)],completeGiftCall,getGiftState:()=>saved,voiceExchange,PostCallReturn:()=>null});
 const scope={live,navigate,usePostCallReturn,guestStarted:true,friend:{name:"Zoe"},language:"English",shortsReturnTo:null,intent:"chat",canvas:{reset(){}},closingRef:{current:false},
  guest:options.guest??true,profile:{name:"Emma",id:"teacher-1"},s:{targetLanguage:"English"},fortuneKind:options.fortuneKind??null,course:options.course??null,customScenario:null,personalized:false,grammarReturn:null,tutorHistoryRecorded:{current:false},
  endRequestedRef:{current:false},endingCourse:false,courseResult:null,finishError:false,usageStartedRef:{current:true},setLeavingCall:value=>leaving.push(value),
  recordCompletedTutorSession:()=>{if(options.guest!==false)assert.fail("guest must not record tutor history")},api:{saveVoicePracticeProgress:()=>assert.fail("guest must not record course progress")}};
 const start=page.indexOf(" const [postCall,finishPostCall]=usePostCallReturn(");
 const end=page.indexOf(role==="teacher"?" const sessionActive=":" useEffect(",start);
 assert.ok(start>=0&&end>start);
 const run=vm.runInNewContext(stripTypeScriptTypes(page.slice(start,end))+"\nendAndReturn",scope);
 return {run,navigation,postCalls,stops,leaving,rewardCalls,getSaved:()=>saved};
}

for(const [role,destination] of [["teacher","/learn"],["friend","/chat"]]){
 test("guest "+role+" manual hangup shows an in-session return card; silent End and Back leave directly",async()=>{
  const turns=[{input:"I would like to practice.",output:"Sure!"}];
  const spoke=guestManualExit(role,turns);
  await spoke.run();await spoke.run();
  assert.equal(spoke.postCalls[0].sentence,turns[0].input);
  assert.deepEqual(spoke.navigation,[]);
  assert.deepEqual(spoke.stops,[[true,false]]);
  assert.deepEqual(spoke.leaving,[true]);
  for(const [captions,preserve] of [[[{output:"Hello!"},{input:"!!!"}],false],[turns,true]]){
   const exit=guestManualExit(role,captions);
   await exit.run(preserve);
   assert.deepEqual(exit.postCalls,[]);
   assert.deepEqual(exit.navigation,[[destination,true]]);
   assert.deepEqual(exit.stops,[[true,preserve]]);
   assert.equal(exit.rewardCalls.length,preserve&&captions===turns?1:0);
  }
 });
}

test("preserve Back silently banks a real exchange for visitors and members",async()=>{
 const turns=[{input:"I practiced.",output:"Great."}];
 for(const role of ["teacher","friend"])for(const guest of [true,false]){
  const exit=guestManualExit(role,turns,{guest});await exit.run(true);
  assert.deepEqual(exit.postCalls,[]);
  assert.deepEqual(exit.navigation,[[role==="teacher"?"/learn":"/chat",true]]);
  assert.deepEqual(exit.stops,[[true,true]]);
  assert.equal(exit.rewardCalls.length,1);
  assert.deepEqual(exit.getSaved().relationshipDates,["2026-12-18"]);
  assert.equal(exit.getSaved().pending.length,1);
 }
 for(const role of ["teacher","friend"]){
  const exit=guestManualExit(role,[{input:"Hello"},{output:"Hi"}],{guest:false});await exit.run(true);
  assert.equal(exit.rewardCalls.length,0);
 }
});

test("guest teacher course and writing exits stay direct; guest fortune Back still goes to Learn",async()=>{
 const turns=[{input:"I practiced.",output:"Great."}];
 for(const specialty of ["speaking","writing"]){
  const exit=guestManualExit("teacher",turns,{course:{specialty}});
  await exit.run();
  assert.deepEqual(exit.postCalls,[]);
  assert.deepEqual(exit.navigation,[["/learn",false]]);
 }
 const exit=guestManualExit("teacher",turns,{fortuneKind:"culture"});
 await exit.run(true);
 assert.deepEqual(exit.navigation,[["/learn",true]]);
});
