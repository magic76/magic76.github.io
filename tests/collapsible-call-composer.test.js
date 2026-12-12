const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=p=>readFileSync("web-spa/src/"+p,"utf8");
test("only connected voice calls opt into the keyboard dock, including Shorts",()=>{
 const teacher=read("teacher/LivePage.tsx"),friend=read("friends/FriendLiveConversation.tsx");
 assert.match(teacher,/useCallComposerDock\(voiceConnected&&!endingCourse\)/);
 assert.match(friend,/useCallComposerDock\(voiceConnected\)/);
 assert.match(friend,/keyboard=\{composerDock\.button\}/);
 assert.match(teacher,/keyboard=\{inputDock\(live,profile,composerDock\)\}/);
 assert.match(teacher,/const voiceConnected=live\.micEnabled&&\(live\.state==="listening"\|\|live\.state==="speaking"\)/);
 for(const page of [teacher,friend])assert.match(page,/\{\.\.\.composerDock\.composerProps\}/);
 const tools=read("teacher/TeacherLiveTools.tsx");
 assert.match(tools,/if\(!composer\.button\|\|!live\.micEnabled\|\|!\(live\.state==="listening"\|\|live\.state==="speaking"\)\)return undefined/);
 assert.match(tools,/return live\.guestMode\?composer\.button:<TeacherImageDock live=\{live\} profile=\{profile\} composer=\{composer\}\/>/);
 // Execute the actual input selector, substituting only the JSX element with a sentinel.
 const body=tools.slice(tools.indexOf("export function inputDock("),tools.indexOf("/** Still capture"));
 const select=Function(body.slice(body.indexOf("\n")+1,body.lastIndexOf("}")).replace("<TeacherImageDock live={live} profile={profile} composer={composer}/>","imageDock").replace(/^/,"return function(live,composer,imageDock){\n")+"\n}");
 const input=select(),keyboard={},imageDock={};
 for(const state of ["idle","requesting-mic","connecting","listening","speaking","ending","reporting","ended","error"]){
  for(const micEnabled of [false,true])for(const guestMode of [false,true])for(const enabled of [false,true]){
   const connected=enabled&&micEnabled&&["listening","speaking"].includes(state);
   assert.equal(input({state,micEnabled,guestMode},{button:enabled?keyboard:undefined},imageDock),connected?(guestMode?keyboard:imageDock):undefined,`${state}, mic=${micEnabled}, guest=${guestMode}, enabled=${enabled}`);
  }
 }
 assert.match(read("live/LiveComposer.tsx"),/const open=\(\)=>\{if\(!enabled\)return;/);
 const controls=read("friends/FriendCallControls.tsx");
 assert.match(controls,/className="friend-call-side">\{keyboard\|\|\(header&&<button[^>]*disabled/);
});
test("keyboard opens in the user gesture, hides without unmounting, and closes only after successful send",()=>{
 const composer=read("live/LiveComposer.tsx");
 assert.match(composer,/useState\(false\)/);
 assert.match(composer,/flushSync\(\(\)=>setExpanded\(true\)\)/);
 assert.match(composer,/querySelector\("textarea"\)\?\.focus/);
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
