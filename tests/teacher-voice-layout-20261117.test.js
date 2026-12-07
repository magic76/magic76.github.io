import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
const css=read("web-spa/src/teacher/teacherCall.css");

test("ordinary teacher and friend calls show compact remaining time in the control footer",()=>{
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const controls=read("web-spa/src/friends/FriendCallControls.tsx");
 const compactCss=read("web-spa/src/live/guestTrialExperience.css");
 assert.match(captions,/headerAccessory\?:ReactNode/);
 assert.match(captions,/\{headerAccessory\}/);
 for(const source of [page,friend]){
  assert.match(source,/<FriendCallControls [^>]*showVoiceBalance\/>/);
  assert.doesNotMatch(source,/<GuestTrialCountdown /);
 }
 assert.match(controls,/live.paidVoice\?live.paidRemainingSeconds:live.guestSecondsLeft/);
 assert.match(controls,/friend-phone-duration[\s\S]*friend-phone-balance[\s\S]*friend-phone-buttons/);
 assert.match(controls,/showVoiceBalance&&live.guestMode/);
 assert.match(compactCss,/\.friend-phone-balance\{font-size:12px/);
 assert.match(compactCss,/\.friend-phone-balance\.is-soon\{color:/);
});

test("teacher call ring, captions and bottom buttons have dedicated mobile layout",()=>{
 assert.ok(css.includes(".teacher-live-stage.friend-phone-stage>.live-identity{padding-top:18px"));
 assert.ok(css.includes("min-height:64px;width:64px;height:64px"));
 assert.ok(css.includes("body.teacher-theme.session-page .teacher-call-page .teacher-live-stage.friend-phone-stage{\n  padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px))"));
 assert.ok(css.includes(".friend-caption-ai>p{font-size:14px}"));
 assert.ok(css.includes("flex:1 1 auto;min-height:0;overflow-y:auto"));
 assert.ok(css.includes(".teacher-live-stage.friend-phone-stage>.teacher-call-voice-dock{\n margin-top:auto"));
 assert.match(read("web-spa/src/friends/FriendCallControls.tsx"),/friend-phone-balance/);
});

test("teacher transcript remains a native vertical scroll container after all scoped overrides",()=>{
 const rules=[...css.matchAll(/\.teacher-call-page \.teacher-live-stage\.friend-phone-stage>\.friend-phone-captions\s*\{([^}]+)\}/g)];
 assert.ok(rules.length>=2,"check both original and follow-up rules");
 for(const [,body] of rules){
  assert.match(body,/flex:1 1 0/);
  assert.match(body,/min-height:0/);
  assert.match(body,/overflow-y:auto/);
  assert.doesNotMatch(body,/(?:^|;)\s*overflow\s*:\s*(?:hidden|clip)\b/);
 }
 assert.match(rules.at(-1)[1],/overscroll-behavior:contain/);
 assert.match(rules.at(-1)[1],/scroll-behavior:auto/);
});
