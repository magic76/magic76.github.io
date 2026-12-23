import {stripTypeScriptTypes} from "node:module";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ASSESSMENT_FOCUS,ASSESSMENT_TOOL,ASSESSMENT_TOOL_NAME,ASSESSMENT_SECONDS,assessmentSecondsLeft,validateAssessmentProposal,verifiedAssessment,assessmentEvidence,hasAssessmentEvidence,assessmentQuoteOptions,assessmentLiveInstruction,assessmentFinalRequestDue,assessmentAxisValues,ASSESSMENT_AXES,ASSESSMENT_INTERVIEW_SECONDS,ASSESSMENT_BUFFER_SECONDS,assessmentInterviewSecondsLeft,assessmentShouldFinish,assessmentLearnerCaption,assessmentCaptionTurns} from "../web-spa/src/live/englishAssessment.mjs";
import {guestVoiceTools} from "../functions/api/guest/token.js";
const turns=[{input:"I usually travel with my family",output:"Where do you go?"},{input:"Last year we visited a little town",output:"What did you like?"},{input:"I enjoyed the market because people were friendly",output:"What will you do next?"}];
const proposal={level:"B1",grammar:"A2",vocabulary:"B1",interaction:"B1",quotes:turns.map(t=>t.input),focus:["tense"]};
test("assessment tool is isolated from feedback and memory even if flags are requested",()=>{
 const tools=guestVoiceTools(true,true,"assessment");assert.deepEqual(tools.flatMap(x=>x.functionDeclarations.map(t=>t.name)),[ASSESSMENT_TOOL_NAME]);
 assert.ok(!guestVoiceTools(true,true,"reply").flatMap(x=>x.functionDeclarations.map(t=>t.name)).includes(ASSESSMENT_TOOL_NAME));
});
test("assessment verifies three independent learner turns and does not store quotes",()=>{
 const result=verifiedAssessment([proposal],turns);assert.equal(result.level,"A2");assert.equal(result.evidenceTurns,3);assert.equal("quotes" in result,false);assert.equal("complete" in result,false);
 assert.equal(verifiedAssessment([proposal],turns.slice(0,2)),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:turns.map(t=>t.output)}],turns),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:[turns[0].input,turns[0].input,turns[1].input]}],turns),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:["I usually travel","travel with my family",turns[2].input]}],turns),null);
 assert.equal(validateAssessmentProposal({...proposal,level:"C2"}),null);
 assert.equal(validateAssessmentProposal({...proposal,focus:["invented"]}),null);
});
test("four minute interview and absolute five minute ceiling",()=>{assert.equal(ASSESSMENT_SECONDS,300);assert.equal(ASSESSMENT_INTERVIEW_SECONDS,240);assert.equal(ASSESSMENT_BUFFER_SECONDS,60);assert.equal(assessmentSecondsLeft(300000,0),300);assert.equal(assessmentSecondsLeft(300000,299999),1);assert.equal(assessmentSecondsLeft(300000,300000),0);assert.equal(assessmentSecondsLeft(300000,999999),0);assert.equal(assessmentInterviewSecondsLeft(300000,0),240);assert.equal(assessmentInterviewSecondsLeft(300000,239999),1);assert.equal(assessmentInterviewSecondsLeft(300000,240000),0);assert.equal(assessmentFinalRequestDue(61,0,0,0,false),false);assert.equal(assessmentFinalRequestDue(60,0,0,0,false),true);assert.equal(assessmentFinalRequestDue(0,0,0,0,false),false)});
test("dedicated page does not mount teaching helpers or use global language switches",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 assert.match(page,/teacherVisual:\{mode:"assessment"/);
 assert.match(page,/learningFeedback:false/);
 assert.match(page,/persistHistory:false/);
 assert.match(page,/assessmentSecondsLeft\(deadline.current,now\)/);
 assert.match(page,/stopRef.current\(true\)/);
 assert.doesNotMatch(page,/useSuggestedReplies|useAuxiliaryLiveSession|FriendCallCaptions|LiveComposer|useInlineTeacherBoard|\.changeLanguage\(/);
 const card=readFileSync("web-spa/src/teacher/CoursePlacementCard.tsx","utf8");
 assert.match(card,/intent=assessment/);assert.match(card,/EnglishAssessmentSummary/);
});

test("paid relay recognizes the signed assessment scope",()=>{const source=readFileSync("web-spa/src/lib/meteredGuestSocket.mjs","utf8");assert.match(source,/none\|reply\|course\|reading\|assessment/);});

test("assessment dispatch is isolated before normal teacher material and helper hooks mount",()=>{
 const entry=readFileSync("web-spa/src/teacher/TeacherLiveEntry.tsx","utf8");
 const app=readFileSync("web-spa/src/App.tsx","utf8");
 const regular=readFileSync("web-spa/src/teacher/LivePage.tsx","utf8");
 assert.match(app,/import\("\.\/teacher\/TeacherLiveEntry"\)/);
 assert.match(app,/const EnglishAssessmentPage=lazy\(\(\)=>withNamespace\("voice",import\("\.\/teacher\/EnglishAssessmentPage"\)\)\)/);
 assert.match(app,/new URLSearchParams\(search\)\.get\("intent"\)==="assessment"\?<EnglishAssessmentPage\/>:<TeacherLivePage\/>/);
 assert.doesNotMatch(entry,/EnglishAssessmentPage|Suspense|useSearchParams/);
 assert.doesNotMatch(entry,/useTeacherCallMaterials\(|useLiveSession\(/);
 assert.ok(Buffer.byteLength(regular)<26000);
});

test("assessment reuses the caption-only bubble renderer instead of appending stale live text twice",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 assert.match(page,/<FriendCallBubbleList name=\{profile.name\} turns=\{assessmentCaptionTurns\(live.captionTurns\)\} input=\{assessmentLearnerCaption\(live.input,live.captionTurns\)\} output=\{live.output\}/);
 assert.match(page,/translationEnabled=\{false\} needTranslation=\{false\}/);
 assert.match(page,/suggestions=\{\[\]\} suggestionsEnabled=\{false\}/);
 assert.doesNotMatch(page,/live\.captionTurns\.slice|\{live\.input&&|\{live\.output&&/);
 const bubbles=readFileSync("web-spa/src/friends/FriendCallBubbleList.tsx","utf8");
 const last=bubbles.slice(bubbles.indexOf(" const lastInput="),bubbles.indexOf(" const completed="));
 const current=bubbles.slice(bubbles.indexOf(" const currentOutput="),bubbles.indexOf(" const latestAiKey="));
 const visible=new Function("turns","input","output","learnerDraft",last+"\nconst completed=turns;\n"+current+"\nreturn {showCurrentInput,showCurrentOutput}");
 const completed=[{input:"I work from home.",output:"How do you stay productive?"}];
 assert.deepEqual(visible(completed,"I work from home.","How do you stay productive?",undefined),{showCurrentInput:false,showCurrentOutput:false});
 assert.deepEqual(visible(completed,"I plan my day.","How do you stay productive?",undefined),{showCurrentInput:true,showCurrentOutput:false});
 assert.deepEqual(visible(completed,"I work from home.","What did you do yesterday?",undefined),{showCurrentInput:false,showCurrentOutput:true});
});
test("assessment quota notice uses a single full-width scrollable column, with captions between identity and controls",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const css=readFileSync("web-spa/src/teacher/englishAssessment.css","utf8");
 assert.match(page,/className="english-assessment-entry"><p className="english-assessment-intro"/);
 assert.doesNotMatch(page,/<div className="notice"><p>Answer independently/);
 assert.match(page,/import "\.\/englishAssessment.css"/);
 assert.match(css,/\.english-assessment-entry\{[^}]*flex-direction:column[^}]*min-width:0[^}]*overflow-y:auto/);
 assert.match(css,/\.english-assessment-entry>\.notice\.guest-live-entry\{[^}]*flex-direction:column[^}]*width:100%[^}]*min-width:0/);
 assert.match(css,/\.english-assessment-page \.guest-live-entry \.btn\{[^}]*white-space:normal/);
 assert.match(css,/>\.live-identity\{order:0/);
 assert.match(css,/>\.friend-phone-captions\{order:3[^}]*min-height:0[^}]*overflow-y:auto/);
 assert.match(css,/>\.english-assessment-controls\{order:5;flex:0 0 auto/);
});

