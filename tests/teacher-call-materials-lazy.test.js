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
 assert.match(page,/const \[params\]=useSearchParams\(\),materials=useTeacherCallMaterials\(\);if\(params.has\("emperor"\)\)return <Navigate to="\/teacher\/scenarios" replace\/>;return <TopicCourseGate lesson=\{materials.course\}><TeacherNativeCourseGate lesson=\{materials.course\}>\{hint=><TeacherLiveSession \{\.\.\.materials\} nativeHint=\{hint\}\/>\}<\/TeacherNativeCourseGate><\/TopicCourseGate>/);
 assert.match(read("TopicCourseGate.tsx"),/lesson\?\.specialty&&target!=="英文"/);
 assert.match(read("TeacherTextCourseChat.tsx"),/course\?use\(loadTeacherCourse\(\)\):null/);
 assert.match(page,/saveVoicePracticeProgress\(course.id,saved.turns\)/);
 assert.ok(Buffer.byteLength(page)<26000,"Existing TeacherLivePage component size limit");
});
