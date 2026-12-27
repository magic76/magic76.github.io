const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("languages without matching course material keep speaking and hide the full learning hub",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx");
 const entry=read("web-spa/src/teacher/LearningPlanEntry.tsx");
 const notes=read("web-spa/src/pages/NotesPage.tsx");
 assert.match(page,/const fullLearning=shownTarget==="英文"\|\|shownTarget==="日文"/);
 assert.match(page,/if\(!fullLearning\)return null/);
 assert.match(page,/hubActions=\{fullLearning\?/);
 assert.match(page,/<LearningPlanEntry withTeacher learnHubHint=\{shownHint\} afterTeacher=\{content\}/);
 assert.match(entry,/withTeacher\?<><CurrentTeacherCard[^;]*afterTeacher\?\.\(null,null\)/);
 assert.match(notes,/<SectionFrame section="notes">/);
});
