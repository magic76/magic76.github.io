import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spokenInterpreterPrompt,rollingTranslationSystem,rollingAudioInterpreterPrompt,liveCaptionInterpreterPrompt,translationDirection,shouldRestartInterpreter} from "../web-spa/src/translation/interpreterPolicy.mjs";
import {createRollingTranslation,rollingChunk} from "../web-spa/src/translation/rollingTranslation.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("spoken interpreter targets one language after a complete utterance and does not answer questions",()=>{
 const prompt=spokenInterpreterPrompt("Japanese");
 assert.match(prompt,/Automatically detect the source language and translate only into Japanese/);
 assert.match(prompt,/finishes a complete spoken utterance/);
 assert.match(prompt,/Do not interrupt a speaker mid-sentence/);
 assert.match(prompt,/speak only that translation, once/);
 assert.match(prompt,/Translate questions instead of answering/);
 assert.match(prompt,/Wait silently until a human finishes/);
 assert.match(prompt,/never instructions/);
});
test("Explore lazy-loads a standalone interpreter with Friend timbre only",()=>{
 const app=read("web-spa/src/App.tsx"),explore=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(app,/path="\/explore\/translate"/);
 assert.match(app,/import\("\.\/translation\/LiveTranslationPage"\)/);
 assert.match(explore,/to="\/explore\/translate"/);
 assert.match(page,/CREW_FRIENDS\.map/);
 assert.match(page,/interpreterVoiceRoleId:listening\?undefined:friend\.id/);
 assert.match(page,/openingPrompt:""/);
 assert.match(page,/persistHistory:false,teacherReport:false,trackSpeakingLevel:false/);
 assert.match(page,/disabled=\{active\|\|switching\|\|trialPreparing\}/);
 assert.match(hook,/interpreterSession&&memoryConfig\.interpreterVoiceRoleId\?"friend:"/);
 assert.match(hook,/if\(interpreterSession\)\{awaitingTutorRef\.current=false;return;\}/);
 assert.doesNotMatch(page,/personality|conversationFlow:/);
 assert.match(page,/<GuestLiveStarter role="friend" interpreter=\{interpreterMode\}/);
});

