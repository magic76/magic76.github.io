import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseAuxiliaryCorrections,appendLearningFeedbackTool,createLearningFeedbackQueue,validateLearningFeedback,preservesEnglishGrammarContent,feedbackTranscriptMark,LEARNING_FEEDBACK_FUNCTION,LEARNING_FEEDBACK_POLICY,TEACHER_LEARNING_FEEDBACK_POLICY,LEARNING_FEEDBACK_TOOL} from "../web-spa/src/live/learningFeedback.mjs";
const correction={original:"Yesterday I go home.",corrected:"Yesterday I went home.",explanation:"Past tense.",type:"grammar"};
test("feedback accepts bounded corrections, not unchanged text or pronunciation claims",()=>{
 assert.deepEqual(validateLearningFeedback(correction),correction);
 for(const args of [null,{...correction,type:"pronunciation"},{...correction,corrected:"Yesterday I go home!"},{...correction,explanation:"x".repeat(241)}])assert.equal(validateLearningFeedback(args),null);
});
test("only matching learner transcript receives feedback; duplicates and pending data do not leak",()=>{
 const queue=createLearningFeedbackQueue();
 assert.deepEqual(queue.propose({id:"a",args:correction}),{ok:true});
 assert.equal(queue.complete("Other speech."),null);
 assert.equal(queue.complete(correction.original),null);
 queue.propose({id:"b",args:correction});
 assert.deepEqual(queue.complete("Yesterday I go home!","en"),{...correction,original:"Yesterday I go home!"});
 queue.propose({id:"b",args:correction});
 assert.equal(queue.complete(correction.original),null);
 queue.propose({id:"c",args:correction});queue.clear();
 assert.equal(queue.complete(correction.original),null);
});
test("feedback tool preserves existing declarations and is deduplicated",()=>{
 const existing={name:"save_friend_memory"};
 const tools=appendLearningFeedbackTool([{functionDeclarations:[existing]}]);
 assert.deepEqual(tools[0].functionDeclarations.map(x=>x.name),[existing.name,LEARNING_FEEDBACK_FUNCTION]);
 assert.deepEqual(appendLearningFeedbackTool(tools),tools);
});
test("friend and teacher opt in; guest tool is explicitly negotiated",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 assert.match(read("web-spa/src/friends/FriendLiveConversation.tsx"),/learningFeedback:true/);
 const teacher=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(teacher,/const mode=isGuidedCourse\|\|isReview\?"practice":intent==="continue"\?"natural":s\.conversationMode/);
 assert.match(teacher,/const quiet=!fortuneKind&&!isRoleplay&&mode==="natural"/);
 assert.match(teacher,/learningFeedback:correctionMode==="silent-card"/);
 assert.match(teacher,/learningFeedback=\{correctionMode==="silent-card"\}/);
 assert.match(read("web-spa/src/live/learningFeedback.mjs"),/Respect explicit requests for no corrections, including cards/);
 assert.match(read("web-spa/src/teacher/TeacherBoardPage.tsx"),/learningFeedback:true/);
 assert.match(read("functions/api/guest/token.js"),/guestLearningFeedbackRequested/);
 assert.match(read("web-spa/src/live/useLiveSession.ts"),/grant\.learningFeedback===true/);
});

