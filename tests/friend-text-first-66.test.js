const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
const root="web-spa/src/";
const page=read(root+"friends/FriendLiveConversation.tsx");
const composer=read(root+"live/LiveComposer.tsx");
const starter=read(root+"live/GuestLiveStarter.tsx");
const css=read(root+"live/liveComposer.css");

test("legacy chat=text links cannot select a separate text session",()=>{
 assert.doesNotMatch(page,/textFirst|textEntry|onTextGrant|voiceParams|friend-text-first-stage/);
 assert.match(page,/onGrant=\{async grant=>\{setGuestStarted\(true\);resetGuestHints\(\);setGuestAuxiliaryToken\(grant\.auxiliaryToken\);await live\.start\(grant\)\}\}/);
 assert.match(starter,/phase==="ready"&&<>\{!paidStart&&verificationRequired&&<><div ref=\{host\}/);
 assert.match(starter,/<button ref=\{startButton\}[^>]*disabled=\{!paidStart&&verificationRequired&&!challenge\}/);
 assert.doesNotMatch(starter,/textEntry|onTextGrant|begin\(true\)/);
});
test("keyboard never starts a session or spends a guest grant",()=>{
 assert.match(composer,/if\(!text\|\|busy\|\|!connected\|\|!live\.micEnabled\)return/);
 assert.match(composer,/live\.sendText\(text,true\)/);
 assert.doesNotMatch(composer,/live\.start\(|pendingText|onVerificationNeeded|enableMicrophone/);
 assert.match(page,/useCallComposerDock\(voiceConnected\)/);
});
test("voice composer keeps accessible sizing and mobile viewport layout",()=>{
 assert.match(css,/--crew-friend-viewport-height/);
 assert.match(css,/min-height:44px/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 for(const file of ["friends/FriendLiveConversation.tsx","live/LiveComposer.tsx","live/GuestLiveStarter.tsx"])
  assert.ok(Buffer.byteLength(read(root+file))<26000,file);
});
test("#66: all 11 languages explain verification and queued sending",()=>{
 for(const lang of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-TW"]){
  const voice=JSON.parse(read(root+"i18n/locales/"+lang+"/voice.json"));
  for(const key of ["verifyBeforeSend","connectingText"]){
   assert.equal(typeof voice.friendLive[key],"string",lang+"."+key);
   assert.ok(voice.friendLive[key].trim().length>=6,lang+"."+key);
  }
 }
 assert.equal(JSON.parse(read(root+"i18n/locales/zh-TW/voice.json")).friendLive.verifyBeforeSend,"請先完成驗證");
});