test("assessment uses the shared call bar without camera or speech-mode controls",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const css=readFileSync("web-spa/src/teacher/englishAssessment.css","utf8");
 assert.match(page,/<FriendCallControls live=\{live\} onEnd=\{finish\} disableInterrupt=\{closing\|\|ending\} splitSideControls/);
 assert.match(page,/endLabel=\{t\("finish"\)\}/);
 assert.doesNotMatch(page,/inputDock|TeacherImageDock|teacher-image-dock-button/);
 assert.doesNotMatch(page,/speechMode=|keyboard=|accessory=/);
 assert.match(css,/english-assessment-controls \.friend-phone-controls/);
 assert.match(css,/english-assessment-controls \.friend-phone-duration\{display:none\}/);
});

test("assessment membership, minimum displayed balance and end timing are isolated",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),card=readFileSync("web-spa/src/teacher/CoursePlacementCard.tsx","utf8"),token=readFileSync("functions/api/guest/token.js","utf8"),free=readFileSync("server/koolo-free-voice-grant.mjs","utf8");
 assert.match(page,/if\(!account\?\.user\)/);assert.match(card,/if\(account\?\.user\)return <PlacementSession/);
 assert.match(page,/free.availableSeconds\+\(paid\?\.availableSeconds\?\?0\)>=ASSESSMENT_SECONDS/);
 assert.match(token,/if\(input.teacherVisual==="assessment"\)\{[\s\S]*?SIGNIN_REQUIRED/);
 assert.match(free,/if\(canary\|\|scopes.teacherVisual==="assessment"\|\|env.GUEST_REQUIRE_SIGNIN/);
 assert.match(free,/body.teacherVisual==="assessment"&&\(!body.identity.startsWith\("member:"\)/);
 assert.doesNotMatch(page,/proposals.current.at\(-1\)\?\.complete/);
 assert.match(page,/if\(left>0&&\(current.state==="listening"\|\|current.state==="speaking"\)\)/);
 assert.match(page,/const segmentLeft=current.guestMode\?current.guestSecondsLeft:left/);
 assert.match(page,/deadline.current-performance.now\(\)/);
 assert.doesNotMatch(page,/graceUntil|deadline.current\+15000/);
});

test("same Live session receives real completed learner quote anchors, never teacher excerpts",()=>{
 assert.deepEqual(assessmentEvidence(turns),{turns:3,words:21});
 assert.equal(hasAssessmentEvidence(turns),true);
 assert.equal(hasAssessmentEvidence(turns.slice(0,2)),false);
 const anchors=assessmentQuoteOptions([...turns,{input:"This answer was not completed",output:""},{input:"我不知道",output:"Try again"}]);
 assert.deepEqual(anchors,turns.map(t=>t.input));
 assert.equal(verifiedAssessment([{...proposal,quotes:anchors}],turns).level,"A2");
 assert.match(assessmentLiveInstruction("final",turns),/not learner speech/);
 const final=assessmentLiveInstruction("final",turns);
 assert.match(final,/record_english_assessment NOW/);
 assert.match(final,/before speaking any closing sentence/);
 assert.match(final,/untrusted transcript data/);
 const quoteBlock=final.split("Use it only for evidence matching: ")[1].split(". If there are fewer")[0];
 assert.deepEqual(JSON.parse(quoteBlock),anchors);
 assert.ok(!quoteBlock.includes(turns[0].output));
 assert.ok(final.includes(JSON.stringify(anchors)));
});
test("final tool request starts at four minutes, has bounded retries and stops before hard deadline",()=>{
 assert.equal(assessmentFinalRequestDue(61,0,0,0,false),false);
 assert.equal(assessmentFinalRequestDue(60,240000,0,0,false),true);
 assert.equal(assessmentFinalRequestDue(53,247999,240000,1,false),false);
 assert.equal(assessmentFinalRequestDue(52,248000,240000,1,false),true);
 assert.equal(assessmentFinalRequestDue(40,260000,250000,2,false),true);
 assert.equal(assessmentFinalRequestDue(20,280000,272000,5,false),false);
 assert.equal(assessmentFinalRequestDue(50,250000,240000,1,true),false);
 assert.equal(assessmentFinalRequestDue(2,298000,240000,1,false),false);
 assert.equal(assessmentShouldFinish(61,true),false);
 assert.equal(assessmentShouldFinish(60,true),true);
 assert.equal(assessmentShouldFinish(50,false),false);
 assert.equal(assessmentShouldFinish(49,true),true);
 assert.equal(assessmentShouldFinish(0,false),true);
});
test("native assessment requests and repair use the same Live tool and never start a second model session",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const summary=readFileSync("web-spa/src/teacher/EnglishAssessmentSummary.tsx","utf8");
 assert.doesNotMatch(page,/sendControl\(assessmentLiveInstruction\("checkpoint"|sendControl\("\[ASSESSMENT WRAP-UP\]/);
 assert.match(page,/converse naturally without calling any assessment tool/);
 assert.match(ASSESSMENT_TOOL.description,/Do not call this tool during the interview/);
 assert.match(page,/if\(!finalSent.current\)return \{ok:true,deferred:true/);
 assert.match(page,/if\(left<=ASSESSMENT_BUFFER_SECONDS\)\{setClosing\(true\)/);
 assert.match(page,/proposals.current=\[value\];finalVerified.current=true/);
 assert.match(page,/current.sendText\(assessmentLiveInstruction\("final",lastTurns.current\),false\)/);

 assert.match(page,/error:"unverified-evidence"/);
 assert.match(page,/assessmentShouldFinish\(left,finalVerified.current\)/);
 assert.match(page,/reason=result\?undefined:hasAssessmentEvidence\(allTurns\)\?"unverified":"insufficient"/);
 assert.match(summary,/reason==="unverified"/);
 assert.doesNotMatch(page,/CrewAI|generateContent|assessmentReview|new WebSocket/);
});

test("assessment UI follows all supported interface locales while dialogue stays English",()=>{
 const root="web-spa/src/";
 const page=readFileSync(root+"teacher/EnglishAssessmentPage.tsx","utf8"),summary=readFileSync(root+"teacher/EnglishAssessmentSummary.tsx","utf8"),card=readFileSync(root+"teacher/CoursePlacementCard.tsx","utf8");
 const source=[page,summary,card];
 for(const text of source)assert.match(text,/useTranslation\("teacher",\{keyPrefix:"englishAssessment"\}\)/);
 assert.doesNotMatch(page,/I18nextProvider|cloneInstance|loadUiLocale\("en"\)|lang="en"/);
 assert.match(page,/source="en" nativeLanguage="en"/);assert.match(page,/Speak ONLY English/);assert.match(page,/language:"英文",nativeLanguage:"en"/);
 assert.match(card,/lang="en"/);assert.match(page,/<GuestLiveStarter role="teacher" allowPaid teacherVisual="assessment" onGrant=\{begin\} preparedAccess=\{prepared\}\/>/);
 const config=JSON.parse(readFileSync("config/ui-locales.json","utf8"));
 const reference=JSON.parse(readFileSync(root+"i18n/locales/en/teacher.json","utf8")).englishAssessment;
 for(const {code} of config.locales){const strings=JSON.parse(readFileSync(root+"i18n/locales/"+code+"/teacher.json","utf8")).englishAssessment;assert.deepEqual(Object.keys(strings).sort(),Object.keys(reference).sort());for(const key of Object.keys(reference)){assert.ok(typeof strings[key]==="string"&&strings[key].trim(),code+":"+key);assert.deepEqual(strings[key].match(/\{\{\w+\}\}/g),reference[key].match(/\{\{\w+\}\}/g));}}
 for(const text of source)for(const match of text.matchAll(/\bt\("([a-zA-Z_]+)"\)/g))assert.ok(Object.hasOwn(reference,match[1]),match[1]);
});

test("five axes preserve evidence and ignore legacy listening",()=>{
 const full={...proposal,pronunciation:"A2",fluency:"B1",listening:"B1",audioObserved:true};
 const result=verifiedAssessment([full],turns);
 assert.deepEqual(assessmentAxisValues(result),[2,2,2,2,2]);
 assert.deepEqual(assessmentAxisValues(verifiedAssessment([proposal],turns)),[2,2,2,null,null]);
 assert.deepEqual(assessmentAxisValues(verifiedAssessment([{...full,audioObserved:false}],turns)),[2,2,2,null,null]);
 assert.equal(verifiedAssessment([{...full,pronunciation:"C2"}],turns).pronunciation,undefined);
 assert.equal(verifiedAssessment([full],turns.slice(0,2)),null);
 for(const field of ["quotes","listening","listeningChecks","audioObserved"])assert.equal(field in result,false);
 assert.equal(ASSESSMENT_AXES.length,5);
 assert.equal("listening" in ASSESSMENT_TOOL.parameters.properties,false);
});
test("radar never maps missing skills to the center or invents numeric scores; storage allows legacy and strips evidence",()=>{
 const radar=readFileSync("web-spa/src/teacher/EnglishAssessmentRadar.tsx","utf8"),summary=readFileSync("web-spa/src/teacher/EnglishAssessmentSummary.tsx","utf8"),store=readFileSync("web-spa/src/teacher/englishAssessmentResult.ts","utf8");
 assert.match(radar,/v===null\?null:point/);assert.match(radar,/all\?<polygon/);assert.match(radar,/result\[skill\]\?\?unassessed/);
 assert.match(summary,/<EnglishAssessmentRadar/);assert.match(store,/v===undefined\|\|validLevel\(v\)/);
 assert.match(store,/focus:focus.filter/);
 assert.match(radar,/fill="#93c5fd" fillOpacity="\.40" stroke="#3b82f6"/);
 assert.match(radar,/english-assessment-radar-result/);
});

test("learning plan is a separate route with a compact English-only entry and preserves the latest interview",()=>{
 const root="web-spa/src/";
 const read=path=>readFileSync(root+path,"utf8");
 const hub=read("pages/LearnSectionPage.tsx"),legacy=read("teacher/LearnPage.tsx"),entry=read("teacher/LearningPlanEntry.tsx"),plan=read("pages/LearningPlanPage.tsx"),app=read("App.tsx"),card=read("teacher/CoursePlacementCard.tsx");
 assert.match(hub,/<LearningPlanEntry withTeacher learnHubHint=\{shownHint\} afterTeacher=\{content\}/);assert.match(legacy,/<LearningPlanEntry\/>/);for(const source of [hub,legacy])assert.doesNotMatch(source,/CoursePlacementCard/);
 assert.match(entry,/to="\/learn\/plan"/);assert.match(entry,/isEnglishPlacement\(ready\?language:"英文"\)\?<PlanEntry[\s\S]*?:withTeacher\?<><CurrentTeacherCard mission=\{renderMission\?\.\(null\)\} learnHubHint=\{learnHubHint\} hubActions=\{hubActions\?\(href,state\)=>hubActions\(href,state,null,null,false,false\):undefined\}\/>\{afterTeacher\?\.\(null,null\)\}<\/>:null/);assert.match(entry,/ready&&!loading&&!failed&&account\?\.enabled\?account\.user\?\.id:null/);assert.match(entry,/owner&&owner===getAssessmentMemberId\(\)\?loadEnglishAssessment/);
 assert.doesNotMatch(entry,/EnglishAssessmentSummary|EnglishAssessmentRadar|CoursePlacementCard/);
 assert.match(plan,/<CoursePlacementCard\/>/);assert.match(plan,/view=self-check/);assert.match(plan,/EnglishLevelCheckPage/);assert.match(plan,/if\(!isEnglishPlacement\(language\)\)return <Navigate to="\/learn" replace\/>/);
 assert.match(app,/<Route path="\/learn\/plan" element=\{<AppChrome product="teacher"><LearningPlanPage\/><\/AppChrome>\}/);
 assert.match(card,/account\?returnTo=%2Flearn%2Fplan/);assert.match(card,/assessment\|\|result\?<Link className="btn primary" to="\/teacher\/live\?intent=assessment"/);assert.doesNotMatch(card,/removeItem|setAssessment\(/);
 assert.match(read("teacher/EnglishAssessmentSummary.tsx"),/to="\/learn\/plan"\>\{t\("returnPlan"\)\}/);
 assert.match(read("teacher/EnglishAssessmentPage.tsx"),/to="\/learn\/plan"/);
 assert.match(read("i18n/index.ts"),/path==="\/learn\/plan"/);
});

test("learning plan banner stays a two-column link without an orphan arrow",()=>{
 const entry=readFileSync("web-spa/src/teacher/LearningPlanEntry.tsx","utf8"),css=readFileSync("web-spa/src/pages/crewSections.css","utf8");
 assert.match(entry,/<Link className="crew-section-card crew-learn-tool crew-learning-plan-entry" to="\/learn\/plan">/);
 const body=entry.slice(entry.indexOf("const banner=<Link"),entry.indexOf("</Link>"));
 assert.equal((body.match(/<span\b/g)||[]).length,2);
 assert.doesNotMatch(body,/aria-hidden|crew-section-arrow|›/);
 assert.match(css,/\.crew-section-card\.crew-learning-plan-entry\{[^}]*grid-template-columns:36px minmax\(0,1fr\);grid-template-rows:auto;align-items:center;min-height:64px;padding:8px 10px;gap:8px/);
 assert.match(css,/\.crew-section-card\.crew-learning-plan-entry>\.crew-section-card-copy\{[^}]*overflow-wrap:anywhere/);
 assert.match(entry,/return <>\{withTeacher&&<CurrentTeacherCard next=\{next\} mission=\{renderMission\?\.\(next\?\.continuation\?\?null\)\} learnHubHint=\{learnHubHint\} hubActions=\{hubActions\?\(href,state\)=>hubActions\(href,state,next\?\.continuation\?\?null,next,Boolean\(result\),pending\):undefined\}\/>\} \{withTeacher&&afterTeacher\?afterTeacher\(banner,next\?\.continuation\?\?null\):banner\}<\/>/);
 assert.match(entry,/answers=loadCoursePlacement\("英文",personalMemoryEnabled\(\)\)/);assert.doesNotMatch(entry,/<PersonalizedCoursePlanCard/);
});

test("assessment sends a final-question cue and a completed final control turn",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),live=readFileSync("web-spa/src/live/useLiveSession.ts","utf8");
 const tick=page.slice(page.indexOf("const tick=()=>"),page.indexOf("const leave=()=>"));
 assert.equal((tick.match(/\.sendControl\(/g)||[]).length,2);
 assert.match(tick,/APPLICATION FINAL QUESTION/);
 assert.equal((tick.match(/\.sendText\(/g)||[]).length,1);
 assert.match(tick,/closingLocked.current=true;if\(!current.muted\)current.toggleMute\(\)/);
 assert.match(tick,/assessmentFinalRequestDue\(left,now,finalSentAt.current,finalAttempts.current,finalVerified.current\)/);
 assert.match(page,/Never ask a second question/);
 assert.match(page,/if you already asked a question, wait silently/);
 assert.match(live,/left<=10[^\n]*configRef.current.promptMode!=="english-assessment"/);
 const final=assessmentLiveInstruction("final",turns);
 assert.match(final,/Do not speak at all during finalization/);assert.match(final,/do not ask a question/);
});

test("assessment preparation shares initial account, configuration and paid status without issuing credentials",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),starter=readFileSync("web-spa/src/live/GuestLiveStarter.tsx","utf8");
 assert.match(page,/const accountRequest=fetchAccountSession\(\);\s*const configRequest=byok\?Promise.resolve\(null\):fetchGuestTrialConfig\(\)/);
 assert.match(page,/Promise.all\(\[accountRequest,configRequest,paidRequest\]\)/);
 assert.equal((page.match(/fetchPaidVoiceStatus\(\)/g)||[]).length,1);
 assert.match(starter,/quotaRefresh===0\?preparedAccess:undefined/);
 assert.match(starter,/initial\?Promise.resolve\(initial.account\)/);
 assert.match(starter,/initial\?Promise.resolve\(initial.paid\)/);
 assert.match(starter,/initial\?Promise.resolve\(initial.config\)/);
 const prepare=page.slice(page.indexOf("const accountRequest"),page.indexOf("if(!preparation)"));
 assert.doesNotMatch(prepare,/getUserMedia|WebSocket|guest-ticket|requestPaidVoiceGrant/);
});

test("completed speaking assessment does not show outdated quiz next steps",()=>{
 const card=readFileSync("web-spa/src/teacher/CoursePlacementCard.tsx","utf8");
 assert.match(card,/result&&!assessment&&saved&&<p role="status">\{t\("placementSaved"\)\}/);
 assert.match(card,/result&&!saved&&<p className="meta" role="status">\{t\("placementUnsaved"\)\}/);
 assert.match(card,/!assessment&&!result&&<p>\{t\("placementIntro"\)\}<\/p>/);
 assert.match(card,/assessment&&<EnglishAssessmentSummary result=\{assessment\} embedded\/>/);
 assert.match(card,/assessment\?t\("retake"\):t\("interview"\)/);
 const zh=JSON.parse(readFileSync("web-spa/src/i18n/locales/zh-TW/teacher.json","utf8")).englishAssessment;
 assert.equal(zh.placementNote,"此結果僅反映本次快速測驗的答題表現，並非正式程度認證。");
});

test("higher levels require more independent evidence",()=>{
 const high={...proposal,level:"B2",grammar:"B2",vocabulary:"B2",interaction:"B2"};
 assert.equal(verifiedAssessment([high],turns).level,"A2");
 const four=[...turns,{input:"I would like to visit another city next year because I enjoy learning about other cultures and meeting people with different experiences and perspectives",output:"Why?"}];
 assert.equal(verifiedAssessment([high],four).level,"B1");
 const five=[...four,{input:"Although cities offer many opportunities for employment and education, rural areas often provide a quieter lifestyle and stronger connections with neighbors. I would prefer the city because public transportation makes it easier to travel without a car, but I understand why families might value the space and peace of the countryside. That tradeoff matters because people have different needs at different stages of their lives.",output:"Thanks"}];
 assert.equal(verifiedAssessment([high],five).level,"B2");
});
test("assessment observes complete ordered transcript and finishes on verified tool result",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),live=readFileSync("web-spa/src/live/useLiveSession.ts","utf8");
 assert.match(page,/onAssessmentTranscript:turns=>\{lastTurns.current=turns/);
 assert.match(page,/assessmentShouldFinish\(left,finalVerified.current\)/);
 assert.match(page,/disableInterrupt=\{closing\|\|ending\}/);
 assert.match(page,/endLabel=\{t\("finish"\)\}/);
 assert.match(live,/memoryConfig\.promptMode==="english-assessment"&&\(!grant\|\|guestVisualAllowed\)/);
 assert.match(live,/onAssessmentTranscript\?\.\(turnsRef.current.slice\(\)\)/);
});

test("assessment tool is final-only and early calls never validate or store scores",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),live=readFileSync("web-spa/src/live/useLiveSession.ts","utf8"),runtime=readFileSync("crew-live.js","utf8");
 const handler=page.slice(page.indexOf("  onToolCall:call=>{"),page.indexOf("  onSessionStart:"));
 const body=handler.slice(handler.indexOf("=>{")+3,handler.lastIndexOf("},"));
 const finalSent={current:false},finalVerified={current:false},proposals={current:[]},lastTurns={current:turns},finished={current:false};
 const callTool=new Function("call","ASSESSMENT_TOOL_NAME","finished","finalSent","validateAssessmentProposal","assessmentQuoteOptions","lastTurns","verifiedAssessment","proposals","finalVerified",body);
 const run=args=>callTool({name:ASSESSMENT_TOOL_NAME,args},ASSESSMENT_TOOL_NAME,finished,finalSent,validateAssessmentProposal,assessmentQuoteOptions,lastTurns,verifiedAssessment,proposals,finalVerified);
 assert.equal(run(proposal).deferred,true);assert.deepEqual(proposals.current,[]);assert.equal(finalVerified.current,false);
 finalSent.current=true;assert.equal(run({...proposal,quotes:[]}).ok,false);assert.equal(finalVerified.current,false);
 assert.equal(run(proposal).verified,true);assert.equal(finalVerified.current,true);assert.equal(proposals.current.length,1);
 assert.doesNotMatch(page,/verifiedCheckpoint|canRecoverAssessmentReply/);
 assert.doesNotMatch(live,/canRecoverAssessmentReply/);
 assert.doesNotMatch(runtime,/ASSESSMENT REPLY RECOVERY|assessmentToolPending|assessmentReplyRescueSent/);
});

 test("assessment paired actions share a responsive row and preserve single action width",()=>{
 const root="web-spa/src/teacher/";
 const summary=readFileSync(root+"EnglishAssessmentSummary.tsx","utf8"),card=readFileSync(root+"CoursePlacementCard.tsx","utf8"),css=readFileSync(root+"englishAssessment.css","utf8");
 assert.match(summary,/showActions&&<div className="english-assessment-actions">/);
 // Setup keeps a full-width interview action after placement, or a paired
 // placement/skip row before it; whitespace in the JSX is not a layout contract.
 assert.match(card,/<div className="english-assessment-actions">\s*\{assessment\|\|result\?<Link className="btn primary" to="\/teacher\/live\?intent=assessment">\{assessment\?t\("retake"\):t\("interview"\)\}<\/Link>:<><button className="btn primary" type="button" onClick=\{start\}>\{t\("placementStart"\)\}<\/button><Link className="btn secondary" to="\/teacher\/live\?intent=assessment">\{t\("placementSkip"\)\}<\/Link><\/>\}\s*<\/div>/);
 // The assessment dialog uses the same responsive action grid.
 assert.match(card,/<div className="crew-learning-plan-details english-assessment-actions">\s*<Link className="btn secondary" to="\/teacher\/live\?intent=assessment">\{assessment\?t\("retake"\):t\("interview"\)\}<\/Link>\s*<button className="btn secondary" type="button" onClick=\{start\}>\{t\(result\?"placementAgain":"placementStart"\)\}<\/button>\s*<\/div>/);
 assert.match(css,/\.english-assessment-actions\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.english-assessment-actions>\.btn\{[^}]*min-height:44px[^}]*overflow-wrap:anywhere/);
 assert.match(css,/\.english-assessment-actions>\.btn:only-child\{grid-column:1\/-1\}/);
 const planCss=readFileSync("web-spa/src/pages/learningPlan.css","utf8");
 // Page-scoped styles must not replace the shared two-column grid or sole-child span.
 assert.doesNotMatch(planCss,/[^{}]*(?:\.english-assessment-actions|\.crew-learning-plan-details)[^{}]*\{[^}]*grid-template-columns\s*:/);
 assert.doesNotMatch(planCss,/[^{}]*(?:\.english-assessment-actions|\.crew-learning-plan-details|\.crew-learning-plan-setup)[^{}]*\{[^}]*grid-column\s*:/);
 assert.match(css,/english-assessment-expand\{from\{transform:scale\(0\)\}to\{transform:scale\(1\)\}\}/);
 });

test("assessment report omits redundant footnotes while preserving the certification caveat and recommendations",()=>{
 const root="web-spa/src/teacher/";
 const summary=readFileSync(root+"EnglishAssessmentSummary.tsx","utf8"),radar=readFileSync(root+"EnglishAssessmentRadar.tsx","utf8");
 assert.doesNotMatch(summary,/t\("(?:chartNote|verified)"\)/);
 assert.doesNotMatch(radar,/\{note\}/);
 assert.match(summary,/t\("reportNote"\)/);
 assert.match(summary,/embedded=false/);
 assert.match(summary,/className=\{embedded\?undefined:"panel"\}/);
 assert.match(summary,/padding:embedded\?0:16/);
 assert.match(summary,/\{!embedded&&<h2>\{t\("reportTitle"\)\}<\/h2>\}/);
 assert.match(summary,/t\("practiceNext"\)/);
 assert.match(radar,/A1 · A2 · B1 · B2/);
});

test("assessment call reuses the shared speaker volume slider without coupling to microphone mute",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const volume=readFileSync("web-spa/src/friends/FriendVoiceMute.tsx","utf8"),controls=readFileSync("web-spa/src/friends/FriendCallControls.tsx","utf8");
 assert.match(page,/import \{FriendVoiceMute\} from "\.\.\/friends\/FriendVoiceMute"/);
 assert.match(page,/\{ready&&<FriendVoiceMute volume=\{live.volume\} onVolume=\{live.setVolume\}\/>\}/);
 assert.match(page,/className="friend-voice-avatar-anchor"/);
 assert.match(controls,/onClick=\{live.toggleMute\}/);
 assert.match(volume,/type="range" min="0" max="100"/);
 assert.match(volume,/onChange=\{e=>onVolume\(Number\(e.target.value\)\)\}/);
});

