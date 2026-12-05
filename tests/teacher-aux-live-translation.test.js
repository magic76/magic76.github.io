import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const hook=read("web-spa/src/live/useAuxiliaryLiveSession.ts");
const captions=read("web-spa/src/friends/FriendCallCaptions.tsx");
const provider=read("web-spa/src/live/secondLiveProvider.ts");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");

test("teacher voice and fortuneKind calls activate dedicated Live 4 auxiliary WS only when active and not text",()=>{
 assert.match(page,/import \{useAuxiliaryLiveSession\} from "\.\.\/live\/useAuxiliaryLiveSession"/);
 assert.match(page,/useAuxiliaryLiveSession\(sessionActive,false,true\)/);
 assert.match(page,/const sessionActive=\["requesting-mic","connecting","listening","speaking","ending","reporting"\]/);
 assert.match(hook,/if\(!active\|\|textMode\|\|!geminiKey\(\)\)return/);
 assert.match(hook,/startAuxiliarySession\(teacherTurnMode\)/);
 assert.match(hook,/return stopAuxiliarySession/);
 assert.match(page,/fortuneKind/);
});

test("teacher captions use one completed-turn request; the friend and no-key paths retain their existing translator",()=>{
 assert.match(page,/<FriendCallCaptions\b/);
 assert.match(page,/completedAssists=\{replyHints\.assists\}/);
 assert.match(captions,/const enabled=\(translationEnabled\?\?localEnabled\)&&!completedAssists/);
 assert.match(bubbles,/completedAssists\.get\(turnId\|\|""\)\?\.translation/);
 assert.match(bubbles,/renderTranslation\(turn\.output\?\.trim\(\)\|\|"",!showCurrentOutput&&latestAiKey===turn\.index,turn\.id\)/);
 assert.match(captions,/translateWithProvider\(part\.source,source,nativeLanguage/);
 assert.match(captions,/browser!\.instance!\.translate\(part\.source\)/);
 const hints=read("web-spa/src/live/useSuggestedReplies.ts");
 assert.match(hints,/requestTeacherTurnAssist\(turns,language,nativeLanguage,translate,suggest\)/);
 assert.match(hints,/assists:combinedTranslation!==undefined&&geminiKey\(\)\?assists:undefined/);
 assert.match(hints,/if\(epoch\.current!==scope\)return/);
 const combined=provider.slice(provider.indexOf("export async function requestTeacherTurnAssist"));
 assert.match(combined,/await active\.request\(/);
 assert.doesNotMatch(combined,/withFallback|translateCallSentence|generateReplyHints/);
 assert.match(provider,/AUX_PROVIDER_FLAG="koolo_aux_live_provider"/);
 assert.match(provider,/catch\{return http\(\)\}/);
});

test("teacher uses the combined settings, validates the completed output and stays below the TSX budget",()=>{
 assert.match(page,/useSuggestedReplies\(\{language:s\.targetLanguage,nativeLanguage:s\.nativeLanguage,combinedTranslation:display\.enabled\}\)/);
 assert.match(page,/if\(_turn\.hasValidOutput&&_turn\.output\?\.trim\(\)\)replyHints\.generate\(completedTurns\)/);
 assert.ok(Buffer.byteLength(page)<=26000,"teacher/LivePage.tsx exceeds 26000 B");
});
