const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(require("node:path").join(__dirname,"..","web-spa/src",p),"utf8");
const api={};
vm.runInNewContext(stripTypeScriptTypes(read("teacher/liveCourseGuide.ts"),{mode:"strip"}).replace(/^import .*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"")+"\nObject.assign(api,{nextCourseStage,liveCourseHref,liveCoursePolicy,COURSE_STAGES,newCourseFlow,advanceCourseFlow,observeCourseExchange,settleCourseFlow,courseSkipMessage})",{api});
test("guided course stage is sequential and refuses malformed, repeated or skipped stage",()=>{
 assert.equal(api.nextCourseStage(0,{stage:"model"}),1);
 assert.equal(api.nextCourseStage(1,{stage:"practice"}),2);
 for(const input of [null,{}, {stage:"intro"},{stage:"recap"},{stage:4}])assert.equal(api.nextCourseStage(0,input),null);
 assert.equal(api.nextCourseStage(4,{stage:"recap"}),null);
});
test("guided course policy uses native visual tool only when available",()=>{
 const lesson={titleEn:"Coffee",scene:"Cafe",missions:[{titleEn:"Order coffee"}]};
 assert.match(api.liveCoursePolicy(lesson,true),/Call render_reply proactively/);
 assert.doesNotMatch(api.liveCoursePolicy(lesson,false),/Call render_reply proactively/);
 assert.equal(api.liveCourseHref("a b"),"/teacher/live?mode=guided-course&lesson=a%20b");
});
test("guided course is additive and roleplay remains accessible",()=>{
 const page=read("teacher/LivePage.tsx"),brief=read("teacher/CourseBriefing.tsx");
 assert.match(page,/const isRoleplay=!isGuidedCourse/);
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

test("course next stage is visible without expanding the outline and uses the existing control path",()=>{
 const panel=read("teacher/LiveCourseProgress.tsx"),page=read("teacher/LivePage.tsx");
 const outline=panel.indexOf("<details>"),next=panel.indexOf("{copy.skip}");
 assert.ok(next>=0&&next<outline);
 assert.match(panel,/aria-current=\{i===stage\?"step":undefined\}/);
 assert.match(panel,/!hideProgress&&<div className="teacher-live-course-track"/);
 assert.match(panel,/!hideProgress&&stage!==null&&<ol/);
 assert.match(page,/<LiveCourseProgress hideProgress=\{personalized\}/);
 assert.match(panel,/disabled=\{!canSend\}/);
 assert.match(page,/send=\{live.sendControl\}/);
});
test("teacher leads the course and honors an explicit spoken or typed next-stage request",()=>{
 const lesson={titleEn:"Be verbs",scene:"Grammar",missions:[{titleEn:"Use am/is/are"}],specialty:"grammar"};
 for(const visual of [true,false]){
  const policy=api.liveCoursePolicy(lesson,visual);
  assert.match(policy,/can we move to the next chapter\?/);
  assert.match(policy,/advance exactly one stage/);
  assert.match(policy,/Do not ask what to practice next/);
 }
 assert.match(api.liveCoursePolicy(lesson,true),/Wait for its successful acknowledgement/);
 assert.doesNotMatch(api.liveCoursePolicy(lesson,false),/Call advance_course_stage exactly once/);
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
  assert.match(policy,/end your spoken response and wait for a new learner utterance/);
  assert.match(policy,/Tool acknowledgements are part of the current teaching response, never a new learner turn/);
  assert.match(policy,/or call a visual or stage tool after inviting the learner to answer/);
 }
});

test("course fallback advances on completed exchanges, not opening, silence, or repeated tool acknowledgements",()=>{
 const exchange={input:"My answer",output:"Teacher response"};
 let flow=api.newCourseFlow();
 for(const turn of [{},{input:"",output:"Welcome"},{input:"hello",output:""}])assert.equal(api.observeCourseExchange(flow,turn),flow);
 flow=api.observeCourseExchange(flow,exchange);assert.equal(flow.stage,1);
 assert.equal(api.observeCourseExchange(flow,exchange),flow);
 assert.equal(api.advanceCourseFlow(flow,2),null);
 assert.equal(api.settleCourseFlow(flow,false),flow);
 flow=api.settleCourseFlow(flow,true);
 flow=api.advanceCourseFlow(flow,2);assert.equal(flow.stage,2);
 assert.equal(api.observeCourseExchange(flow,exchange),flow);
 flow=api.settleCourseFlow(flow,true);
 flow=api.observeCourseExchange(flow,exchange);assert.equal(flow.stage,2);assert.equal(flow.exchanges,1);
 flow=api.observeCourseExchange(flow,exchange);assert.equal(flow.stage,3);
 flow=api.settleCourseFlow(flow,true);
 flow=api.observeCourseExchange(flow,exchange);assert.equal(flow.stage,4);
 flow=api.settleCourseFlow(flow,true);
 assert.equal(api.observeCourseExchange(flow,exchange),flow);
 assert.equal(api.advanceCourseFlow(flow,5),null);
});
test("manual stage control commits only after successful send and rejects double advance",()=>{
 const board=read("teacher/InlineTeacherBoard.tsx"),page=read("teacher/LivePage.tsx"),panel=read("teacher/LiveCourseProgress.tsx");
 const source=board.match(/ function skipCourseStage\(send:Send\)\{([\s\S]*?)\n \}/)[1];
 let flow=api.newCourseFlow(),sent=[];
 const scope={courseTeaching:true,enabled:true,courseFlowRef:{current:flow},advanceCourseFlow:api.advanceCourseFlow,courseSkipMessage:api.courseSkipMessage,syncCourse:next=>{flow=next;scope.courseFlowRef.current=next}};
 const skip=vm.runInNewContext("(function(send){"+source+"})",scope);
 assert.equal(skip(()=>false),false);assert.equal(flow.stage,0);
 assert.equal(skip(message=>{sent.push(message);return true}),true);assert.equal(flow.stage,1);
 assert.match(sent[0],/already moved to stage model/);assert.match(sent[0],/do not call advance_course_stage/);
 assert.equal(skip(()=>true),false);
 assert.ok(page.includes("inlineBoard.skipCourseStage(live.sendControl)"));
 assert.ok(page.includes("planPractice.callbacks(inlineBoard.observeCourse,memory.config.onToolCall)"));
 assert.ok(panel.includes("onClick={onNext}"));assert.ok(panel.includes("onClick={onFinish}"));
});
