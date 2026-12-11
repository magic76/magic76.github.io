const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=p=>readFileSync("web-spa/src/"+p,"utf8");
test("only connected voice calls opt into the keyboard dock, including Shorts",()=>{
 const teacher=read("teacher/LivePage.tsx"),friend=read("friends/FriendLiveConversation.tsx");
 assert.match(teacher,/useCallComposerDock\(voiceConnected&&!endingCourse\)/);
 assert.match(friend,/useCallComposerDock\(voiceConnected\)/);
 for(const page of [teacher,friend]){
  assert.match(page,/keyboard=\{composerDock\.button\}/);
  assert.match(page,/\{\.\.\.composerDock\.composerProps\}/);
 }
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
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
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
