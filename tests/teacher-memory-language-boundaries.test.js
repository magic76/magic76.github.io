const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const storage=()=>{const data=new Map();return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}};
function evaluate(file,names,ctx={}){
 const source=stripTypeScriptTypes(read(file),{mode:"strip"})
  .replace(/^import.*(?:\n|$)/gm,"")
  .replace(/^export\s+\{[^}]*\}(?:\s+from\s+["'][^"']+["'])?;?(?:\n|$)/gm,"")
  .replace(/\bexport\s+(?=(?:function|const|async\s+function))/g,"");
 const exports={};
 vm.runInNewContext(source+"\nObject.assign(exports,{"+names.join(",")+"});",
  {exports,Date,Math,JSON,localStorage:ctx.localStorage,window:{CrewAI:{call:ctx.call},dispatchEvent:()=>{}},
   Event:class Event{},ensureCore:async()=>{},geminiKey:()=> "test-key",...ctx},{filename:file});
 return exports;
}

test("friend movie plans stay in Zoe's topic notes, never tutor personal memory",async()=>{
 const localStorage=storage(),language="英文";
 const learner=evaluate("web-spa/src/teacher/studentMemory.ts",
  ["studentMemories","normalizeLearningLanguage","personalMemoryEnabled","getPersonalMemoryEpoch","ingestStudentPersonalUpdates",
   "verifiedLearnerEvidence","hasMeaningfulLearnerSpeech","buildTutorMemoryContext"],{localStorage});
 const reply={topics:[{key:"movie",title:"Movie tomorrow",summary:"Learner plans to see a movie tomorrow",followUp:"Which movie?",
  evidence:"I am going to see a movie tomorrow"}],
  memory_updates:{facts:[{key:"plan-movie",detail:"I am seeing a movie tomorrow",
   evidence:"I am going to see a movie tomorrow",explicit:true,confidence:.8}]}};
 const friend=evaluate("web-spa/src/friends/friendMemory.ts",
  ["rememberFriendConversation","getFriendTopics","buildFriendSystem"],{localStorage,
   call:async()=>JSON.stringify(reply),CREW_FRIENDS:[{id:"zoe"}],
   normalizeLearningLanguage:learner.normalizeLearningLanguage,
   personalMemoryEnabled:learner.personalMemoryEnabled,
   getPersonalMemoryEpoch:learner.getPersonalMemoryEpoch,
   ingestStudentPersonalUpdates:learner.ingestStudentPersonalUpdates,
   studentMemories:learner.studentMemories,
   verifiedLearnerEvidence:learner.verifiedLearnerEvidence,
   hasMeaningfulLearnerSpeech:learner.hasMeaningfulLearnerSpeech,
   friendLanguageRule:()=>"[language: English]",prescriptionMemoryContext:()=>"",freeChatRhythmPrompt:()=>"",voiceIdentityPrompt:()=>"[voice delivery]",friendLifeBookPrompt:()=>"[fictional canon]"});
 const turns=[{input:"I am going to see a movie tomorrow",output:"Sounds interesting"}];
 await friend.rememberFriendConversation("zoe",language,turns,12000);
 assert.equal(friend.getFriendTopics("zoe",language).length,1);
 assert.equal(learner.studentMemories(language).length,0,"friend AI must not promote topics into the tutor profile");
 assert.equal(learner.buildTutorMemoryContext(language).includes("movie"),false);
 assert.equal(friend.getFriendTopics("zoe","韓文").length,0);
 const zoe={id:"zoe",name:"Zoe",personality:"curious",interaction:"chat naturally"};
 assert.ok(friend.buildFriendSystem(zoe,language).includes("Movie tomorrow"));
 assert.ok(!friend.buildFriendSystem(zoe,"韓文").includes("Movie tomorrow"));
});

