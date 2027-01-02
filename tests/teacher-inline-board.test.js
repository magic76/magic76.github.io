const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(root+"/web-spa/src/teacher/"+p,"utf8");
const strip=s=>stripTypeScriptTypes(s,{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|(?:async\s+)?function)\b)/g,"");
const api={};
vm.runInNewContext(strip(read("boardProtocol.ts"))+"\n"+strip(read("inlineBoardGate.ts"))+"\n"+strip(read("boardLessons.ts"))+"\n"+strip(read("inlineBoardFallback.ts"))+"\n"+strip(read("targetLanguages.ts"))+"\n"+strip(read("inlineLessonCatalog.ts"))+"\n"+strip(read("inlineLessonEngine.ts"))+"\n"+strip(read("visualReplyJournal.ts"))+"\n"+strip(read("teacherReplyComposer.ts"))+"\n"+strip(read("teacherReplyTemplates.ts"))+"\n"+strip(read("syncTeachingPlan.ts"))+"\n"+strip(read("syncTeachingSpeech.ts"))+"\nObject.assign(api,{newInlineGate,proposeInlineBoard,finishInlineTurn,dismissInlineBoard,observeInlineInput,BOARD_FUNCTION,backupCard,INLINE_BOARD_POLICY,INLINE_FOCUS_FUNCTION,inlineFocusIndex,visualClaim,inlineLessonsFor,findInlineLesson,TARGET_LANGUAGES,startGuidedLesson,guidedCard,guidedPhase,guidedAnswer,guidedAttempt,guidedExplained,guidedCanAdvance,advanceGuidedLesson,guidedPrompt,appendVisualReply,sealVisualReplies,updateVisualReply,discardPendingVisualReplies,visualRepliesAt,teacherReplyTemplates,parseComposerChoice,replyFingerprint,composerPrompt,validateTeachingPlan,planPrompt,playTeachingSegments,focusCount});",{api});
const card=(title="Past tenses",id="past")=>({id,type:"comparison",title,pairs:[{source:"went",target:"finished past"},{source:"have gone",target:"present relevance"}]});
const proposal=(g,now=100,auto=true,c=card())=>api.proposeInlineBoard(g,{name:api.BOARD_FUNCTION,args:{action:"upsert",cards:[c]}},auto,now);
const finish=(g,input="",now=100,auto=true,valid=true,output="")=>api.finishInlineTurn(g,input,valid,auto,now,api.backupCard,output);
const begin=(g,input="Can you help me?")=>api.observeInlineInput(g,input);
test("opening rejects automatic tool; valid tool displays before turn completion without keywords or transcript",()=>{
 const g=api.newInlineGate();assert.equal(proposal(g).error,"opening");
 finish(g,"",101);
 const result=proposal(g,102);
 assert.equal(result.card.id,"past");assert.equal(g.accepted,1);assert.equal(g.completedTurns,1);
 assert.equal(finish(g,"",103),null);assert.equal(g.accepted,1);
});
test("semantic decision is the model's, not the learner keyword regex",()=>{
 const g=api.newInlineGate();begin(g,"Why is that?");
 assert.equal(proposal(g).card.id,"past");assert.equal(g.validCards,1);
 assert.equal(proposal(g,101).error,"already-shown-this-turn");
});
test("one card per turn, no time cooldown, exact duplicate rejected",()=>{
 const g=api.newInlineGate();begin(g);assert.ok(proposal(g,100).card);assert.equal(proposal(g,101,true,card("New","new")).error,"already-shown-this-turn");finish(g,"",102);
 begin(g);assert.ok(proposal(g,103,true,card("New","new")).card);finish(g,"",104);
 begin(g);assert.equal(proposal(g,105,true,card("New","different-id")).error,"duplicate");
 const revised=card("New","new");revised.pairs[0].target="new explanation";
 assert.ok(proposal(g,106,true,revised).card);
});
test("OFF never accepts a manual or late tool call, opt-out respected, reopening has no dismissal cooldown",()=>{
 const g=api.newInlineGate();begin(g);assert.ok(proposal(g,1).card);finish(g,"",2);
 api.dismissInlineBoard(g,10);begin(g,"請打開白板");g.requested=true;
 assert.equal(proposal(g,11,false,card("New","new")).error,"mode-off");finish(g,"",12,false);
 begin(g,"請打開白板");assert.ok(proposal(g,13,true,card("New","new")).card);finish(g,"",14);
 begin(g,"不要使用白板");assert.equal(proposal(g,15,true).error,"learner-opt-out");finish(g,"",16);
 assert.equal(g.outcome,"dismissed");
});
test("invalid cards, OFF rejects even manual requests; ON permits explicit request",()=>{
 const g=api.newInlineGate();begin(g);
 assert.equal(proposal(g,1,true,{id:"empty",type:"comparison",title:"Empty"}).error,"invalid-or-low-value-card");
 assert.equal(proposal(g,2,false).error,"mode-off");
 g.requested=true;assert.equal(proposal(g,3,false).error,"mode-off");
 assert.ok(proposal(g,4,true).card);assert.equal(finish(g,"",5,true),null);assert.equal(g.outcome,"shown");
});
const screenshotSpeech='The "-ed" ending has three sounds. It sounds like a "t" after unvoiced sounds,like a "d" after voiced sounds,and like an "id"syllable after\'t\' or \'d\' sounds.';
test("exact screenshot transcript restores actual curated card even with ASR mismatch, without manual request",()=>{
 const g=api.newInlineGate();begin(g,"Eddie how do I say it?");
 const result=finish(g,"Eddie how do I say it?",100,true,true,screenshotSpeech);
 assert.equal(result.id,"ed-sounds-concept");assert.deepEqual(Array.from(result.pairs,p=>p.source),["/t/","/d/","/ɪd/"]);assert.equal(g.fallbacks,1);
});
test("no generic note automatically, manual explicit notes grounded in actual spoken text",()=>{
 const g=api.newInlineGate();const plain="Present simple describes habits and repeated actions. The third person singular usually takes an s.";
 assert.equal(finish(g,"Good morning",100,true,true,plain),null);
 g.requested=true;assert.equal(finish(g,"",101,true,true,plain).body,plain);
});
test("failed explicit request is observable and no fake card appears",()=>{
 const g=api.newInlineGate();g.requested=true;assert.equal(finish(g,"",100),null);assert.equal(g.outcome,"missing");assert.equal(g.lastReason,"no-matching-card");
 assert.equal(g.events.some(e=>e.reason==="no-matching-card"),true);
});
test("diagnostics are bounded, record rejection reason and never include transcript or card payload",()=>{
 const g=api.newInlineGate();begin(g,"PRIVATE learner text");for(let i=0;i<60;i++)proposal(g,i,false);
 assert.ok(g.events.length<=40);assert.equal(g.reasons["mode-off"],60);
 assert.doesNotMatch(JSON.stringify(g.events),/PRIVATE|Past tenses|went/);
});
test("integration renders from tool callback, keeps rollback and existing standalone board, admin diagnostic gate",()=>{
 const live=read("LivePage.tsx"),gate=read("inlineBoardGate.ts"),ui=read("InlineTeacherBoard.tsx");
 assert.match(gate,/INLINE_TEACHER_BOARD_ENABLED=true/);
 assert.match(live,/useTeacherMemory\(profile\.id,s\.targetLanguage,[^;]+,inlineBoard,memoryCheckpointRef\)/);
 assert.match(live,/\.\.\.memory\.config,onToolsUnavailable:inlineBoard\.onToolsUnavailable/);
 const memory=fs.readFileSync(root+"/web-spa/src/teacher/useTeacherMemory.ts","utf8");
 assert.match(memory,/tools:enabled\?\[\.\.\.\(board\.tools\|\|\[\]\),\.\.\.FRIEND_MEMORY_TOOLS\]:board\.tools/);
 assert.match(memory,/:board\.onToolCall\(call\)/);
 assert.match(live,/onLearnerTranscript:inlineBoard\.observe/);
 assert.match(ui,/if\(result\.card\)\{show\(result\.card\)/);
 assert.match(ui,/tools:enabled\?\[\{functionDeclarations:\[RENDER_REPLY_DECLARATION/);
 assert.doesNotMatch(ui,/modeRef|modePending|setModeState/);
 assert.doesNotMatch(live,/navigate\("\/teacher\/board"\)/);
 const shared=fs.readFileSync(root+"/web-spa/src/lib/adminDisplayAccess.ts","utf8");
 assert.match(ui,/fetchAdminDisplayAccess\(\)\.then\(allowed=>\{if\(!controller\.signal\.aborted\)setAdmin\(allowed\)\}/);
 assert.match(shared,/fetch\("\/api\/usage\/admin"/);
 assert.match(shared,/typeof value\?\.admin!=="boolean"/);
 assert.match(shared,/return value\.admin/);
 assert.match(ui,/admin&&/);
 assert.ok(Buffer.byteLength(live)<26000);
});

test("spoken teaching is primary; optional display material is early, not interactive",()=>{
 assert.match(api.INLINE_BOARD_POLICY,/CALL update_teaching_board/);
 assert.match(api.INLINE_BOARD_POLICY,/optional display-only material/);
 assert.match(api.INLINE_BOARD_POLICY,/Never delay or repeat your explanation/);
 assert.match(api.INLINE_BOARD_POLICY,/Skip the tool for greetings/);
});
test("each supported learning language has distinct curated lesson content; unknown languages never fall back to English",()=>{
 assert.ok(api.inlineLessonsFor("英文").length>=20);
 for(const lang of api.TARGET_LANGUAGES){
  const items=api.inlineLessonsFor(lang.value);
  assert.ok(items.length>0,lang.value);
  assert.ok(items.every(l=>l.language===lang.code&&l.cards.length>0));
  assert.deepEqual(Array.from(api.inlineLessonsFor(lang.code),l=>l.id),Array.from(items,l=>l.id));
  for(const l of items)for(const c of l.cards)for(const q of c.questions){
   assert.ok(q.answerIndex>=0&&q.answerIndex<q.options.length);
   assert.equal(new Set(q.options).size,q.options.length);
  }
 }
 assert.equal(api.inlineLessonsFor("unknown").length,0);
 assert.equal(api.findInlineLesson("日文","ed-sounds"),undefined);
 assert.match(api.findInlineLesson("日文","ja-particles").cards[0].pairs[0].source,/は/);
 assert.match(api.findInlineLesson("韓文","ko-particles").cards[0].pairs[0].source,/은/);
 assert.equal(api.backupCard("ed ending",screenshotSpeech,false,"","ja"),null);
});
test("guided curriculum progresses deterministically without a tool; quiz and practice require learner actions",()=>{
 const l=api.findInlineLesson("日文","ja-particles");
 let s=api.startGuidedLesson(l);
 assert.equal(api.guidedCard(s).id,"ja-particles-rule");assert.equal(api.advanceGuidedLesson(s),null);
 s=api.advanceGuidedLesson(api.guidedExplained(s,true));assert.equal(api.guidedPhase(s),"examples");
 s=api.advanceGuidedLesson(api.guidedExplained(s,true));assert.equal(api.guidedPhase(s),"quiz");
 s=api.guidedExplained(s,true);assert.equal(api.guidedCanAdvance(s),false);
 assert.doesNotMatch(api.guidedPrompt(s,"日文"),/answerIndex|marks the questioned subject/);
 const first=s;s=api.guidedAnswer(s,0,8);assert.equal(s,first);
 s=api.guidedAnswer(s,0,1);assert.equal(s.correct,1);assert.equal(api.guidedAnswer(s,0,0),s);
 s=api.advanceGuidedLesson(s);assert.equal(api.guidedPhase(s),"practice");
 s=api.guidedExplained(s,true);assert.equal(api.guidedCanAdvance(s),false);
 assert.equal(api.guidedAttempt(s,"再說一次"),s);
 s=api.guidedAttempt(s,"私は学生です。");assert.equal(api.guidedCanAdvance(s),true);
 s=api.advanceGuidedLesson(s);assert.equal(api.guidedPhase(s),"recap");assert.match(api.guidedPrompt(s,"日文"),/1 correct out of 1/);
 assert.equal(api.advanceGuidedLesson(api.guidedExplained(s,true)),null);
});
test("guided lesson launch uses local card independent of tool result and tools cannot change curriculum",()=>{
 const ui=read("InlineTeacherBoard.tsx"),live=read("LivePage.tsx");
 assert.match(ui,/syncGuided\(next\);show\(guidedCard\(next\)\)/);
 assert.match(ui,/if\(guidedRef\.current\).*guided-curriculum/);
 assert.match(ui,/guidedCanAdvance\(board\.guided\)/);
 assert.match(live,/useInlineTeacherBoard\(!isRoleplay&&!fortuneKind&&\(!course\|\|isGuidedCourse\),s\.targetLanguage/);
 assert.match(live,/const showVisual=inlineBoard\.enabled&&\(!!geminiKey\(\)\|\|granted&&visualGranted\)/);
 assert.match(live,/setVisualGranted\(grant\.teacherVisual===visualMode\)/);
 assert.match(ui,/schema:4,renderReply:\{\.\.\.directStats\.current,entries:directRef\.current\.length\},model:wire\.current\.model/);
 assert.match(live,/onToolDiagnostics:inlineBoard\.diagnostics/);
});

test("mode prompt is explicit, focus accepts only current valid item, not quiz answers",()=>{
 assert.match(api.INLINE_BOARD_POLICY,/always available/);
 assert.match(api.INLINE_BOARD_POLICY,/Never say you displayed/);
 const c={...card(),points:[],questions:[],body:""};
 assert.equal(api.inlineFocusIndex(c,{cardId:c.id,index:1}),1);
 assert.equal(api.inlineFocusIndex(c,{cardId:"old",index:1}),null);
 assert.equal(api.inlineFocusIndex(c,{cardId:c.id,index:-1}),null);
 assert.equal(api.inlineFocusIndex(c,{cardId:c.id,index:2}),null);
 assert.equal(api.inlineFocusIndex({...c,type:"quiz"},{cardId:c.id,index:0}),null);
});
test("visual replies stay in caption thread, no mode or button is required",()=>{
 const ui=read("InlineTeacherBoard.tsx"),live=read("LivePage.tsx");
 const bubble=fs.readFileSync(root+"/web-spa/src/friends/FriendCallBubbleList.tsx","utf8");
 const hook=fs.readFileSync(root+"/web-spa/src/live/useLiveSession.ts","utf8");
 assert.match(live,/<FriendCallControls live=\{live\}/);
 assert.doesNotMatch(ui,/inline-board-mode-button|modeRef|modePending|syncMode/);
 assert.match(ui,/if\(!board\.enabled\)return undefined/);
 assert.doesNotMatch(live,/<InlineTeacherBoard board=/);
 assert.match(live,/onVisualTurnComplete:inlineBoard\.finish/);
 assert.match(hook,/if\(!grant\|\|guestVisualAllowed\)configRef\.current\.onVisualTurnComplete\?\.\(turn,/);
 assert.match(live,/visualReply=\{showVisual\?visualReplyProps/);
 assert.match(hook,/attempt\.captionOffset\+currentCaptionsRef\.current\.length-1/);
 assert.match(bubble,/visualReply\?\.render\(turn\.index\)/);
 assert.match(bubble,/visualReply\?\.render\("stream"\)/);
 assert.match(bubble,/if\(!followRef\.current\)return/);
 assert.match(ui,/board\.markRendered\(entryId\)/);
 assert.match(ui,/board\.missingTurn/);
});
test("journal attaches a streaming card to the actual completed caption index and retains old answers",()=>{
 let j=api.appendVisualReply([],1,card());
 assert.equal(api.visualRepliesAt(j,"stream").length,1);
 j=api.sealVisualReplies(j,5);
 assert.equal(api.visualRepliesAt(j,"stream").length,0);
 assert.equal(api.visualRepliesAt(j,5)[0].id,1);
 j=api.updateVisualReply(j,1,{answers:{"past:0":1}});
 j=api.appendVisualReply(j,2,card("Next","past"));
 j=api.sealVisualReplies(j,6);
 assert.equal(api.visualRepliesAt(j,5)[0].answers["past:0"],1);
 assert.equal(api.visualRepliesAt(j,6)[0].id,2);
 j=api.appendVisualReply(j,3,card("Interrupted","interrupt"));
 assert.equal(api.discardPendingVisualReplies(j).length,2);
 assert.equal(api.discardPendingVisualReplies(j,3).length,3);
});
test("timeline, steps, dialogue and flashcards validated as rich visual replies",()=>{
 for(const type of ["timeline","steps","dialogue","flashcard"]){
  const g=api.newInlineGate();begin(g);
  const points=[{label:"Past",note:"Before"},{label:"Now",note:"Present"}];
  const result=proposal(g,100,true,{...card(),type,points});
  assert.ok(result.ok,type);
  assert.equal(result.card.type,type);
  if(type==="timeline"||type==="steps")assert.equal(result.card.points.length,2);
 }
});

test("exact November 28 screenshot display-only claim yields real -ed teaching card",()=>{
 const g=api.newInlineGate();
 const claim="Yes, I'm using the teaching board to show you the rules visually. You can see the breakdown of -ed endings right here on the screen.";
 const result=finish(g,"那你有视觉教学方式让我知道吗?",100,true,true,claim);
 assert.equal(result?.id,"ed-sounds-concept");
 assert.deepEqual(Array.from(result.pairs,p=>p.source),["/t/","/d/","/ɪd/"]);
 assert.equal(g.outcome,"shown");assert.equal(g.toolCalls,0);
});
test("display claim without teaching content is not a successful visual reply",()=>{
 const g=api.newInlineGate();
 assert.equal(finish(g,"Can you show me a visual aid?",100,true,true,"Yes, you can see the whiteboard on the screen."),null);
 assert.equal(g.outcome,"missing");assert.equal(g.fallbacks,0);
});
test("visual followup preserves earlier explanation, does not copy a claim into material",()=>{
 const g=api.newInlineGate();
 const plain="Present simple describes habits and repeated actions. The third person singular usually takes an s.";
 finish(g,"How does present simple work?",100,true,true,plain);
 const result=finish(g,"那你有視覺教學嗎?",200,true,true,"Yes, look at the teaching board on the screen.");
 assert.equal(result?.body,plain);
 assert.equal(g.lastOutput,plain);
});
test("no persistent opt-out; the next eligible teaching turn can produce a card",()=>{
 const g=api.newInlineGate();finish(g,"不要使用白板",100,true,true,"Okay.");
 begin(g,"Please explain the grammar rule.");assert.ok(proposal(g,101).card);
});
test("language-specific fallback only uses spoken material outside English",()=>{
 const result=api.backupCard("文法規則","日本語の助詞は文の中で役割を示します。は話題を示し、が主語を示すことがあります。これは使い分けるときに重要です。",false,"","ja");
 assert.equal(result?.type,"steps");
 assert.match(result.points[0].note,/日本語/);
});

const latestClaim="I have updated the board to show the three different ways we pronounce the '-ed'ending, along with examples for each rule.";
test("exact 13:44 screenshot: plain board and joined ASR suffix recover real material",()=>{
 const g=api.newInlineGate();
 const result=finish(g,"讓我有一個比較友善的 UI。",100,true,true,latestClaim);
 assert.equal(result?.id,"ed-sounds-concept");
 assert.deepEqual(Array.from(result.pairs,p=>p.source),["/t/","/d/","/ɪd/"]);
});
test("each visible reply has a template; render fallback works without any tool or completion callback",()=>{
 const turns=[{input:"Hello",output:"Hi, how are you?"},{input:"讓我有一個比較友善的 UI。",output:latestClaim}];
 const result=api.teacherReplyTemplates(turns,{},[],"en");
 assert.equal(result.get(0).kind,"text");
 assert.equal(result.get(1).kind,"material");assert.equal(result.get(1).source,"caption");
 assert.equal(result.get(1).card.id,"ed-sounds-concept");
 const pending=api.teacherReplyTemplates(turns.slice(0,1),turns[1],[],"en");
 assert.equal(pending.get("stream").card.id,"ed-sounds-concept");
 assert.equal(api.teacherReplyTemplates(turns,turns[1],[],"en").has("stream"),false);
 const actual=api.appendVisualReply([],1,{...card(),points:[],questions:[],body:""});
 const journal=api.sealVisualReplies(actual,1);
 assert.equal(api.teacherReplyTemplates(turns,{},journal,"en").get(1).source,"journal");
 assert.equal(api.teacherReplyTemplates(turns,{},[],"ja").get(1).kind,"missing");
 assert.equal(api.teacherReplyTemplates([{input:"不要使用白板",output:latestClaim}],{},[],"en").get(0).kind,"text");
});
test("actual React reply markup includes caption-derived teaching card before suggestions without any tool result",async()=>{
 const {createServer}=await import("vite");
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const server=await createServer({configFile:path.join(root,"vite.web.config.ts"),server:{middlewareMode:true,watch:null},appType:"custom",logLevel:"silent"});
 try{
  const {visualReplyProps}=await server.ssrLoadModule("/src/teacher/InlineTeacherBoard.tsx");
  const {FriendCallBubbleList}=await server.ssrLoadModule("/src/friends/FriendCallBubbleList.tsx");
  const turns=[{input:"Hello",output:"Hi, how are you?"},{input:"讓我有一個比較友善的 UI。",output:latestClaim}];
  const board={enabled:true,journal:[],delivery:"idle",missingTurn:null,latestReplyTurn:null,activeEntry:null,guided:null,focus:-1,request:()=>false};
  const visualReply=visualReplyProps(board,true,()=>false,true,turns,"","","英文");
  const html=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{name:"Lina",turns,input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[],historicalTranslations:new Map(),suggestions:[{text:"A suggestion",translation:""}],suggestionsEnabled:true,translationEnabled:false,needTranslation:false,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x,visualReply}));
  assert.match(html,/data-reply-template="text"/);
  assert.match(html,/data-reply-template="material"/);
  assert.match(html,/data-visual-source="caption"/);
  assert.match(html,/data-kind="comparison"/);
  assert.match(html,/\/ɪd\//);
  // P0: the teaching card stays before its reply-hints affordance, but
  // the suggestion itself is intentionally absent until the learner opens it.
  const material=html.indexOf('data-reply-key="1" data-reply-template="material"');
  const comparison=html.indexOf('data-kind="comparison"',material);
  const hint=html.indexOf('class="friend-bubble-assist-toggle"',comparison);
  assert.ok(material>=0&&comparison>material&&hint>comparison,"caption-derived material precedes the hint toggle");
  assert.match(html,/<button[^>]*class="friend-bubble-assist-toggle"[^>]*aria-expanded="false"[^>]*>/);
  assert.equal((html.match(/class="friend-bubble-assist-toggle"/g)||[]).length,1,"only the latest reply offers suggestions");
  assert.doesNotMatch(html,/A suggestion|class="friend-bubble-suggestions"/,"suggestions must be closed initially");
  const choice=api.parseComposerChoice({kind:"material",card:{type:"vocabulary",title:"Semantic material",pairs:[{source:"walked",target:"走路",pronunciation:"/wɔːkt/"},{source:"played",target:"玩",pronunciation:"/pleɪd/"}]}});
  const decisions={1:{fingerprint:api.replyFingerprint(turns[1]),status:"ready",choice}};
  const {conversationPronunciationFinding}=await server.ssrLoadModule("/src/teacher/pronunciationFeedback.ts");
  const note={kind:"table",columns:3,parts:["Word","Syllables / IPA","Assessment / guidance","beach","[beach]\n/biːtʃ/","REFINE\nLengthen the vowel."]};
  const utterance="I went to the beach.";
  assert.equal(conversationPronunciationFinding(note,utterance,true)?.word,"beach");
  for(const [input,voice] of [[utterance,false],["I went home.",true],["beach beach",true]])assert.equal(conversationPronunciationFinding(note,input,voice),null);
  assert.equal(conversationPronunciationFinding({...note,parts:[...note.parts.slice(0,5),"UNCERTAIN\nNot clear."]},utterance,true),null);
  const chatTurns=[{input:utterance,output:"Did you swim?"}];
  const chatBoard={...board,conversationFeedback:true,directReplies:[{id:1,turn:0,blocks:[note]}]};
  const chatVisual=visualReplyProps(chatBoard,true,()=>false,true,chatTurns,"","","英文",undefined,true);
  assert.equal(chatVisual.learnerPronunciation(0)?.word,"beach");
  assert.equal(chatVisual.keys.includes(0),false,"a silent learner note is not teacher material");
  const chatHtml=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{inlineLearning:true,name:"Lina",turns:chatTurns,input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[],historicalTranslations:new Map(),suggestions:[],suggestionsEnabled:false,translationEnabled:false,needTranslation:false,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x,visualReply:chatVisual}));
  assert.match(chatHtml,/friend-bubble-user[\s\S]*teacher-inline-pronunciation[\s\S]*friend-bubble-ai/);
  assert.doesNotMatch(chatHtml,/teacher-semantic-table/);
  // Teacher assistance is an icon-only pair inside one group for completed and streaming replies.
  const assistProps={inlineLearning:true,name:"Lina",turns:[{id:"assist-1",output:"Previous reply"},{id:"assist-2",output:"Latest reply"}],input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[{kind:"text",value:"Streaming translation"}],historicalTranslations:new Map([["assist-1",[{kind:"text",value:"Old translation"}]],["assist-2",[{kind:"text",value:"New translation"}]]]),suggestions:[{text:"Try this answer",translation:"提示"}],suggestionsEnabled:true,translationEnabled:true,needTranslation:true,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x};
  for(const output of ["","Streaming reply"]){
   const rendered=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{...assistProps,output}));
   const actions=[...rendered.matchAll(/<button[^>]*class="friend-bubble-assist-toggle"[^>]*>[\s\S]*?<\/button>/g)].map(match=>match[0]);
   assert.equal(actions.length,output?4:3);
   for(const action of actions){assert.match(action,/aria-label="[^"]+"[^>]*title="[^"]+"[^>]*aria-expanded="false"/);assert.match(action,/<svg[^>]*aria-hidden="true"/);assert.doesNotMatch(action,/<span>/)}
   assert.match(rendered,/<div class="teacher-inline-assists">(?:(?!<\/section>)[\s\S])*?data-assist="translation"(?:(?!<\/section>)[\s\S])*?data-assist="hints"/);
   assert.equal(actions.filter(action=>action.includes('data-assist="hints"')).length,1);
   assert.doesNotMatch(rendered,/Old translation|New translation|Streaming translation|Try this answer/);
  }
  // Teacher identity survives the streaming-to-completed handoff; only the playing reply pulses.
  const avatar=React.createElement("img",{src:"/teacher.webp",alt:""});
  const bubbleProps={...assistProps,speakerAvatar:avatar,input:"My current words",turns:[{id:"a",input:"My old words",output:"Previous reply"},{id:"b",output:"Latest reply"}]};
  const renderBubbles=(props)=>renderToStaticMarkup(React.createElement(FriendCallBubbleList,{...bubbleProps,...props}));
  const streamHtml=renderBubbles({output:"Streaming reply",speaking:true});
  const avatarCount=html=>(html.match(/class="friend-caption-avatar teacher-call-caption-avatar"/g)||[]).length;
  const speakingCount=html=>(html.match(/data-speaking="true"/g)||[]).length;
  assert.equal(avatarCount(streamHtml),3);
  assert.equal(speakingCount(streamHtml),1);
  assert.match(streamHtml,/data-speaking="true"[^>]*>[\s\S]*?Streaming reply/);
  const completedHtml=renderBubbles({output:"Latest reply",speaking:true});
  assert.equal(avatarCount(completedHtml),2);
  assert.equal(speakingCount(completedHtml),1);
  assert.match(completedHtml,/data-speaking="true"[^>]*>[\s\S]*?<button[^>]*class="live-caption-word">Latest<\/button> <button[^>]*class="live-caption-word">reply<\/button>/);
  assert.doesNotMatch(completedHtml,/live-word-pill/,"a completed turn does not save or show a tip until a word is picked");
  const idleHtml=renderBubbles({output:"Latest reply",speaking:false});
  assert.equal(avatarCount(idleHtml),2);
  assert.equal(speakingCount(idleHtml),0);
  assert.doesNotMatch(idleHtml,/>You<|Recognizing/);
  assert.match(idleHtml,/>My old words<\/p>/);
  assert.match(idleHtml,/>My current words<\/p>/);
  assert.match(renderBubbles({input:"",recognizingPending:true}),/role="status" class="friend-caption-pending">Recognizing/);
  for(const output of ["Streaming reply","Latest reply",""]){
   const teacherHtml=renderBubbles({speakerAvatar:undefined,compactSpeaker:true,output,speaking:!!output});
   assert.equal(avatarCount(teacherHtml),0,"teacher completed and streaming bubbles have no repeat portrait");
   assert.doesNotMatch(teacherHtml,/teacher\.webp|>You<|Recognizing/);
   assert.match(teacherHtml,/<small>Lina<\/small>/);
   assert.match(teacherHtml,/>My old words<\/p>/);
   assert.match(teacherHtml,/data-assist="hints"/);
  }
  const openingWithoutPortrait=renderBubbles({speakerAvatar:undefined,compactSpeaker:true,output:"",input:"",turns:[]});
  assert.equal(avatarCount(openingWithoutPortrait),0);
  assert.match(openingWithoutPortrait,/<small>Lina<\/small>[\s\S]*?>Waiting</);
  const friendHtml=renderBubbles({speakerAvatar:undefined,output:"Streaming reply",speaking:true});
  assert.equal(avatarCount(friendHtml),0);
  assert.match(friendHtml,/You · Recognizing/);
  const {formatCaptionMarkdown}=await server.ssrLoadModule("/src/live/CaptionMarkdown.tsx");
  const markdown="### Topic\n**Useful** words\n- First\n- Second\n1. One\n2. Two\n<script>alert(1)</script>";
  const formatted=renderToStaticMarkup(formatCaptionMarkdown(markdown,"en"));
  assert.match(formatted,/<h4>Topic<\/h4>/);
  assert.match(formatted,/<strong>Useful<\/strong>/);
  assert.match(formatted,/<ul><li>First<\/li><li>Second<\/li><\/ul>/);
  assert.match(formatted,/<ol><li>One<\/li><li>Two<\/li><\/ol>/);
  assert.match(formatted,/&lt;script&gt;/);assert.doesNotMatch(formatted,/<script>/);
  assert.equal(formatCaptionMarkdown("Ordinary speech","en"),null);
  const fallbackMarkdown=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{...assistProps,speakerAvatar:React.createElement("img",{alt:""}),turns:[{output:markdown}],output:""}));
  assert.match(fallbackMarkdown,/<h4><button[^>]*class="live-caption-word">Topic<\/button><\/h4>/);
  const {LiveCaptionText}=await server.ssrLoadModule("/src/teacher/PassiveTeacherReply.tsx");
  for(const structured of [true,false]){
   const visualMarkdown=renderToStaticMarkup(React.createElement(LiveCaptionText,{text:markdown,language:"en",structured,completed:true}));
   assert.match(visualMarkdown,/<h4>Topic<\/h4>/);assert.doesNotMatch(visualMarkdown,/<script>/);
  }
  const assistCss=fs.readFileSync(root+"/web-spa/src/friends/friendCallBubbles.css","utf8");
  assert.match(assistCss,/\.teacher-call-caption-avatar\[data-speaking="true"\]\{[^}]*animation:teacher-caption-speaking/);
  assert.match(assistCss,/@media\(prefers-reduced-motion:reduce\)\{\.friend-chat-bubbles \.teacher-call-caption-avatar\[data-speaking="true"\]\{animation:none\}/);
  assert.match(assistCss,/\.teacher-inline-assists\{display:flex;flex-wrap:wrap;justify-content:flex-end/);
  assert.match(assistCss,/\.teacher-inline-assists>:is\(\.friend-bubble-assist,\.teacher-inline-hints\)\{display:contents\}/);
  assert.match(assistCss,/\.teacher-inline-assists \.friend-bubble-assist-toggle\[data-assist\]\{[^}]*width:44px;height:44px/);
  const composed=visualReplyProps(board,true,()=>false,true,turns,"","","英文",decisions);
  const aiHtml=renderToStaticMarkup(composed.render(1));
  assert.match(aiHtml,/data-visual-source="composer"/);
  assert.match(aiHtml,/Semantic material/);
  assert.match(aiHtml,/data-kind="vocabulary"/);
  const {parseLiveReply,appendDirectReply,sealDirectReply,discardDirectReply,directReplyAt,resolveDirectReplyCompletion,closeDeferredReply,RENDER_REPLY_DECLARATION,LIVE_RENDER_POLICY}=await server.ssrLoadModule("/src/teacher/liveReplyLayout.ts");
  const actual="First, use in for a space. For example, in the room. Next, use on for a surface.";
  const blocks=parseLiveReply({blocks:[{kind:"heading",parts:["Airport vocabulary"]},{kind:"table",columns:2,parts:["Boarding pass","登機證","Immigration","入境審查"]},{kind:"quote",parts:["Please show your boarding pass."]}]});
  assert.ok(blocks);assert.equal(RENDER_REPLY_DECLARATION.name,"render_reply");assert.match(LIVE_RENDER_POLICY,/CALL render_reply once early/);
  assert.ok(parseLiveReply({blocks:[{kind:"steps",parts:["Mix flour and water.","Knead dough."]},{kind:"formula",parts:["x < 5"]}]}));
  for(const invalid of [null,{blocks:[]},{blocks:[{kind:"html",parts:["bad"]}]},{blocks:[{kind:"table",columns:3,parts:["a","b"]}]},{blocks:[{kind:"paragraph",parts:["a","b"]}]},{blocks:[{kind:"paragraph",parts:["Plain conversational reply"]}]},{blocks:[{kind:"heading",parts:["Title"]},{kind:"paragraph",parts:["Only prose"]}]},{blocks:[{kind:"quote",parts:[42]}]}])assert.equal(parseLiveReply(invalid),null);
  assert.ok(parseLiveReply({blocks:[{kind:"heading",parts:["Quick tip"]},{kind:"paragraph",parts:["Compare these two forms:"]},{kind:"list",parts:["went — finished past","have gone — present relevance"]}]}));
  const {liveExerciseMessage}=await server.ssrLoadModule("/src/teacher/liveReplyLayout.ts");
  const {LiveReplyLayout}=await server.ssrLoadModule("/src/teacher/PassiveTeacherReply.tsx");
  const extra=[{kind:"sentence_parts",parts:["I","Subject","eat","Verb"]},{kind:"pronunciation",parts:["re","unstressed","CORD","stressed"]},{kind:"word_tree",parts:["un-","prefix","happy","root"]},{kind:"correction",parts:["I goes","I go"]},{kind:"timeline",parts:["Past","went","Now","go"]},{kind:"quiz",parts:["Choose the verb","go","went"]}];
  const newBlocks=parseLiveReply({blocks:extra});assert.ok(newBlocks);
  const nativeHtml=renderToStaticMarkup(React.createElement(LiveReplyLayout,{blocks:newBlocks,english:true}));
  for(const kind of extra.map(b=>b.kind==="correction"?"usage":b.kind))assert.match(nativeHtml,new RegExp('data-kind="'+kind+'"'));
  const report=parseLiveReply({blocks:[{kind:"correction",parts:["bring the coffee to my friend","The coffee travels to them. For ‘for’, point to the person it’s meant to help."]}]});
  const reportHtml=renderToStaticMarkup(React.createElement(LiveReplyLayout,{blocks:report,english:false}));
  assert.match(reportHtml,/用法對照/);
  assert.match(reportHtml,/bring the coffee to my friend/);
  assert.match(reportHtml,/The coffee travels to them/);
  assert.doesNotMatch(reportHtml,/錯誤|正確|teacher-semantic-correction/);
  assert.match(nativeHtml,/<button[^>]*disabled/);
  const fill=parseLiveReply({blocks:[{kind:"fill_blank",parts:["I ___ home."]}]});assert.ok(fill);
  assert.match(renderToStaticMarkup(React.createElement(LiveReplyLayout,{blocks:fill})),/<input[^>]*disabled/);
  for(const invalid of [{kind:"sentence_parts",parts:["I"]},{kind:"pronunciation",parts:["a","b","c"]},{kind:"timeline",parts:["Now","go"]},{kind:"correction",parts:["same","same"]},{kind:"quiz",parts:["Question","yes","YES"]},{kind:"quiz",parts:["Question","only"]},{kind:"fill_blank",parts:["No blank"]}])assert.equal(parseLiveReply({blocks:[invalid]}),null);
  assert.equal(parseLiveReply({blocks:[extra[5],{kind:"fill_blank",parts:["I ___ home."]}]}),null);
  const exerciseEntry={id:99,turn:1,blocks:newBlocks};
  assert.match(liveExerciseMessage([exerciseEntry],99,1,"go"),/LEARNER EXERCISE ANSWER/);
  assert.equal(liveExerciseMessage([exerciseEntry],99,1,"other"),null);
  assert.equal(liveExerciseMessage([exerciseEntry],99,0,"go"),null);
  assert.equal(liveExerciseMessage([{...exerciseEntry,turn:null}],99,1,"go"),null);
  assert.equal(liveExerciseMessage([{...exerciseEntry,standaloneBefore:0}],99,1,"go"),null);
  assert.equal(liveExerciseMessage([{...exerciseEntry,answer:"go"}],99,1,"go"),null);
  assert.equal(liveExerciseMessage([exerciseEntry,{id:100,turn:null,blocks:fill}],99,1,"go"),null);
  assert.match(liveExerciseMessage([{id:100,turn:2,blocks:fill}],100,2,"went"),/went/);
  assert.equal(liveExerciseMessage([{id:100,turn:2,blocks:fill}],100,2,"x".repeat(241)),null);
  const direct=appendDirectReply([],1,blocks);assert.ok(direct);
  assert.equal(appendDirectReply(direct,2,blocks),null);
  assert.equal(directReplyAt(direct,"stream").id,1);
  assert.equal(discardDirectReply(direct).length,0);
  const directSealed=sealDirectReply(direct,0);
  assert.equal(directReplyAt(directSealed,0).id,1);
  assert.equal(discardDirectReply(directSealed).length,1);
  assert.ok(appendDirectReply(directSealed,2,blocks));
  // Regression: Gemini Live acknowledged render_reply, React committed, and
  // a tool-only turn completion arrived before the actual spoken reply.
  const toolOnly=resolveDirectReplyCompletion(direct,{hasValidOutput:false,output:""},null,null);
  assert.equal(toolOnly.action,"defer");assert.equal(toolOnly.wait.anchor,null);
  assert.equal(directReplyAt(direct,"stream").id,1);
  const inputOnly=resolveDirectReplyCompletion(direct,{hasValidOutput:false,output:""},0,toolOnly.wait);
  assert.equal(inputOnly.action,"defer");assert.equal(inputOnly.wait.anchor,0);
  const realSpeech=resolveDirectReplyCompletion(direct,{hasValidOutput:true,output:actual},1,inputOnly.wait);
  assert.equal(realSpeech.action,"seal");assert.equal(realSpeech.index,1);
  assert.equal(directReplyAt(sealDirectReply(direct,realSpeech.index),1).id,1);
  assert.equal(directReplyAt(closeDeferredReply(direct,inputOnly.wait),0).id,1);
  const archived=closeDeferredReply(direct,toolOnly.wait,0);
  assert.equal(archived.length,1);assert.equal(archived[0].standaloneBefore,0);
  assert.equal(directReplyAt(archived,"stream"),undefined);
  assert.equal(discardDirectReply(archived).length,1);
  assert.equal(sealDirectReply(archived,7)[0].turn,null);
  const later=appendDirectReply(archived,2,blocks);assert.ok(later);assert.equal(later.length,2);
  assert.equal(directReplyAt(later,"stream").id,2);
  assert.equal(resolveDirectReplyCompletion(direct,{hasValidOutput:true,output:""},null,inputOnly.wait).index,0);
  assert.equal(resolveDirectReplyCompletion(directSealed,{hasValidOutput:true,output:actual},2,null).action,"none");
  assert.match(read("InlineTeacherBoard.tsx"),/if\(!turn\.hasValidOutput&&!turn\.output\?\.trim\(\)\)return/);
  assert.match(read("InlineTeacherBoard.tsx"),/render-reply-sealed-visual-only/);

  const streaming=visualReplyProps({...board,directReplies:direct,markRendered:()=>{}},true,()=>false,true,[],"Airport","","英文",undefined,true);
  assert.deepEqual(Array.from(streaming.keys),["stream"]);
  const structured=renderToStaticMarkup(streaming.render("stream"));
  assert.match(structured,/data-visual-source="live-tool"/);assert.match(structured,/<table>/);assert.match(structured,/Boarding pass/);
  assert.doesNotMatch(structured,/<button|<input|<form/);
  assert.match(renderToStaticMarkup(streaming.renderCaption(actual,"en","stream")),/teacher-live-spoken/);
  const completedCaption=visualReplyProps({...board,directReplies:directSealed,markRendered:()=>{}},true,()=>false,true,[{input:"Airport",output:actual}],"","","英文",undefined,true);
  assert.deepEqual(Array.from(completedCaption.keys),[0]);
  assert.match(renderToStaticMarkup(completedCaption.render(0)),/<table>/);
  const completedTranscript=renderToStaticMarkup(completedCaption.renderCaption(actual,"en",0));
  assert.match(completedTranscript,/<div class="teacher-reply-transcript" data-caption-layout="text">/);
  assert.ok(completedTranscript.includes(actual),"the full spoken original stays visible after completion");
  assert.doesNotMatch(completedTranscript,/<details|<summary|\shidden(?:[\s=>])/);
  const completedBubble=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{name:"Lina",turns:[{id:"native-0",input:"Airport",output:actual}],input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[],historicalTranslations:new Map([["native-0",[{kind:"text",value:"翻譯測試"}]]]),suggestions:[],suggestionsEnabled:false,translationEnabled:true,needTranslation:true,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x,visualReply:completedCaption}));
  const transcriptWithText=completedBubble.replace(/<button[^>]*class="live-caption-word"[^>]*>([^<]*)<\/button>/g,"$1");
  assert.match(completedBubble,/<button[^>]*class="live-caption-word">First<\/button>/);
  const nativeCard=transcriptWithText.indexOf('data-visual-source="live-tool"');
  const visibleOriginal=transcriptWithText.indexOf(actual);
  const translationToggle=transcriptWithText.indexOf('class="friend-bubble-assist-toggle"');
  assert.ok(nativeCard>=0&&visibleOriginal>nativeCard&&translationToggle>visibleOriginal,"card, original and translation action retain their order");
  assert.equal(transcriptWithText.split(actual).length-1,1,"the original is not duplicated");
  assert.match(completedBubble,/<button[^>]*class="friend-bubble-assist-toggle"[^>]*aria-expanded="false"/);
  assert.doesNotMatch(completedBubble,/翻譯測試|<details class="teacher-reply-transcript"/);
  // Actual bubble rendering: an acknowledged tool-only reply survives delayed
  // learner transcription and remains before subsequent speech, without being
  // attached to that speech or preventing another tool call.
  const laterTurns=[{input:"New learner question",output:"Later spoken response"}];
  const archivedVisual=visualReplyProps({...board,directReplies:archived,markRendered:()=>{}},true,()=>false,true,laterTurns,"","","英文",undefined,true);
  assert.equal(archivedVisual.keys.length,0);assert.equal(archivedVisual.standalone.length,1);
  const archivedHtml=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{name:"Lina",turns:laterTurns,input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[],historicalTranslations:new Map(),suggestions:[],suggestionsEnabled:false,translationEnabled:false,needTranslation:false,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x,visualReply:archivedVisual}));
  assert.match(archivedHtml,/data-reply-key="visual-1"/);
  assert.ok(archivedHtml.indexOf("Boarding pass")<archivedHtml.indexOf("New learner question"));
  assert.equal((archivedHtml.match(/data-visual-source="live-tool"/g)||[]).length,1);
  const emptyHtml=renderToStaticMarkup(React.createElement(FriendCallBubbleList,{name:"Lina",turns:[],input:"",output:"",source:"en",nativeLanguage:"zh-TW",translationRows:[],historicalTranslations:new Map(),suggestions:[],suggestionsEnabled:false,translationEnabled:false,needTranslation:false,speaking:false,waitingText:"Waiting",youLabel:"You",recognizingLabel:"Recognizing",recognizedLabel:"Recognized",translateStatus:x=>x,visualReply:archivedVisual}));
  assert.match(emptyHtml,/Boarding pass/);assert.doesNotMatch(emptyHtml,/>Waiting</);
  assert.match(read("InlineTeacherBoard.tsx"),/preservePendingReply\("new-learner-transcript"\)/);
  const plain=visualReplyProps(board,true,()=>false,true,[],"Explain prepositions",actual,"英文",undefined,true);
  const captionHtml=renderToStaticMarkup(plain.renderCaption(actual,"en"));
  assert.match(captionHtml,/data-caption-layout="text"/);
  assert.ok(captionHtml.includes(actual));assert.equal(plain.keys.length,0);
  const late=visualReplyProps(board,true,()=>false,true,turns,"","","英文",decisions,true);
  assert.equal(late.keys.length,0);
  assert.equal(late.kind(1),"text");
  const streamJournal=api.appendVisualReply([],1,{...card(),body:"",points:[],questions:[]});
  const passive=visualReplyProps({...board,journal:streamJournal,activeEntry:1,focus:0},true,()=>{throw Error("display must not send")},true,[],"Explain tenses",actual,"英文",undefined,true);
  const passiveHtml=renderToStaticMarkup(passive.render("stream"));
  assert.match(passiveHtml,/teacher-passive-material/);
  assert.match(passiveHtml,/is-highlighted/);
  assert.doesNotMatch(passiveHtml,/<button|<input|<form/);
  const sealed=visualReplyProps({...board,journal:api.sealVisualReplies(streamJournal,0)},true,()=>false,true,[{input:"Explain tenses",output:actual}],"","","英文",undefined,true);
  assert.deepEqual(Array.from(sealed.keys),[0]);
  assert.match(renderToStaticMarkup(sealed.render(0)),/teacher-passive-material/);

 }finally{await server.close()}
});

