const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
function buildPolicy(){
 const source=read("web-spa/src/teacher/teacherPolicy.ts");
 const js=stripTypeScriptTypes(source,{mode:"strip"})
  .replace(/^import.*;\s*$/gm,"")
  .replace(/\bexport\s+(?=function)/g,"");
 const composePrompt=vm.runInNewContext(stripTypeScriptTypes(read("web-spa/src/live/composePrompt.ts"),{mode:"strip"}).replace(/^export /gm,"")+"\ncomposePrompt;");
 const context={
  composePrompt,
  teacherIdentityPrompt:()=>"teacher identity",
  buildRoleplayMemoryContext:()=>"roleplay background",
  buildTutorMemoryContext:()=>"learner context",
  verifiedTutorHistoryContext:()=>"tutor history",
  nativeLanguageName:()=>"Traditional Chinese",
  buildAccentPrompt:()=>"",
  buildPacePrompt:()=>"",
  naturalSpeechDelivery:mode=>"[speech delivery: "+mode+"]",
  teacherLanguageRule:()=>"[CREW TEACHER SPOKEN LANGUAGE] Speak English unless support is needed.",
  readingLanguageDirective:()=>"[READING LANGUAGE CONTROL] Invite reading and wait.",
  targetSpokenLanguage:()=>"English",
  teacherLanguageGuidance:()=>"[CREW TEACHER LANGUAGE SCAFFOLDING] Use native language for explanation."
 };
 vm.runInNewContext(js+"\nthis.buildTeacherSessionPolicy=buildTeacherSessionPolicy;",context);
 return context.buildTeacherSessionPolicy;
}
const profile={id:"emma",sceneDemeanor:"warm"};
const input={language:"英文",scene:"日常生活",goals:[],mode:"tutor",profile,
 teachingMode:"bilingual",conversationMode:"natural",languageStyle:"auto",
 level:"B1",nativeLanguage:"zh-TW"};
