const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const locales=["zh-TW","en","ja","es","pt-BR","id","ko","fr","de","vi","th"];

test("friend guest requires microphone verification before Live and has no pure text branch",()=>{
 const guest=read("web-spa/src/live/GuestLiveStarter.tsx");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(friend,/onGrant=\{async grant=>\{setGuestStarted\(true\);resetGuestHints\(\);setGuestAuxiliaryToken\(grant\.auxiliaryToken\);await live\.start\(grant\)\}\}/);
 assert.doesNotMatch(friend,/onTextGrant|textFallback|textFirst/);
 assert.doesNotMatch(guest,/textOnly|onTextGrant|textFallback|begin\(true\)/);
 assert.ok(guest.indexOf('navigator.mediaDevices.getUserMedia({audio:true})')<guest.indexOf('fetch(GUEST_TOKEN_ENDPOINT'));
 assert.match(guest,/await onGrant\(data\)/);
 assert.match(guest,/disabled=\{!paidStart&&verificationRequired&&!challenge\}/);
});
test("teacher lesson and fortune use voice recovery without alternate text routes",()=>{
 const teacher=read("web-spa/src/teacher/LivePage.tsx");
 const guest=read("web-spa/src/live/GuestLiveStarter.tsx");
 assert.doesNotMatch(teacher,/alternateParams|alternateHref|textFallback|TeacherTextCourseChat/);
 assert.match(teacher,/const fortuneKind:FortuneSpeakingKind\|null=p\.get\("fortune"\)/);
 assert.match(teacher,/<GuestLiveStarter role="teacher"/);
 assert.match(guest,/guestTrial\.retryMic/);
});
test("microphone guidance appears only after denied getUserMedia; other callers need no text fallback",()=>{
 const guest=read("web-spa/src/live/GuestLiveStarter.tsx");
 const before=guest.slice(0,guest.indexOf("async function begin()"));
 const after=guest.slice(guest.indexOf("async function begin()"));
 assert.doesNotMatch(before,/getUserMedia\(/);
 assert.doesNotMatch(before,/navigator\.permissions/);
 assert.match(after,/navigator\.mediaDevices\.getUserMedia\(\{audio:true\}\)/);
 assert.match(after,/if\(denied\)\{[\s\S]*?setMicPermissionDenied\(true\)/);
 assert.match(guest,/phase==="error"&&micPermissionDenied&&<p/);
 for(const caller of ["web-spa/src/souls/SoulChat.tsx"]){
  assert.match(read(caller),/<GuestLiveStarter role="friend"/);
  assert.doesNotMatch(read(caller),/textFallback=/);
 }
});

test("all 11 locales have short, distinct guest-card text and text-chat labels",()=>{
 for(const locale of locales){
  const trial=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/common.json`)).guestTrial;
  for(const key of ["homeDesc","chatByText","practiceByText","keySettingsLink"]){
   assert.equal(typeof trial[key],"string",`${locale}:${key}`);
   assert.ok(trial[key].length>=10,`${locale}:${key}`);
  }
  assert.doesNotMatch(trial.homeDesc,/Gemini/i);
  assert.doesNotMatch(trial.keySettingsLink,/Gemini/i);
  assert.match(trial.chatByText,/\{\{name\}\}/);
  assert.match(trial.practiceByText,/\{\{name\}\}/);
  assert.notEqual(trial.practiceByText,trial.chatByText);
  assert.match(trial.homeDesc,/3/);
  assert.match(trial.homeDesc,/10/);
  assert.match(trial.setupKey,/Gemini/i,"keep existing AccountPage setupKey copy");
 }
});
