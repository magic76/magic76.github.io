const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(p,"utf8");
const base="web-spa/src/teacher/";
const bank={};
const source=stripTypeScriptTypes(read(base+"englishPronunciationPractice.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
vm.runInNewContext(source+"\nObject.assign(bank,{PRONUNCIATION_DRILLS,PRONUNCIATION_GROUPS,pronunciationDrills})",{bank});
test("EN-24 contains 24 unique original pronunciation drills with playable words or phrases and written tips",()=>{
 assert.equal(bank.PRONUNCIATION_DRILLS.length,24);
 assert.deepEqual(Array.from(bank.PRONUNCIATION_GROUPS),["ipa","pair","stress","shadow"]);
 assert.equal(new Set(bank.PRONUNCIATION_DRILLS.map(row=>row.id)).size,24);
 for(const group of bank.PRONUNCIATION_GROUPS){
  const drills=bank.pronunciationDrills(group);assert.equal(drills.length,6);
  for(const row of drills){
   for(const key of ["focus","firstLabel","firstText","secondLabel","secondText","tipZh","tipEn"])assert.ok(row[key].trim(),row.id+" "+key);
   for(const text of [row.firstText,row.secondText])assert.match(text,/^[A-Za-z][A-Za-z .,?!'’-]*$/);
   if(group==="pair")assert.notEqual(row.firstText,row.secondText);
   if(group==="shadow")assert.equal(row.firstText,row.secondText);
  }
 }
});
test("EN-24 is reachable, optional device playback and self-marking only; original AI route remains",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read(base+"EnglishPronunciationPracticePage.tsx");
 assert.match(app,/path="pronunciation-practice" element=\{<EnglishPronunciationPracticePage/);
 assert.match(app,/path="pronunciation" element=\{<PronunciationPage/);
 assert.doesNotMatch(hub,/to="\/teacher\/pronunciation-practice"/);assert.match(read(base+"PronunciationPage.tsx"),/to="\/teacher\/pronunciation-practice"/);
 assert.match(page,/speakLearningText\(text,"en-US",\{speed\}\)/);
 assert.match(page,/<ManualStudyMark/);assert.match(read(base+"ManualStudyMarks.tsx"),/type="checkbox"/);assert.match(page,/no automatic pronunciation score/);
 assert.doesNotMatch(page,/useLiveSession|CrewAI|getUserMedia|MediaRecorder|mediaDevices|fetch\s*\(/);
 assert.match(read("scripts/prepare-cloudflare.mjs"),/"pronunciation-practice"/);
 assert.match(read("scripts/quality-plan.mjs"),/english-pronunciation-practice\.test\.js/);
});
test("pronunciation practice uses a compact header and keeps explanations outside the primary practice area",()=>{
 const page=read(base+"EnglishPronunciationPracticePage.tsx"),css=read(base+"englishPronunciationPractice.css");
 assert.match(page,/crew-pronunciation-title-row/);
 assert.match(page,/crew-pronunciation-back/);
 assert.match(page,/crew-pronunciation-progress-line/);
 assert.match(page,/crew-pronunciation-playback/);
 assert.match(page,/crew-pronunciation-reset/);
 assert.ok(page.indexOf("crew-pronunciation-notes")>page.indexOf("crew-pronunciation-grid"));
 assert.doesNotMatch(page,/No microphone, sign-in or AI required|完全不需要麥克風、登入或 AI|Free English|免費/);
 assert.match(page,/no automatic pronunciation score/);
 assert.match(css,/\.crew-pronunciation-tabs\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:44px/);
});
