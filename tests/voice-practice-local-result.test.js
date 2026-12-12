const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
function setup(){
 const source=fs.readFileSync(path.join(__dirname,"../web-spa/src/teacher/courseProgress.ts"),"utf8");
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import.*(?:\n|$)/gm,"").replace(/\bexport\s+(?=(?:function|const|let|class))/g,"");
 const lessons=[{id:"a",trackId:"t"},{id:"b",trackId:"t"}], data=new Map(),exports={};
 const context={exports,COURSE_LESSONS:lessons,courseLesson:id=>lessons.find(x=>x.id===id),lessonsForTrack:id=>lessons.filter(x=>x.trackId===id),localStorage:{getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)}};
 vm.runInNewContext(js+"\nObject.assign(exports,{completedVoiceExchanges,saveVoicePracticeProgress,saveLessonProgress,lessonProgress,lessonUnlocked});",context);
 return{...exports,data};
}
test("all authored lessons are selectable and practice requires a real exchange without awarding points",()=>{
 const p=setup();
 assert.equal(p.completedVoiceExchanges([{output:"Hello"},{input:" ",output:"Hi"},{input:"yes"},{input:"tea",output:"Okay"}]),1);
 assert.equal(p.saveVoicePracticeProgress("a",[{output:"Hello"}]),false);
 assert.equal(p.lessonUnlocked("b"),true);
 assert.equal(p.lessonUnlocked("missing"),false);
 assert.equal(p.saveVoicePracticeProgress("missing",[{input:"Hello",output:"Hi"}]),false);
 assert.equal(p.saveVoicePracticeProgress("b",[{input:"Hello",output:"Hi"}]),true);
 assert.equal(p.lessonProgress("b").completed,true);
 assert.equal(p.lessonProgress("a").completed,false);
 assert.equal(p.saveVoicePracticeProgress("a",[{input:"Hello",output:"Hi"}]),true);
 assert.equal(p.lessonProgress("a").stars,0);
 assert.equal(p.lessonProgress("a").bestScore,0);
 assert.equal(p.lessonProgress("a").completed,true);
 assert.equal(p.lessonUnlocked("b"),true);
});
test("previous verified scores remain unchanged after unscored practice",()=>{
 const p=setup();
 p.saveLessonProgress("a",2,75);
 assert.equal(p.saveVoicePracticeProgress("a",[{input:"Hello",output:"Hi"}]),true);
 assert.equal(p.lessonProgress("a").stars,2);
 assert.equal(p.lessonProgress("a").bestScore,75);
});
