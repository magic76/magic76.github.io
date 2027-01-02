import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const list=read("web-spa/src/friends/FriendCallBubbleList.tsx");
const style=read("web-spa/src/friends/friendCallBubbles.css");
const hints=read("web-spa/src/live/useSuggestedReplies.ts");
const page=read("web-spa/src/friends/FriendLiveConversation.tsx");
test("AI bubble is left, learner bubble is right using existing call colors",()=>{
 assert.match(style,/\.friend-bubble-ai\{align-self:flex-start;background:#f6f9ff/);
 assert.match(style,/\.friend-bubble-user\{align-self:flex-end;background:rgba\(62,31,78,\.9\)/);
 assert.match(list,/friend-bubble-ai/);
 assert.match(list,/friend-bubble-user/);
});
test("translation stays in AI bubble and 2-3 latest suggestions float at bottom",()=>{
 const original=list.indexOf("{turn.output.trim()}</p>"),translation=list.indexOf('{renderTranslation(turn.output?.trim()||""');
 assert.ok(original>=0&&translation>original,"translation follows AI text");
 assert.match(list,/\{!inlineLearning&&renderFloatingSuggestions\(latestAiKey\)\}/);
 assert.match(list,/\{inlineLearning&&renderFloatingSuggestions\(turn.index\)\}/);
 assert.match(list,/replies\.slice\(0,3\)/);
});
test("suggestions are replaced, cleared on new Zoe output, and old transcript remains",()=>{
 assert.match(hints,/setAssists\(new Map\(\[\[id,\{replies\}\]\]\)\)/);
 assert.match(hints,/pending\.current\?\.abort\(\)/);
 assert.doesNotMatch(page,/replyHints\.clear\(|replyHints\.onInputSpeech/);
 assert.match(list,/completed\.map\(turn=>/);
 assert.doesNotMatch(list,/turns\.slice\(-1\)/);
});
test("conversation list scrolls to bottom and remains scrollable for old turns",()=>{
 assert.match(list,/pane\.scrollTop=pane\.scrollHeight/);
 assert.match(style,/overflow-y:auto/);
 assert.match(style,/overflow-x:hidden/);
});
test("new and modified TSX remain below 26000 bytes",()=>{
 for(const p of ["web-spa/src/friends/FriendLiveConversation.tsx","web-spa/src/friends/FriendCallCaptions.tsx","web-spa/src/friends/FriendCallBubbleList.tsx"]){
  assert.ok(Buffer.byteLength(read(p))<=26000,p+" exceeds 26KB");
 }
});

 test("same visible content does not retrigger scrolling and manual reading pauses follow",()=>{
 assert.match(list,/const contentKey=JSON.stringify/);
 assert.match(list,/\},\[contentKey\]\)/);
 assert.doesNotMatch(list,/\[turns,input,output,translationRows,suggestions\]/);
 assert.match(list,/!followRef.current\)return/);
 assert.match(list,/scrollHeight-pane.clientHeight-pane.scrollTop<=48/);
 assert.match(style,/scroll-behavior:auto/);
 });

test("identical rerenders leave manual scroll intact; streaming follows only with no active gesture",()=>{
 const fragment=list.slice(list.indexOf(" const contentKey=JSON.stringify"),list.indexOf(" function onScroll("));
 const render=Function("completed","showCurrentInput","currentInput","showCurrentOutput","currentOutput","translationEnabled","needTranslation","translationRows","suggestionsEnabled","suggestions","scrollRef","followRef","useEffect","learningFeedback","visualReply","touchStart","autoTop","lastTop","completedAssists","historicalTranslations","photo","recognizingPending",fragment);
 let writes=0,prior,top=100;const pane={scrollHeight:900,clientHeight:300,get scrollTop(){return top},set scrollTop(value){top=Math.min(value,600);writes++}};
 const follow={current:true},touch={current:null},auto={current:null},last={current:0};
 const run=(output,rows=[],revision="")=>render([{input:"Hi",output:"Hello"}],false,"",true,output,true,true,rows,true,[],{current:pane},follow,(effect,[key])=>{if(key!==prior){prior=key;effect()}},{},{revision},touch,auto,last,undefined,new Map());
 run("First");assert.equal(writes,1);
 run("First");assert.equal(writes,1);
 top=550;touch.current=100;run("Second");assert.equal(writes,1,"finger owns scroll during streaming");
 touch.current=null;follow.current=false;run("Third",[],"card-1");assert.equal(writes,1,"new material must not pull the reader");
 run("Third",[{kind:"pending",value:"translating"}],"card-1");assert.equal(writes,1);
 follow.current=true;run("Fourth");assert.equal(writes,2,"following resumes after the user scrolls back down");
 run("Fourth");assert.equal(writes,2);
});

test("manual upward scroll never resumes follow, even near bottom; downwards return does",()=>{
 const fragment=list.slice(list.indexOf(" function onScroll("),list.indexOf(" return <div ref={scrollRef}")).replace("pane:HTMLDivElement","pane");
 const follow={current:true},last={current:600},auto={current:600},touch={current:100};
 const {onScroll,finishTouch}=Function("followRef","lastTop","autoTop","touchStart","settleCompletionScroll",fragment+";return {onScroll,finishTouch}")(follow,last,auto,touch,()=>{});
 const pane={scrollHeight:900,clientHeight:300,scrollTop:600};
 onScroll(pane);assert.equal(follow.current,true,"ignore programmatic scroll");
 pane.scrollTop=590;onScroll(pane);assert.equal(follow.current,false);
 pane.scrollTop=400;onScroll(pane);assert.equal(follow.current,false);
 pane.scrollTop=570;onScroll(pane);assert.equal(follow.current,true);
 finishTouch();assert.equal(touch.current,null);
 assert.match(list,/onTouchCancel=\{finishTouch\}/);
 assert.doesNotMatch(list,/teacher-visual-follow|跟隨老師|Follow teacher|lastFocus|latestMaterial/);
 assert.doesNotMatch(read("web-spa/src/teacher/inlineTeacherBoard.css"),/teacher-visual-follow/);
});

test("completed voice replies resume bottom follow once, after playback and touch finish",()=>{
 const fragment=list.slice(list.indexOf(" const lastCompletedReply="),list.indexOf(" // Compare visible content"));
 const render=Function("completed","speaking","useRef","useEffect","scrollRef","touchStart","followRef","autoTop","lastTop",fragment+";return settleCompletionScroll");
 const refs=[];let cursor=0,prior,writes=0,top=100;
 const pane={scrollHeight:900,clientHeight:300,get scrollTop(){return top},set scrollTop(value){top=Math.min(value,600);writes++}};
 const touch={current:null},follow={current:false},auto={current:null},last={current:0};
 const run=(completed,speaking)=>{cursor=0;return render(completed,speaking,value=>refs[cursor++]??(refs[cursor-1]={current:value}),(effect,deps)=>{const key=JSON.stringify(deps);if(key!==prior){prior=key;effect()}},{current:pane},touch,follow,auto,last)};
 const first=[{index:0,output:"Hello"}],second=[...first,{index:1,output:"Again"}];
 run([],false);run(first,true);assert.equal(writes,0,"wait for playback");
 run(first,false);assert.equal(top,600);assert.equal(writes,1);assert.equal(follow.current,true);
 top=100;follow.current=false;run(first,false);assert.equal(writes,1,"same reply does not interrupt reading");
 touch.current=20;const settle=run(second,false);assert.equal(writes,1,"defer while touching");
 touch.current=null;settle();assert.equal(writes,2);assert.equal(top,600);
 settle();assert.equal(writes,2,"deferred scroll is consumed once");
});

 test("voice conversation, translation and teacher spoken transcript use compact 12px text",()=>{
 const board=read("web-spa/src/teacher/inlineTeacherBoard.css");
 const desktop=read("web-spa/src/desktop-workspace.css");
 for(const [css,selectors] of [[style,[".friend-chat-bubbles .friend-bubble p",".friend-chat-bubbles .friend-bubble-translation",".friend-chat-bubbles .friend-bubble-suggestion"]],[board,[".teacher-call-page .friend-chat-bubbles .friend-bubble-ai .teacher-live-spoken p",".teacher-call-page .friend-chat-bubbles .friend-bubble-ai .teacher-reply-transcript p",".teacher-semantic-table-wrap table"]],[desktop,[".workspace-bubble",".workspace-bubble small",".workspace-translation p"]]]){
  for(const selector of selectors){
   const rule=css.slice(css.indexOf(selector+"{")+selector.length+1).split("}")[0];
   assert.ok(css.includes(selector+"{")&&rule.includes("font-size:12px"),selector);
  }
 }
});

test("ordinary bubble feedback preserves the original transcript and opens a correction dialog on demand",()=>{
 const card=read("web-spa/src/live/LearningFeedbackCard.tsx");
 assert.match(list,/transcript=\{turn.input.trim\(\)\}/);
 assert.match(card,/feedbackTranscriptMark\(transcript,feedback\)/);
 assert.match(card,/\{mark.before\}[\s\S]*?\{mark.marked\}[\s\S]*?\{mark.after\}/);
 assert.match(card,/open&&<QuickDialog/);
 assert.match(card,/rememberLearningCorrection/);
 assert.match(card,/data-kind=\{type\}/);
});
test("translation and latest reply hints default closed, expand only on the associated turn",()=>{
 assert.match(list,/\[openTranslation,setOpenTranslation\]=useState<number\|null>\(null\)/);
 assert.match(list,/\[openHints,setOpenHints\]=useState<number\|null>\(null\)/);
 assert.match(list,/openTranslation===index/);
 assert.match(list,/expanded&&<div className="friend-bubble-translation"/);
 assert.match(list,/hintsOpen&&<div className=\{inlineLearning\?"friend-bubble-suggestions"/);
 assert.match(list,/aria-expanded=\{expanded\}/);
 assert.match(list,/turn.id\|\|"caption:"\+turn.index,turn.index/);
 assert.match(list,/if\(!translationEnabled\|\|!needTranslation\)return null/);
 assert.match(list,/suggestionsEnabled&&latestAiKey===key/);
});


test("teacher and friend photos stay out of text bubbles while pending speech remains visible",()=>{
 assert.match(list,/turn\.input\?\.trim\(\)\|\|turn\.output\?\.trim\(\)\|\|hasVisual\(turn.index\)/);
 assert.match(list,/showCurrentInput\|\|recognizingPending\?<section/);
 assert.match(list,/recognizingPending\?<p role="status" className="friend-caption-pending">/);
 assert.doesNotMatch(list,/friend-caption-photo|turn\.photo|src=\{photo\}/);
 for(const page of ["teacher/LivePage","friends/FriendLiveConversation"])
  assert.match(read("web-spa/src/"+page+".tsx"),/homePhoto\.card\(live\)/);
 const card=read("web-spa/src/friends/CallPhotoCard.tsx");
 assert.match(card,/live\.captionMedia\.photo\|\|live\.lastImage\?\.preview/);
 assert.match(card,/live\.captionTurns\.length-1;!src&&i>=0;i--\)src=live\.captionTurns\[i\]\.photo/);
 assert.match(card,/openingImage===live\.lastImage/);
 assert.match(card,/showModal\(\)/);
 assert.match(card,/live\.state!=="listening"&&live\.state!=="speaking"/);
 assert.match(list,/learnerDraft!==undefined\|\|currentInput!==lastInput/);
 const live=read("web-spa/src/live/useLiveSession.ts"),composer=read("web-spa/src/live/LiveComposer.tsx");
 assert.match(live,/currentCaptionsRef\.current=\[\.\.\.currentCaptionsRef\.current,photo\?\{\.\.\.turn,photo\}:turn\]/);
 assert.match(live,/turnsRef\.current=\[\.\.\.priorTurns,\.\.\.all\]/);
 assert.match(composer,/!live\.pendingImage&&/);
 assert.match(composer,/live\.sendStagedImage\(\)/);assert.match(composer,/live\.discardStagedImage\(\)/);
});

test("explicit latest translation and hints resume follow, historical translation stays visible in its own bubble",()=>{
 const fragment=list.slice(list.indexOf(" // Explicit assistance"),list.indexOf(" const onBubbleClick=")).replace("querySelector<HTMLElement>","querySelector");
 const render=Function("requestedAssist","scrollRef","openTranslation","openHints","latestHintKey","touchStart","followRef","autoTop","lastTop","useEffect",fragment);
 const requested={current:"translation"},follow={current:false},auto={current:null},last={current:0},touch={current:null};
 const pane={scrollTop:100,scrollHeight:900,clientHeight:300,getBoundingClientRect:()=>({top:0,bottom:300}),querySelector:()=>({getBoundingClientRect:()=>({top:250,bottom:390,height:140})})};
 const run=(translation,hints,latest)=>render(requested,{current:pane},translation,hints,latest,touch,follow,auto,last,fn=>fn());
 run(2,null,2);assert.equal(pane.scrollTop,900);assert.equal(follow.current,true);
 pane.scrollTop=100;requested.current="hints";follow.current=false;run(null,2,2);assert.equal(pane.scrollTop,900);assert.equal(follow.current,true);
 pane.scrollTop=100;requested.current="translation";run(0,null,2);assert.equal(pane.scrollTop,190);assert.equal(follow.current,false);
 requested.current=null;run(0,null,2);assert.equal(pane.scrollTop,190,"unrelated rerender does not jump");
 requested.current="translation";run(null,null,2);assert.equal(pane.scrollTop,190,"closing does not jump");
 assert.match(list,/data-assist-kind="translation" data-assist-index=\{index\}/);
 assert.match(list,/data-assist-kind="hints" data-assist-index=\{hintKey\}/);
});
test("a new message resumes follow, streaming of the same message does not interrupt manual reading",()=>{
 const fragment=list.slice(list.indexOf(" // A new visible message"),list.indexOf(" // Follow a completed reply")).replaceAll(" as [number,boolean,boolean,string[]]","");
 const render=Function("turns","showCurrentInput","recognizingPending","photo","showCurrentOutput","hasVisual","visualReply","standalone","useRef","useEffect","pendingCompletionScroll","settleCompletionScroll",fragment);
 const pending={current:false};let previous,settles=0;
 const run=(count,user,ai,visualReply,standalone=[])=>render(Array(count),user,false,null,ai,()=>false,visualReply,standalone,value=>previous??(previous={current:value}),fn=>fn(),pending,()=>{settles++;pending.current=false});
 run(0,false,false);assert.equal(settles,0);
 run(0,true,false);assert.equal(settles,1);
 run(0,true,false);assert.equal(settles,1);
 run(0,true,true);assert.equal(settles,2);
 run(1,false,false);assert.equal(settles,3);
 run(1,false,false);assert.equal(settles,3);
 run(1,false,false,{keys:[0],kind:()=>"missing"});assert.equal(settles,3,"placeholder does not count as delivered material");
 run(1,false,false,{keys:[0],kind:()=>"material",arrivalKeys:["direct:1"]});assert.equal(settles,4,"late card in existing turn resumes follow");
 run(1,false,false,{keys:[0],kind:()=>"material",arrivalKeys:["direct:1"],revision:"changed"});assert.equal(settles,4,"same card revision does not force another jump");
 run(1,false,false,{keys:[0],kind:()=>"material",arrivalKeys:["direct:1","direct:2"]});assert.equal(settles,5,"second card in same turn resumes follow");
 run(1,false,false,{keys:[0],kind:()=>"material",arrivalKeys:["direct:1","direct:2"]},[{id:3}]);assert.equal(settles,6,"standalone material resumes follow");
 run(1,false,false,{keys:[0],kind:()=>"material",arrivalKeys:["direct:1"]});assert.equal(settles,6,"removal does not jump");
 const board=read("web-spa/src/teacher/InlineTeacherBoard.tsx");
 assert.match(board,/arrivalKeys:\[\.\.\.visibleEntries\.map\(e=>"direct:"\+e\.id\),\.\.\.board\.journal\.map\(e=>"journal:"\+e\.id\)\]/);
});

test("caption focus and quick reply assistance are opt-in and preserve transcript history",()=>{
 assert.match(list,/\[focusView,setFocusView\]=useState\(false\)/);
 assert.match(list,/aria-pressed=\{focusView\}/);
 assert.match(list,/const hintsOpen=openHints===hintKey;/);
 assert.match(list,/completed\.map\(\(turn,index\)=>/);
 assert.match(list,/previewSpeech\(audioKey,item\.text\)/);
 assert.doesNotMatch(list,/codeSwitchHints|spokenUnits|visibleCompleted/);
});

import {captionWords, revealBatch} from "../web-spa/src/live/wordReveal.mjs";

test("caption words retain punctuation, spacing offsets and CJK boundaries",()=>{
 const line="Don't,  stop!\nNext.";
 assert.deepEqual(captionWords(line,"en"),[{start:0,text:"Don't,"},{start:8,text:"stop!"},{start:14,text:"Next."}]);
 for(const [language,text] of [["zh","「你好，世界！」"],["ja","今日は晴れです。"],["ko","안녕하세요,세계!"]]){
  const words=captionWords(text,language);
  assert.ok(words.length>1);
  assert.equal(words.map(w=>w.text).join(""),text);
  for(const word of words)assert.equal(text.slice(word.start,word.start+word.text.length),word.text);
 }
 assert.deepEqual(captionWords("中文。","zh",null).map(w=>w.text),["中","文。"]);
});

test("stream reveals only new words, immediately settles edits and final turns",()=>{
 const batch=(before,text,active=true)=>revealBatch(captionWords(text,"en"),before,text,active);
 assert.deepEqual(batch("He","Hello, world! Today"),[{index:1,delay:0},{index:2,delay:24}]);
 assert.deepEqual(batch("Hello","Hello!"),[]);
 assert.deepEqual(batch("Hello","Hello"),[]);
 assert.deepEqual(batch("Hello world","Hello"),[]);
 assert.deepEqual(batch("Hello world","Hello there!"),[]);
 assert.deepEqual(batch("Hello","Hello world",false),[]);
 const long=batch("","word ".repeat(150));
 assert.equal(long.length,150);
 assert.ok(long.at(-1).delay+260<=600);
});

test("friend message bubbles use a readable plum surface over call portraits",()=>{
 assert.match(style,/\.friend-chat-bubbles \.friend-bubble-user\{[^}]*background:rgba\(62,31,78,\.9\)[^}]*color:#fff/);
 assert.match(style,/\.friend-chat-bubbles \.friend-bubble-user\{[^}]*border:1px solid rgba\(220,178,255,\.52\)/);
});

test("friend call options expose the existing privacy-safe voice log action",()=>{
 assert.match(page,/import\{CopyVoiceLog\}from"\.\.\/live\/CopyVoiceLog"/);
 assert.match(page,/<FriendCallMenuPreferences[^>]*\/>\s*<CopyVoiceLog\/>/);
});

test("natural phrasing dialog keeps readable dark text over its light sheet",()=>{
 const feedback=read("web-spa/src/live/learningFeedback.css");
 assert.match(feedback,/\.live-feedback-dialog\{color:#24212a/);
 const immersive=read("web-spa/src/live/callStageBase.css");
 assert.match(immersive,/\.friend-bubble-user p:not\(:where\(\.crew-quick-dialog \*\)\)\{color:#fff!important\}/);
 assert.doesNotMatch(immersive,/\.friend-bubble-user p\{color:#fff!important\}/);

});