test("composer accepts semantic template or plain text, rejects invalid cards and markup",()=>{
 assert.equal(api.parseComposerChoice({kind:"text"}).kind,"text");
 assert.equal(api.parseComposerChoice({kind:"material",card:{type:"comparison",title:"Japanese particles",pairs:[{source:"は",target:"Topic"},{source:"が",target:"Subject"}]}}).card.type,"comparison");
 assert.equal(api.parseComposerChoice({kind:"material",card:{type:"quiz",title:"Bad quiz",questions:[{question:"Q",options:["A","A"],answerIndex:0}]}}),null);
 assert.equal(api.parseComposerChoice({kind:"material",card:{type:"comparison",title:"Empty"}}),null);
 assert.equal(api.parseComposerChoice({kind:"material",card:{type:"html",title:"<script>"}}),null);
 const prompt=JSON.parse(api.composerPrompt({input:"は and が",output:"A distinction."},[{input:"old"},{input:"recent"},{input:"latest"}],"日文","zh-TW"));
 assert.equal(prompt.targetLanguage,"日文");assert.equal(prompt.recent.length,2);assert.equal(prompt.current.learner,"は and が");
});
test("AI choice is authoritative: pending text, arbitrary semantic template, failed rule fallback; journal wins",()=>{
 const turns=[{input:"Hello",output:"Hi."},{input:"Explain particles",output:"There are differences."},{input:"比較發音",output:latestClaim}];
 const fp=i=>api.replyFingerprint(turns[i]);
 const choices={0:{fingerprint:fp(0),status:"ready",choice:{kind:"text"}},1:{fingerprint:fp(1),status:"pending"},2:{fingerprint:fp(2),status:"pending"}};
 assert.equal(api.teacherReplyTemplates(turns,{},[],"en",false,choices).get(2).kind,"text");
 choices[1]={fingerprint:fp(1),status:"ready",choice:api.parseComposerChoice({kind:"material",card:{type:"comparison",title:"Particles",pairs:[{source:"は",target:"Topic"},{source:"が",target:"Subject"}]}})};
 choices[2]={fingerprint:fp(2),status:"failed"};
 const projected=api.teacherReplyTemplates(turns,{},[],"en",false,choices);
 assert.equal(projected.get(0).kind,"text");assert.equal(projected.get(1).source,"composer");assert.equal(projected.get(2).source,"caption");
 choices[2]={fingerprint:fp(2),status:"ready",choice:{kind:"text"}};
 assert.equal(api.teacherReplyTemplates(turns,{},[],"en",false,choices).get(2).kind,"text");
 const journal=api.sealVisualReplies(api.appendVisualReply([],1,{...card(),points:[],questions:[],body:""}),1);
 assert.equal(api.teacherReplyTemplates(turns,{},journal,"en",false,choices).get(1).source,"journal");
 assert.equal(api.teacherReplyTemplates([{...turns[1],output:"Changed"}],{},[],"en",false,{0:choices[1]}).get(0).kind,"text");
});
test("composer queue is bounded, deduplicated, cancelable and cannot deliver stale caption results",async()=>{
 const {createServer}=await import("vite");
 const server=await createServer({configFile:path.join(root,"vite.web.config.ts"),server:{middlewareMode:true,watch:null},appType:"custom",logLevel:"silent"});
 try{
  const {ReplyComposerQueue}=await server.ssrLoadModule("/src/teacher/useTeacherReplyComposer.ts");
  const jobs=[];let decisions={};
  const queue=new ReplyComposerQueue((turn,recent,signal)=>new Promise(resolve=>jobs.push({turn,signal,resolve})),v=>{decisions=v});
  const turns=Array.from({length:8},(_,i)=>({input:"Question "+i,output:"Reply "+i}));
  queue.scan(turns,new Set());queue.scan(turns,new Set());await Promise.resolve();
  assert.equal(jobs.length,2);assert.equal(decisions[7].status,"failed");
  const original=jobs[0];queue.scan([{input:"Changed",output:"New reply"}],new Set());await Promise.resolve();
  assert.equal(original.signal.aborted,true);original.resolve({kind:"text"});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(decisions[0].status,"pending");
  jobs.at(-1).resolve({kind:"text"});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(decisions[0].status,"ready");
  queue.close();
 }finally{await server.close()}
});

