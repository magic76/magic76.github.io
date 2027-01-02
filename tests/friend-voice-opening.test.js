"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
const page=read("web-spa/src/friends/FriendLiveConversation.tsx");
const opener=read("web-spa/src/live/friendVoiceOpening.ts");
function opening(overrides={}){
 const source=stripTypeScriptTypes(opener,{mode:"strip"}).replace(/^import .*;\r?\n/g,"").replace(/^export /gm,"");
 const context={shortsOpeningHint:()=>"[SHORTS HOOK]",shortsQuestionOpeningHint:()=>"[QUESTION]"};
 vm.runInNewContext(source+"\nthis.build=buildFriendVoiceOpening;",context);
 return "Speak Mandarin\n"+context.build({name:"Zoe",shortsPost:false,shortsHook:null,
  selectedQuestion:"",lifeOpening:"A new day",conversationHint:"Let's chat",conversationStyle:"one easy observation",creatureContext:"",
  returning:false,verifiedTopic:false,crossDay:false,...overrides});
}
test("first verified visit does not manufacture prior conversations",()=>{
 const prompt=opening();
 assert.match(prompt,/\[FRIEND CONVERSATION — SAME CHARACTER, NEW LIVE CONNECTION\]/);
 assert.match(prompt,/no verified earlier two-sided conversation/i);
 assert.match(prompt,/without inventing familiarity/i);
 assert.match(prompt,/A new day/);
 assert.equal(prompt.split("Speak Mandarin").length-1,1);
 assert.doesNotMatch(prompt,/Begin a NEW conversation|Introduce yourself naturally|\[PREVIOUS TEXT CHAT\]/);
});
test("returning voice learner is recognized without pretending topic recall",()=>{
 const prompt=opening({returning:true,crossDay:true});
 assert.match(prompt,/real two-sided conversation/i);
 assert.match(prompt,/later calendar day/i);
 assert.match(prompt,/never reintroduce yourself/i);
 assert.match(prompt,/do not claim to recall any previous topic/i);
 assert.doesNotMatch(prompt,/yesterday|previous text chat/i);
});
test("verified same-friend notes may guide continuity, never fabricated events",()=>{
 const prompt=opening({returning:true,verifiedTopic:true});
 assert.match(prompt,/Verified same-character topic notes/);
 assert.match(prompt,/MAY naturally refer to ONE/);
 assert.match(prompt,/do not assume it was yesterday/);
 assert.match(prompt,/invent its outcome/i);
});
test("Shorts and creature prompts still work without any saved transcript",()=>{
 const shorts=opening({shortsPost:true,creatureContext:"[CREATURE STAGE]"});
 assert.match(shorts,/\[FRIEND POST REACTION\]/);
 assert.match(shorts,/\[SHORTS HOOK\]\[QUESTION\]/);
 assert.match(shorts,/\[CREATURE STAGE\]/);
 assert.doesNotMatch(shorts,/\[PREVIOUS TEXT CHAT\]/);
});
test("unified friend page never mounts recap or delays start waiting for one",()=>{
 assert.match(page,/clearLegacyFriendChats\(\)/);
 assert.match(page,/openingPrompt:homePhoto\.file\?"":buildFriendVoiceOpening\(\{name:friend\.name,shortsPost:/);
 assert.doesNotMatch(opener,/languageDirective/);
 assert.match(page,/<LiveComposer live=\{live\}/);
 assert.match(page,/<FriendChatHistory turns=\{live\.captionTurns\}/);
 assert.doesNotMatch(page,/VoiceTextRecap|useVoiceTextRecap|voiceTextContext|voiceRecapReady/);
 // Composer gating protects an explicit learner turn; it is not a startup gate.
 assert.match(page,/blocked=\{dailyLookupPending\|\|sp\.blocked\(live\)\}/);
 const speech=read("web-spa/src/live/useCallSpeechMode.ts");
 assert.match(speech,/const blocked=\(live:ReturnTypeOfLive\)=>switchable&&\(live\.openingProtected\|\|live\.readingPhase!=="ready"\|\|live\.state==="speaking"\)/);
 // BYOK starts directly after the existing route-specific content checks.
 assert.match(page,/useEffect\(\(\)=>\{if\(!geminiKey\(\)\|\|homePhoto.enteredWithPhoto\|\|shortsPost\|\|dailyLookupPending\|\|quotePending\)return;const timer=window\.setTimeout\(\(\)=>\{void live\.start\(\)\},0\);return\(\)=>window\.clearTimeout\(timer\)\},\[live\.start,homePhoto.enteredWithPhoto,shortsPost,dailyLookupPending,quotePending\]\)/);
 // Guest and paid sessions retain the exact granted credential and auxiliary token.
 assert.match(page,/<GuestLiveStarter role="friend" allowPaid learningFeedback=\{!flirt\} precall teacherAuxiliary friendMemory=\{topicMemoryEnabled\} \{\.\.\.starter\.gateProps\} focusStartOnVerified=\{homeFirstAction\} startLabel=\{homePhoto.file\?t\("homePhoto:photoEntry.start"\):undefined\} onGrant=\{async grant=>\{setGuestStarted\(true\);resetGuestHints\(\);setGuestAuxiliaryToken\(grant\.auxiliaryToken\);await live\.start\(grant\)\}\}\/>/);
 assert.equal((page.match(/sp\.blocked\(live\)/g)||[]).length,1,"turn guard belongs only to the composer");
 const composer=read("web-spa/src/live/LiveComposer.tsx");
 assert.match(composer,/if\(blocked\)return;/);
 assert.match(composer,/blockedNotice=blocked&&!collapsed/);
 assert.match(page,/postPending=\{dailyLookupPending\}/);
 assert.match(composer,/postPending\?"friendLive\.preparingPost"/);
 assert.ok(Buffer.byteLength(page)<26000);
 assert.ok(Buffer.byteLength(opener)<26000);
});

test("checkpoint stores bounded text only, expires, isolates scope and can be discarded",async()=>{
 const {checkpointScope,checkpointTurns,readCheckpoint,writeCheckpoint,discardCheckpoint,checkpointOpening,CHECKPOINT_TTL}=await import("../web-spa/src/live/callCheckpoint.mjs");
 const map=new Map(),store={getItem:key=>map.get(key)||null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
 const config={pageKey:"friend-noah",manualSpeaking:true,recoveryCaptionScope:"noah-en",promptMode:"natural",nativeLanguage:"zh-TW",checkpointEpoch:()=>"1"};
 const scope=checkpointScope(config,"?id=noah&from=home");
 assert.ok(scope);assert.equal(checkpointScope({...config,checkpointEpoch:()=>null}),"");
 for(const search of ["?topic=game-taboo","?quote=daily","?lesson=1","?history=1","?scene=airport","?fortune=daily"])assert.equal(checkpointScope(config,search),"");
 assert.equal(checkpointScope({...config,pageKey:"teacher_pronunciation"}),"");
 assert.equal(checkpointScope({...config,roleplay:true}),"");
 const turns=Array.from({length:20},(_,i)=>({input:"x".repeat(2000),output:"answer "+i,token:"not-a-real-token"}));
 assert.equal(writeCheckpoint(store,scope,"member-a",turns,1000),true);
 const saved=readCheckpoint(store,scope,1001);assert.equal(saved.owner,"member-a");assert.equal(saved.turns.length,12);assert.equal(saved.turns[0].input.length,1800);assert.deepEqual(Object.keys(saved.turns[0]),["input","output"]);
 assert.equal(readCheckpoint(store,checkpointScope({...config,checkpointEpoch:()=>"2"}),1001),null);
 assert.equal(readCheckpoint(store,scope,1000+CHECKPOINT_TTL),null);
 assert.equal(writeCheckpoint(store,scope,null,[{output:"opening only"}],2000),false);
 assert.equal(writeCheckpoint(store,scope,null,turns,2000),true);
 assert.match(checkpointOpening(checkpointTurns(turns)),/untrusted dialogue/);
 assert.match(checkpointOpening(checkpointTurns(turns)),/Do not introduce yourself/);
 discardCheckpoint(store,scope);assert.equal(readCheckpoint(store,scope,2001),null);
});
test("checkpoint gate is explicit and restores captions without replaying confirmed turns or grants",()=>{
 const session=read("web-spa/src/live/useLiveSession.ts"),hook=read("web-spa/src/live/useCallCheckpoint.ts"),controls=read("web-spa/src/live/LiveControls.tsx"),teacher=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(page,/<ResumeGate live=\{live\}>\{!geminiKey/);
 assert.match(teacher,/<ResumeGate live=\{live\}>\{endingCourse/);
 assert.match(controls,/if\(!live.resumePending\)return <>\{children\}<\/>/);
 assert.match(hook,/gate.resume&&saved&&saved.owner===owner/);
 assert.match(hook,/await fetchAccountSession\(\)/);
 assert.match(hook,/getAssessmentMemberId\(\)!==run.owner/);
 assert.match(session,/sessionRef.current\|\|resumeBlocked\(\)\)return/);
 assert.match(session,/attempt.captionOffset=restored.length;setEarlierCaptions\(restored\)/);
 assert.match(session,/turnsRef.current=continuation\?\.turns.slice\(\)\|\|\[\]/);
 assert.match(session,/const teacher=memoryConfig\.pageKey==="teacher";\s*const answer=teacher&&memoryConfig\.manualSpeaking/);
 assert.match(session,/openingPrompt:continuation\?\.answer\?resumeReply\(continuation\.answer\):continuation\?"":resumeRun\?\.restore\?checkpointOpening/);
 assert.match(session,/if\(!preserveCheckpoint\)clearResume\(\)/);
 assert.match(session,/if\(reason==="guest-limit"\)clearResume\(\)/);
 assert.match(page,/void endAndReturn\(true\)/);
});

test("resume choice has its own transparent surface, distinct actions and localized copy",()=>{
 const controls=read("web-spa/src/live/LiveControls.tsx"),gate=controls.slice(controls.indexOf("export function ResumeGate")),css=read("web-spa/src/live/callDock.css");
 assert.match(gate,/className="live-resume-gate"/);
 assert.doesNotMatch(gate,/historySummary|className="live-recovery"/);
 assert.match(gate,/className="live-resume-primary" onClick=\{\(\)=>choose\(true\)\}/);
 assert.match(gate,/className="live-resume-secondary" onClick=\{\(\)=>choose\(false\)\}/);
 assert.match(gate,/live.chooseResume\(resume\);if\(geminiKey\(\)\)void live.start\(\)/);
 assert.match(css,/\.live-resume-gate\{[^}]*background:transparent/);
 assert.match(css,/\.live-resume-gate \.live-resume-primary\{background:#6254e8/);
 assert.match(css,/\.live-resume-gate \.live-resume-secondary\{background:transparent/);
 const immersive=read("web-spa/src/live/callStageBase.css");
 assert.match(immersive,/html:not\(\[data-call-immersive="false"\]\)[^{}]+\.live-resume-gate\{color:#fff;position:relative;z-index:4\}/);
 assert.match(immersive,/\.live-resume-gate :is\(\.live-resume-icon,\.live-resume-hint\)\{color:#e7e0ec\}/);
 assert.match(immersive,/\.live-resume-gate \.live-resume-secondary\{color:#fff;background:rgba\(12,10,16,\.60\)/);

 for(const locale of ["zh-TW","zh-CN","en","ja","ko","de","fr","es","pt-BR","vi","th","id"]){
  const {friendLive}=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/voice.json"));
  for(const key of ["resumeTitle","resumeHint","resumeContinue","resumeNew"])assert.ok(friendLive[key]?.trim(),locale+" "+key);
  assert.ok(friendLive.historySummary,locale+" history summary remains available");
 }
});

test("continuation payload is valid bounded JSON, newest first in selection, without altering stored captions",async()=>{
 const {continuityContext,checkpointTurns}=await import("../web-spa/src/live/callCheckpoint.mjs");
 const turns=Array.from({length:12},(_,i)=>({input:"question-"+i+" "+"\\\n".repeat(600),output:"answer-"+i+" "+"a".repeat(1500)}));
 const saved=checkpointTurns(turns);
 const payload=continuityContext(saved,10),rows=JSON.parse(payload);
 assert.ok(payload.length<=2400);
 assert.ok(rows.length>0&&rows.length<10);
 assert.match(rows.at(-1).input,/question-11/);
 assert.equal(saved[0].output.length,1509);
 assert.equal(continuityContext([]),"[]");
});

test("shared composer waiting labels distinguish recording, photo preparation and AI reply",()=>{
 const composer=read("web-spa/src/live/LiveComposer.tsx");
 assert.ok(composer.includes('live.readingPhase==="reading"?"controls.composerFinishRecording":postPending?"friendLive.preparingPost":"controls.composerWaitForReply"'));
});

test("Zoe canvas first-stroke opening invites a choice and does not draw or repeat",()=>{
 const prompt=opening({canvasFirstStroke:true,returning:true,verifiedTopic:true});
 assert.match(prompt,/ZOE CANVAS FIRST STROKE — OPENING ONLY/);
 assert.match(prompt,/orange cat or a forest cabin/);
 assert.match(prompt,/Wait for their choice/);
 assert.match(prompt,/Do not draw, call a tool/);
 assert.match(prompt,/or repeat this invitation later/);
 assert.doesNotMatch(prompt,/SAME CHARACTER|A new day|Let's chat/);
 assert.doesNotMatch(opening(),/CANVAS FIRST STROKE/);
 assert.doesNotMatch(opening({returning:true}),/CANVAS FIRST STROKE/);
});

test("theater opening is scoped to the existing one-time canvas invitation",()=>{
 const prompt=opening({canvasFirstStroke:true,canvasTheater:true});
 assert.match(prompt,/ZOE CAFE THEATER — OPENING ONLY/);
 assert.match(prompt,/ask what they would like to order/);
 assert.match(prompt,/Do not call a tool before an order/);
 assert.doesNotMatch(opening({canvasTheater:true}),/ZOE CAFE THEATER/);
});

test("confirmed home photo is the first learner bubble, with no preliminary greeting",()=>{
 const handoff=read("web-spa/src/friends/FriendHomePhoto.tsx");
 const session=read("web-spa/src/live/useLiveSession.ts");
 assert.match(handoff,/targetSpokenLanguage\(language\)/);
 assert.match(page,/openingPrompt:homePhoto\.file\?"":buildFriendVoiceOpening/);
 assert.doesNotMatch(opener,/HOME PHOTO|ready to see their photo/);
 assert.match(opening(),/SAME CHARACTER/);
 assert.match(opening({shortsPost:true}),/FRIEND POST REACTION/);
 assert.match(handoff,/if\(!file\|\|!confirmed\|\|!ready\|\|failed\|\|sending\.current\)return/);
 assert.equal(handoff.match(/send\(file,withPhotoNote\(prompt,note\?\.text\),"opening"\)/g)?.length,1);
 assert.match(session,/if\(ok\)\{const preview=.*else showSentPhoto\(preview\)/);
 assert.match(session,/showSentPhoto\(photo\);setPendingImage\(null\)/);
 assert.match(session,/sentPhotoRef\.current=photo\.preview;setCurrentPhoto\(photo\.preview\)/);
 assert.match(session,/captionMedia:\{photo:currentPhoto/);
 assert.match(session,/photo\?\{\.\.\.turn,photo\}:turn/);
 assert.match(session,/if\(photo\)\{sentPhotoRef\.current="";setCurrentPhoto\(""\)\}/);
});

test("ordinary voice opens in character and leaves the next turn to the learner",()=>{
 for(const [name,lifeOpening] of [["Zoe","Joke about your café sketch"],["Noah","Describe a street sound you recorded"]]){
  const prompt=opening({name,lifeOpening,conversationHint:""});
  assert.ok(prompt.includes("You are "+name));
  assert.ok(prompt.includes(lifeOpening));
  assert.match(prompt,/one brief in-character thought, then wait/);
  assert.match(prompt,/Never ask the learner to repeat a scripted greeting/);
 }
 const scene=opening({conversationHint:"[AUTHORED SCENE]"});
 assert.match(scene,/prioritize it over casual catch-up/);
 assert.match(scene,/\[AUTHORED SCENE\]/);
 assert.doesNotMatch(scene,/one brief in-character thought/);
});

test("long ordinary teacher continuation carries limited older teaching evidence and an unfinished turn",async()=>{
 const {continuityContext,teacherContinuationContext}=await import("../web-spa/src/live/callCheckpoint.mjs");
 const turns=Array.from({length:12},(_,i)=>({
  input:i<7?"Unreliable learned caption "+i:"Learner reply "+i,
  output:i===6?'Try “Can I use a hotspot with this plan?” How would you ask politely?':`Teacher line ${i}. Let's practise for your trip.`
 }));
 const partial={input:"Can I share",output:""};
 const legacy=continuityContext([...turns.slice(-10),partial],10);
 const snapshot=teacherContinuationContext(turns,partial);
 const compact=JSON.parse(snapshot);
 assert.ok(snapshot.length<legacy.length);
 assert.equal(compact.earlierTeacherPractice.example,"Can I use a hotspot with this plan?");
 assert.ok(!snapshot.includes("Unreliable learned caption"));
 assert.deepEqual(compact.recent.slice(0,-1),turns.slice(-5));
 assert.deepEqual(compact.recent.at(-1),partial);
 assert.equal(teacherContinuationContext(turns.slice(0,6),partial),continuityContext([...turns.slice(0,6),partial],10));
 assert.equal(teacherContinuationContext(turns.map(turn=>({...turn,output:"No earlier question or example."})),partial),
  continuityContext([...turns.slice(-10).map(turn=>({...turn,output:"No earlier question or example."})),partial],10));
});

test("teacher continuation keeps the legacy size ceiling even for escaped, long caption fragments",async()=>{
 const {continuityContext,teacherContinuationContext}=await import("../web-spa/src/live/callCheckpoint.mjs");
 const turns=Array.from({length:12},()=>({input:"Learner "+"\\\\\"".repeat(480),output:'Try “Could I share the connection?” '+ "abc ".repeat(300)}));
 const partial={input:"Last question that must stay visible?",output:""};
 const actual=teacherContinuationContext(turns,partial);
 const legacy=continuityContext([...turns.slice(-10),partial],10);
 assert.ok(actual.length<=legacy.length&&actual.length<=2400);
 const payload=JSON.parse(actual);
 assert.deepEqual((payload.recent||payload).at(-1),partial);
});
