const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Time Mirror validates age and uses selected calendar year, not today's cycle",async()=>{
 const {mirrorAge,mirrorTarget,mirrorEvidence,mirrorSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const today=new Date(2026,11,14);
 assert.equal(mirrorAge("1985-12-20",today),40);
 assert.equal(mirrorAge("2025-02-30",today),null);
 assert.equal(mirrorTarget("1985-12-20",40,today),null);
 assert.deepEqual(mirrorTarget("1985-12-20",18,today),{age:18,year:2003,direction:"past"});
 const target=mirrorTarget("1985-12-20",60,today);
 assert.equal(target.year,2045);assert.equal(target.direction,"future");
 const evidence=mirrorEvidence({fourPillars:"A B C D",currentLuckPillar:{ganZhi:"wrong"},luckPillars:[{startYear:2040,endYear:2049,ganZhi:"correct"}],annualTimeline:[{year:2045,ganZhi:"annual"}],birthDate:"secret"},2045);
 assert.equal(evidence.cycle,"correct");assert.equal(evidence.annual,"annual");
 assert.equal(mirrorEvidence({fourPillars:"A"},1990).cycle,"");
 const system=mirrorSystem(target,evidence,true);assert.match(system,/fictional imagined version/);assert.match(system,/never assert/);assert.doesNotMatch(system,/secret|wrong/);
 assert.match(mirrorSystem(mirrorTarget("1985-12-20",18,today),evidence,false),/never invent childhood memories/);
});
test("Time Mirror shares the existing call gate without persisting private input",()=>{
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),call=read("web-spa/src/souls/TimeMirrorCallPage.tsx"),session=read("web-spa/src/souls/timeMirrorSession.ts"),chat=read("web-spa/src/souls/SoulChat.tsx");
 assert.match(page,/CrewFortuneBaZi\.calculate\(birthDate,time,Number\(gender\),new Date\(target\.year,6,1\)\)/);
 assert.match(page,/state:\{timeMirrorId:id\}/);assert.match(page,/remember:false/);
 assert.doesNotMatch(page+session,/localStorage|sessionStorage|indexedDB|CrewFortuneProfile\.save/);
 assert.match(call,/custom ephemeralSystem=\{session.system\}/);assert.match(call,/clearTimeMirror\(id\)/);
 assert.match(chat,/if\(!ephemeralSystem\)void remember/);assert.match(chat,/persistHistory:false/);
 assert.match(read("web-spa/src/pages/ExploreSectionPage.tsx"),/to="\/explore\?mirror=1"/);
 assert.match(read("web-spa/src/friends/FriendLivePage.tsx"),/TimeMirrorCallPage/);
});