const syncPlanRaw={kind:"material",card:{type:"comparison",title:"In / on / at",pairs:[{source:"in",target:"Inside a space"},{source:"on",target:"On a surface"},{source:"at",target:"A specific point"}]},segments:[{text:"In means inside a space.",lang:"target",focus:0},{text:"On means on a surface.",lang:"target",focus:1},{text:"At means a specific point.",lang:"target",focus:2}]};
test("unified teaching plan has one script and matching card row references; rejects invalid focus and voice language",()=>{
 const plan=api.validateTeachingPlan(syncPlanRaw);
 assert.equal(plan.choice.card.type,"comparison");
 assert.deepEqual(Array.from(plan.segments,s=>s.focus),[0,1,2]);
 assert.equal(api.validateTeachingPlan({...syncPlanRaw,segments:[{text:"Wrong row",lang:"target",focus:3}]}),null);
 assert.equal(api.validateTeachingPlan({...syncPlanRaw,segments:[{text:"Wrong voice",lang:"fr",focus:0}]}),null);
 assert.equal(api.validateTeachingPlan({...syncPlanRaw,segments:[{text:"No focus",lang:"target",focus:-1}]}),null);
 assert.equal(api.validateTeachingPlan({kind:"text",segments:[{text:"How are you?",lang:"target",focus:-1}]}).choice.kind,"text");
 assert.equal(api.validateTeachingPlan({kind:"text",segments:[{text:"How are you?",lang:"target",focus:0}]}),null);
 assert.equal(api.validateTeachingPlan({kind:"text",segments:[{text:"<script>bad</script>",lang:"target",focus:-1}]}),null);
 const prompt=JSON.parse(api.planPrompt("は and が",[],{target:"日文",native:"zh-TW",teacher:"Lina",persona:"Friendly",mode:"bilingual",level:"B1"}));
 assert.equal(prompt.targetLanguage,"日文");assert.equal(prompt.learner,"は and が");
});
test("speech start, not request or generation completion, advances visual focus; cancellation prevents stale cues",async()=>{
 const plan=api.validateTeachingPlan(syncPlanRaw),controller=new AbortController(),calls=[],focus=[];
 const play=api.playTeachingSegments(plan.segments,(seg,start,signal)=>new Promise(resolve=>calls.push({seg,start,resolve,signal})),i=>focus.push(i),controller.signal);
 assert.equal(calls.length,1);assert.deepEqual(focus,[]);
 calls[0].start();assert.deepEqual(focus,[0]);calls[0].resolve();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,2);assert.deepEqual(focus,[0]);calls[1].start();assert.deepEqual(focus,[0,1]);
 controller.abort();calls[1].start();calls[1].resolve();await play;
 assert.equal(calls.length,2);assert.deepEqual(focus,[0,1]);
});
test("synchronized experiment is isolated from the original voice route and uses one plan before speech",()=>{
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8"),page=read("SyncTeacherPage.tsx"),live=read("LivePage.tsx");
 assert.match(app,/path="\/teacher\/sync\/live" element=\{<SyncTeacherPage\/>\}/);
 assert.match(app,/path="\/teacher\/live" element=\{new URLSearchParams\(search\)\.get\("intent"\)==="assessment"\?<EnglishAssessmentPage\/>:<TeacherLivePage\/>\}/);
 assert.doesNotMatch(live,/navigate\("\/teacher\/sync\/live"\)/);
 assert.ok(page.indexOf("await generateTeachingPlan")<page.indexOf("await playTeachingSegments"));
 assert.match(page,/focusIndex=\{r\.focus\}/);
 assert.match(page,/generation\.current!==epoch/);
 assert.doesNotMatch(page,/useLiveSession|composeTeacherReply/);
});

