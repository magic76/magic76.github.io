import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");
const css=read("web-spa/src/live/liveComposer.css");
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
 for(const [page,avatarSource] of [["teacher/LivePage.tsx","teacher/TeacherCallHeaderButtons.tsx"],["friends/FriendLiveConversation.tsx","friends/FriendLiveConversation.tsx"]]){
  const source=read("web-spa/src/"+page);
  assert.match(source,/<LiveComposer live=\{live\}/);
  assert.match(read("web-spa/src/"+avatarSource),/friend-voice-avatar-anchor/);
 }
});
test("compact identity preserves keyboard hiding and places a complete avatar beside settings",()=>{
 const identity=rule(":not(:has(>.friend-unified-composer textarea:focus))>.live-identity");
 assert.match(identity,/display:grid;grid-template-columns:44px minmax\(0,1fr\)/);
 assert.match(identity,/overflow:visible/);
 assert.match(rule(">.live-identity>.crew-conversation-summary"),/min-height:44px/);
 assert.match(rule(">.live-identity :is(.teacher-presence-shell,.teacher-live-avatar,.friend-live-avatar)"),/width:44px;height:44px/);
 assert.match(rule(">.live-identity:has(.friend-voice-volume)"),/padding-inline-end:56px/);
 assert.match(rule(">.live-identity .friend-voice-avatar-anchor>.friend-voice-volume"),/inset-inline-end:0/);
});
test("captions retain their scroll pane; dock controls and composer remain touch-sized",()=>{
 assert.match(rule(">.friend-phone-captions"),/flex:1 1 0;min-height:0;overflow-y:auto/);
 assert.match(rule(" .friend-phone-button svg"),/width:44px;height:44px/);
 assert.match(rule(" .friend-phone-button[data-primary-action=\"true\"] svg"),/width:58px;height:58px/);
 assert.match(rule(" .friend-phone-button"),/min-width:44px;min-height:60px/);
 assert.match(rule(" .friend-phone-button.is-end svg"),/background:#792b38;color:#fff/);
 assert.match(rule(" .friend-unified-input-row textarea"),/min-height:44px/);
 assert.match(rule(" .friend-unified-input-row button"),/min-height:44px;min-width:44px/);
 assert.match(rule(":not(:has(>.call-camera-companion))"),/safe-area-inset-bottom/);
 assert.match(rule(">.friend-unified-composer"),/padding:0/);
});

test("ordinary mobile dialogue is distinct and larger without changing visual lessons or assist content",()=>{
 assert.match(rule(" .friend-chat-bubbles .friend-bubble-ai:not(.has-visual-reply)"),/background:#303967;color:#fff/);
 assert.match(rule(" .friend-chat-bubbles .friend-bubble-user"),/background:#25272f;color:#fff/);
 assert.match(rule(" .friend-chat-bubbles .friend-bubble:not(.has-visual-reply)>p"),/font-size:15px;line-height:1.55/);
 assert.match(rule(" .friend-chat-bubbles .friend-bubble-ai:not(.has-visual-reply)>small"),/display:none/);
 const controls=read("web-spa/src/friends/FriendCallControls.tsx");
 assert.equal((controls.match(/data-primary-action="true"/g)||[]).length,2);
 assert.match(controls,/if\(live\.muted\)live\.toggleMute\(\);else if\(recording\)live\.finishReading\(\);else if\(interruptible\)\{if\(live\.interrupt\(\)\)window\.dispatchEvent\(new Event\("crew-friend-call-interrupt"\)\)\}else live\.beginReading\(\)/);
 assert.match(controls,/disabled=\{!ready\|\|!live\.micEnabled\|\|\(!recording&&!live\.muted&&interruptible&&disableInterrupt\)\}/);
 assert.match(controls,/onClick=\{live.toggleMute\}/);
 assert.match(controls,/live.interrupt\(\)/);
 assert.match(controls,/void onEnd\(\)/);
 assert.match(controls,/friend-phone-balance/);
});

test("shared voice dock is available without a mode slider and preserves each role's actions",()=>{
 const style=read("web-spa/src/live/callDock.css");
 const friend=read("web-spa/src/friends/FriendCallControls.tsx");
 const live=read("web-spa/src/live/LiveControls.tsx");
 const story=read("web-spa/src/story/player/StoryPlayerView.tsx");
 assert.match(friend,/import "\.\.\/live\/callDock\.css"/);
 assert.match(live,/import "\.\/callDock\.css"/);
 assert.match(story,/import "\.\.\/\.\.\/live\/callDock\.css"/);
 assert.match(style,/\.friend-phone-controls \.friend-phone-buttons\.is-modern\{[^}]*grid-template-columns:minmax\(0,1fr\) 84px minmax\(0,1fr\)/);
 assert.match(style,/\.friend-phone-buttons\.is-modern::before\{[^}]*background:radial-gradient\(circle at 50% 8px,transparent 40px/);
 assert.match(style,/--call-primary:#5546c8;--call-end:#792b38/);
 assert.match(style,/\.crew-voice-dock \.crew-voice-dock-main/);
 assert.match(style,/\.crew-game-voice-controls \.crew-game-voice-actions/);
 assert.match(style,/\.story-player-live-tools/);
 assert.equal((live.match(/data-primary-action="true"/g)||[]).length,2);
 assert.match(live,/onClick=\{live.toggleMute\}/);
 assert.match(live,/onEnd\?onEnd\(\):live.stop\(\)/);
 assert.match(story,/type="range" min="0" max="300"/);
 assert.match(story,/onClick=\{\(\)=>void live.stop\(\)\}/);
});

test("shared ordinary captions use readable regular text without changing teaching material",()=>{
 const style=read("web-spa/src/friends/friendCallBubbles.css");
 assert.match(style,/\.friend-phone-stage \.friend-chat-bubbles \.friend-bubble:not\(\.has-visual-reply\)>p\{font-size:15px;line-height:1\.55;font-weight:450;margin:0\}/);
});