test("dated plans are not durable learner profile facts, including existing legacy AI notes",()=>{
 const localStorage=storage();
 const memory=evaluate("web-spa/src/teacher/studentMemory.ts",
  ["ingestStudentPersonalUpdates","studentMemories","buildTutorMemoryContext","reportMemoryContext",
   "isTimeBoundPersonalMemory","saveStudentMemory","verifiedLearnerEvidence"],{localStorage});
 assert.equal(memory.isTimeBoundPersonalMemory("I am seeing a movie tomorrow"),true);
 assert.equal(memory.isTimeBoundPersonalMemory("I enjoy watching movies"),false);
 memory.ingestStudentPersonalUpdates("英文",{facts:[
  {key:"tomorrow-film",detail:"I enjoy movies",evidence:"I am watching a movie tomorrow",explicit:true,confidence:.8},
  {key:"film-enthusiast",detail:"I enjoy watching movies",evidence:"I enjoy watching movies",explicit:true,confidence:.8}
 ]},"I am watching a movie tomorrow. I enjoy watching movies");
 assert.equal(memory.studentMemories("英文").length,1);
 // Old cross-role AI-generated memories have no source role. Filter transitory ones
 // from future tutor prompts, but preserve the user's stored records.
 const key="crew_teacher_student_memory_v2_"+encodeURIComponent("英文");
 const old=memory.studentMemories("英文");
 old.push({id:"legacy",type:"fact",key:"film-plan",detail:"I am seeing a movie tomorrow",language:"英文",
  source:"report",confidence:.8,observations:1,improvementObservations:0,active:true,updatedAt:Date.now()});
 localStorage.setItem(key,JSON.stringify(old));
 assert.equal(memory.buildTutorMemoryContext("英文").includes("tomorrow"),false);
 assert.equal(memory.reportMemoryContext("英文").includes("tomorrow"),false);
 assert.equal(memory.studentMemories("英文").length,2,"legacy data is not deleted silently");
});

test("tutor language contract permits only selected language and explicit learner support",()=>{
 const language=evaluate("web-spa/src/teacher/teacherLanguage.ts",
  ["teacherLanguageRule","teacherLanguageReminder","unexpectedTeacherKorean"],{
   friendSpokenLanguage:v=>({"英文":"English","韓文":"Korean","日文":"Japanese"}[v]||"English"),
   nativeLanguageName:v=>({"zh-TW":"Traditional Chinese","ko":"Korean","en":"English"}[v]||"English")
  });
 assert.match(language.teacherLanguageRule("英文","zh-TW","bilingual"),/Selected target language is English/);
 assert.match(language.teacherLanguageRule("英文","zh-TW","bilingual"),/third language/);
 assert.match(language.teacherLanguageRule("英文","zh-TW","immersion"),/Only English is permitted/);
 assert.match(language.teacherLanguageReminder("英文","zh-TW","bilingual"),/Continue speaking in English/);
 const novice=language.teacherLanguageRule("英文","zh-TW","bilingual","A1");
 assert.match(novice,/A1 SPOKEN NATIVE SUPPORT/);
 assert.match(novice,/FIRST spoken reply with a short Traditional Chinese/);
 assert.match(novice,/Do not answer exclusively in English at A1/);
 assert.match(language.teacherLanguageReminder("英文","zh-TW","bilingual","A1"),/Continue answering questions in spoken Traditional Chinese first/);
 assert.match(language.teacherLanguageReminder("英文","zh-TW","bilingual","A2"),/A2 spoken native support/);
 assert.match(language.teacherLanguageRule("英文","zh-TW","bilingual","B2"),/Speak mostly English/);
 assert.doesNotMatch(language.teacherLanguageRule("英文","zh-TW","immersion","A1"),/A1 SPOKEN NATIVE SUPPORT/);
 assert.match(language.teacherLanguageReminder("英文","zh-TW","immersion","A1"),/Do not use any other language/);
 assert.equal(language.unexpectedTeacherKorean("오늘은 영화를 보러 갈 거예요","英文","zh-TW","bilingual"),true);
 assert.equal(language.unexpectedTeacherKorean("Let's talk about movies tomorrow.","英文","zh-TW","bilingual"),false);
 assert.equal(language.unexpectedTeacherKorean("오늘은 영화를 보러 갈 거예요","韓文","zh-TW","immersion"),false);
 assert.equal(language.unexpectedTeacherKorean("오늘은 영화를 보러 갈 거예요","英文","ko","bilingual"),false);
});

