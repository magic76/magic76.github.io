const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=name=>fs.readFileSync(path.join(root,name),"utf8");
test("Teacher native language and default-on memory settings V2.1",()=>{
 const store=read("web-spa/src/store/teacherStore.ts"),layout=read("web-spa/src/teacher/TeacherLayout.tsx"),settings=read("web-spa/src/pages/SettingsPage.tsx"),memory=read("web-spa/src/teacher/studentMemory.ts"),policy=read("web-spa/src/teacher/teacherPolicy.ts");
 assert.ok(store.includes("nativeLanguage")&&store.includes("detectNativeLanguage"));
 assert.ok(!layout.includes("TeacherMemoryConsent"));
 assert.ok(settings.includes("setPersonalMemoryEnabled")&&settings.includes("setFriendMemoryEnabled"));
 assert.ok(memory.includes("personalMemoryEnabled")&&memory.includes("keysLikelyEquivalent")&&memory.includes("reportMemoryContext"));
 assert.ok(policy.includes("nativeLanguageName(input.nativeLanguage)"));
});
test("Teacher has separate camera mode and photo preparation mode",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx"),camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 assert.ok(page.includes('mode==="camera"')&&page.includes('mode==="photos"'));
 assert.ok(page.includes("teacherReport:true"));
 assert.ok(camera.includes("visibilitychange"));
 assert.match(camera,/live\.stageCameraImage\(frame\)/);
 assert.doesNotMatch(camera,/sendPreparedImage|sendVideoFrame/);
 assert.match(page,/live\.sendPreparedImage\(image,prompt\)/);
 assert.ok(camera.includes("snap()")&&camera.includes('lookLabel={t("textbook.camera.handLook")}')&&read("web-spa/src/teacher/TextbookCallView.tsx").includes('role="log"'));
});
test("Recovered Live transport continues only unanswered student reply",()=>{
 const runtime=read("crew-live.js"),hook=read("web-spa/src/live/useLiveSession.ts");
 assert.ok(runtime.includes("onRecovered"));
 assert.ok(runtime.includes("this.recoveryStarted=true"));
 assert.ok(hook.includes("awaitingTutorRef.current")&&hook.includes("recoveryRequestRef.current"));
 assert.ok(hook.includes("previous in-character reply")&&hook.includes("The connection interrupted a reply"));
});
test("Vocabulary localized glosses and semantic course evidence",()=>{
 const content=read("web-spa/src/teacher/vocabularyContent.ts"),page=read("web-spa/src/teacher/VocabularyPage.tsx"),score=read("web-spa/src/teacher/courseEvaluation.ts"),report=read("features/teacher/reports/session-report.js");
 assert.ok(content.includes("learningStorageKey")&&content.includes("localizedVocabulary")&&content.includes("hasLocalizedGloss"));
 assert.ok(page.includes("usingFallback")&&page.includes("vocabulary.fallbackNotice"));
 assert.doesNotMatch(content,/CrewAI|ensureCore|ensureVocabularyContent/);
 assert.doesNotMatch(page,/ensureVocabularyContent/);
 assert.ok(score.includes("evidence_quote")&&score.includes("text.includes(quoted)")&&score.includes("inFlight"));
 assert.ok(report.includes("evidence_quote")&&report.includes("priorMemory"));
});
