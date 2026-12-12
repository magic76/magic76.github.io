const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const base="web-spa/src/teacher/",read=name=>fs.readFileSync(base+name,"utf8"),api={};
vm.runInNewContext(stripTypeScriptTypes(read("manualStudyState.ts"),{mode:"strip"}).replace(/\bexport\s+(?=function\b)/g,"")+"\nObject.assign(api,{emptyManualStudyState,decodeManualStudyState,setManualStudyMark,manualStudyVisible,manualStudyStorageKey})",{api});
test("manual marks persist independently and can be undone; pending is the default",()=>{
 const initial=api.emptyManualStudyState();
 assert.equal(initial.filter,"pending");assert.ok(api.manualStudyVisible(initial,"a"));
 const marked=api.setManualStudyMark(initial,"a",true);
 assert.ok(!api.manualStudyVisible(marked,"a"));assert.ok(api.manualStudyVisible(marked,"b"));assert.equal(initial.marked.length,0);
 const restored=api.decodeManualStudyState(JSON.stringify({...marked,view:"pair"}));assert.equal(restored.view,"pair");
 assert.ok(api.manualStudyVisible({...restored,filter:"all"},"a"));assert.ok(api.manualStudyVisible({...restored,filter:"done"},"a"));
 assert.ok(!api.manualStudyVisible({...restored,filter:"done"},"b"));assert.equal(api.setManualStudyMark(marked,"a",true).marked.length,1);
 assert.ok(api.manualStudyVisible(api.setManualStudyMark(restored,"a",false),"a"));
 assert.notEqual(api.manualStudyStorageKey("en-reading"),api.manualStudyStorageKey("en-scenarios"));
 assert.throws(()=>api.decodeManualStudyState('{"version":1,"marked":[1]}'));
});
test("manual marks only change through user controls, with independent filters and SSR-safe initial content",()=>{
 const ui=read("ManualStudyMarks.tsx");
 assert.match(ui,/onChange=\{event=>marks\.mark\(id,event\.target\.checked\)\}/);
 assert.match(ui,/visible:\(id:string\)=>!ready\|\|manualStudyVisible/);
 // Manual marks remain local progress, never AI grades or direct network requests.
 assert.doesNotMatch(ui,/fetch\s*\(|saveCurrentStudyAnswer|saveVoicePracticeProgress/);
 // Only a newly checked, unmarked item emits a fixed anonymous event, with no ID or detail.
 assert.deepEqual([...ui.matchAll(/trackUsageEvent\(([^)]*)\)/g)].map(m=>m[1]),['"self_study_marked"']);
 assert.match(ui,/if\(checked&&!wasMarked&&current\.current\.marked\.includes\(id\)\)trackUsageEvent\("self_study_marked"\)/);
 for(const file of ["EnglishPronunciationPracticePage.tsx","ReadingComprehensionPanel.tsx","MixedQuizPage.tsx","IrregularVerbsPage.tsx","ConfusingWordsPage.tsx"]){
  const page=read(file);assert.match(page,/useManualStudyMarks\("en-/);assert.match(page,/<ManualStudyFilter/);assert.match(page,/<ManualStudyMark/);assert.match(page,/marks\.visible\(/);
 }
 assert.match(read("EnglishPronunciationPracticePage.tsx"),/marks\.setView\(next\)/);
});

test("language reading scopes auto-mark only opened authored items, without emitting manual completion",()=>{
 const ui=read("ManualStudyMarks.tsx");
 assert.match(ui,/if\(open&&readId&&!next\.marked\.includes\(readId\)\)/);
 assert.match(ui,/sync\(true\);window\.addEventListener/);
 assert.match(ui,/if\(raw===null&&readId!==undefined\)next=\{\.\.\.next,filter:"all"\}/);
 for(const [file,scope] of [["JapaneseLessonsPage.tsx","ja-lessons"],["ChineseLessonsPage.tsx","zh-lessons"],["EnglishScenariosPage.tsx","en-scenarios"]]){
  const page=read(file);assert.ok(page.includes('useManualStudyMarks("'+scope+'",'+(scope==="en-scenarios"?"scenario?.slug":"lesson?.id")+'??null)'));assert.doesNotMatch(page,/<ManualStudyMark\s/);assert.match(page,/<ManualStudyStatus/);
 }
});
