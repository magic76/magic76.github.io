const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync("web-spa/src/"+path,"utf8");

test("voice route readiness timing stays local and uses the existing suspense boundary",()=>{
 const app=read("App.tsx"),diag=read("analytics/gameRouteDiagnostics.tsx");
 assert.match(app,/path="\/teacher\/live" element=\{new URLSearchParams\(search\)\.get\("intent"\)==="assessment"\?<EnglishAssessmentPage\/>:<TeacherLivePage\/>\}/);
 assert.match(app,/path="pronunciation" element=\{<PronunciationPage\/>\}/);
 assert.ok(app.includes('</Routes><RoutePrefetch pathname={pathname}/>{/^\\/teacher\\/(?:live|pronunciation)\\/*$/.test(pathname)&&<VoiceRouteReady/>}</ProductCatalogGateForPath></Suspense>'));
 assert.match(diag,/performance\.measure\(name,\{start:startedAt.current,end:performance.now\(\)\}\)/);
 assert.match(diag,/export const VoiceRouteReady=GameRouteReady/);
});

test("Teacher timing separates runtime, connect and first speaking event without new network telemetry",()=>{
 const live=read("live/useLiveSession.ts"),guest=read("live/GuestLiveStarter.tsx");
 assert.match(live,/timing\("runtime",runtimeAt\)/);
 assert.match(live,/timing\("connect",connectingAt\)/);
 assert.match(live,/if\(!firstAudio\)\{firstAudio=true;timing\("ready-to-first-speaking",readyAt\)/);
 assert.match(live,/performance.clearMeasures\(name\);performance.measure\(name,/);
 assert.match(guest,/key="koolo:voice:"\+timingRole\+":guest-"\+name/);
 assert.match(guest,/performance.clearMeasures\(key\);performance.measure\(key,/);
 assert.match(guest,/recordStage\(stage\);[\s\S]*?if\(!res.ok\|\|!data.token/);
});


test("teacher records local activity-end, first transcript, speaking and completed turn timing without delaying playback",()=>{
 const live=read("live/useLiveSession.ts"),engine=readFileSync("crew-live.js","utf8");
 assert.match(engine,/if\(voiceActivity&&this\.options\.onVoiceActivityEnd\)/);
 assert.match(live,/setRecognizingPending\(!firstUtteranceTranscript\)/);
 for(const key of ["utterance-end-to-first-transcript","utterance-end-to-speaking","utterance-end-to-complete-turn"])assert.ok(live.includes(`timing("${key}",utteranceEndedAt)`),key);
 assert.match(live,/setRecognizingPending\(false\);\s*recordGuestVoiceStage\("spoke"\)/);
});
