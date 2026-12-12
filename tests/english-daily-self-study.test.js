const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");

test("Learn no longer mounts the retired daily English checklist or its extra speaking entry",()=>{
 const hub=read("pages/LearnHubExtras.tsx");
 assert.doesNotMatch(hub,/DailySelfStudyPanel|crew-learn-daily-speaking|今日英文自學/);
 for(const file of ["DailySelfStudyPanel.tsx","dailySelfStudy.ts","dailySelfStudy.css"])assert.equal(fs.existsSync("web-spa/src/teacher/"+file),false,file);
 assert.doesNotMatch(read("pages/crewSections.css"),/crew-learn-daily-speaking/);
});

test("Removing the checklist preserves direct learning, speaking and review entry points",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),section=read("pages/LearnSectionPage.tsx");
 for(const route of ['/teacher/scenarios','/teacher/course','/teacher/phrasebook?view=review&due=1'])assert.ok(hub.includes('to="'+route+'"'),route);
 const entry=read("teacher/LearningPlanEntry.tsx"),teacher=read("teacher/CurrentTeacherCard.tsx");
 assert.match(section,/<LearningPlanEntry withTeacher\/>/);
 assert.match(entry,/<CurrentTeacherCard next=\{next\}\/>/);
 assert.match(teacher,/const startPath="\/teacher\/live"\+/);
 assert.match(teacher,/<Link className="crew-learn-teacher-start" to=\{selected.href\} state=\{avatarBridgeState\}>/);
 assert.match(teacher,/\{choices.length>1&&<button[^>]*className="crew-learn-teacher-mode"/);
 assert.match(teacher,/<QuickDialog title=\{t\("practice.choose"\)\}/);
 assert.doesNotMatch(teacher,/crew-learn-teacher-free/);
 assert.doesNotMatch(hub,/to="\/teacher\/live"/);
 assert.match(hub,/to=\{"\/teacher\/course\/"\+topic\.id\}/);
 assert.match(section,/to:"\/teacher\/vocabulary"/);
 assert.match(section,/<LearningSnapshot compact\/>/);
});
