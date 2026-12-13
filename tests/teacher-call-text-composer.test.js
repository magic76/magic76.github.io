const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {Session}=require("../crew-live.js");

test("teacher keyboard uses only the current connected voice session",()=>{
 const page=readFileSync("web-spa/src/teacher/LivePage.tsx","utf8");
 const composer=readFileSync("web-spa/src/live/LiveComposer.tsx","utf8");
 const settings=readFileSync("web-spa/src/teacher/TeacherConversationSettings.tsx","utf8");
 assert.doesNotMatch(page,/TeacherTextCourseChat|textMode/);
 assert.match(page,/\(sessionActive\|\|interruptedCaptions\)&&!endingCourse&&<LiveComposer live=\{live\} blocked=\{sp\.blocked\(live\)\} \{\.\.\.composerDock\.composerProps\}\/>/);
 assert.match(page,/useFriendTextViewport\(true,stage\)/);
 assert.match(composer,/!connected\|\|!live\.micEnabled/);
 assert.match(settings,/const blocked=\(live:ReturnType<typeof useLiveSession>\)=>manual&&\(live\.openingProtected\|\|live\.readingPhase!=="ready"\|\|live\.state==="speaking"\);/);
 assert.match(composer,/if\(!text\|\|busy\|\|!connected\|\|!live\.micEnabled\)return;\s*if\(blocked\)\{setNotice\(t\("friendLive\.preparingPost"\)\);return\}/);
 assert.match(composer,/blockedNotice=blocked&&!collapsed\?t\(live\.readingPhase==="reading"\?"controls\.manualFinish":postPending\?"friendLive\.preparingPost":"controls\.manualWaiting"\):""/);
 assert.match(composer,/\{blockedNotice\|\|notice\}/);
 assert.doesNotMatch(composer,/live\.start\(/);
 assert.match(composer,/live\.sendText\(text,true\)/);
 assert.match(composer,/!event\.nativeEvent\.isComposing/);
});

test("typed learner input appears in the voice transcript without recording tutor shortcuts",()=>{
 const sent=[],transcript=[];
 const session=new Session({onInputTranscript:text=>transcript.push(text)});
 const socket={readyState:1,send:message=>sent.push(JSON.parse(message))};
 session.ws=socket;
 session.activeAttempt={socket,id:session.attemptSeq};
 session.ready=true;
 session.running=true;
 assert.equal(session.sendText("Could we practice this again?",true),true);
 assert.equal(session.sendText("Change today's activity"),true);
 assert.deepEqual(transcript,["Could we practice this again?"]);
 assert.equal(sent[0].clientContent.turns[0].parts[0].text,"Could we practice this again?");
 session.ready=false;
 assert.equal(session.sendText("Still here?",true),false);
 assert.equal(sent.length,2);
});
