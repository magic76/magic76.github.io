const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=p=>readFileSync("web-spa/src/"+p,"utf8");
test("only connected voice calls opt into the keyboard dock, including Shorts",()=>{
 const teacher=read("teacher/LivePage.tsx"),friend=read("friends/FriendLiveConversation.tsx");
 assert.match(teacher,/useCallComposerDock\(voiceConnected&&!endingCourse\)/);
 assert.match(friend,/useCallComposerDock\(voiceConnected\)/);
 assert.match(friend,/keyboard=\{friendDock\(live,friend,composerDock,sp\.available&&!homePhoto\.file\)\}/);
 const friendTools=read("teacher/TeacherLiveTools.tsx");
 const friendBody=friendTools.slice(friendTools.indexOf("export function friendDock("),friendTools.indexOf("/** A single input slot"));
 const friendInput=Function("live","composer","available","imageDock",friendBody.slice(friendBody.indexOf("\n")+1,friendBody.lastIndexOf("}")).replace("<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={false} friendMode/>","imageDock"));
 for(const state of ["idle","requesting-mic","connecting","listening","speaking","ending","reporting","ended","error"])for(const micEnabled of [false,true])for(const ordinary of [false,true])for(const file of [null,{}])for(const guestMode of [false,true])for(const paidVoice of [false,true]){
  const connected=micEnabled&&["listening","speaking"].includes(state),keyboard={},imageDock={};
  assert.equal(friendInput({state,micEnabled,guestMode,paidVoice},{button:connected?keyboard:undefined},ordinary&&!file,imageDock),connected?(ordinary&&!file?imageDock:keyboard):undefined);
 }
 assert.match(friend,/<FriendCallCaptions inlineLearning name=\{friend\.name\} guestAuxiliary=\{Boolean\(guestAuxiliaryToken\)\} turns=\{live\.captionTurns\} \{\.\.\.live\.captionMedia\}/);
 assert.match(read("teacher/TeacherLiveTools.tsx"),/\.closest\("\.friend-phone-stage"\)/);
 assert.match(friendTools,/shared stageOnly=\{!canShare\}.*friendMode=\{friendMode\}/);
 assert.doesNotMatch(read("live/callDock.css"),/teacher-shared-camera/);
 assert.match(read("App.tsx"),/withNamespace\(\["voice","homePhoto","lesson"\],import\("\.\/friends\/FriendLivePage"\)\)/);
 assert.match(teacher,/keyboard=\{homePhoto\.file\?composerDock\.button:inputDock\(live,profile,composerDock,sp\.available,p\)\}/);
 assert.match(teacher,/const voiceConnected=live\.micEnabled&&\(live\.state==="listening"\|\|live\.state==="speaking"\)/);
 for(const page of [teacher,friend])assert.match(page,/\{\.\.\.composerDock\.composerProps\}/);
 const tools=read("teacher/TeacherLiveTools.tsx");
 assert.match(tools,/if\(!composer\.button\|\|!live\.micEnabled\|\|!\(live\.state==="listening"\|\|live\.state==="speaking"\)\)return undefined/);
 assert.match(tools,/return supportsLiveCamera\(live\)\?<TeacherImageDock live=\{live\} profile=\{profile\} composer=\{composer\} showCameraTip=\{showCameraTip\} autoOpen=\{autoOpen\}\/>:composer\.button/);
 // Execute the actual input selector, substituting only the JSX element with a sentinel.
 const body=tools.slice(tools.indexOf("export function inputDock("),tools.indexOf("/** Still capture"));
 const {stripTypeScriptTypes}=require("node:module"),{runInNewContext}=require("node:vm");
 const rule=tools.slice(tools.indexOf("function supportsLiveCamera"),tools.indexOf("/** No extra session"));
 const supportsLiveCamera=runInNewContext(stripTypeScriptTypes(rule)+";supportsLiveCamera");
 const select=Function("supportsLiveCamera",body.slice(body.indexOf("\n")+1,body.lastIndexOf("}")).replace("<TeacherImageDock live={live} profile={profile} composer={composer} showCameraTip={showCameraTip} autoOpen={autoOpen}/>","imageDock").replace(/^/,"return function(live,composer,imageDock,ordinary=false,params){\n")+"\n}");
 const input=select(supportsLiveCamera),keyboard={},imageDock={};
 for(const state of ["idle","requesting-mic","connecting","listening","speaking","ending","reporting","ended","error"]){
  for(const micEnabled of [false,true])for(const [guestMode,guestMetered,paidVoice] of [[false,false,false],[true,false,false],[true,true,false],[true,true,true]])for(const enabled of [false,true]){
   const connected=enabled&&micEnabled&&["listening","speaking"].includes(state);
   assert.equal(input({state,micEnabled,guestMode,guestMetered,paidVoice},{button:enabled?keyboard:undefined},imageDock),connected?(guestMode&&!guestMetered&&!paidVoice?keyboard:imageDock):undefined,`${state}, mic=${micEnabled}, guest=${guestMode}, metered=${guestMetered}, paid=${paidVoice}, enabled=${enabled}`);
  }
 }
 assert.match(read("live/LiveComposer.tsx"),/const open=\(\)=>\{if\(enabled&&!expanded\)toggle\(\)\}/);
 const controls=read("friends/FriendCallControls.tsx");
 assert.match(controls,/className="friend-call-side">\{keyboard\|\|\(header&&<button[^>]*disabled/);
});
test("keyboard field opens without stealing focus, stays mounted, and closes only after successful send",()=>{
 const composer=read("live/LiveComposer.tsx");
 assert.match(composer,/useState\(false\)/);
 assert.match(composer,/flushSync\(\(\)=>setExpanded\(true\)\)/);
 const toggleStart=composer.indexOf(" const toggle=()=>");
 const openStart=composer.indexOf(" const open=()=>");
 const toggle=composer.slice(toggleStart,composer.indexOf(" const button=",toggleStart));
 const open=composer.slice(openStart,composer.indexOf(" const prefill=",openStart));
 assert.doesNotMatch(toggle,/\.focus\(/,"opening the field must not auto-open the mobile keyboard");
 assert.doesNotMatch(open,/\.focus\(/,"other open triggers must not focus the text field");
 assert.match(composer,/<textarea ref=\{inputRef\}/,"the user can still tap the field to type");
 assert.match(composer,/aria-expanded=\{expanded\} aria-controls=\{inputId\}/);
 assert.match(composer,/collapsed:!enabled\\|\\|!expanded/);
 assert.match(composer,/<form id=\{inputId\} className="friend-unified-input-row" hidden=\{collapsed\}/);
 assert.match(composer,/value=\{draft\}/);
 assert.match(composer,/throw Error\("Live unavailable"\);\s*setDraft\([\s\S]*?if\(onClose\)onClose\(\);/);
 assert.match(composer,/catch\{\s*setDraft\(current=>current\|\|text\)/);
 const css=read("live/liveComposer.css");
 assert.match(css,/\.friend-unified-composer\[data-collapsed="true"\][\s\S]*?\[hidden\]\{display:none!important\}/);
 const dock=read("live/callDock.css");
 assert.match(dock,/\.friend-phone-controls \.friend-phone-buttons\.is-modern\{[^}]*grid-template-columns:minmax\(0,1fr\) 84px minmax\(0,1fr\)/);
 assert.match(dock,/\.friend-phone-buttons\.is-modern \.friend-call-side\{[^}]*min-width:0/);
 assert.match(dock,/\.friend-phone-buttons\.is-modern \.friend-phone-button\{[^}]*min-width:44px;min-height:44px/);
});

test("focused input resizes immersive friend stage to the visible keyboard viewport",()=>{
 const css=read("friends/friendCall.css");
 assert.match(css,/\.friend-phone-stage:not\(\.friend-shorts-voice-compact,\.friend-text-first-stage\):has\(>\.friend-unified-composer \.friend-unified-input-row textarea:focus\)\{[\s\S]*?height:calc\(var\(--crew-friend-viewport-height,100dvh\) - var\(--crew-friend-stage-top,0px\)\)/);
 assert.match(css,/max-height:calc\(var\(--crew-friend-viewport-height,100dvh\) - var\(--crew-friend-stage-top,0px\)\)/);
 assert.match(read("friends/useFriendTextViewport.ts"),/viewport\?\.addEventListener\("resize",sync\)/);
});


test("voice keyboard stays collapsed before connection and during recovery",()=>{
 const composer=read("live/LiveComposer.tsx");
 const expression=composer.match(/composerProps:\{collapsed:([^,]+),inputId/)[1];
 const collapsed=Function("enabled","expanded","return ("+expression+")");
 assert.equal(collapsed(false,false),true,"initial mic request / connecting");
 assert.equal(collapsed(false,true),true,"recovering while the keyboard was open");
 assert.equal(collapsed(true,false),true,"connected, before user opens keyboard");
 assert.equal(collapsed(true,true),false,"connected, explicit keyboard opening");
 assert.match(composer,/if\(!enabled\)setExpanded\(false\)/);
});


test("connected dock can swipe right to text and left to speech without replacing the session",()=>{
 const controls=read("friends/FriendCallControls.tsx"),composer=read("live/LiveComposer.tsx"),teacher=read("teacher/LivePage.tsx"),friend=read("friends/FriendLiveConversation.tsx");
 for(const page of [teacher,friend])assert.match(page,/dock=\{composerDock\}/);
 // Ordinary voice docks keep the existing swipe handlers; persistent text mode opts out.
 const startHandler=Function("textControls","dock","swipeStart","return "+controls.match(/onTouchStart=\{([^}]+)\}/)[1]);
 const endHandler=Function("textControls","dock","swipeEnd","return "+controls.match(/onTouchEnd=\{([^}]+)\}/)[1]);
 const handler=()=>{};
 for(const textControls of [false,true])for(const button of [undefined,{}]){
  assert.equal(startHandler(textControls,{button},handler),!textControls&&button?handler:undefined);
  assert.equal(endHandler(textControls,{button},handler),!textControls&&button?handler:undefined);
 }
 assert.equal(startHandler(false,undefined,handler),undefined);
 assert.equal(endHandler(false,undefined,handler),undefined);
 assert.equal((controls.match(/className="call-composer-switch"/g)||[]).length,1);
 assert.match(controls,/onClick=\{dock.expanded\?dock.close:dock.open\}/);
 assert.match(controls,/dock.expanded\?<MicIcon\/>:<svg/);
 assert.match(controls,/aria-label=\{t\(dock.expanded\?"compact.aria":"textChat.ui.message"\)\}/);
 assert.match(composer,/expanded:enabled&&expanded/);
 assert.match(composer,/querySelector\("textarea"\)\?\.blur/);
 const start=controls.indexOf("const swipeEnd="),end=controls.indexOf("\n",start);
 const gesture=controls.slice(start,end).replace("(event:TouchEvent<HTMLDivElement>)","(event)");
 const run=Function("touch","dock","event",gesture+";swipeEnd(event)");
 for(const [expanded,x,y,expected] of [[false,65,5,"open"],[true,-65,5,"close"],[false,-65,5,""],[true,65,5,""],[false,70,90,""],[false,20,0,""]]){
  let action="";const touch={current:{x:0,y:0}},dock={button:{},expanded,open:()=>{action="open"},close:()=>{action="close"}};
  run(touch,dock,{changedTouches:[{clientX:x,clientY:y}]});assert.equal(action,expected);assert.equal(touch.current,null);
 }
 assert.match(read("live/callDock.css"),/data-composer-mode=text[^\n]*\.friend-call-primary/);
});


test("single alternate-mode button is right-aligned with stable status space",()=>{
 const css=read("live/callDock.css"),composer=read("live/LiveComposer.tsx");
 assert.match(css,/\.call-composer-switch-row\{[^}]*grid-template-columns:44px minmax\(0,1fr\) 44px/);
 assert.match(css,/\.call-composer-switch\{[^}]*grid-column:3;grid-row:1;justify-self:end/);
 assert.match(css,/\.call-composer-switch\{[^}]*min-width:44px;min-height:44px/);
 assert.doesNotMatch(css,/\.call-composer-switch button span/);
 assert.match(css,/\[data-composer-mode\] .friend-phone-buttons\.is-modern .friend-phone-keyboard\{display:none\}/);
 assert.match(composer,/document.getElementById\(inputId\+"-mode"\)\|\|buttonRef.current/);
});

test("recording keeps the stop control visible even if keyboard is expanded",()=>{
 const controls=read("friends/FriendCallControls.tsx");
 const textControls=Function("textMode","recording","return "+controls.match(/const textControls=([^;]+);/)[1]);
 const mode=Function("dock","recording","textControls","return "+controls.match(/data-composer-mode=\{([^}]+)\}/)[1]);
 const showButtons=Function("textControls","return "+controls.match(/\{([^{}]+)&&<div className="friend-phone-buttons is-modern"/)[1]);
 for(const textMode of [false,true])for(const recording of [false,true])for(const expanded of [false,true]){
  const text=textControls(textMode,recording);
  assert.equal(text,textMode&&!recording);
  assert.equal(mode({button:{},expanded},recording,text),!recording&&(textMode||expanded)?"text":"voice");
  assert.equal(showButtons(text),recording||!textMode,"recording always exposes the original stop control");
 }
 assert.equal(mode(undefined,false,textControls(false,false)),undefined);
 assert.equal(mode(undefined,false,textControls(true,false)),"text");
 assert.match(controls,/else if\(recording\)live\.finishReading\(\)/);
});