test("natural teacher silently marks clear errors and continues the conversation",()=>{
 const prompt=buildPolicy()(input);
 assert.equal(prompt.split("[CREW TEACHER SPOKEN LANGUAGE]").length-1,1,"exact duplicate language rule is emitted only once");
 assert.match(prompt,/NATURAL CHAT/);
 assert.match(prompt,/First respond to the learner's meaning and react naturally/);
 assert.match(prompt,/Use the local learning-feedback tool/);
 assert.match(prompt,/at most ONE high-value, evidence-based issue per turn/);
 assert.match(prompt,/Do not correct aloud in silent-card mode/);
 assert.match(prompt,/Use the local learning-feedback tool for at most ONE/);
 assert.match(prompt,/never repeat the card aloud/);
 assert.match(prompt,/Do not invent mistakes or force a lesson on a correct turn/);
 assert.match(prompt,/accept legitimate variants, and skip uncertain errors/);
 assert.match(prompt,/If the tool is unavailable, continue without unsolicited correction/);
 assert.match(prompt,/Explicit requests for teaching are answered normally/);
 assert.doesNotMatch(prompt,/proactively correct a clear language error ALOUD/);
 assert.match(prompt,/TEACHER CONVERSATION RHYTHM/);
 assert.match(prompt,/NOT a casual friend/);
 assert.match(prompt,/model one natural target-language equivalent/);
 assert.match(prompt,/Do not invent mistakes or force a lesson on a correct turn/);
 assert.doesNotMatch(prompt,/CONVERSATION MOMENTUM/);
 assert.doesNotMatch(prompt,/ACTIVE SPEAKING COACH/);
});
test("correction modes select one consistent spoken or visual channel",()=>{
 const build=buildPolicy();
 const off=build({...input,correctionMode:"off",conversationMode:"practice"});
 assert.match(off,/CORRECTION MODE: OFF/);
 assert.doesNotMatch(off,/ACTIVE SPEAKING COACH|learning-feedback tool/);
 const card=build({...input,correctionMode:"silent-card"});
 const course=build({...input,conversationMode:"practice",correctionMode:"silent-card"});
 assert.match(course,/at most ONE high-value, evidence-based issue per turn/);
 assert.match(course,/In active practice, end with one related speaking task/);
 assert.doesNotMatch(course,/ACTIVE SPEAKING COACH|Teach the correction aloud/);
 assert.match(card,/learning-feedback tool for at most ONE/);
 assert.doesNotMatch(card,/offer ONE brief natural recast|Teach the correction aloud/);
 const coaching=build({...input,correctionMode:"spoken-coaching"});
 assert.match(coaching,/Teach the correction aloud in focused practice/);
 assert.match(read("web-spa/src/teacher/LivePage.tsx"),/correctionMode=isRoleplay\|\|fortuneKind\?"off":isGuidedCourse\|\|mode==="natural"\?"silent-card":"spoken-coaching"/);
 assert.match(read("web-spa/src/teacher/LivePage.tsx"),/learningFeedback:correctionMode==="silent-card"/);
 const live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(live,/<FriendCallCaptions inlineLearning=\{!isRoleplay&&!fortuneKind\}/);
 assert.match(live,/<LiveCourseProgress lesson=/);
 assert.match(live,/openingPrompt:homePhoto.file\?"":opening/);
 assert.doesNotMatch(live,/openingPrompt:languageDirective/);
});
test("practice chat enables focused recasts without fabricating mistakes",()=>{
 const prompt=buildPolicy()({...input,conversationMode:"practice"});
 assert.match(prompt,/ACTIVE SPEAKING COACH/);
 assert.match(prompt,/do not invent an error/);
 assert.match(prompt,/Teach the correction aloud in focused practice/);
 assert.doesNotMatch(prompt,/local learning-feedback tool is enabled/);
 assert.doesNotMatch(prompt,/NATURAL CHAT/);
});
test("teaching mode changes language scaffold, not correction cadence",()=>{
 const build=buildPolicy();
 assert.match(build({...input,teachingMode:"beginner"}),/BEGINNER — native-language step-by-step/);
 assert.match(build({...input,teachingMode:"immersion"}),/FULL IMMERSION/);
 assert.match(build(input),/BILINGUAL ASSISTED CONVERSATION/);
});
test("roleplay cannot fall back into tutoring or grammar corrections",()=>{
 const prompt=buildPolicy()({...input,mode:"roleplay",conversationMode:"practice"});
 assert.match(prompt,/Never provide unsolicited corrections/);
 assert.match(prompt,/\[speech delivery: scene\]/);
 assert.doesNotMatch(prompt,/ACTIVE SPEAKING COACH|TEACHER CONVERSATION RHYTHM|proactively correct a clear language error ALOUD/);
});
test("web selectors mirror Android teaching modes, and bilingual is the default",()=>{
 const store=read("web-spa/src/store/teacherStore.ts");
 const live=read("web-spa/src/teacher/LivePage.tsx");
 const liveTools=read("web-spa/src/teacher/TeacherLiveTools.tsx");
 const tutor=read("web-spa/src/teacher/TutorPage.tsx");
 const modes=read("web-spa/src/components/ConversationPreferences.tsx");
 assert.match(store,/read\("teachingMode","bilingual"\)/);
 assert.ok(live.includes("<TeacherLiveTools "),"Teacher Live must mount the session config");
 for(const view of [live+liveTools+modes,tutor+modes]){
  assert.match(view,/s\.teachingMode/);
  for(const option of ['"beginner"','"bilingual"','"immersion"'])
   assert.ok(view.includes(option),option+" missing");
  assert.doesNotMatch(view,/練習方式/);
 }
 assert.match(live,/teachingMode:s\.teachingMode/);
});

test("teacher natural coaching respects all language modes and does not inject casual life scenes",()=>{
 const build=buildPolicy();
 for(const teachingMode of ["beginner","bilingual","immersion"]){
  const prompt=build({...input,teachingMode});
  assert.match(prompt,/selected teaching mode/);
  assert.match(prompt,/Use the local learning-feedback tool/);
  assert.match(prompt,/Respect explicit requests to chat without corrections/);
  assert.match(prompt,/Do not turn personal anecdotes into the center/);
 }
 const live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(read("web-spa/src/teacher/teacherOpeningPrompts.ts"),/simple, level-appropriate speaking opportunity/);
 assert.match(read("web-spa/src/teacher/teacherOpeningPrompts.ts"),/not a fictional personal-life anecdote/);
 assert.doesNotMatch(live,/nextTeacherLifeOpening|teacherLifeBookPrompt/);
 const selection=read("web-spa/src/teacher/teacherCallOpening.ts");
 assert.match(live,/const \{room,opening\}=useTeacherOpening\(\{language:s\.targetLanguage,lean,fortuneKind,fortuneContext,news,material,isReview,previous,isGuidedCourse,course,isRoleplay,mission,scene,intent\}\)/);
 assert.match(selection,/fortuneSpeakingOpening\(fortuneKind,fortuneContext\)/);
 assert.match(selection,/conversationOpening\(intent,"teacher"\)/);
 assert.match(selection,/teacherRoleplayOpening\(mission\?\.title\|\|scene\|\|"selected"\)/);
 assert.match(read("web-spa/src/teacher/teacherOpeningPrompts.ts"),/Enter the.*role-play NOW/);
 assert.match(selection,/teacherResumeOpening\(previous\.turns\)/);
 assert.match(read("web-spa/src/teacher/teacherOpeningPrompts.ts"),/Continue the existing practice NOW/);
 assert.match(read("web-spa/src/teacher/teacherOpeningPrompts.ts"),/COACH CONTROL — review mode/);
 assert.match(live,/const system=useMemo\(\(\)=>\(buildTeacherSessionPolicy\(/);
 assert.match(live,/const live=useLiveSession\(\{[\s\S]*?system:system\+/); assert.doesNotMatch(live,/TeacherTextCourseChat|textMode|textFirst/);
});

test("all tutor language and conversation modes prioritize specific feedback over praise",()=>{
 const build=buildPolicy();
 for(const teachingMode of ["beginner","bilingual","immersion"]){
  for(const conversationMode of ["natural","practice"]){
   const prompt=build({...input,teachingMode,conversationMode});
   assert.match(prompt,/ACTIONABLE TEACHER FEEDBACK/);
   assert.match(prompt,/For ordinary correct answers, respond to the content or move straight/);
   assert.match(prompt,/Never praise an incorrect or incomplete answer as correct/);
   assert.match(prompt,/do not repeat praise on consecutive turns/);
   assert.match(prompt,/Follow the correction mode selected above/);
   assert.match(prompt,/wait for the answer before moving on/);
   assert.match(prompt,/When the same issue recurs/);
   assert.match(prompt,/If the learner asks for no corrections/);
   assert.match(prompt,/takes priority over any persona-specific encouragement/);
   assert.match(prompt,/Follow the correction mode selected above/);
   assert.match(prompt,/Do not infer pronunciation quality from a transcript/);
  }
 }
});
test("immersive roleplay excludes tutor praise and correction policy",()=>{
 const prompt=buildPolicy()({...input,mode:"roleplay",conversationMode:"practice"});
 assert.doesNotMatch(prompt,/ACTIONABLE TEACHER FEEDBACK|PROACTIVE SPEAKING LOOP/);
 assert.match(prompt,/Never provide unsolicited corrections/);
});

test("reading policy never inherits the tutor's first-turn language scaffolding",()=>{
 const build=buildPolicy();
 for(const teachingMode of ["beginner","bilingual","immersion"]){
  const reading=build({...input,focus:"pronunciation",teachingMode,conversationMode:"practice"});
  assert.match(reading,/READING LANGUAGE CONTROL/);
  assert.doesNotMatch(reading,/CREW TEACHER SPOKEN LANGUAGE|CREW TEACHER LANGUAGE SCAFFOLDING|ACTIVE SPEAKING COACH|TEACHER CONVERSATION RHYTHM/);
  assert.match(build({...input,teachingMode}),/CREW TEACHER SPOKEN LANGUAGE/);
 }
});

test("teacher opening selection preserves room, fortune, material, resume, course and roleplay priority",()=>{
 const source=read("web-spa/src/teacher/teacherCallOpening.ts");
 const js=stripTypeScriptTypes(source,{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=function)/g,"");
 const select=vm.runInNewContext(js+"\nteacherOpening",{
  roomOpening:"room",pictureLessonFor:scene=>["Picture","PictureCafe","PictureAirport","PictureMarket"].includes(scene)?{}:null,picturePolicyFor:scene=>"picture:"+scene,fortuneSpeakingOpening:()=>"fortune",
  REVIEW_TEACHER_OPENING:"review",DEFAULT_TEACHER_OPENING:"default",
  teacherResumeOpening:()=>"resume",liveCourseOpening:()=>"course",
  teacherRoleplayOpening:title=>"roleplay:"+title,
  conversationOpening:(intent,role)=>intent+":"+role
 });
 const ordinary={language:"英文",fortuneKind:null,fortuneContext:null,news:null,material:null,isReview:false,previous:null,isGuidedCourse:false,course:null,isRoleplay:false,mission:null,scene:"",intent:null};
 const cases=[
  [{},false,"default"],
  [{scene:"Bedroom"},true,"room"],
  [{scene:"Picture"},true,"picture:Picture"],
  [{scene:"PictureCafe"},true,"picture:PictureCafe"],
  [{scene:"PictureAirport"},true,"picture:PictureAirport"],
  [{scene:"PictureMarket"},true,"picture:PictureMarket"],
  [{scene:"Picture",intent:"continue"},false,"continue:teacher"],
  [{scene:"Bedroom",language:"日文"},false,"default"],
  [{scene:"Bedroom",intent:"continue"},false,"continue:teacher"],
  [{scene:"Bedroom",mission:{title:"hotel"},isRoleplay:true},false,"roleplay:hotel"],
  [{scene:"Bedroom",fortuneKind:"daily",news:{opening:"news"},material:{opening:"material"},isReview:true},false,"fortune"],
  [{news:{opening:"news"},material:{opening:"material"},isReview:true},false,"news"],
  [{material:{opening:"material"},isReview:true},false,"material"],
  [{isReview:true,previous:{turns:[{input:"hi"}]}},false,"review"],
  [{previous:{turns:[{input:"hi"}]},isGuidedCourse:true,course:{}},false,"resume"],
  [{isGuidedCourse:true,course:{},isRoleplay:true},false,"course"],
  [{isRoleplay:true,scene:"hotel",intent:"continue"},false,"roleplay:hotel"],
  [{previous:{turns:[]},intent:"continue"},false,"continue:teacher"]
 ];
 for(const [patch,room,opening] of cases){
  const result=select({...ordinary,...patch});
  assert.equal(result.room,room,JSON.stringify(patch));
  assert.equal(result.opening,opening,JSON.stringify(patch));
 }
});

test("ordinary tutoring scales one invitation to the answer without forcing a quiz",()=>{
 const build=buildPolicy();
 for(const conversationMode of ["natural","practice"]){
  const prompt=build({...input,conversationMode});
  assert.equal(prompt.match(/one related speaking task/g)?.length,1);
  assert.match(prompt,/never feedback alone; wait for the answer/);
  assert.match(prompt,/sentence from a word.*detail from a short sentence.*comparison from fluent speech/);
  assert.match(prompt,/two choices or a starter.*Fade help/);
  assert.match(prompt,/casual chat.*question is optional.*Respect pauses and goodbyes/);
  assert.match(prompt,/one retry as the sole task/);
 }
 for(const patch of [{mode:"roleplay"},{correctionMode:"off"},{focus:"pronunciation"}]){
  assert.doesNotMatch(build({...input,...patch}),/one related speaking task|sentence from a word/);
 }
});

test("fluent alternatives respect the mode without changing scene dialogue",()=>{
 const policy=buildPolicy();
 for(const mode of ["roleplay","tutor"]){
  const prompt=policy({...input,mode});
  if(mode==="roleplay")assert.match(prompt,/If unclear, ask for clarification as your character/);
  if(mode==="roleplay")assert.doesNotMatch(prompt,/optional natural alternative/);
  else assert.match(prompt,/optional natural alternative preserving intent/);
 }
 assert.doesNotMatch(policy({...input,correctionMode:"off"}),/optional natural alternative/);
});

test("ordinary teacher opt-in has one concise policy and preserves correction and language boundaries",()=>{
 const build=buildPolicy();
 const before=build(input),after=build({...input,lean:true});
 assert.ok(after.length<before.length*.8);
 assert.match(after,/at most one evidence-based issue/);
 assert.match(after,/tool if available; never correct aloud/);
 assert.match(after,/turn off spoken and visual corrections if requested/);
 assert.match(after,/Never infer pronunciation from text/);
 assert.match(after,/verified|tutor history/);
 assert.equal(after.split("[CREW TEACHER SPOKEN LANGUAGE]").length-1,1);
 for(const specialization of [
  {conversationMode:"practice",correctionMode:"spoken-coaching"},
  {mode:"roleplay"},{focus:"pronunciation"},{correctionMode:"off"}
 ]){
  assert.equal(build({...input,...specialization,lean:true}),build({...input,...specialization}));
 }
 const live=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(live,/const plain=quiet&&!course&&!mission&&!scene&&!grammarReturn,lean=plain&&!previous&&!p\.has\("from"\);/);
 const opening=read("web-spa/src/teacher/teacherCallOpening.ts");
 assert.match(opening,/previous\?\.turns\?\.length[\s\S]+teacherResumeOpening\(previous\.turns\)[\s\S]+lean\?LEAN_TEACHER_OPENING:DEFAULT_TEACHER_OPENING/);
});