test("standard teacher Live page does not start a post-turn composer or navigate to the experimental engine",()=>{
 const live=read("LivePage.tsx");
 assert.doesNotMatch(live,/useSemanticCaption|useTeacherReplyComposer|composeTeacherReply|navigate\("\/teacher\/sync\/live"\)/);
 assert.match(live,/visualReplyProps\(inlineBoard,[^\n]*s\.targetLanguage,undefined,true\)/);
 assert.match(live,/useLiveSession\(/);
});


test("display-only teacher replies and spoken transcripts remain readable on the light call stage",()=>{
 const css=read("inlineTeacherBoard.css"),call=read("teacherCall.css");
 const rule=(source,selector)=>{
  const block=source.split(selector).at(-1);
  assert.notEqual(block,source,"missing selector: "+selector);
  return block.slice(selector.endsWith("{")?0:block.indexOf("{")+1,block.indexOf("}"));
 };
 const color=(block,property)=>{
  const match=block.match(new RegExp("(?:^|[;\\s])"+property+":\\s*(#[0-9a-f]{6})(?=\\s|;|$)","i"));
  assert.ok(match,"missing "+property+" in "+block);
  return match[1];
 };
 const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[0.2126,0.7152,0.0722][i],0);
 const contrast=(a,b)=>{const values=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (values[0]+0.05)/(values[1]+0.05)};
 const scope=".teacher-call-page .friend-phone-stage ";
 const bubble=color(rule(call,".teacher-call-page .teacher-live-stage.friend-phone-stage .friend-bubble-ai{"),"background");
 // The call-specific rules must cover both native tool output and passive material.
 const card=rule(css,scope+".teacher-visual-reply:has(.teacher-native-reply),");
 assert.match(css,/\.teacher-call-page \.friend-phone-stage \.teacher-visual-reply:has\(\.teacher-passive-material\)\s*\{/);
 const surface=color(card,"background");
 assert.ok(luminance(surface)>0.5);
 assert.ok(contrast(color(card,"color"),surface)>=4.5);
 const native=rule(css,scope+".teacher-native-reply{");
 assert.match(native,/padding:9px 11px/);
 assert.ok(contrast(color(native,"color"),surface)>=4.5);
 const transcript=rule(css,scope+".teacher-live-spoken,");
 assert.match(css,/\.teacher-call-page \.friend-phone-stage \.teacher-reply-transcript\s*\{/);
 assert.ok(contrast(color(transcript,"color"),bubble)>=4.5);
 for(const selector of [".teacher-semantic-formula",".teacher-passive-question",".teacher-passive-point.is-highlighted"]){
  const block=rule(css,scope+selector+"{");
  assert.ok(contrast(color(block,"color"),color(block,"background"))>=4.5);
 }
});


test("picture practice prepares five grounded questions without annotation tools",()=>{
 const picture={};
 vm.runInNewContext(strip(read("pictureLessonData.ts"))+"\nObject.assign(picture,{picturePolicy,picturePolicyFor,pictureLessonFor});",{picture});
 assert.match(picture.picturePolicy,/at least five distinct questions/);
 assert.match(picture.picturePolicy,/one short question at a time/);
 assert.match(picture.picturePolicy,/window.*lamp.*book.*cup.*cat/i);
 assert.match(picture.picturePolicy,/wait for the learner.s answer/i);
 assert.doesNotMatch(picture.picturePolicy,/focus_teaching_board|picture-room/);
 for(const id of ["PictureCafe","PictureAirport","PictureMarket"]){
  assert.ok(picture.pictureLessonFor(id));
  assert.match(picture.picturePolicyFor(id),/at least five distinct questions/);
  assert.doesNotMatch(picture.picturePolicyFor(id),/OPTIONAL SCENARIO/);
  assert.match(picture.picturePolicyFor(id),/do not require a fixed number/);
 }
 assert.equal(picture.pictureLessonFor("not-a-scene"),null);
 assert.equal(picture.picturePolicyFor("not-a-scene"),"");
 const ui=read("PictureLesson.tsx"),board=read("InlineTeacherBoard.tsx");
 assert.doesNotMatch(ui,/picture-focus|strokeDasharray|<button/);
 assert.doesNotMatch(board,/koolo:picture-focus|pictureFocus/);
});


test("scenario images follow the matching lesson and picture teaching has a separate entry",()=>{
 const room=read("Room.tsx"),ui=read("PictureLesson.tsx");
 assert.match(room,/lesson==="travel_u1_l1"\?"PictureCafe"/);
 assert.match(room,/lesson==="travel_u2_l1"\?"PictureAirport"/);
 assert.doesNotMatch(ui,/<button|看圖說英文 ·/);
 const learn=fs.readFileSync(root+"/web-spa/src/pages/LearnSectionPage.tsx","utf8");
 assert.match(learn,/lazy\(\(\)=>import\("\.\/LearnHubDialog"\)\)/);
 const learnDialog=fs.readFileSync(root+"/web-spa/src/pages/LearnHubDialog.tsx","utf8");
 assert.match(learnDialog,/<PictureTeachingPicker/);
 assert.match(learnDialog,/target==="英文"&&<>[\s\S]*?setPictures\(true\)/);
 const picker=read("PictureTeachingPicker.tsx");
 for(const scene of ["Picture","PictureCafe","PictureAirport","PictureMarket"])assert.match(picker,new RegExp(scene));
 assert.match(room,/<PictureLesson compact=\{false\} scene=\{scene\}/);
 const css=read("learningFlow.css");
 assert.match(css,/@media\(max-width:480px\)[^}]*}[^}]*}[^}]*}[^}]*crew-course-resume-header\{gap:9px;flex-direction:column\}/);
});