test("ordinary teacher, friend and board use silent feedback; guided course retains spoken feedback",()=>{
 assert.match(TEACHER_LEARNING_FEEDBACK_POLICY,/clear error requires one brief spoken correction, even without this tool/);
 assert.match(TEACHER_LEARNING_FEEDBACK_POLICY,/Never start a second reply or repeat the correction after a tool acknowledgement/);
 assert.doesNotMatch(TEACHER_LEARNING_FEEDBACK_POLICY,/use only the tool/);
 assert.match(LEARNING_FEEDBACK_POLICY,/use only the tool, not a spoken recast or explanation/);
 assert.match(LEARNING_FEEDBACK_TOOL.description,/Follow the session's spoken correction policy/);
 assert.doesNotMatch(LEARNING_FEEDBACK_TOOL.description,/never .*verbally explain/);
 const hook=readFileSync(new URL("../web-spa/src/live/useLiveSession.ts",import.meta.url),"utf8");
 assert.match(hook,/feedbackAllowed\?\(memoryConfig\.pageKey==="teacher"&&memoryConfig\.courseTeaching\?TEACHER_LEARNING_FEEDBACK_POLICY:LEARNING_FEEDBACK_POLICY\)/);
});
test("reported school-to-cafe regression is rejected; tense-only repair is accepted",()=>{
 const queue=createLearningFeedbackQueue();
 const original="I go to school today.";
 const wrong={original,corrected:"I went to a new cafe today.",explanation:"Past tense.",type:"grammar"};
 queue.propose({id:"bad",args:wrong});
 assert.equal(queue.complete(original,"英文"),null);
 queue.propose({id:"good",args:{...wrong,corrected:"I went to school today."}});
 assert.equal(queue.complete(original,"英文")?.corrected,"I went to school today.");
 queue.propose({id:"fragment",args:{...wrong,original:"I go",corrected:"I went"}});
 assert.equal(queue.complete(original,"en"),null);
});
test("English grammar repairs preserve content words, quantities and polarity",()=>{
 for(const [a,b] of [["She go to school.","She goes to school."],["I buy some apples.","I bought some apples."],["He is play football.","He is playing football."],["I have two child.","I have two children."]])assert.equal(preservesEnglishGrammarContent(a,b),true,a);
 for(const [a,b] of [["I go to school today.","I went to a new cafe today."],["I like tea.","I like coffee."],["I bought 2 books.","I bought 3 books."],["I do not like tea.","I like tea."]])assert.equal(preservesEnglishGrammarContent(a,b),false,a);
});

test("inline feedback highlights the changed original words without modifying learner text",()=>{
 const original="Yesterday I go home.";
 const mark=feedbackTranscriptMark("Hi! "+original+" It was fun.",correction);
 assert.deepEqual(mark,{before:"Hi! Yesterday I ",marked:"go",after:" home. It was fun."});
 assert.equal(mark.before+mark.marked+mark.after,"Hi! "+original+" It was fun.");
 assert.equal(feedbackTranscriptMark("I went home.",correction),null);
 assert.equal(feedbackTranscriptMark(original+" "+original,correction),null);
 const insertion={...correction,original:"I have reservation.",corrected:"I have a reservation."};
 assert.deepEqual(feedbackTranscriptMark(insertion.original,insertion),{before:"",marked:insertion.original,after:""});
 const natural={...correction,type:"natural"};
 assert.equal(feedbackTranscriptMark(original,natural).marked,original);
 const japanese={...correction,original:"昨日行きます。",corrected:"昨日行きました。"};
 assert.equal(feedbackTranscriptMark(japanese.original,japanese).marked,japanese.original);
});

test("strict auxiliary checks preserve multiple grounded spans without altering transcript",()=>{
 const input="How how how does you like rain?";
 const make=(original,corrected,type="grammar")=>({original,corrected,type,explanation:"Check"});
 const fixes=parseAuxiliaryCorrections(input,[make("does you","do you"),make("How how how","How","natural"),make("rain","snow"),make("you like","you dislike","wording"),make("missing","word","wording")],"en");
 assert.deepEqual(fixes.map(x=>x.original),["How how how","does you"]);
 assert.deepEqual(parseAuxiliaryCorrections("I bought 2 books.",[make("2 books","3 books","wording")],"en"),[]);
 assert.deepEqual(parseAuxiliaryCorrections("I don't like tea.",[make("don't like","like","wording")],"en"),[]);
 assert.deepEqual(parseAuxiliaryCorrections("go go",[make("go","went")],"en"),[]);
 assert.deepEqual(parseAuxiliaryCorrections("school",[make("chool","cold","wording")],"en"),[]);
});
