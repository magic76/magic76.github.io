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

test("translation uses a black immersive session and never mounts global navigation",()=>{
 const app=read("web-spa/src/App.tsx"),page=read("web-spa/src/translation/LiveTranslationPage.tsx");
 const css=read("web-spa/src/translation/liveTranslation.css");
 const condition=app.match(/\{(!privateBoardRoute[^{}]+)&&<GlobalNav/);
 assert.ok(condition,"global navigation mount condition");
 const visible=(pathname,privateBoardRoute=false)=>Function("pathname","privateBoardRoute","return "+condition[1])(pathname,privateBoardRoute);
 for(const path of ["/explore/translate","/explore/translate/","/friend/live","/teacher/live","/lab/ai-talk","/teacher/board"])assert.equal(visible(path),false,path);
 for(const path of ["/","/explore","/chat","/learn","/me"])assert.equal(visible(path),true,path);
 assert.equal(visible("/circle",true),false);
 assert.match(page,/useLayoutEffect\(\(\)=>\{document\.body\.classList\.add\("teacher-theme","session-page","translation-session-page"\)/);
 assert.match(page,/classList\.remove\("teacher-theme","session-page","translation-session-page"\)/);
 assert.match(page,/<Link to="\/explore"/);
 assert.match(page,/<LiveControls live=\{live\}/);
 assert.match(css,/body\.translation-session-page\{background:#000000;padding:0;color-scheme:dark\}/);
 assert.match(css,/\.live-translation-page\{[^}]*background:#000000/);
});
