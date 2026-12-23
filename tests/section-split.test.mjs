import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const root="web-spa/src/pages/";
const pages=Object.fromEntries(["Chat","Learn","Explore","Me"].map(name=>[name,read(root+name+"SectionPage.tsx")]));

test("primary tab entries are independent lazy routes with a small shared frame",()=>{
 const app=read("web-spa/src/App.tsx"),frame=read(root+"SectionFrame.tsx");
 for(const name of Object.keys(pages)){
  assert.match(app,new RegExp('import\\("\\./pages/'+name+'SectionPage"\\)'));
  assert.match(pages[name],new RegExp('<SectionFrame section="'+name.toLowerCase()+'">'));
  assert.ok(Buffer.byteLength(pages[name])<26000,name+" TSX size");
  for(const other of Object.keys(pages).filter(other=>other!==name)){
   assert.doesNotMatch(pages[name],new RegExp('from ["\\x27][^"\\x27]*'+other+'SectionPage'));
  }
 }
 assert.equal(existsSync(new URL("../"+root+"CrewSectionPage.tsx",import.meta.url)),false);
 assert.doesNotMatch(frame,/courseCatalog|courseProgress|FriendDailyTopics|ExploreArtwork|LearningSnapshot|MyAccountGroups/);
 assert.ok(frame.includes('import "./crewSections.css"'));
 assert.match(app,/Suspense fallback=\{<KooloLoader/);
 assert.ok(pages.Explore.includes('import "./crewExplore.css"'));
 for(const name of ["Chat","Learn","Me"])assert.doesNotMatch(pages[name],/crewExplore.css/);
});

test("My no longer loads progress; Learn loads its snapshot on demand",()=>{
 const summary=read("web-spa/src/teacher/completedLessonsSummary.ts"),ids=read("web-spa/src/teacher/courseProgressIds.ts");
 assert.doesNotMatch(pages.Me,/completedLessonsSummary|learningDeck|history\("teacher"\)|LearningSnapshot/);
 assert.match(pages.Learn,/lazy\(\(\)=>import\("\.\.\/teacher\/LearningSnapshot"\)/);
 assert.match(pages.Learn,/<LearningSnapshot compact\/>/);
 assert.doesNotMatch(pages.Me+summary+ids,/from ["'][^"']*(courseCatalog|courseProgress)["']/);
 assert.doesNotMatch(pages.Me,/CurrentTeacherCard|LearningFocusCard|ExploreArtwork|FriendDailyTopics/);
});

function lessonPairs(file,name){
 const text=read("web-spa/src/teacher/"+file);
 const start=text.indexOf("export const "+name+":CourseLesson[]=[");
 const end=text.indexOf("\n];",start);
 assert.ok(start>=0&&end>start,name);
 return [...text.slice(start,end).matchAll(/"id":\s*"([^"]+)"\s*,\s*"trackId":\s*"([^"]+)"/g)].map(match=>[match[1],match[2]]);
}
function catalogIds(){
 const a=[
  ...lessonPairs("courseCatalogTravel.ts","TRAVEL_COURSE_LESSONS"),
  ...lessonPairs("courseCatalogBusiness.ts","BUSINESS_COURSE_LESSONS"),
  ...lessonPairs("courseCatalogDaily.ts","DAILY_COURSE_LESSONS"),
  ...lessonPairs("courseCatalogExpanded.ts","EXPANDED_COURSE_LESSONS")
 ];
 const topic=read("web-spa/src/teacher/topicCourseCatalog.ts");
 const start=topic.indexOf("const curriculum:Unit[]=")+"const curriculum:Unit[]=".length;
 const end=topic.indexOf("\n];\nexport const TOPIC_TRACKS")+2;
 const curriculum=JSON.parse(topic.slice(start,end));
 a.push(...curriculum.flatMap(([kind,level,_zh,_en,entries])=>entries.map(([id])=>[kind+"_"+level.toLowerCase()+"_"+id,kind])));
 return a;
}
const listed=JSON.parse(read("web-spa/src/teacher/courseProgressIds.ts").match(/COURSE_PROGRESS_IDS:[^=]+=([^;]+);/)[1]);
test("lightweight course ID/track index equals original courseCatalog membership and order",()=>{
 const current=catalogIds();
 assert.deepEqual(listed,current);
 assert.equal(new Set(listed.map(([id])=>id)).size,listed.length);
});
test("lightweight completedLessons equals old catalog-filtered calculation",()=>{
 const code=stripTypeScriptTypes(read("web-spa/src/teacher/completedLessonsSummary.ts")
  .replace(/^import .*;\n/m,"").replace("export function completedLessonsSummary","function completedLessonsSummary"));
 const storage=new Map(),context={COURSE_PROGRESS_IDS:listed,localStorage:{getItem:key=>storage.get(key)??null}};
 vm.runInNewContext(code+"\nthis.count=completedLessonsSummary;",context);
 const testCases=[
  [{},{}],
  [{[listed[0][0]]:{completed:true}},{}],
  [{[listed[0][0]]:{completed:true}},{[listed[0][0]]:Date.now()}],
  [{[listed[0][0]]:{completed:false}},{[listed[1][0]]:1234}],
  [{unknown:{completed:true},[listed[1][0]]:{completed:true}},{unknown:1,[listed[2][0]]:1234,[listed[3][0]]:0}]
 ];
 for(const [voice,text] of testCases){
  storage.set("crew_teacher_course_progress_v1",JSON.stringify(voice));
  storage.set("crew_teacher_course_text_progress_v1",JSON.stringify(text));
  for(const track of [undefined,...new Set(listed.map(([,track])=>track))]){
   const expected=listed.filter(([id,belongs])=>(!track||belongs===track)&&
    (Boolean(voice[id]?.completed)||(typeof text[id]==="number"&&Number.isFinite(text[id])&&text[id]>0))).length;
   assert.equal(context.count(track),expected,track||"all");
  }
 }
 storage.set("crew_teacher_course_progress_v1","invalid");
 storage.set("crew_teacher_course_text_progress_v1","invalid");
 assert.equal(context.count(),0);
});

test("warmup targets prioritize home and learning without loading all pages; network and TV guards stay intact",()=>{
 const warm=read(root+"primaryRouteWarmup.ts"),nav=read("web-spa/src/runtime/primaryNavigation.ts");
 const frame=read(root+"SectionFrame.tsx"),home=read(root+"HomePage.tsx");
 const match=warm.match(/const neighbors=(\{[\s\S]*?\}) as const;/);
 assert.ok(match);
 const neighbors=JSON.parse(match[1]);
 assert.deepEqual(neighbors,{
  "/":["/notes","/learn"],"/notes":["/","/learn","/me"],"/adventure":["/","/notes"],"/explore":["/learn","/me","/"],
  "/learn":["/","/notes","/me"],"/me":["/notes","/"]
 });
 for(const [path,targets] of Object.entries(neighbors)){
  assert.equal(new Set(targets).size,targets.length,path);
  assert.ok(!targets.includes(path),path);
 }
 for(const page of [frame,home])assert.match(page,/MODE==="tv-compat"/);
 assert.match(nav,/requestIdleCallback/);
 assert.match(nav,/timeout:750/);
 assert.match(nav,/requestAnimationFrame/);
 assert.doesNotMatch(nav,/addEventListener\("load",schedule/);
 assert.match(warm,/await loadRoute\[first\]\(\)/);
 assert.match(nav,/saveData/);
 assert.match(nav,/connection\?\.effectiveType==="4g"&&\(connection\.downlink\?\?0\)>=5/);
 assert.match(nav,/warmState:Record<string,0\|1\|2>/);
 assert.match(frame,/schedulePrimaryRouteWarmup\(\(\)=>warmAdjacentPrimaryRoutes/);
 assert.doesNotMatch(warm,/manualChunks|warmProductCatalogs/);
});

test("SSG route CSS uses per-page Vite manifest closures",()=>{
 const deploy=read("scripts/prepare-cloudflare.mjs");
 for(const name of Object.keys(pages)){
  assert.ok(deploy.includes('"/'+name.toLowerCase()+'":["src/pages/'+name+'SectionPage.tsx"]'),name);
 }
 assert.match(deploy,/for\(const dependency of entry.imports\|\|\[\]\)visit\(dependency\)/);
 assert.match(deploy,/for\(const asset of entry.css\|\|\[\]\)cssFiles.add\(asset\)/);
 const catalog=JSON.parse(read("config/ui-locales.json"));
 assert.equal(catalog.locales.length,12);
 assert.ok(catalog.locales.some(locale=>locale.code==="zh-CN"));
});

test("quiz-specific CSS is loaded by learning routes rather than the common entry stylesheet",()=>{
 const legacy=read("features/teacher/practice/styles.css"),learning=read("web-spa/src/teacher/learningFlow.css");
 const main=read("web-spa/src/main.tsx");
 for(const selector of [".quiz-card",".quiz-meta",".quiz-word",".quiz-list",".quiz-choice",".quiz-choice.correct",".quiz-choice.wrong",".quiz-choice:disabled"]){
  assert.ok(!legacy.includes(selector+"{"),selector+" must stay out of initial practice CSS");
  assert.ok(learning.includes(selector+"{"),selector+" remains styled");
 }
 assert.ok(learning.indexOf(".quiz-card{")<learning.indexOf(".crew-learning-question{"),"base rules precede route overrides");
 assert.match(learning,/@media\(max-width:620px\)\{\.quiz-word\{font-size:36px\}\}/);
 assert.doesNotMatch(main,/learningFlow\.css/);
 for(const name of ["VocabularyPage","PhrasebookPage","CoursePage","MixedQuizPage","EnglishLevelCheckPage","JapaneseLessonsPage","ChineseLessonsPage","EnglishScenariosPage","WorkplaceEnglishPage","ConfusingWordsPage","ReadingLibraryPage"]){
  assert.match(read("web-spa/src/teacher/"+name+".tsx"),/learningFlow\.css/,name);
 }
 const reading=read("web-spa/src/teacher/ReadingLibraryPage.tsx"),panel=read("web-spa/src/teacher/ReadingComprehensionPanel.tsx"),quiz=read("web-spa/src/teacher/SelfStudyQuiz.tsx");
 assert.match(reading,/from\s*"\.\/ReadingComprehensionPanel"/);
 assert.match(reading,/<ReadingComprehensionPanel\b/);
 assert.match(panel,/from\s*"\.\/SelfStudyQuiz"/);
 assert.match(panel,/<SelfStudyQuiz\b/);
 assert.match(quiz,/className=\{"quiz-choice"/);
});