test("teacher startup, reconnect, silence and quick actions all retain spoken language rules",()=>{
 const policy=read("web-spa/src/teacher/teacherPolicy.ts");
 const livePage=read("web-spa/src/teacher/LivePage.tsx");
 const live=read("web-spa/src/live/useLiveSession.ts");
 const friendMemory=read("web-spa/src/friends/friendMemory.ts");
 assert.equal((policy.match(/teacherLanguageRule\(/g)||[]).length,2,"one language rule for each tutor and roleplay branch");
 assert.equal((policy.match(/readingLanguageDirective\(/g)||[]).length,1,"reading uses its own language control");
 assert.match(livePage,/openingPrompt:homePhoto\.file\?"":opening,languageDirective/);
 assert.match(livePage,/system:system\+baseSystem,openingPrompt:/);
 assert.match(livePage,/languageDriftGuard:/);
 assert.match(read("web-spa/src/teacher/TeacherLiveQuickActions.tsx"),/live\.sendText\(languageDirective/);
 assert.match(live,/session\.sendText\(prompt\+reminder\)/);
 assert.match(live,/session\.sendControl\?\.\(rule\+/);
 assert.match(live,/const directive=configRef\.current\.languageDirective/);
 assert.doesNotMatch(friendMemory,/friendPersonalContext\(language\)\+friendTopicContext/);
 assert.match(friendMemory,/savePersonal=false/);
});

function readingHarness(){
 const localStorage=storage();
 let member="one";
 const memory=evaluate("web-spa/src/teacher/studentMemory.ts",
  ["getPersonalMemoryEpoch","hasMeaningfulLearnerSpeech","personalMemoryEnabled","safeReadingEvidence","saveReadingTopic","teacherTopics","teacherTopicContext"],{localStorage});
 const reading=evaluate("web-spa/src/teacher/readingCompanion.ts",["readingSession","READING_GUIDE","PAGE_GUIDE"],{...memory,getAssessmentMemberId:()=>member});
 const start=(source={kind:"camera"},teacher="emma",language="英文")=>reading.readingSession(source).start(source,teacher,language,member);
 return {...reading,...memory,localStorage,start,switchOwner:value=>{member=value}};
}
const readingTurn={input:"I have went there twice.",output:'In paragraph 2, it should be "have gone". Can you try another example?'};
test("camera bookmarks require a delivered frame and learner evidence, stay bounded and never feed ordinary chat",()=>{
 const h=readingHarness(),r=h.start();
 r.observe(readingTurn);assert.equal(r.context(),"");
 r.image({kind:"camera"});
 r.observe({output:"Just a greeting"});r.observe({...readingTurn,input:"OK"});
 assert.equal(r.context(),"");
 r.observe(readingTurn);
 const context=h.start().context();
 assert.match(context,/explicit learner confirmation/);
 assert.match(context,/paragraph 2/);assert.match(context,/have gone/);assert.match(context,/another example/);
 assert.doesNotMatch(context,/I have went/);
 assert.equal(h.teacherTopicContext("emma","英文"),"");
 assert.equal(h.start(undefined,"other").context(),"");
 assert.equal(h.start(undefined,"emma","日文").context(),"");
 for(let i=0;i<12;i++)r.observe(readingTurn);
 const notes=h.teacherTopics("英文");
 assert.equal(notes.length,1);assert.ok(notes[0].summary.length<=180);
 r.image({kind:"camera"});r.observe({input:"Let's read the new page",output:'Try "rivers" on line 5. Which is longest?'});
 assert.match(r.context(),/line 5/);assert.doesNotMatch(r.context(),/paragraph 2 ·/);
});
test("exact lesson and uploaded page resume exclude a different ID, memory epoch, account or sensitive turn",()=>{
 const h=readingHarness(),lesson={kind:"lesson",id:"a",title:"Tenses"},r=h.start(lesson);
 r.observe({...readingTurn,input:"My password is private"});assert.equal(r.context(),"");
 r.observe(readingTurn);assert.match(h.start(lesson).context(),/Tenses/);
 assert.equal(h.start({...lesson,id:"b"}).context(),"");assert.equal(h.start().context(),"");
 const photo={kind:"photos",id:"book",page:1},p=h.start(photo);
 p.image({...photo,page:3});p.observe(readingTurn);assert.match(h.start(photo).context(),/p\.3/);
 assert.equal(h.start({...photo,id:"other"}).context(),"");
 h.switchOwner("other");assert.equal(h.start(lesson).context(),"");assert.equal(r.context(),"");
 h.switchOwner("one");h.localStorage.setItem("crew_teacher_personal_memory_epoch_v1","1");
 assert.equal(r.context(),"");
 h.localStorage.setItem("crew_teacher_personal_memory_opt_in_v2","0");
 assert.equal(h.start(lesson).context(),"");
 h.start({...lesson,id:"c"}).observe(readingTurn);
 assert.equal(h.teacherTopics("英文").length,2);
});
test("reading guide stays short and covers interruptions, evidence-based correction, scaffolding and page changes",()=>{
 const {READING_GUIDE:guide,PAGE_GUIDE:page}=readingHarness();
 for(const term of ["meaning check","clear audio","interruptions","skips","if stuck","wait","evidence of understanding"])assert.ok(guide.includes(term));
 assert.match(page,/never restarts/);assert.match(page,/newest received/);
 assert.ok(guide.length+page.length<900);
});
