import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");
const css=read("web-spa/src/friends/friendUnifiedComposer.css");
const compact=css.slice(css.indexOf("/* Compact connected mobile calls:"));
const scope="body.teacher-theme.session-page .friend-live-page .friend-phone-stage:not(.friend-shorts-voice-compact,.friend-text-first-stage):has(>.friend-unified-composer):has(.friend-phone-controls)";
function rule(suffix){
 const start=compact.indexOf(scope+suffix+"{");
 assert.ok(start>=0,"missing compact rule: "+suffix);
 return compact.slice(start+scope.length+suffix.length+1,compact.indexOf("}",start));
}
test("mobile voice layout keeps the same shared composer and excludes pre-call, text-first and Shorts",()=>{
 assert.match(compact,/@media\(max-width:640px\)/);
 assert.match(scope,/\.friend-phone-stage:not\(\.friend-shorts-voice-compact,\.friend-text-first-stage\)/);
 assert.match(scope,/:has\(>\.friend-unified-composer\):has\(\.friend-phone-controls\)/);
 for(const page of ["teacher/LivePage.tsx","friends/FriendLiveConversation.tsx"]){
  const source=read("web-spa/src/"+page);
  assert.match(source,/<FriendUnifiedComposer live=\{live\}/);
  assert.match(source,/friend-voice-avatar-anchor/);
 }
});
test("compact identity preserves keyboard hiding and places a complete avatar beside settings",()=>{
 const identity=rule(":not(:has(>.friend-unified-composer textarea:focus))>.live-identity");
 assert.match(identity,/display:grid;grid-template-columns:56px minmax\(0,1fr\)/);
 assert.match(identity,/overflow:visible/);
 assert.match(rule(">.live-identity>.crew-conversation-summary"),/min-height:44px/);
 assert.match(rule(">.live-identity :is(.teacher-presence-shell,.teacher-live-avatar,.friend-live-avatar)"),/width:56px;height:56px/);
 assert.match(rule(">.live-identity:has(.friend-voice-volume)"),/padding-inline-end:56px/);
 assert.match(rule(">.live-identity .friend-voice-avatar-anchor>.friend-voice-volume"),/inset-inline-end:0/);
});
test("captions retain their scroll pane; dock controls and composer remain touch-sized",()=>{
 assert.match(rule(">.friend-phone-captions"),/flex:1 1 0;min-height:0;overflow-y:auto/);
 assert.match(rule(" .friend-phone-button svg"),/width:48px;height:48px/);
 assert.match(rule(" .friend-unified-input-row textarea"),/min-height:44px/);
 assert.match(rule(" .friend-unified-input-row button"),/min-height:44px;min-width:44px/);
 assert.match(rule(""),/safe-area-inset-bottom/);
 assert.match(rule(">.friend-unified-composer"),/padding:0/);
});
