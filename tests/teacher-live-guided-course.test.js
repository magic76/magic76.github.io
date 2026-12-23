const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(require("node:path").join(__dirname,"..","web-spa/src",p),"utf8");
const api={lessons:[]};
vm.runInNewContext(stripTypeScriptTypes(read("teacher/liveCourseMeta.ts")+"\n"+read("teacher/liveCourseGuide.ts"),{mode:"strip"}).replace(/^(?:import|export\s+\{[^}]*\}\s+from) .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\nObject.assign(api,{liveCourseHref,liveCoursePolicy,COURSE_STAGES})",{api,lessonsForTrack:(trackId)=>api.lessons.filter(item=>item.trackId===trackId)});
test("guided course policy uses native visual tool only when available",()=>{
 const lesson={titleEn:"Coffee",scene:"Cafe",missions:[{titleEn:"Order coffee"}]};
 assert.match(api.liveCoursePolicy(lesson,true),/Call render_reply proactively/);
 assert.doesNotMatch(api.liveCoursePolicy(lesson,false),/Call render_reply proactively/);
 assert.equal(api.liveCourseHref("a b"),"/teacher/live?mode=guided-course&lesson=a%20b");
});
test("guided course keeps the exchange moving and bridges to the next lesson",()=>{
 const current={id:"daily-weekends",trackId:"daily",titleEn:"Weekend plans",titleZh:"週末計畫",scene:"Small talk",missions:[{titleEn:"Describe weekend plans"}]};
 const next={id:"daily-food",trackId:"daily",titleEn:"Food preferences",titleZh:"食物偏好",scene:"Small talk",missions:[{titleEn:"Explain food preferences"}]};
 api.lessons=[current,next];
 const policy=api.liveCoursePolicy(current,false);
 assert.match(policy,/During an active lesson, respond to the learner and give brief, specific feedback when useful/);
 assert.match(policy,/do not end with praise, correction or recap alone/);
 assert.match(policy,/from what the learner just said: a concrete question, a sentence starter, or two choices/);
 assert.match(policy,/accept a short answer.*without demanding repetition/);
 assert.match(policy,/Then stop and wait for a learner turn/i);
 assert.match(policy,/Tool acknowledgements never count as learner turns/);
 assert.match(policy,/Respect requests to wrap up, pause, change topic, review or move on/);
 assert.match(policy,/Food preferences/);
 assert.match(policy,/Finishing a goal does not end the call/);
 assert.match(policy,/Offer the listed next lesson only if they want to move on/);
 assert.match(policy,/If they want to stop, wrap up briefly; do not pitch another lesson/);
 api.lessons=[current];
 assert.doesNotMatch(api.liveCoursePolicy(current,false),/NEXT LESSON OPTION/);
 assert.match(api.liveCoursePolicy(current,false),/Finishing a goal does not end the call/);
});
test("guided course is additive and roleplay remains accessible",()=>{
 const page=read("teacher/LivePage.tsx"),brief=read("teacher/CourseBriefing.tsx");
 assert.match(page,/const isRoleplay=!guided/);
 assert.match(page,/useInlineTeacherBoard\(!isRoleplay&&!fortuneKind&&\(!course\|\|isGuidedCourse\)/);
 assert.match(page,/teacherVisual=\{inlineBoard\.enabled\?visualMode:undefined\}/);
 assert.match(page,/<LiveCourseProgress/);
 assert.match(brief,/liveCourseHref\(lesson.id\)/);
 assert.match(brief,/mode=course&lesson=/);
 const hub=read("pages/LearnHubExtras.tsx"),course=read("teacher/CoursePage.tsx");
 const entry=read("teacher/LearningPlanEntry.tsx"),plan=read("teacher/PersonalizedCoursePlanCard.tsx");
 assert.match(hub,/tTeacher\("hub.materials"\)[\s\S]*?\{englishSelfStudy&&<Link[^>]*to="\/teacher\/course"/);
 assert.doesNotMatch(hub,/bestNextLesson|recommendedLesson|liveCourseHref/);
 assert.match(read("App.tsx"),/<Route path="course" element=\{<CoursePage\/>\}\/><Route path="course\/:slug" element=\{<CoursePage\/>\}\/>/);
 assert.match(course,/const route=\(id:string\)=>"\/teacher\/course\/"\+track.id\+"\?briefing="\+encodeURIComponent\(id\)/);
 assert.match(course,/to=\{route\(lesson.id\)\}/);
 assert.match(course,/if\(briefing&&lessonUnlocked\(briefing.id\)\)return <CourseBriefing lesson=\{briefing\}\/>/);
 assert.match(brief,/!lesson.specialty&&<Link[^>]*to=\{liveCourseHref\(lesson.id\)\}/);
 assert.match(brief,/<Link[^>]*to=\{"\/teacher\/live\?mode=course&lesson="\+encodeURIComponent\(lesson.id\)\}/);
 assert.match(entry,/if\(!key\|\|!owner\)return;/);
 assert.match(entry,/guide\.liveCourseHref\(first\.id\)\+"&plan=1"/);assert.match(entry,/planner\.selectPersonalizedLesson/);
 assert.match(plan,/to=\{liveCourseHref\(first.id\)\+"&plan=1"\}/);
});


test("specialty briefings expose material and AI coaching without requiring AI without changing scenario routes",()=>{
 const brief=read("teacher/CourseBriefing.tsx");
 const top=brief.indexOf('<h1 id="crew-briefing-title">');
 const primary=brief.indexOf('{!lesson.specialty&&<Link className="btn primary crew-learning-full-cta"');
 const material=brief.indexOf('{lesson.specialty&&<TopicCourseMaterial');
 const goals=brief.indexOf('<ol className="crew-course-briefing-missions">');
 const optional=brief.indexOf('{lesson.specialty==="grammar"?null:lesson.specialty?<section className="crew-topic-optional-practice"');
 assert.ok(top>=0&&primary>top&&material>primary&&goals>material&&optional>goals);
 assert.equal(brief.match(/<TopicCourseMaterial\b/g)?.length,1);
 assert.match(brief.slice(top,material),/\{lesson\.specialty&&<Link className=\{"btn crew-learning-full-cta "\+\(lesson\.specialty==="grammar"\?"secondary":"primary"\)\} to=\{liveCourseHref\(lesson.id\)\}/);
 assert.match(brief.slice(top,material),/完整 AI 課程/);
 assert.match(brief.slice(primary,material),/lesson\.specialty==="grammar"\?null:lesson\.specialty\?<Link/);
 const reader=read("teacher/TopicCourseMaterial.tsx");
 assert.match(reader,/grammar&&ready&&target==="英文"&&<div className="crew-grammar-teacher-action"/);
 assert.match(reader,/navigate\(grammarExplainHref\(lesson\.id,window\.scrollY\)\)/);
 assert.doesNotMatch(brief,/免費自學|Free self-study|無料の自習教材/);
 assert.match(brief.slice(optional),/className="btn secondary crew-learning-full-cta" to=\{liveCourseHref\(lesson.id\)\}/);
 assert.doesNotMatch(brief,/閱讀與自行練習不需要 AI|Reading and self-study do not require AI/);
 assert.match(brief.slice(primary,material),/hash:"#teaching-material"/);
 assert.match(brief.slice(primary,material),/閱讀教學文件/);
 assert.match(brief.slice(material,goals),/<TopicCourseMaterial lesson=\{lesson\} locale=\{locale\}/);
 assert.doesNotMatch(brief.slice(primary,goals),/geminiKey|useLiveSession|ensureCore|requestLiveToken/);
 assert.match(brief.slice(optional),/lesson.specialty==="writing"/);
 assert.match(brief,/mode=course&lesson=/);
 assert.match(brief,/閱讀教學文件/);
 assert.match(brief,/AI 發音練習/);
 assert.doesNotMatch(brief,/CrewAI|ensureCore|useLiveSession|geminiKey|saveLessonProgress|saveTextLessonProgress/);
 assert.match(read("teacher/TopicCourseMaterial.tsx"),/id="teaching-material"/);
});

test("course outline offers optional help without a stage indicator or advancement tool",()=>{
 const panel=read("teacher/LiveCourseProgress.tsx"),page=read("teacher/LivePage.tsx"),board=read("teacher/InlineTeacherBoard.tsx");
 assert.match(panel,/<details><summary>\{copy.outline\}/);
 assert.match(panel,/lesson.missions.map/);
 assert.match(panel,/disabled=\{!canSend\}/);
 assert.match(panel,/send\("\[COURSE LEARNER REQUEST\]/);
 assert.match(page,/send=\{live.sendControl\}/);
 assert.match(page,/const visualMode="reply";/);
 assert.match(page,/onObservedExchange:planPractice.observe/);
 assert.doesNotMatch(panel+page+board,/advanceCourseFlow|skipCourseStage|resetCourseStage|coursePending|COURSE_STAGE_TOOL|observeCourseExchange/);
 assert.doesNotMatch(panel,/progressbar|onNext|stage\+1/);
});
test("teacher leads freely and honors learner requests without mandatory stages",()=>{
 const lesson={titleEn:"Be verbs",scene:"Grammar",missions:[{titleEn:"Use am/is/are"}],specialty:"grammar",warmupPhrases:[{en:"I am here",zh:"我在這裡"}]};
 for(const visual of [true,false]){
  const policy=api.liveCoursePolicy(lesson,visual);
  assert.match(policy,/Respect requests to wrap up, pause, change topic, review or move on/);
  assert.match(policy,/Do not ask the learner to choose a topic/);
  assert.match(policy,/no fixed stage, forced sequence, exchange quota or stage advancement tool/);
  assert.match(policy,/I am here/);
  assert.doesNotMatch(policy,/advance_course_stage|five-stage|transition to the next stage/);
 }
 assert.match(api.liveCoursePolicy(lesson,true),/Call render_reply proactively/);
 assert.doesNotMatch(api.liveCoursePolicy(lesson,false),/Call render_reply proactively/);
});

test("guided lessons never inherit natural chat silence rescue and tools cannot invite a second reply",()=>{
 const page=read("teacher/LivePage.tsx");
 assert.match(page,/conversationFlow:!isRoleplay&&\(intent==="continue"\|\|s.conversationMode==="natural"\)&&!isGuidedCourse/);
 const flow=page.match(/conversationFlow:([^,\n]+),/)[1];
 for(const isGuidedCourse of [false,true])for(const isRoleplay of [false,true])for(const intent of ["continue","speak","share"])for(const conversationMode of ["natural","practice","scenario"])for(const fortuneKind of [null,"daily"]){
  if(isGuidedCourse&&(isRoleplay||fortuneKind))continue;
  const expected=isGuidedCourse?undefined:(!isRoleplay&&(intent==="continue"||conversationMode==="natural")?"teacher":fortuneKind?"teacher":undefined);
  assert.equal(vm.runInNewContext(flow,{isGuidedCourse,isRoleplay,intent,s:{conversationMode},fortuneKind}),expected);
 }
 const lesson={titleEn:"Present simple",scene:"Grammar",missions:[],specialty:"grammar"};
 for(const visual of [true,false]){
  const policy=api.liveCoursePolicy(lesson,visual);
  assert.match(policy,/then stop and wait for a learner turn/i);
  assert.match(policy,/Tool acknowledgements never count as learner turns/);
  assert.match(policy,/never call a visual tool after the prompt/);
  assert.match(policy,/Complete useful board calls before asking the learner to respond/);
 }
});


test("picture practice keeps scenario preference out of roleplay without blocking missions",()=>{
 const page=read("teacher/LivePage.tsx");
 const expression=page.match(/const isRoleplay=([^;]+);/);
 assert.ok(expression);
 const guided=page.match(/const guided=[^;]+;/)?.[0];
 assert.ok(guided);
 const roleplay=values=>vm.runInNewContext(guided+"\n"+expression[1],{isGuidedCourse:false,material:null,isReview:false,fortuneKind:null,intent:null,mission:null,scene:"Picture",s:{conversationMode:"scenario"},...values});
 assert.equal(roleplay({}),false);
 assert.equal(roleplay({scene:"PictureCafe"}),false);
 assert.equal(roleplay({scene:"PictureAirport"}),false);
 assert.equal(roleplay({scene:"Cafe"}),true);
 assert.equal(roleplay({mission:{title:"Mission"}}),true);
 assert.equal(roleplay({scene:"Cafe",isGuidedCourse:true}),false);
 assert.equal(roleplay({scene:"Cafe",material:{picture:true}}),false);
 assert.equal(roleplay({scene:"Cafe",intent:"continue"}),false);
});
