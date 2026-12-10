const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
const page=read("web-spa/src/friends/FriendLiveConversation.tsx");
const starter=read("web-spa/src/live/GuestLiveStarter.tsx");
const styles=read("web-spa/src/friends/friendCall.css");

test("#68: voice pre-call never mounts the sticky composer over its gate buttons",()=>{
 // The phone layout is activated by a running/connecting Live session, not by screen width.
 assert.match(page,/const active=\["requesting-mic","connecting","listening","speaking","ending","reporting"\]\.includes\(live\.state\)/);
 assert.match(page,/active\|\|interruptedCaptions\?" friend-phone-stage":" friend-precall-stage"/);
 assert.doesNotMatch(page,/textFirst|textEntry|onTextGrant/);
 // The composer is mounted only for a running or interrupted voice session.
 // On the ordinary voice entry it must NOT exist while the verification CTAs are shown.
 assert.match(page,/\{\(active\|\|interruptedCaptions\)&&<LiveComposer\b/);
 assert.equal((page.match(/<LiveComposer\b/g)||[]).length,1);
 assert.match(starter,/<button ref=\{startButton\}[^>]*disabled=\{!challenge\}/);
 assert.doesNotMatch(starter,/onTextGrant|begin\(true\)/);
 assert.match(styles,/\.friend-precall-stage \.guest-live-entry \.btn\{[^}]*min-height:54px/);
 assert.match(styles,/\.friend-precall-stage \.guest-live-entry \.btn\.secondary,[^{]*\{[^}]*min-height:44px/);
});

test("#68: active-call path keeps its unified input",()=>{
 assert.doesNotMatch(page,/textEntry|onVerificationNeeded|onTextGrant/);
 assert.match(page,/onGrant=\{async grant=>\{setGuestStarted\(true\);resetGuestHints\(\);setGuestAuxiliaryToken\(grant.auxiliaryToken\);await live\.start\(grant\)\}\}/);
 assert.match(page,/\{active\|\|interruptedCaptions\?<FriendCallCaptions\b/);
 // Connected sessions still switch from the pre-call to phone-stage class.
 assert.match(page,/active\|\|interruptedCaptions\?" friend-phone-stage":" friend-precall-stage"/);
});
