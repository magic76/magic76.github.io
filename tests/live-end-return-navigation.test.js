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
 assert.match(live,/finally\{navigate\(shortsReturnTo\|\|[^\n]*\{replace:true\}\)\}/);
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
 assert.match(live,/if\(!course\)navigate\(fortuneKind\?/);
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
 const {transformSync}=require("esbuild"),vm=require("node:vm");
 const journey=source("web-spa/src/pages/portalJourney.ts").replace(/^import .*;$/gm,"");
 const module={exports:{}},history=["/","/teacher/live"];let mode={portalMode:"free"};
 const navigate=(to,options)=>{if(options?.replace)history[history.length-1]=to;else history.push(to);return options};
 vm.runInNewContext(transformSync(journey,{loader:"ts",format:"cjs"}).code,{module,exports:module.exports,useCallback:fn=>fn,useLocation:()=>({state:mode}),useNavigate:()=>navigate});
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
