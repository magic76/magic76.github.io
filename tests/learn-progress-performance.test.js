const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

test("course summary and next lesson read each progress record only once",()=>{
 const source=fs.readFileSync("web-spa/src/teacher/courseProgress.ts","utf8");
 const js=stripTypeScriptTypes(source.replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+(?=(?:function|const|type)\b)/g,""),{mode:"strip"});
 const lessons=[{id:"a1",trackId:"a"},{id:"a2",trackId:"a"},{id:"a3",trackId:"a"},{id:"b1",trackId:"b"},{id:"b2",trackId:"b",specialty:true}];
 const scored="crew_teacher_course_progress_v1",textKey="crew_teacher_course_text_progress_v1";
 const records={[scored]:{a1:{completed:true,stars:2}},[textKey]:{a2:1}};
 const reads={};
 const localStorage={getItem(key){reads[key]=(reads[key]||0)+1;return JSON.stringify(records[key]||{});}};
 const ctx={COURSE_LESSONS:lessons,courseLesson:id=>lessons.find(l=>l.id===id),lessonsForTrack:id=>lessons.filter(l=>l.trackId===id),localStorage};
 const p=vm.runInNewContext("(function("+Object.keys(ctx).join(",")+"){"+js+"\nreturn {completedLessons,textCompletedLessons,totalStars,bestNextLesson,nextUnlockedLesson};})")(...Object.values(ctx));
 const once=(fn,expected,s=1,t=1)=>{
  delete reads[scored];delete reads[textKey];
  assert.equal(fn(),expected);assert.equal(reads[scored]||0,s);assert.equal(reads[textKey]||0,t);
 };
 once(()=>p.completedLessons(),2);
 once(()=>p.textCompletedLessons(),1,0,1);
 once(()=>p.totalStars(),2,1,0);
 once(()=>p.bestNextLesson().id,"a3");
 once(()=>p.nextUnlockedLesson("a").id,"a3");
 records[textKey].a3=2;
 once(()=>p.bestNextLesson().id,"b1");
 records[scored].b1={completed:true,stars:1};
 once(()=>p.nextUnlockedLesson("b").id,"b2");
});

test("daily review reads a single vocabulary snapshot",()=>{
 const source=fs.readFileSync("web-spa/src/teacher/DailySelfStudyPanel.tsx","utf8");
 assert.match(source,/const snapshot=vocabProgressSnapshot\("en"\)/);
 assert.doesNotMatch(source,/\bvocabProgress\(/);
});
