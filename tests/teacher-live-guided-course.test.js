const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(require("node:path").join(__dirname,"..","web-spa/src",p),"utf8");
const api={};
vm.runInNewContext(stripTypeScriptTypes(read("teacher/liveCourseGuide.ts"),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\nObject.assign(api,{nextCourseStage,liveCourseHref,liveCoursePolicy,COURSE_STAGES})",{api});
test("guided course stage is sequential and refuses malformed, repeated or skipped stage",()=>{
 assert.equal(api.nextCourseStage(0,{stage:"model"}),1);
 assert.equal(api.nextCourseStage(1,{stage:"practice"}),2);
 for(const input of [null,{}, {stage:"intro"},{stage:"recap"},{stage:4}])assert.equal(api.nextCourseStage(0,input),null);
 assert.equal(api.nextCourseStage(4,{stage:"recap"}),null);
});
test("guided course policy uses native visual tool only when available",()=>{
 const lesson={titleEn:"Coffee",scene:"Cafe",missions:[{titleEn:"Order coffee"}]};
 assert.match(api.liveCoursePolicy(lesson,true),/Call render_reply proactively/);
 assert.doesNotMatch(api.liveCoursePolicy(lesson,false),/Call render_reply proactively/);
 assert.equal(api.liveCourseHref("a b"),"/teacher/live?mode=guided-course&lesson=a%20b");
});
test("guided course is additive and roleplay remains accessible",()=>{
 const page=read("teacher/LivePage.tsx"),brief=read("teacher/CourseBriefing.tsx");
 assert.match(page,/const isRoleplay=!isGuidedCourse/);
 assert.match(page,/\(!course\|\|isGuidedCourse\)&&Boolean\(geminiKey\(\)\)/);
 assert.match(page,/<LiveCourseProgress/);
 assert.match(brief,/liveCourseHref\(lesson.id\)/);
 assert.match(brief,/mode=course&lesson=/);
 assert.match(read("pages/LearnHubExtras.tsx"),/to=\{liveCourseHref\(lesson.id\)\}/);
});
