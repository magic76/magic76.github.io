const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=name=>readFileSync("web-spa/src/teacher/"+name,"utf8");

test("teacher conversation waits for course and grammar modules only on explicit teaching links",()=>{
 const page=read("LivePage.tsx"),loader=read("teacherCallMaterials.ts");
 const sources=[page,read("TopicCourseGate.tsx"),read("TeacherTextCourseChat.tsx"),read("LiveCourseProgress.tsx"),read("TeacherLiveResults.tsx")];
 for(const source of sources)assert.doesNotMatch(source,/from\s*["']\.\/(?:courseCatalog|courseProgress|courseLocale|grammarExplanation)["']/);
 assert.match(loader,/lessonId\?use\(loadTeacherCourse\(\)\):null/);
 assert.match(loader,/params\.get\("intent"\)==="review"&&grammarId\?use\(loadTeacherGrammar\(\)\):null/);
 assert.match(loader,/courseApi\?\.courseLesson\(lessonId\|\|""\)\?\?null/);
 assert.match(loader,/import\("\.\/courseCatalog"\)/);
 assert.match(loader,/import\("\.\/grammarExplanation"\)/);
 assert.match(page,/const \[params\]=useSearchParams\(\),materials=useTeacherCallMaterials\(\);if\(params.has\("emperor"\)\)return <Navigate to="\/teacher\/scenarios" replace\/>;if\(params.has\("material"\)&&!materials.material\)return <Navigate to="\/learn" replace\/>;return <TopicCourseGate lesson=\{materials.course\}><TeacherNativeCourseGate lesson=\{materials.course\}>\{hint=><TeacherLiveSession \{\.\.\.materials\} nativeHint=\{hint\}\/>\}<\/TeacherNativeCourseGate><\/TopicCourseGate>/);
 assert.match(read("TopicCourseGate.tsx"),/lesson\?\.specialty&&target!=="英文"/);
 assert.match(read("TeacherTextCourseChat.tsx"),/course\?use\(loadTeacherCourse\(\)\):null/);
 assert.match(page,/saveVoicePracticeProgress\(course.id,saved.turns\)/);
 assert.ok(Buffer.byteLength(page)<26000,"Existing TeacherLivePage component size limit");
});

test("reading links select only authored language-scoped material without loading catalogs for ordinary calls",()=>{
 const loader=read("teacherCallMaterials.ts"),page=read("LivePage.tsx");
 assert.match(loader,/readingAllowed&&target==="日文"&&materialId\.startsWith\("ja:"\)/);
 assert.match(loader,/readingAllowed&&target==="中文"&&materialId\.startsWith\("zh:"\)/);
 assert.match(loader,/import\("\.\/japaneseLessons\.mjs"\)/);assert.match(loader,/import\("\.\/chineseLessons\.mjs"\)/);
 assert.match(loader,/explanation:lesson\.explanation\.en,kana:lesson\.kana\|\|undefined,examples:lesson\.examples/);
 assert.match(loader,/JSON\.stringify\(data\)/);assert.match(loader,/Do not impose stages, count exchanges, infer mastery/);
 assert.match(page,/material\?material\.titleEn/);assert.match(page,/!news&&!material\)markReviewPracticed/);
});

test("ordinary teacher live entry avoids static imports of picture English, course guide, fortune report, friend memory, and placement bank",()=>{
 const page=read("LivePage.tsx"),loader=read("teacherCallMaterials.ts"),memory=read("useTeacherMemory.ts"),opening=read("teacherCallOpening.ts");
 assert.doesNotMatch(loader,/from\s*["']\.\/(?:pictureEnglishMvp|pictureStoryCourse)["']/);
 assert.match(loader,/import\("\.\/pictureStoryCourse"\)/);
 assert.match(loader,/import\("\.\/liveCourseGuide"\)/);
 for(const source of [page,opening,read("LiveCourseProgress.tsx"),read("TeacherLiveResults.tsx")])
  assert.doesNotMatch(source,/from\s*["']\.\/liveCourseGuide["']/);
 for(const source of [page,opening])
  assert.doesNotMatch(source,/from\s*["']\.\/fortuneSpeaking["']/);
 assert.doesNotMatch(memory,/from\s*["']\.\.\/friends\/friendMemory["']/);
 assert.doesNotMatch(memory,/from\s*["']\.\/coursePlacement["']/);
 assert.doesNotMatch(readFileSync("web-spa/src/live/useLiveSession.ts","utf8"),/from\s*["']\.\/englishAssessment\.mjs["']/);
});