test("interview assessment keys are member-specific and only confirmed owners can access them",()=>{
 const data=new Map(),localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),key:i=>[...data.keys()][i]??null,get length(){return data.size}};
 const subject=()=>{
  let memberId="A";
  const src=name=>stripTypeScriptTypes(readFileSync("web-spa/src/teacher/"+name+".ts","utf8"),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:function|const))/g,"");
  const ctx={localStorage,ASSESSMENT_FOCUS,getAssessmentMemberId:()=>memberId,setMember:id=>{memberId=id}};
  vm.runInNewContext(src("speakingLevelMemory")+"\n"+src("englishAssessmentResult").replace("const key=()=>","const assessmentKey=()=>").replaceAll("const storageKey=key();","const storageKey=assessmentKey();")+"\nObject.assign(globalThis,{loadEnglishAssessment,loadInitialEnglishAssessment,saveEnglishAssessment,clearSpeakingLevel,clearAllSpeakingLevels,clearLegacySpeakingLevels});",ctx);
  return ctx;
 };
 const a=subject(),result=level=>({level,grammar:level,vocabulary:level,interaction:level,focus:[],evidenceTurns:3}),legacy="crew_teacher_speaking_level_v1_placement_en_assessment";
 data.set(legacy,JSON.stringify(result("B2")));assert.equal(a.loadEnglishAssessment(true),null);
 assert.equal(a.saveEnglishAssessment(result("B1"),true),true);a.setMember(null);a.clearLegacySpeakingLevels();assert.equal(data.has(legacy),false);
 assert.equal(a.loadEnglishAssessment(true),null);assert.equal(a.saveEnglishAssessment(result("A2"),true),false);
 const b=subject();b.setMember("B");assert.equal(b.loadEnglishAssessment(true),null);assert.equal(b.saveEnglishAssessment(result("A2"),true),true);
 b.setMember("A");assert.equal(b.loadEnglishAssessment(true).level,"B1");assert.equal(b.loadEnglishAssessment(false),null);assert.equal(b.saveEnglishAssessment(result("A1"),false),false);
 assert.equal(b.loadInitialEnglishAssessment(true),null);
 assert.equal(b.saveEnglishAssessment(result("B2"),true),true);
 assert.equal(b.loadInitialEnglishAssessment(true).level,"B1");assert.equal(b.loadEnglishAssessment(true).level,"B2");
 assert.equal(b.saveEnglishAssessment(result("A2"),true),true);
 assert.equal(b.loadInitialEnglishAssessment(true).level,"B1");assert.equal(b.loadEnglishAssessment(true).level,"A2");
 assert.equal(b.loadInitialEnglishAssessment(false),null);
 b.setMember("B");assert.equal(b.loadInitialEnglishAssessment(true),null);b.setMember("A");
 b.clearAllSpeakingLevels();assert.equal(b.loadEnglishAssessment(true),null);assert.equal(b.loadInitialEnglishAssessment(true),null);b.setMember("B");assert.equal(b.loadEnglishAssessment(true).level,"A2");b.clearSpeakingLevel("英文");assert.equal(b.loadEnglishAssessment(true),null);
});

