const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
const root="web-spa/src/";
const starter=read(root+"live/GuestLiveStarter.tsx");
const friend=read(root+"friends/FriendLiveConversation.tsx");
const styles=read(root+"friends/friendCall.css");

test("unverified pre-call exposes only the gated voice action",()=>{
 assert.doesNotMatch(friend,/focusOnMount=|onTextGrant|textFirst/);
 assert.match(starter,/disabled=\{!paidStart&&verificationRequired&&!challenge\}/);
 for(const phase of ["checking","ready","unavailable"])assert.ok(starter.includes('phase==="'+phase+'"'),phase);
 assert.match(starter,/onClick=\{\(\)=>void begin\(\)\}/);
 assert.match(starter,/navigator\.mediaDevices\.getUserMedia\(\{audio:true\}\)/);
 assert.match(starter,/await onGrant\(data\)/);
});
test("microphone error exposes recovery, not a new text session",()=>{
 assert.doesNotMatch(starter,/textFallback|onTextGrant|offerGuestChallengeToken|preCallTextFallback/);
 assert.match(starter,/canRetryGuestMicrophone\(phase,micUnavailable,challenge,verificationRequired\)/);
 assert.match(starter,/guestTrial\.retryMic/);
 assert.match(styles,/\.friend-precall-stage \.guest-live-entry \.btn/);
});
test("#62: all 11 locale labels are string leaves with the friend's name",()=>{
 for(const lang of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-TW"]){
  const voice=JSON.parse(read(root+"i18n/locales/"+lang+"/voice.json"));
  const label=voice.friendLive.preCallTextFallback;
  assert.equal(typeof label,"string",lang);
  assert.ok(label.includes("{{name}}"),lang);
 }
});
