import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const provider=read("web-spa/src/live/secondLiveProvider.ts");
test("both roles use one text-only Live 4 auxiliary without tools or HTTP fallback",()=>{
 assert.match(provider,/new window\.CrewLive\.Session/);
 assert.match(provider,/textOnly:true,models:\["gemini-4-live"\],maxLiveAttempts:1/);
 assert.doesNotMatch(provider,/tools:|translateCallSentence|generateReplyHints|withFallback|text-http/);
 assert.match(provider,/maxResumeAttempts:2/);
 assert.match(provider,/await session\.start\(\)/);
 assert.match(provider,/await session\.stop\(\)/);
 const live=read("crew-live.js");
 assert.match(live,/DEFAULT_MODELS=\["gemini-4-live","gemini-3\.8-live"/);
 assert.match(live,/this\.textOnly=this\.options\.textOnly===true/);
 assert.match(live,/_resumeAfterGoAway/);
});
test("secondary requests prioritize queued translation, validate and fail closed",()=>{
 assert.match(provider,/onTerminal:/);assert.match(provider,/onError:/);
 assert.match(provider,/auxiliary timeout/);assert.match(provider,/parseAuxiliaryJson\(raw\)/);
 assert.match(provider,/this\.queue\.findIndex\(job=>job\.translation\)/);
 assert.match(provider,/job\.signal\?\.aborted/);
 assert.match(provider,/parseSuggestedReplies\(result,1\)/);
});
test("friend call owns secondary session only while active and with a BYOK key",()=>{
 const lifecycle=read("web-spa/src/live/useAuxiliaryLiveSession.ts");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
 const hints=read("web-spa/src/live/useSuggestedReplies.ts");
 assert.match(lifecycle,/!active\|\|textMode\|\|!geminiKey\(\)/);
 assert.match(lifecycle,/return stopAuxiliarySession/);
 assert.match(friend,/useAuxiliaryLiveSession\(active,false\)/);
 assert.match(captions,/translateWithProvider\(part\.source,source,nativeLanguage,onText,controller\.signal\)/);
 assert.match(hints,/suggestWithProvider\(turns,language,nativeLanguage,controller\.signal\)/);
 assert.ok(Buffer.byteLength(friend)<26000);
});