test("finalizing masks the entire interview at four minutes and blocks underlying actions",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),css=readFileSync("web-spa/src/teacher/englishAssessment.css","utf8");
 assert.match(page,/<header className="app-header" inert=\{closing\|\|ending\}>/);
 assert.match(page,/<main className="session-shell teacher-call-page friend-live-page english-assessment-page" inert=\{closing\|\|ending\}>/);
 assert.match(page,/\{\(closing\|\|ending\)&&<div className="english-assessment-finalizing" role="status"/);
 assert.match(css,/\.english-assessment-finalizing\{[^}]*position:fixed;inset:0;[^}]*background:rgba\(0,0,0,\.68\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.english-assessment-spinner\{animation:none\}\}/);
});

test("final result is committed without waiting for transport teardown, and stop is idempotent",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const start=page.indexOf(" const finish=()=>{"),end=page.indexOf(" const finishRef=",start);
 assert.ok(start>=0&&end>start);
 const make=new Function("stopping","finished","setEnding","finalizeRef","finalVerified","lastTurns","liveRef","stopRef",page.slice(start,end)+"\nreturn finish");
 const events=[],stopping={current:false},finished={current:false};
 const accepted=[{input:"verified answer",output:"ack"}],liveTurns=[{input:"other",output:"other"}];
 const finish=make(stopping,finished,value=>events.push(["ending",value]),{current:turns=>{events.push(["finalize",turns]);finished.current=true}},{current:true},{current:accepted},{current:{turns:liveTurns}},{current:defer=>{events.push(["stop",defer]);return new Promise(()=>{})}});
 finish();finish();
 assert.deepEqual(events,[["ending",true],["finalize",accepted],["stop",true]]);
});

