import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("free quota labels distinguish HTTP text generations and Live grants",()=>{
 const panel=read("web-spa/src/analytics/FreeQuotaPanel.tsx");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.ok(panel.includes("獨立文字聊天已移除；文字 API 額度仍供相容端點使用"));
 assert.ok(panel.includes("免費文字 API"));
 assert.ok(panel.includes("全站免費 Live 憑證核發（朋友與老師語音）"));
 assert.ok(panel.includes("訪客 {data.guestVoiceUsed} 次／會員 {data.memberVoiceUsed} 次"));
 assert.ok(friend.includes("await live.start(grant)"));
});
test("guest verification failures offer explicit recovery without minting a grant",()=>{
 const src=read("web-spa/src/live/GuestLiveStarter.tsx");
 assert.ok(src.includes('setVerificationFailed(true);setChallenge("")'));
 assert.ok(src.includes('setVerificationFailed(false);setChallenge(token)'));
 assert.ok(src.includes('phase==="ready"&&verificationFailed&&!challenge'));
 assert.ok(src.includes('invalidateGuestTrialConfig();setChallenge("");setVerificationFailed(false)'));
 assert.ok(src.includes('if(cancelled||!active.current)return;'));
});
