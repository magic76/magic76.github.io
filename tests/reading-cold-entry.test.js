const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=name=>readFileSync("web-spa/src/teacher/"+name,"utf8");

test("default pronunciation and custom text do not import the course catalog",()=>{
 const page=read("PronunciationPage.tsx"),base=read("readingPassages.ts"),course=read("courseReadingPassages.ts");
 assert.doesNotMatch(page+base,/from\s*["']\.\/courseCatalog["']/);
 assert.match(page,/import\("\.\/courseReadingPassages"\)/);
 assert.match(page,/requested\?\.startsWith\("course-"\).*use\(loadCoursePassages\(\)\):readingPassages/);
 assert.match(page,/passages\.find\(x=>x\.id===requested\)\|\|automatic/);
 assert.match(course,/COURSE_LESSONS\.flatMap/);
 assert.match(course,/id:"course-"\+lesson\.id\+"-"\+index/);
 assert.match(course,/courseReadingPassages=\[\.\.\.readingPassages,\.\.\.coursePhrases\]/);
 assert.match(base,/readingPassages=\[\.\.\.quick,\.\.\.CLASSIC_READING_LIBRARY\]/);
 assert.match(page,/coursePassages=undefined;throw error/);
});

test("pronunciation debug panel is optional and cannot block normal call UI",()=>{
 const page=read("PronunciationPage.tsx");
 assert.match(page,/PronunciationDebugPanel=lazy\(\(\)=>import\("\.\/PronunciationDebugPanel"\)/);
 assert.match(page,/debugPanel=debug\?<Suspense fallback=\{null\}><PronunciationDebugPanel/);
});
