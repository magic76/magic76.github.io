const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const parseCatalog=(file,name)=>{
 const match=read(file).match(new RegExp("export const "+name+"[^=]*=([\\s\\S]*?);\\s*$"));
 assert.ok(match,"Expected curriculum export "+name);
 return JSON.parse(match[1]);
};
const folder="web-spa/src/teacher/";
const travel=parseCatalog(folder+"courseCatalogTravel.ts","TRAVEL_COURSE_LESSONS");
const warmups=parseCatalog(folder+"courseCatalogExpanded.ts","COURSE_WARMUPS");
const materials=JSON.parse(read(folder+"explanations/zh-TW/travel.json"));
const sentenceCount=text=>text.split(/[。！？]/).filter(Boolean).length;

test("travel native explanations cover exactly 13 lessons and all 27 existing warmups",()=>{
 assert.equal(travel.length,13);
 assert.deepEqual(Object.keys(materials).sort(),travel.map(l=>l.id).sort());
 let phrases=0;
 for(const lesson of travel){
  const item=materials[lesson.id],original=warmups[lesson.id];
  assert.deepEqual(Object.keys(item).sort(),["overview","phrases"]);
  assert.ok(sentenceCount(item.overview)>=2&&sentenceCount(item.overview)<=4,lesson.id+" overview");
  assert.deepEqual(Object.keys(item.phrases).sort(),original.map(p=>p.en).sort(),lesson.id+" phrase keys");
  for(const phrase of original){
   const note=item.phrases[phrase.en];
   assert.ok(sentenceCount(note)>=2&&sentenceCount(note)<=4,lesson.id+": "+phrase.en);
   phrases++;
  }
 }
 assert.equal(phrases,27);
 assert.equal(Object.keys(materials).length,13);
});

test("explanations add no curriculum phrases, goals or IPA; source catalogs stay separate",()=>{
 for(const item of Object.values(materials)){
  assert.equal(typeof item.overview,"string");
  for(const [en,explanation] of Object.entries(item.phrases)){
   assert.ok(en.length>5&&explanation.length>25);
   assert.doesNotMatch(explanation,/[这们会应进见话问么发为]/);
  }
 }
 const catalog=read(folder+"courseCatalog.ts");
 const warmupSource=read(folder+"courseCatalogExpanded.ts");
 assert.doesNotMatch(catalog,/explanations\\/zh-TW/);
 assert.doesNotMatch(warmupSource,/explanations\\/zh-TW/);
});

test("briefing panel only mounts for zh-TW travel and remains dynamically imported",()=>{
 const briefing=read(folder+"CourseBriefing.tsx"),panel=read(folder+"CourseChineseExplanation.tsx");
 assert.match(briefing,/lazy\\(\\(\\)=>import\\("\\.\\/CourseChineseExplanation"\\)\\)/);
 assert.match(briefing,/chinese&&lesson\\.trackId==="travel"&&!lesson\\.specialty/);
 assert.match(briefing,/Suspense fallback=\\{null\\}/);
 assert.match(panel,/resolvedLanguage!=="zh-TW"/);
 assert.match(panel,/<details className="crew-course-warmups crew-course-zh-explanations">/);
 assert.match(panel,/entry\\.overview/);
 assert.match(panel,/entry\\.phrases\\[phrase\\.en/);
 assert.doesNotMatch(briefing,/from "\\.\\/explanations\\/zh-TW\\/travel\\.json"/);
});

test("native zh-TW guided course hint is loaded before Live, not attached to other languages",()=>{
 const gate=read(folder+"TeacherNativeCourseGate.tsx"),live=read(folder+"LivePage.tsx"),guide=read(folder+"liveCourseGuide.ts");
 assert.match(gate,/nativeLanguage==="zh-TW"&&lesson\\?\\.trackId==="travel"/);
 assert.match(gate,/import\\("\\.\\/explanations\\/zh-TW\\/travel\\.json"\\)/);
 assert.match(gate,/use\\(loadTravelExplanations\\(\\)\\)/);
 assert.match(live,/<TeacherNativeCourseGate lesson=\\{materials\\.course\\}>/);
 assert.match(live,/liveCoursePolicy\\(course,false,nativeHint\\)/);
 assert.match(live,/liveCoursePolicy\\(course,true,nativeHint\\)/);
 assert.match(guide,/nativeHint\\?"\\[NATIVE LANGUAGE LEARNING HINTS/);
 assert.doesNotMatch(live,/import "\\.\\/explanations\\/zh-TW\\/travel\\.json"/);
});

test("new panel UI keys are provided in all eleven supported locales",()=>{
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  const data=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/teacher.json"));
  for(const key of ["chineseExplanation","explanationOverview","explanationPhrases"]){
   assert.ok(data.briefing[key]&&data.briefing[key].length>2,locale+"/"+key);
  }
 }
 const css=read(folder+"learningFlow.css");
 assert.match(css,/crew-course-zh-explanations>summary\\{min-height:44px/);
 assert.match(css,/font-size:13px;line-height:1\\.75;color:#344054/);
});

test("touched TSX files remain below 26000 bytes",()=>{
 for(const file of ["LivePage.tsx","CourseBriefing.tsx","CourseChineseExplanation.tsx","TeacherNativeCourseGate.tsx"]){
  assert.ok(Buffer.byteLength(read(folder+file),"utf8")<26000,file);
 }
});