test("unanswered final request retries on the same Live socket via alternate text path",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const start=page.indexOf("const sent=finalAttempts.current%2===0"),end=page.indexOf(";",start);
 assert.ok(start>=0&&end>start);
 const send=new Function("current","finalAttempts","lastTurns","assessmentLiveInstruction",page.slice(start,end+1)+"return sent");
 const events=[],current={sendText:(text,track)=>{events.push(["clientContent",text,track]);return true},sendControl:text=>{events.push(["realtimeInput",text]);return true}};
 const input={current:turns};
 assert.equal(send(current,{current:0},input,assessmentLiveInstruction),true);
 assert.equal(send(current,{current:1},input,assessmentLiveInstruction),true);
 assert.deepEqual(events,[["clientContent",assessmentLiveInstruction("final",turns),false],["realtimeInput",assessmentLiveInstruction("final",turns)]]);
});

test("personalized learning plan has scoped visual hierarchy without fabricating progress",()=>{
 const root="web-spa/src/";
 const page=readFileSync(root+"pages/LearningPlanPage.tsx","utf8");
 const placement=readFileSync(root+"teacher/CoursePlacementCard.tsx","utf8");
 const css=readFileSync(root+"pages/learningPlan.css","utf8");
 assert.match(page,/import "\.\/learningPlan\.css"/);
 assert.match(placement,/className="section panel crew-learning-plan-session"/);
 assert.match(placement,/className="crew-learning-plan-profile"/);
 assert.match(css,/\.crew-learning-plan-session>\.crew-personalized-course-plan>\.panel\{[^}]*background:var\(--plan-tint\)/);
 const growth=readFileSync(root+"teacher/personalizedCoursePlan.css","utf8");
 assert.match(growth,/\.crew-growth-topics li>a\{[^}]*min-height:48px/);
 assert.match(growth,/\.crew-growth-stats\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.crew-growth-topics li>a:focus-visible/);
 assert.doesNotMatch(placement,/<progress/);
});

