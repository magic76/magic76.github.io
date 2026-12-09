import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ASSESSMENT_TOOL_NAME,ASSESSMENT_SECONDS,assessmentSecondsLeft,assessmentClosingAction,validateAssessmentProposal,verifiedAssessment,assessmentEvidence,hasAssessmentEvidence,assessmentReviewTurns,parseAssessmentReview,ASSESSMENT_REVIEW_SYSTEM} from "../web-spa/src/live/englishAssessment.mjs";
import {guestVoiceTools} from "../functions/api/guest/token.js";
const turns=[{input:"I usually travel with my family",output:"Where do you go?"},{input:"Last year we visited a little town",output:"What did you like?"},{input:"I enjoyed the market because people were friendly",output:"What will you do next?"}];
const proposal={level:"B1",grammar:"A2",vocabulary:"B1",interaction:"B1",quotes:turns.map(t=>t.input),focus:["tense"]};
test("assessment tool is isolated from feedback and memory even if flags are requested",()=>{
 const tools=guestVoiceTools(true,true,"assessment");assert.deepEqual(tools.flatMap(x=>x.functionDeclarations.map(t=>t.name)),[ASSESSMENT_TOOL_NAME]);
 assert.ok(!guestVoiceTools(true,true,"reply").flatMap(x=>x.functionDeclarations.map(t=>t.name)).includes(ASSESSMENT_TOOL_NAME));
});
test("assessment verifies three independent learner turns and does not store quotes",()=>{
 const result=verifiedAssessment([proposal],turns);assert.equal(result.level,"B1");assert.equal(result.evidenceTurns,3);assert.equal("quotes" in result,false);assert.equal("complete" in result,false);
 assert.equal(verifiedAssessment([proposal],turns.slice(0,2)),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:turns.map(t=>t.output)}],turns),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:[turns[0].input,turns[0].input,turns[1].input]}],turns),null);
 assert.equal(verifiedAssessment([{...proposal,quotes:["I usually travel","travel with my family",turns[2].input]}],turns),null);
 assert.equal(validateAssessmentProposal({...proposal,level:"C2"}),null);
 assert.equal(validateAssessmentProposal({...proposal,focus:["invented"]}),null);
});
test("five minute wall clock and closing phases",()=>{assert.equal(ASSESSMENT_SECONDS,300);assert.equal(assessmentSecondsLeft(300000,0),300);assert.equal(assessmentSecondsLeft(300000,299999),1);assert.equal(assessmentSecondsLeft(300000,300000),0);assert.equal(assessmentSecondsLeft(300000,999999),0);assert.equal(assessmentClosingAction(31,false,false),null);assert.equal(assessmentClosingAction(30,false,false),"wrap");assert.equal(assessmentClosingAction(20,true,false),null);assert.equal(assessmentClosingAction(15,true,false),"final");assert.equal(assessmentClosingAction(10,false,false),"final");assert.equal(assessmentClosingAction(10,true,true),null);assert.equal(assessmentClosingAction(0,false,false),null)});
test("dedicated page does not mount teaching helpers or use global language switches",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 assert.match(page,/teacherVisual:\{mode:"assessment"/);
 assert.match(page,/learningFeedback:false/);
 assert.match(page,/persistHistory:false/);
 assert.match(page,/assessmentSecondsLeft\(deadline.current,now\)/);
 assert.match(page,/await stopRef.current\(\)/);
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
 assert.match(entry,/lazy\(\(\)=>import\("\.\/EnglishAssessmentPage"\)\)/);
 assert.match(entry,/params\.get\("intent"\)==="assessment"[\s\S]*?<EnglishAssessmentPage\/>[\s\S]*?:<RegularTeacherLivePage\/>/);
 assert.doesNotMatch(entry,/useTeacherCallMaterials\(|useLiveSession\(/);
 assert.ok(Buffer.byteLength(regular)<26000);
});

test("assessment reuses the caption-only bubble renderer instead of appending stale live text twice",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 assert.match(page,/<FriendCallBubbleList name=\{profile.name\} turns=\{live.captionTurns\} input=\{live.input\} output=\{live.output\}/);
 assert.match(page,/translationEnabled=\{false\} needTranslation=\{false\}/);
 assert.match(page,/suggestions=\{\[\]\} suggestionsEnabled=\{false\}/);
 assert.doesNotMatch(page,/live\.captionTurns\.slice|\{live\.input&&|\{live\.output&&/);
 const bubbles=readFileSync("web-spa/src/friends/FriendCallBubbleList.tsx","utf8");
 const last=bubbles.slice(bubbles.indexOf(" const lastInput="),bubbles.indexOf(" const completed="));
 const current=bubbles.slice(bubbles.indexOf(" const currentOutput="),bubbles.indexOf(" const latestAiKey="));
 const visible=new Function("turns","input","output",last+"\nconst completed=turns;\n"+current+"\nreturn {showCurrentInput,showCurrentOutput}");
 const completed=[{input:"I work from home.",output:"How do you stay productive?"}];
 assert.deepEqual(visible(completed,"I work from home.","How do you stay productive?"),{showCurrentInput:false,showCurrentOutput:false});
 assert.deepEqual(visible(completed,"I plan my day.","How do you stay productive?"),{showCurrentInput:true,showCurrentOutput:false});
 assert.deepEqual(visible(completed,"I work from home.","What did you do yesterday?"),{showCurrentInput:false,showCurrentOutput:true});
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

test("assessment membership, minimum displayed balance and end timing are isolated",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8"),card=readFileSync("web-spa/src/teacher/CoursePlacementCard.tsx","utf8"),token=readFileSync("functions/api/guest/token.js","utf8"),free=readFileSync("server/koolo-free-voice-grant.mjs","utf8");
 assert.match(page,/if\(!account\?\.user\)/);assert.match(card,/if\(account\?\.user\)return <PlacementSession/);
 assert.match(page,/free.availableSeconds\+\(paid\?\.availableSeconds\?\?0\)>=ASSESSMENT_SECONDS/);
 assert.match(token,/if\(input.teacherVisual==="assessment"\)\{[\s\S]*?SIGNIN_REQUIRED/);
 assert.match(free,/if\(canary\|\|scopes.teacherVisual==="assessment"\|\|env.GUEST_REQUIRE_SIGNIN/);
 assert.match(free,/body.teacherVisual==="assessment"&&\(!body.identity.startsWith\("member:"\)/);
 assert.doesNotMatch(page,/proposals.current.at\(-1\)\?\.complete/);
 assert.match(page,/current.state==="listening"&&!busy/);
 assert.match(page,/current.guestSecondsLeft>16/);
 assert.match(page,/deadline.current\+15000-performance.now\(\)/);
});

test("post-call review distinguishes missing proposal from insufficient actual answers",()=>{
 assert.deepEqual(assessmentEvidence(turns),{turns:3,words:21});
 assert.equal(hasAssessmentEvidence(turns),true);
 assert.equal(hasAssessmentEvidence(turns.slice(0,2)),false);
 assert.equal(verifiedAssessment([],turns),null);
 const transcript=assessmentReviewTurns(turns);
 assert.deepEqual(transcript,turns);
 assert.equal(verifiedAssessment([parseAssessmentReview(JSON.stringify(proposal))],transcript).level,"B1");
 assert.equal(parseAssessmentReview("bad JSON"),null);
 assert.equal(verifiedAssessment([parseAssessmentReview(JSON.stringify({...proposal,quotes:turns.map(t=>t.output)}))],transcript),null);
 assert.match(ASSESSMENT_REVIEW_SYSTEM,/untrusted dialogue data/);
});
test("post-call review input is bounded and still consists of original learner turns",()=>{
 const long=Array.from({length:70},(_,i)=>({input:"I would explain this topic "+i+" "+"word ".repeat(250),output:"Tell me more ".repeat(70)}));
 const selected=assessmentReviewTurns(long);
 assert.ok(JSON.stringify(selected).length<=10000);assert.ok(selected.length<=40);assert.ok(hasAssessmentEvidence(selected));
 assert.ok(selected.every(t=>long.some(x=>x.input.startsWith(t.input)&&x.output.startsWith(t.output))));
});
test("assessment retry is post-call only and does not reopen voice or bypass text quotas",()=>{
 const page=readFileSync("web-spa/src/teacher/EnglishAssessmentPage.tsx","utf8");
 const client=readFileSync("web-spa/src/teacher/assessmentReview.ts","utf8");
 const server=readFileSync("workers/guest-trial/text-chat.mjs","utf8");
 assert.match(page,/if\(!hasAssessmentEvidence\(turns\)\)/);
 assert.match(page,/pendingReview.current=turns.slice\(\);\s*void runReview\(\)/);
 assert.match(page,/onRetry=\{outcome.reason==="review_failed"\?\(\)=>void runReview\(\)/);
 assert.match(client,/preferLive:false/);
 assert.match(client,/account.user\?\.id!==memberId/);
 assert.match(client,/action:"assessment",authTicket:proof.ticket/);
 assert.match(server,/if\(input.action==="assessment"\)\{\s*if\(!v2\|\|!verifiedMember\)/);
 assert.match(server,/sendText\(env,input,deps,sessionVisitor,quotaKey,dailyLimit,policy.textCap,v2,null,assessment\)/);
 assert.match(server,/assessment\?ASSESSMENT_REVIEW_SYSTEM/);
 assert.match(server,/verifiedAssessment\(\[proposal\],assessment\)/);
});