test("Inner Mirror uses present calendar year and deterministic Taiwan daily topic",async()=>{
 const {mirrorPresent,mirrorDailyTopic,mirrorTopic,mirrorSelfSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const target=mirrorPresent("1985-12-20",new Date(2026,11,14));
 assert.deepEqual(target,{age:40,year:2026,direction:"present"});
 assert.equal(mirrorPresent("2026-02-30"),null);
 const before=new Date("2026-12-14T15:59:00Z"),after=new Date("2026-12-14T16:01:00Z");
 assert.notEqual(mirrorDailyTopic(before).id,mirrorDailyTopic(after).id);
 assert.equal(mirrorTopic("daily",after).id,mirrorDailyTopic(after).id);
 assert.equal(mirrorTopic("unknown"),null);
 assert.throws(()=>mirrorSelfSystem(null,null,false,mirrorDailyTopic(after)),/Missing BaZi chart/);
 const system=mirrorSelfSystem(target,{fourPillars:"A B C D",dayMaster:"丙"},false,mirrorDailyTopic(after));
 assert.match(system,/proactively name one actual supplied chart symbol/i);assert.match(system,/never as evidence|not symbolic compatibility/);
 assert.match(system,/not a generic greeting/);
 assert.match(system,/丙/);
 assert.ok(system.includes(mirrorDailyTopic(after).zh));
 const chart=mirrorSelfSystem(target,{fourPillars:"A B C D"},true,null);
 assert.match(chart,/current calendar year: 2026/);assert.match(chart,/not a validated personality or decision algorithm/);
 assert.doesNotMatch(chart,/1985-12-20/);
});
test("Self reflection requires a chart, uses only the explicitly marked self profile, and never starts on render",()=>{
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),explore=read("web-spa/src/pages/ExploreSectionPage.tsx");
 assert.match(page,/useState<"self"\|"time">\("self"\)/);
 assert.match(page,/const valid=Boolean\(target&&/);
 assert.match(page,/if\(!valid\|\|!target\|\|starting.current\)return/);
 assert.match(page,/mirrorSelfSystem\(target,evidence,en,activeTopic,spokenLanguage\)/);
 assert.match(page,/readDailyPreference\(\).selfHash/);
 assert.match(page,/chart\.hash===hash/);
 assert.doesNotMatch(page,/useChart|chooseDailyProfile\(/);
 assert.match(page,/if\(!profileReady\)\{openSettings\(nextMode\);return\}/);
 assert.match(page,/if\(!birthReady\(details\)\|\|!target\|\|starting.current\)return/);
 assert.match(page,/if\(!preview\)return;/);
 assert.match(read("web-spa/src/souls/SoulChat.tsx"),/Begin speaking now.*ROLE-SPECIFIC OPENING/);
 assert.match(read("web-spa/src/souls/timeMirror.css"),/\.time-mirror svg\{fill:none;stroke:currentColor/);
 assert.match(page,/onSubmit=\{start\}/);assert.doesNotMatch(page,/live\.start\(|getUserMedia/);
 assert.doesNotMatch(explore,/to="\/explore\?mirror=1&topic=daily"/);
 assert.doesNotMatch(read("web-spa/src/pages/VoicePortalPage.tsx"),/to="\/explore\?mirror=1&topic=daily"/);
 assert.match(read("web-spa/src/pages/VoicePortalPage.tsx"),/const HomePhotoNote=lazy\(\(\)=>import\("\.\/PhotoNoteClass"\)/);
 assert.match(read("web-spa/src/pages/VoicePortalPage.tsx"),/captureMounted&&<Suspense fallback=\{null\}><HomePhotoNote/);
});

test("Inner Mirror text mode reuses the same Live session and preserves existing voice settings",()=>{
 const view=read("web-spa/src/souls/CustomFriendCallView.tsx"),chat=read("web-spa/src/souls/SoulChat.tsx"),session=read("web-spa/src/live/useLiveSession.ts"),controls=read("web-spa/src/friends/FriendCallControls.tsx");
 const change=view.slice(view.indexOf("const changeMode="),view.indexOf("const copyConversation="));
 assert.match(change,/if\(!live\.muted\)live\.toggleMute\(\)/);
 assert.match(change,/live\.setVolume\(0,false\)/);
 assert.match(change,/live\.setVolume\(previous\.volume,false\)/);
 assert.doesNotMatch(change,/live\.(start|stop|sendText|enableMicrophone)\(/);
 assert.match(session,/if\(remember&&persist\)saveCallVolume\(next\)/);
 assert.match(view,/collapsed=\{textMode\?false:/);
 assert.match(view,/onClose=\{textMode\?undefined:/);
 assert.match(controls,/const textControls=textMode&&!recording;/);
 assert.match(controls,/\{!textControls&&<div className="friend-phone-buttons/);
 assert.match(chat,/mirror=\{Boolean\(ephemeralSystem\)\}/);
 assert.match(view,/turns=\{live\.captionTurns\}/);
 assert.match(view,/navigator\.clipboard\.writeText\(text\)/);
 assert.doesNotMatch(view,/localStorage|sessionStorage|indexedDB/);
});

test("mobile birth wheel clamps leap days, month changes and future dates without changing local time",async()=>{
 const {mirrorBirthParts}=await import("../web-spa/src/souls/timeMirror.mjs");
 const p={year:2000,month:2,day:31,hour:23,minute:59};
 assert.deepEqual(mirrorBirthParts(p,"2026-12-14"),{...p,day:29,monthMax:12,dayMax:29});
 assert.equal(mirrorBirthParts({...p,year:1900},"2026-12-14").day,28);
 assert.equal(mirrorBirthParts({...p,year:2001},"2026-12-14").day,28);
 assert.equal(mirrorBirthParts({...p,month:4},"2026-12-14").day,30);
 assert.deepEqual(mirrorBirthParts({year:2030,month:12,day:31,hour:99,minute:-1},"2026-06-10"),{year:2026,month:6,day:10,hour:23,minute:0,monthMax:6,dayMax:10});
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),drawer=read("web-spa/src/souls/BirthDateTimeDrawer.tsx"),css=read("web-spa/src/souls/timeMirror.css");
 assert.match(page,/aria-haspopup="dialog" onClick=\{\(\)=>setBirthPicker\(true\)\}/);
 assert.match(page,/onConfirm=\{\(date,time\)=>\{setDraft\(\{\.\.\.draft,birthDate:date,birthTime:time\}\);setBirthPicker\(false\)\}\}/);
 assert.match(drawer,/className="btn secondary" onClick=\{onClose\}/);
 assert.match(drawer,/onClick=\{\(\)=>onConfirm\(date,unknown\?"unknown":time\)\}/);
 assert.match(drawer,/role="listbox"/);assert.match(drawer,/ArrowUp/);assert.match(drawer,/ArrowDown/);
 assert.match(css,/@media\(max-width:700px\)\{[\s\S]*?\.time-mirror-fields \.mirror-birth-native\{display:none\}/);
 assert.match(css,/scroll-snap-type:y mandatory/);
 assert.doesNotMatch(drawer,/localStorage|sessionStorage|indexedDB|fetch\(/);
});

test("Inner Mirror keeps local decorative lightweight WebP illustrations without retired Explore cards",()=>{
 const explore=read("web-spa/src/pages/ExploreSectionPage.tsx"),page=read("web-spa/src/souls/TimeMirrorPage.tsx");
 for(const [source,name] of [[explore,"explore-mirror"],[page,"mirror-self"],[page,"mirror-time"],[page,"mirror-daily"],[page,"explore-mirror"]]){
  const file="assets/koolo-artwork/"+name+".webp",bytes=fs.readFileSync(path.join(__dirname,"..",file));
  assert.ok(source.includes('src="/'+file+'" alt="" width={960} height={540} loading="lazy" decoding="async"'));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");assert.ok(bytes.length<=100*1024);
 }
 assert.doesNotMatch(explore,/adminCanvas|dailyMirror|explore-theater\.webp|mirror-daily\.webp|topic=daily/);
 assert.match(page,/onClick=\{\(\)=>chooseMode\("self"\)\}/);
 assert.match(page,/onClick=\{\(\)=>chooseMode\("time"\)\}/);
 assert.doesNotMatch(page,/aria-pressed=\{mode===/);
});

test("Mirror roles use the same computed chart but distinct first-person and teacher openings",async()=>{
 const {mirrorEvidence,mirrorSystem,mirrorSelfSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const chart={fourPillars:"甲子 丙寅 丙辰 壬辰",dayMaster:"丙",dayMasterStrength:"身強",tenGods:{monthStem:"比肩",timeStem:"七殺",dayBranch:["食神"]},balancingElements:["水"],natalInteractions:["子辰 半合"],luckPillars:[{startYear:2040,endYear:2049,ganZhi:"辛酉"},{startYear:2020,endYear:2029,ganZhi:"己未"}],annualTimeline:[{year:2045,ganZhi:"乙丑",stemTenGod:"正印",branchTenGods:["傷官"],natalInteractions:["子丑 六合"]},{year:2026,ganZhi:"丙午",stemTenGod:"比肩"}],birthDate:"private birth date"};
 const future=mirrorEvidence(chart,2045),present=mirrorEvidence(chart,2026);
 assert.equal(future.cycle,"辛酉");assert.equal(present.cycle,"己未");assert.equal(future.annualTenGod,"正印");assert.equal(present.annualTenGod,"比肩");
 assert.equal(future.tenGods.timeStem,"七殺");assert.deepEqual(future.tenGods.dayBranch,["食神"]);
 assert.deepEqual(future.balancingElements,["水"]);assert.deepEqual(future.natalInteractions,["子辰 半合"]);assert.deepEqual(future.annualInteractions,["子丑 六合"]);assert.deepEqual(future.annualBranchTenGods,["傷官"]);
 assert.deepEqual(present.annualInteractions,[]);
 const time=mirrorSystem({age:60,year:2045,direction:"future"},future,false),past=mirrorSystem({age:18,year:2003,direction:"past"},mirrorEvidence(chart,2003),false);
 const teacher=mirrorSelfSystem({age:41,year:2026},present,false,null);
 for(const prompt of [time,past,teacher]){assert.match(prompt,/ROLE-SPECIFIC OPENING/);assert.doesNotMatch(prompt,/private birth date/);}
 assert.match(time,/speaking in the first person/);assert.match(time,/not as an astrologer/);assert.match(time,/backstage inspiration/);assert.match(time,/Avoid narrating the premise/);assert.match(time,/never assert/);
 assert.match(past,/age-appropriate vocabulary/);assert.match(past,/never invent childhood memories/);
 assert.match(teacher,/AI BaZi teacher/);assert.match(teacher,/second person/);assert.match(teacher,/Compare at least two relevant supplied factors/);assert.match(teacher,/not a definitive 喜用神/);assert.match(teacher,/七殺/);assert.match(teacher,/never as evidence/);
 assert.match(read("web-spa/src/souls/SoulChat.tsx"),/Follow the system’s ROLE-SPECIFIC OPENING exactly/);
 assert.match(read("web-spa/src/souls/TimeMirrorPage.tsx"),/跟命理老師聊聊自己/);
});

test("Mirror openings invite an easy reply and deepen progressively without turning into interviews",async()=>{
 const {mirrorEvidence,mirrorSystem,mirrorSelfSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const evidence=mirrorEvidence({fourPillars:"甲子 丙寅 丙辰 壬辰",tenGods:{monthStem:"比肩",timeStem:"七殺"}},2026);
 const past=mirrorSystem({age:30,year:2015,direction:"past"},evidence,false);
 const future=mirrorSystem({age:51,year:2036,direction:"future"},evidence,false);
 const teacher=mirrorSelfSystem({age:41,year:2026},evidence,false,null);
 for(const prompt of [past,future]){
  assert.match(prompt,/At most two short spoken sentences on the first turn/);
  assert.match(prompt,/answerable in a few words/);
  assert.match(prompt,/react to the specific answer first/);
  assert.match(prompt,/not every turn needs a question/);
  assert.match(prompt,/make the next question simpler/);
  assert.match(prompt,/If they ask for a detailed reading, answer it/);
 }
 assert.match(past,/has not lived the intervening years/);
 assert.match(past,/Never ask the present self to recall or analyze the past/);
 assert.match(future,/not as a coach conducting an interview/);
 assert.match(teacher,/NO QUESTIONS BACK/);
 assert.match(teacher,/Connect|connect it to a second relevant factor/);
 assert.match(teacher,/explain alternatives when the reading does not fit/);
 assert.doesNotMatch(teacher,/one question at a time|end.*easy, concrete question|Ask one concrete|make the next question simpler/);
 const stage=read("web-spa/src/souls/timeMirrorSession.ts");
 assert.match(stage,/without asking the user a question\. End with a statement/);
 assert.match(read("web-spa/src/souls/SoulChat.tsx"),/mirrorMode==="self"\?INNER_MIRROR_OPENING:/);
 assert.match(read("web-spa/src/souls/SoulChat.tsx"),/ending with one easy, concrete question/);
});

test("Mirror preview uses current-year evidence and a separate explicit voice action",async()=>{
 const {mirrorBirthTime,mirrorSummary,mirrorEvidence,mirrorSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 assert.equal(mirrorBirthTime("unknown"),"12:00");assert.equal(mirrorBirthTime("04:10"),"04:10");assert.equal(mirrorBirthTime(""),null);assert.equal(mirrorBirthTime("25:10"),null);
 const chart={fourPillars:"甲子 丙寅 丙辰 壬辰",dayMasterElement:"火",dayMasterStrength:"身強",luckPillars:[{startYear:2020,endYear:2029,ganZhi:"己未"}],annualTimeline:[{year:2026,ganZhi:"丙午",stemTenGod:"比肩"},{year:2045,ganZhi:"乙丑",stemTenGod:"正印"}]};
 const evidence=mirrorEvidence(chart,2026),summary=mirrorSummary(evidence,false,"self");
 assert.match(summary.conclusion,/表達型/);assert.ok(summary.keywords.includes("火"));assert.match(summary.year,/自主與合作/);assert.match(summary.year,/己未/);assert.equal(summary.questions.length,3);
 assert.deepEqual(summary,mirrorSummary(evidence,false,"self"));
 assert.equal(summary.questions[2].en,"How can I reflect on independence and collaboration this year?");
 assert.equal(mirrorSummary(evidence,true,"self").questions[2].zh,"今年我可以怎麼看待自主與合作？");
 const time=mirrorSummary(evidence,true,"time");assert.equal(time.questions.length,3);assert.ok(mirrorSystem({age:60,year:2045,direction:"future"},mirrorEvidence(chart,2045),true,time.questions[0]).includes(time.questions[0].en));
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx");
 assert.ok(page.indexOf("setPreview({evidence,present})")<page.indexOf("stageTimeMirror(soul,system,mode,replyLanguage)"));
 const prepare=page.slice(page.indexOf("async function prepare("),page.indexOf("function start("));
 assert.match(prepare,/setPreview\(\{evidence,present\}\);setQuestion\(null\);/);
 assert.doesNotMatch(prepare,/stageTimeMirror|navigate\(|getUserMedia|live\.start/);
 assert.match(page,/if\(!preview\)return;[\s\S]*stageTimeMirror\(soul,system,mode,replyLanguage\)/);
 assert.match(page,/new Date\(now.getFullYear\(\),6,1\)/);
 assert.match(page,/時柱為推估/);assert.match(page,/hour pillar is a noon estimate/);
 assert.ok(page.indexOf("mirror-topic-options")<page.indexOf("開始語音對話"));
 assert.doesNotMatch(page,/localStorage|sessionStorage|indexedDB|fetch\(/);
});

test("New mirror copy covers the shared locale catalog and preserves interpolated values",async()=>{
 const {MIRROR_COPY_LOCALES,mirrorText}=await import("../web-spa/src/souls/mirrorCopy.mjs");
 const catalog=JSON.parse(read("config/ui-locales.json")).locales.map(x=>x.code).sort();
 assert.deepEqual([...MIRROR_COPY_LOCALES].sort(),catalog);
 for(const locale of catalog){assert.ok(mirrorText(locale,"開始語音對話","Start voice conversation"));assert.match(mirrorText(locale,"{age} 歲","Age {age}",{age:"42"}),/42/)}
 assert.equal(mirrorText("ja","開始語音對話","Start voice conversation"),"音声対話を始める");
 assert.equal(mirrorText("zh-CN","時柱為推估（以正午排盤），解讀僅供參考。","Estimated hour pillar (noon); interpretation is tentative."),"时柱为推估（以正午排盘），解读仅供参考。");
});

test("only Inner Mirror's explicit text switch opts into local playback suppression",()=>{
 const view=read("web-spa/src/souls/CustomFriendCallView.tsx"),hook=read("web-spa/src/live/useLiveSession.ts"),runtime=read("web-spa/src/lib/runtime.ts"),core=read("crew-live.js");
 const mode=view.slice(view.indexOf("const changeMode="),view.indexOf("const copyConversation="));
 assert.match(mode,/if\(!mirror\|\|!connected/);
 assert.match(mode,/live\.setPlaybackSuppressed\(true\)/);
 assert.match(mode,/live\.setPlaybackSuppressed\(false\)/);
 assert.match(mode,/if\(!mirror\|\|!textMode\|\|!connected\)return/);
 assert.match(hook,/playbackSuppressed:playbackSuppressedRef\.current/);
 assert.match(hook,/sessionRef\.current\?\.setPlaybackSuppressed\(suppressed\)/);
 assert.match(runtime,/setPlaybackSuppressed\(suppressed:boolean\):void/);
 assert.match(core,/responseModalities:\["AUDIO"\]/);
 assert.doesNotMatch(mode,/live\.(start|stop|sendText|enableMicrophone)\(/);
});


test("Mirror launcher opens only requested settings and commits birth details only on save",()=>{
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),css=read("web-spa/src/souls/timeMirror.css");
 const main=page.slice(page.indexOf("return <section"),page.indexOf("{draft&&<QuickDialog"));
 assert.doesNotMatch(main,/1\. 選擇對話方式|2\. 你的出生資料|type="date"|type="time"|type="range"|<select required/);
 assert.match(main,/onClick=\{\(\)=>openSettings\(null\)\}/);
 assert.match(page,/const openSettings=\(nextMode:MirrorMode\|null\)=>\{setError\(""\);setDraft\(\{\.\.\.details,nextMode\}\)\}/);
 assert.match(page,/const closeSettings=\(\)=>\{setBirthPicker\(false\);setDraft\(null\)\}/);
 assert.match(page,/if\(!draft\|\|!birthReady\(draft\)\|\|starting.current\)return/);
 assert.match(page,/setBirthDate\(draft.birthDate\);setBirthTime\(draft.birthTime\);setGender\(draft.gender\)/);
 assert.match(page,/if\(draft.nextMode==="time"\)\{setMode\("time"\);setAgePicker\(true\)\}/);
 assert.match(page,/else if\(draft.nextMode==="self"\)void prepare\("self",draft,selectedAge\)/);
 assert.match(page,/if\(nextMode==="time"\)\{setAgePicker\(true\);return\}/);
 assert.match(page,/void prepare\(nextMode,details,age\)/);
 assert.match(page,/\{draft&&<QuickDialog[\s\S]*disabled=\{!birthReady\(draft\)\} onClick=\{saveSettings\}/);
 assert.match(page,/\{agePicker&&<QuickDialog[\s\S]*disabled=\{!target\|\|busy\} onClick=\{\(\)=>void prepare\("time",details,age\)\}/);
 assert.match(css,/@media\(max-width:700px\)\{[\s\S]*\.crew-quick-dialog:has\(\.mirror-birth-wheel,\.mirror-setup\)\{inset:auto 0 0/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(page,/localStorage|sessionStorage|indexedDB|CrewFortuneProfile\.save/);
});
test("Mirror settings labels are translated throughout the feature locale catalog",async()=>{
 const {MIRROR_COPY_LOCALES,mirrorText}=await import("../web-spa/src/souls/mirrorCopy.mjs");
 for(const locale of MIRROR_COPY_LOCALES){
  if(locale==="en")continue;
  for(const [zh,en] of [["我的命盤","My birth chart"],["出生資料已設定","Birth details set"],["尚未設定出生資料","Birth details not set"],["儲存設定","Save settings"]]){
   assert.notEqual(mirrorText(locale,zh,en),en,locale+" "+en);
  }
 }
});

test("the reply language stays independent of UI locale and reaches both voice and text captions",async()=>{
 const {mirrorEvidence,mirrorSystem,mirrorSelfSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const evidence=mirrorEvidence({fourPillars:"甲子 丙寅 丙辰 壬辰"},2026);
 const self=mirrorSelfSystem({age:41,year:2026},evidence,true,null,"Mandarin Chinese with Traditional Chinese (Taiwan)");
 assert.match(self,/REPLY LANGUAGE: Use Mandarin Chinese with Traditional Chinese/);
 assert.doesNotMatch(self,/Speak natural English unless/);
 assert.match(mirrorSystem({age:18,year:2003,direction:"past"},evidence,false,null,"Japanese"),/Use Japanese for every spoken and written reply/);
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),session=read("web-spa/src/souls/timeMirrorSession.ts"),call=read("web-spa/src/souls/TimeMirrorCallPage.tsx");
 assert.match(page,/chosenReplyLanguage\?\?detectNativeLanguage\(i18n.language\)/);
 assert.match(page,/NATIVE_LANGUAGES.find\(\(\[code\]\)=>code===e.target.value\)/);
 assert.match(page,/stageTimeMirror\(soul,system,mode,replyLanguage\)/);
 assert.match(session,/pending=\{soul,system,mode,replyLanguage,createdAt/);
 assert.match(call,/mirrorReplyLanguage=\{session.replyLanguage\}/);
 assert.match(read("web-spa/src/souls/SoulChat.tsx"),/language:mirrorReplyLanguage\?\?/);
 assert.match(read("web-spa/src/friends/FriendCallCaptions.tsx"),/const source=captionLanguage\?\?/);
 const {MIRROR_COPY_LOCALES,mirrorText}=await import("../web-spa/src/souls/mirrorCopy.mjs");
 for(const locale of MIRROR_COPY_LOCALES.filter(x=>x!=="en")) assert.notEqual(mirrorText(locale,"回覆語言","Reply language"),"Reply language");
});
test("Mirror caption initials no longer reuse the large live portrait",()=>{
 const view=read("web-spa/src/souls/CustomFriendCallView.tsx"),css=read("web-spa/src/souls/customFriends.css");
 assert.match(view,/const captionAvatar=mirror\?<span className="mirror-caption-initial"/);
 assert.match(view,/speakerAvatar=\{captionAvatar\} captionLanguage=\{mirrorReplyLanguage\}/);
 assert.match(css,/\.friend-caption-avatar>\.mirror-caption-initial\{display:grid;place-items:center;[^}]*width:100%;height:100%/);
});
