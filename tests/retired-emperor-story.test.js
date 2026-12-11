const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const read=p=>fs.readFileSync("web-spa/src/"+p,"utf8");
test("retired emperor story cannot mount or start Live from old bookmarks",()=>{
 for(const path of ["EmperorStoryPage.tsx","EmperorVoiceBeat.tsx","emperorStory.ts","emperorStory.css","useEmperorScene.ts"])assert.equal(fs.existsSync("web-spa/src/teacher/"+path),false,path);
 const live=read("teacher/LivePage.tsx"),scenarios=read("teacher/EnglishScenariosPage.tsx");
 assert.match(live,/if\(params.has\("emperor"\)\)return <Navigate to="\/teacher\/scenarios" replace\/>/);
 assert.doesNotMatch(live,/useEmperorScene|emperor\.policy|emperor\?\.panel|persistHistory:!emperor/);
 assert.doesNotMatch(scenarios,/EmperorStoryPage|story=emperor/);
 assert.match(scenarios,/export function EnglishScenariosPage\(/);
 assert.match(scenarios,/ENGLISH_SCENARIOS.filter/);
 assert.match(read("teacher/CoursePage.tsx"),/COURSE_TRACKS/);
 assert.doesNotMatch(read("pages/AdventurePage.tsx")+read("pages/LearnHubExtras.tsx"),/story=emperor/);
});