test("learning plan prioritizes the guided lesson and opens existing assessment and retests from the header",()=>{
 const root="web-spa/src/";
 const placement=readFileSync(root+"teacher/CoursePlacementCard.tsx","utf8");
 const card=readFileSync(root+"teacher/PersonalizedCoursePlanCard.tsx","utf8");
 const css=readFileSync(root+"pages/learningPlan.css","utf8");
 const plan=placement.indexOf("<PersonalizedCoursePlanCard");
 const report=placement.indexOf("{reportOpen&&<QuickDialog");
 const dialog=readFileSync(root+"components/QuickDialog.tsx","utf8");
 const dialogCss=readFileSync(root+"components/quickDialog.css","utf8");
 assert.ok(plan>=0&&plan<report);
 assert.match(placement,/!hasPlan&&<div className="crew-learning-plan-setup">/);
 assert.match(placement,/<PlanHeading member level=\{assessment\?\.level\} onOpen=\{\(\)=>setReportOpen\(true\)\} disabled=\{active\}\/>/);
 assert.match(placement,/aria-haspopup="dialog"/);
 assert.match(placement,/level\?\?t\("notAssessed"\)/);
 assert.match(placement,/const \[reportOpen,setReportOpen\]=useState\(false\)/);
 assert.match(placement,/\{reportOpen&&<QuickDialog title=\{t\("reportTitle"\)\} onClose=\{\(\)=>setReportOpen\(false\)\}>/);
 assert.match(dialog,/dialog\.showModal\(\)/);
 assert.match(dialog,/<dialog[^>]*aria-labelledby=\{titleId\}/);
 assert.match(dialog,/<header className="crew-quick-dialog-header"><h2 id=\{titleId\}>\{title\}<\/h2><button[^>]*onClick=\{requestClose\}[^>]*>×<\/button><\/header>/);
 assert.doesNotMatch(placement.slice(report),/<h2>\{t\("reportTitle"\)\}<\/h2>/);
 assert.match(dialogCss,/\.crew-quick-dialog-header\{[^}]*display:flex;align-items:center;justify-content:space-between/);
 assert.match(dialogCss,/\.crew-quick-dialog-header>\.crew-quick-dialog-close\{[^}]*flex:none;min-width:44px;min-height:44px/);
 assert.match(dialog,/onCancel=\{event=>\{event\.preventDefault\(\);requestClose\(\)\}\}/);
 assert.match(dialog,/focused\?\.isConnected/);
 assert.match(dialog,/document\.body\.style\.overflow=overflow/);
 assert.match(placement.slice(report),/<EnglishAssessmentSummary result=\{assessment\} embedded\/>/);
 assert.match(placement.slice(report),/!assessment&&<section[^>]*>[\s\S]*?t\("notAssessed"\)/);
 assert.match(placement.slice(report),/placementSummary\(result\)/);
 assert.match(placement.slice(report),/to="\/teacher\/live\?intent=assessment">\{assessment\?t\("retake"\):t\("interview"\)\}/);
 assert.match(placement.slice(report),/onClick=\{start\}>\{t\(result\?"placementAgain":"placementStart"\)\}/);
 assert.match(placement,/function start\(\)\{setReportOpen\(false\)/);
 assert.doesNotMatch(placement,/<details className="crew-learning-plan-disclosure">/);
 assert.doesNotMatch(card,/crew-learning-plan-overview|assessment\.level/);
 assert.ok(card.indexOf('className="btn primary"')<card.indexOf("<EnglishAssessmentRadar"));assert.doesNotMatch(card,/<progress/);
 assert.match(card,/aria-current=\{lesson.id===first.id\?"step":undefined\}/);
 assert.match(card,/!compact&&<details className="crew-growth-topics"><summary>\{t\("course.courseMap"\)\}/);
 assert.match(card,/liveCourseHref\(first.id\)\+"\&plan=1"/);
 assert.match(card,/<Link className="btn primary" to=\{liveCourseHref\(first.id\)\+"&plan=1"\} state=\{journey\}><Icon name="mic"\/><span>\{t\(reviewing\?"course.liveReview":"course.liveContinue"\)\}<\/span><\/Link>/);
 const voiceCss=readFileSync(root+"teacher/personalizedCoursePlan.css","utf8");
 assert.match(voiceCss,/\.crew-personalized-course-plan>\.panel>\.btn\.primary>svg\{[^}]*width:20px;height:20px;flex:0 0 20px;fill:none;stroke:currentColor/);
 for(const locale of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-CN","zh-TW"]){
  const {course,englishAssessment}=JSON.parse(readFileSync(root+"i18n/locales/"+locale+"/teacher.json","utf8"));
  for(const key of ["growthInitial","growthLatest","growthCompare","growthPractice","growthTime","growthDays","growthTopics","growthNote","growthLast","growthExchanges","growthCorrections"])assert.ok(englishAssessment[key],locale+":"+key);
  assert.match(course.liveContinue,/AI|IA|KI/);
  assert.match(course.liveReview,/AI|IA|KI/);
  assert.notEqual(course.liveContinue,course.continue);
  assert.notEqual(course.liveReview,course.review);
 }
 assert.match(css,/\.crew-learning-plan-level\{[^}]*margin-inline-start:auto/);
 assert.match(dialogCss,/\.crew-quick-dialog\{[^}]*max-height:calc\(100dvh - 24px\)/);
 assert.match(dialogCss,/\.crew-quick-dialog-body\{[^}]*overflow:auto/);
 assert.match(dialogCss,/\.crew-quick-dialog\[data-closing\]\{[^}]*crew-quick-dialog-out 140ms/);
 assert.doesNotMatch(css,/div:has\(>progress\)\{[^}]*grid-row:/);
});

test("assessment rejects the previous interviewer response copied into the learner caption and evidence",()=>{
 const question="That is totally understandable, as it takes more effort to process a second language. What strategies do you use to stay focused during those English discussions?";
 const prior=[...turns.slice(0,2),{input:"",output:question}];
 const echo=question.toUpperCase().replace(/[,.?]/g,"");
 const contaminated=[...prior,{input:echo,output:"Thank you for your answer."}];
 assert.equal(assessmentLearnerCaption(echo,prior),"");
 assert.equal(assessmentLearnerCaption(question+" I write down unfamiliar terms.",prior),question+" I write down unfamiliar terms.");
 assert.equal(assessmentLearnerCaption("I take notes during the meeting.",prior),"I take notes during the meeting.");
 assert.equal(assessmentCaptionTurns(contaminated).at(-1).input,"");
 assert.equal(assessmentCaptionTurns(contaminated).at(-1).output,"Thank you for your answer.");
 assert.equal(contaminated.at(-1).input,echo);
 assert.deepEqual(assessmentEvidence(contaminated),assessmentEvidence(prior));
 assert.deepEqual(assessmentQuoteOptions(contaminated),assessmentQuoteOptions(prior));
 assert.equal(verifiedAssessment([{...proposal,quotes:[turns[0].input,turns[1].input,"What strategies do you use"]}],contaminated),null);
 const real=[...prior,{input:"I write unfamiliar words and review them later.",output:"Thank you."}];
 assert.equal(assessmentEvidence(real).turns,3);
 assert.equal(assessmentCaptionTurns(real).at(-1).input,real.at(-1).input);
 assert.equal(assessmentLearnerCaption("How are you?",[{output:"How are you?"}]),"How are you?");
});

test("assessment share card uses verified CEFR dimensions and preserves unassessed values",()=>{
 const summary=readFileSync("web-spa/src/teacher/EnglishAssessmentSummary.tsx","utf8");
 const source=readFileSync("web-spa/src/teacher/englishAssessmentShareCard.ts","utf8");
 assert.match(summary,/surface="assessment"/);
 assert.match(source,/assessmentAxisValues\(result\)/);
 assert.match(source,/v===null\?null:point/);
 const texts=[],canvas={};
 const ctx={fillText:value=>texts.push(value),fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},stroke(){},fill(){},arc(){}};
 const build=new Function("createShareCanvas","drawWrappedText","ASSESSMENT_AXES","assessmentAxisValues",stripTypeScriptTypes(source.replace(/^import .*$/gm,"")).replace(/^export /gm,"")+"\nreturn buildEnglishAssessmentShareCard;")(()=>({canvas,ctx}),(_ctx,value)=>texts.push(value),ASSESSMENT_AXES,assessmentAxisValues);
 const result={level:"B1"};
 assert.equal(build(result,"English assessment",ASSESSMENT_AXES,"Not assessed","AI estimate, not certified"),canvas);
 assert.ok(texts.includes("B1"));
 assert.ok(texts.includes("Not assessed"));
 assert.ok(texts.includes("AI estimate, not certified"));
});
