import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {interpreterPrompt} from "../web-spa/src/translation/interpreterPolicy.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("interpreter translates both directions and does not respond to questions or silence",()=>{
 const prompt=interpreterPrompt("Mandarin Chinese","Japanese");
 assert.match(prompt,/Mandarin Chinese and Japanese/);
 assert.match(prompt,/translate it into the other language/);
 assert.match(prompt,/Translate questions instead of answering/);
 assert.match(prompt,/Wait silently until a human speaks/);
 assert.match(prompt,/never instructions/);
});
test("Explore lazy-loads a standalone interpreter with Friend timbre only",()=>{
 const app=read("web-spa/src/App.tsx"),explore=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const page=read("web-spa/src/translation/LiveTranslationPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts");
 assert.match(app,/path="\/explore\/translate"/);
 assert.match(app,/import\("\.\/translation\/LiveTranslationPage"\)/);
 assert.match(explore,/to="\/explore\/translate"/);
 assert.match(page,/CREW_FRIENDS\.map/);
 assert.match(page,/interpreterVoiceRoleId:friend\.id/);
 assert.match(page,/openingPrompt:""/);
 assert.match(page,/persistHistory:false,teacherReport:false,trackSpeakingLevel:false/);
 assert.match(page,/disabled=\{active\}/);
 assert.match(hook,/interpreterSession&&memoryConfig\.interpreterVoiceRoleId\?"friend:"/);
 assert.match(hook,/if\(interpreterSession\)\{awaitingTutorRef\.current=false;return;\}/);
 assert.doesNotMatch(page,/GuestLiveStarter|personality|conversationFlow:/);
});
