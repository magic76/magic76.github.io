const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const page=read("web-spa/src/teacher/PronunciationPage.tsx");
const hook=read("web-spa/src/live/useLiveSession.ts");
test("AI reading is the default while selected course and phrase links survive",()=>{
 assert.match(page,/passages\.find\(x=>x\.id===requested\)\|\|automatic/);
 assert.match(page,/practice\?\.phrase/);
 assert.match(page,/id:"custom"/);
 assert.match(page,/maxLength=\{1600\}/);
 assert.match(page,/if\(active\)return;board\.reset\(\);setSelected/);
});
test("shared board assigns a visible quote and keeps it through feedback",()=>{
 assert.match(page,/useInlineTeacherBoard\(true,spoken\)/);
 assert.match(page,/onVisualTurnComplete:board\.finish/);
 assert.match(page,/directReplies\.slice\(\)\.reverse\(\)\.flatMap/);
 assert.match(page,/block\.kind==="quote"/);
 assert.match(page,/block\.kind!=="quote"/);
 assert.match(page,/data-testid="pronunciation-reading-target"/);
 assert.match(page,/Never advance to a new reading target unless render_reply accepted its quote/);
 assert.match(page,/listen to the actual audio, not the transcript alone/);
 assert.match(page,/never invent an error, numeric pronunciation score/);
});
test("guest pronunciation uses only the existing reply grant and allowlist",()=>{
 assert.match(page,/GuestLiveStarter role="teacher" teacherVisual=\{board\.enabled\?"reply":undefined\}/);
 assert.match(hook,/memoryConfig\.pageKey==="teacher_pronunciation"&&visualMode==="reply"/);
 assert.match(hook,/grant\.teacherVisual===visualMode/);
 assert.match(hook,/guestVisualAllowed&&guestVisualNames\.includes\(call\.name\)/);
 assert.match(page,/GuestTrialCountdown secondsLeft=\{live\.guestSecondsLeft\}/);
});