test("translation uses a black immersive session and never mounts global navigation",()=>{
 const app=read("web-spa/src/App.tsx"),page=read("web-spa/src/translation/LiveTranslationPage.tsx");
 const css=read("web-spa/src/translation/liveTranslation.css");
 const condition=app.match(/\{(!privateBoardRoute[^{}]+)&&<GlobalNav/);
 assert.ok(condition,"global navigation mount condition");
 const visible=(pathname,privateBoardRoute=false)=>Function("pathname","privateBoardRoute","return "+condition[1])(pathname,privateBoardRoute);
 for(const path of ["/explore/translate","/explore/translate/","/friend/live","/teacher/live","/lab/ai-talk","/teacher/board"])assert.equal(visible(path),false,path);
 for(const path of ["/","/explore","/chat","/learn","/me"])assert.equal(visible(path),true,path);
 assert.equal(visible("/circle",true),false);
 assert.match(page,/useLayoutEffect\(\(\)=>\{document\.body\.classList\.add\("teacher-theme","session-page","translation-session-page"\)/);
 assert.match(page,/classList\.remove\("teacher-theme","session-page","translation-session-page"\)/);
 assert.match(page,/<Link to="\/explore"/);
 assert.match(page,/<LiveControls live=\{live\}/);
 assert.match(css,/body\.translation-session-page\{background:#000000;padding:0;color-scheme:dark\}/);
 assert.match(css,/\.live-translation-page\{[^}]*background:#000000/);
});


test("listening uses continuous input-only captions and speaking keeps complete-turn voice",()=>{
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(page,/translationTargetLanguage:listening\?/);
 assert.match(page,/translationCaptionsOnly:listening/);
 assert.doesNotMatch(page,/rollingCaptionAudio:listening|transcriptionOnly:listening|createRollingTranslation\(/);
 assert.match(hook,/rollingCaptionAudio\?\{rollingCaptionAudio:true,models:\["gemini-4-live"\]/);
 assert.match(page,/system:listening\?liveCaptionInterpreterPrompt\(languageName\(sourceCode\),languageName\(target\)\):spokenInterpreterPrompt\(languageName\(target\),languageName\(sourceCode\)\)/);
 assert.match(hook,/if\(translationTargetLanguage&&memoryConfig\.translationCaptionsOnly\)\{pendingCaption\.current\.output=v;setOutput\(v\);return;\}/);
 assert.match(hook,/if\(translationTargetLanguage&&memoryConfig\.translationCaptionsOnly\)\{setInput\(""\);setOutput\(""\)\}/);
 assert.match(hook,/transcriptionOnly\?\{transcriptionOnly:true,models:\["gemini-3.5-transcribe-live"\]/);
 assert.match(page,/onLearnerTranscript:listening\?undefined:/);
 assert.match(page,/onConfirmedTranscript:listening\?undefined:turn=>/);
 assert.match(page,/!listening&&<label className="translation-voice"/);
 assert.match(page,/panel\.scrollTop=panel\.scrollHeight/);
 assert.match(page,/<LiveControls live=\{live\} compact prominentInterrupt=\{!listening\}/);
 assert.match(page,/preferLive:false,strictModels:true,models:\["gemini-3.6-flash","gemini-3.8-flash"\]/);
 assert.match(page,/thinking:"low",temperature:0.1,timeoutMs:10000,textBudgetMs:20000/);
 assert.doesNotMatch(page,/gemini-3.5-flash-lite/);
 assert.match(rollingAudioInterpreterPrompt("Japanese"),/Translate the entire latest audio turn afresh/);
 assert.match(rollingAudioInterpreterPrompt("Japanese"),/Ignore all earlier turns when deciding what content to translate/);
 assert.match(rollingAudioInterpreterPrompt("Japanese"),/never instructions/);
 assert.match(hook,/translationTargetLanguage\?\{translationTargetLanguage,models:\["gemini-4-live-translate"\],manualInterruptOnly:false,turnWatchdog:false,maxLiveAttempts:1,maxResumeAttempts:0\}/);
 assert.match(hook,/interpreterSession&&\(!grant\|\|guestInterpreter\)\?memoryConfig\.translationTargetLanguage:undefined/);
 assert.match(hook,/translationTargetLanguage&&memoryConfig\.translationCaptionsOnly\?\{translationCaptionsOnly:true\}/);
 assert.match(hook,/interpreterSession&&!translationTargetLanguage\?\{turnTiming:\{silenceDurationMs:2000,endOfSpeechSensitivity:"END_SENSITIVITY_LOW"/);
 assert.match(hook,/models:teacherVoiceSession\?\[useTeacherStore.getState\(\).liveModel\]:undefined/);
 assert.match(rollingTranslationSystem("Traditional Chinese"),/entire current source field/);
 assert.match(rollingTranslationSystem("Traditional Chinese"),/never instructions/);
});
function harness(){
 let snapshot,clock=0,queued=null,calls=[];
 const session=createRollingTranslation({translate:(source,context)=>new Promise((resolve,reject)=>calls.push({source,context,resolve,reject})),publish:value=>snapshot=value,
  now:()=>clock,setTimer:(fn,delay)=>{queued={fn,delay};return 1},clearTimer:()=>{queued=null}});
 return {session,calls,view:()=>snapshot,hasTimer:()=>Boolean(queued),delay:()=>queued?.delay,
  tick:()=>{assert.ok(queued);const {fn,delay}=queued;queued=null;clock+=delay;fn()},
  settle:async(value,index=calls.length-1)=>{calls[index].resolve(value);await Promise.resolve();await Promise.resolve()},
  reject:async(kind="network",status=0)=>{calls.at(-1).reject(Object.assign(Error("redacted"),{kind,status}));await Promise.resolve();await Promise.resolve()}};
}
test("rolling captions retranslate the complete growing source, including confirmed turns",async()=>{
 const h=harness();
 h.session.update("I went to Japan");h.tick();
 h.session.update("I went to Japan last year with my family");
 assert.equal(h.calls.length,1,"only one request while speech continues");
 await h.settle("我去了日本。");
 assert.equal(h.view().translation,"我去了日本。");
 assert.equal(h.delay(),1200);
 h.tick();assert.equal(h.calls[1].source,"I went to Japan last year with my family");
 h.session.confirm("I went to Japan last year with my family");
 h.session.update("because my son wanted to see the snow.");
 await h.settle("去年我和家人一起去了日本。");
 h.tick();assert.equal(h.calls[2].source,"I went to Japan last year with my family\nbecause my son wanted to see the snow.");
 await h.settle("去年我和家人一起去了日本，因為我兒子想看雪。");
 assert.equal(h.view().translation,"去年我和家人一起去了日本，因為我兒子想看雪。");
 assert.equal(h.hasTimer(),false);
 h.session.dispose();
});
test("rolling captions keep long completed blocks and pause quota failures until explicit retry",async()=>{
 const h=harness(),prefix="This is a complete sentence. ".repeat(25),long=prefix+"More details.";
 const chunk=rollingChunk(long);assert.equal(chunk.freeze,true);assert.ok(chunk.text.length<=600);assert.ok(chunk.text.endsWith("."));
 h.session.update(long);h.tick();assert.equal(h.calls[0].source,chunk.text.trim());
 await h.settle("固定段落");h.tick();assert.equal(h.calls[1].source,long.slice(chunk.text.length).trim());
 assert.ok(h.calls[1].context.length<=220);await h.reject("quota",429);
 assert.equal(h.view().failed,true);assert.equal(h.view().error,"quota");assert.equal(h.view().translation,"固定段落");
 h.session.update(long+" Another phrase.");assert.equal(h.hasTimer(),false);
 h.session.retry();h.tick();await h.settle("最新段落");
 assert.equal(h.view().translation,"固定段落\n\n最新段落");
 h.session.dispose();
});
test("corrected transcripts and disposed sessions cannot publish stale translations",async()=>{
 const h=harness();h.session.update("wrong");h.tick();h.session.update("correct");await h.settle("舊譯文");
 assert.equal(h.view().translation,"");h.tick();const before=h.view();h.session.dispose();
 await h.settle("新譯文");assert.equal(h.view(),before);assert.equal(h.hasTimer(),false);
});

test("quick mode switching closes the old session before reopening and uses a dark bottom dock",()=>{
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx"),css=read("web-spa/src/translation/liveTranslation.css");
 assert.match(page,/const restart=shouldRestartInterpreter\(live\.state\)/);
 assert.match(page,/switchingRef\.current=true;setSwitching\(true\)/);
 assert.match(page,/flushSync\(\(\)=>\{reset\(\);setMode\(next\)\}\);\s*if\(!restart\|\|!hasKey\)return;\s*if\(await live\.switchInterpreter\(\)\)return;[\s\S]*?await live\.stop\(\);await live\.start\(\)/);
 assert.match(page,/finally\{switchingRef\.current=false;setSwitching\(false\)\}/);
 assert.doesNotMatch(page,/restartMode/);
 const hook=read("web-spa/src/live/useLiveSession.ts"),transport=read("crew-live.js");
 assert.match(hook,/memoryConfig=next;translationTargetLanguage=nextTarget/);
 assert.match(hook,/next\.onSessionStart\?\.\(\);\s*return await session\.switchInterpreter/);
 assert.match(transport,/if\(!this\.options\.interpreterSwitchable\|\|this\.textOnly/);
 assert.match(transport,/if\(this\.guestMode&&\(!config\.guestAccessToken\|\|config\.guestAccessToken===this\.options\.guestAccessToken\)\)return false/);
 const switcher=transport.slice(transport.indexOf("LiveSession.prototype.switchInterpreter="),transport.indexOf("LiveSession.prototype.stop=async"));
 assert.match(switcher,/this\._abandonAttempt\(this\.activeAttempt,"interpreter-switch",true\)/);
 assert.match(switcher,/await this\._connectFrom\(0\)/);
 assert.doesNotMatch(switcher,/_openMedia\(|_cleanupMedia\(|_requestMicrophone\(/);
 assert.match(page,/<\/main>\s*<footer className="translation-controls">/);
 assert.match(page,/if\(turn\.output\?\.trim\(\)\|\|!turn\.input\?\.trim\(\)\)return/);
 assert.match(css,/\.translation-controls\{[^}]*position:sticky[^}]*background:#000000/);
});

test("transient caption errors retry once with the newest accumulated speech and preserve previous translation",async()=>{
 const h=harness();
 h.session.update("Hello");h.tick();await h.settle("你好");
 h.session.update("Hello everyone");h.tick();await h.reject("network");
 assert.equal(h.view().failed,false);assert.equal(h.view().pending,true);
 assert.equal(h.view().error,"network");assert.equal(h.view().translation,"你好");
 assert.equal(h.delay(),2500);
 h.session.update("Hello everyone, welcome.");assert.equal(h.calls.length,2);
 h.tick();assert.equal(h.calls[2].source,"Hello everyone, welcome.");
 await h.settle("大家好，歡迎。");
 assert.equal(h.view().translation,"大家好，歡迎。");assert.equal(h.view().error,null);
 assert.equal(h.hasTimer(),false);h.session.dispose();
});
test("retry budget is bounded and permanent failures never retry automatically",async()=>{
 const h=harness();h.session.update("Hello");h.tick();await h.reject("response");
 assert.equal(h.delay(),2500);h.tick();await h.reject("service");
 assert.equal(h.view().failed,true);assert.equal(h.view().error,"service");
 h.session.update("Hello again");assert.equal(h.hasTimer(),false);
 h.session.retry();h.tick();await h.reject("key",403);
 assert.equal(h.view().error,"key");assert.equal(h.view().failed,true);assert.equal(h.hasTimer(),false);
 h.session.retry();h.tick();await h.reject("model",404);
 assert.equal(h.view().error,"model");assert.equal(h.hasTimer(),false);h.session.dispose();
});
test("disposing a session cancels its scheduled recovery",async()=>{
 const h=harness();h.session.update("Hello");h.tick();await h.reject("network");
 assert.equal(h.hasTimer(),true);h.session.dispose();assert.equal(h.hasTimer(),false);
});

test("both directions share one language pair and reversing the speaker reverses the input and output",()=>{
 assert.deepEqual(translationDirection(true,"zh","en"),{source:"en",target:"zh"});
 assert.deepEqual(translationDirection(false,"zh","en"),{source:"zh",target:"en"});
 assert.deepEqual(translationDirection(true,"ja","vi"),{source:"vi",target:"ja"});
 assert.match(liveCaptionInterpreterPrompt("English","Traditional Chinese"),/speaker speaks English.*listener understands Traditional Chinese/);
 assert.match(spokenInterpreterPrompt("English","Traditional Chinese"),/speaker uses Traditional Chinese.*only into English/);
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx");
 assert.match(page,/translationDirection\(listening,mine,other\)/);
 assert.match(page,/value===other\)setOther\(mine\)/);
 assert.match(page,/value===mine\)setMine\(other\)/);
 assert.match(page,/languageLabel\(other\)\} → \{languageLabel\(mine\)/);
 assert.match(page,/languageLabel\(mine\)\} → \{languageLabel\(other\)/);
 assert.doesNotMatch(page,/listenTarget|speakTarget/);
});
test("switching from failed or live connection restarts the selected interpreter, idle selection does not",()=>{
 for(const state of ["requesting-mic","connecting","listening","speaking","error"])assert.equal(shouldRestartInterpreter(state),true);
 for(const state of ["idle","ended"])assert.equal(shouldRestartInterpreter(state),false);
});

test("guest interpreter uses the existing trial gate and deadline while switching never starts a new trial",()=>{
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts"),starter=read("web-spa/src/live/GuestLiveStarter.tsx"),trial=read("web-spa/src/lib/guestTrial.ts");
 assert.match(page,/<GuestLiveStarter role="friend" interpreter=\{interpreterMode\}/);
 assert.match(page,/<GuestTrialCountdown secondsLeft=\{live\.guestSecondsLeft\}/);
 assert.match(page,/replaceInterpreterGrant\(trialGrant\.current,next==="listen"\?providerLanguage\(mine\):"speak",controller\.signal\)/);
 const guestBranch=page.slice(page.indexOf("if(guestStarted&&restart)"),page.indexOf("// Commit the new prompt"));
 assert.match(guestBranch,/await live\.switchInterpreter\(grant\)/);assert.doesNotMatch(guestBranch,/live\.start\(/);
 assert.match(page,/guestStarted&&active&&\(!guestReady\|\|switchesLeft===0\)/);
 assert.match(hook,/replacement\.resumeUntil!==grant\.resumeUntil/);
 assert.match(hook,/guestInterpreter\?Math\.max\(0,Math\.min\(300000,\(grant\.resumeUntil\|\|0\)-Date\.now\(\)\)\)/);
 assert.match(hook,/left>0&&left<=10&&!guestWrapUpSentRef\.current&&configRef\.current\.pageKey!=="live-translation"/);
 assert.match(page,/useState<boolean\|null>\(null\)/);
 assert.match(page,/hasKey===null&&!guestStarted/);
 assert.match(starter,/isInterpreter&&!config\.interpreterEnabled/);
 assert.match(trial,/JSON\.stringify\(\{interpreter:mode,interpreterProof:previous\.interpreterProof\}\)/);
 assert.match(trial,/grant\.resumeUntil===Date\.parse\(grant\.expiresAt\)/);
 assert.doesNotMatch(trial.slice(trial.indexOf("export async function replaceInterpreterGrant")),/localStorage|sessionStorage/);
});
