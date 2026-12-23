const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const readUiLocale=(section)=>JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales/zh-TW/"+section+".json"),"utf8"));

function files(dir,ext){
 const out=[];
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const full=path.join(dir,entry.name);
  if(entry.isDirectory())out.push(...files(full,ext));
  else if(entry.isFile()&&entry.name.endsWith(ext))out.push(full);
 }
 return out;
}

test("legacy service modules stay modular and syntactically valid",()=>{
 const list=files(path.join(root,"features"),".js");
 assert.ok(list.length>=10);
 for(const file of list){
  const source=fs.readFileSync(file,"utf8");
  assert.doesNotThrow(()=>new Function(source),path.relative(root,file));
  assert.ok(Buffer.byteLength(source,"utf8")<18000,path.relative(root,file)+" should stay under 18KB");
 }
});

test("React surfaces stay split by product and responsibility",()=>{
 const list=files(path.join(root,"web-spa","src"),".tsx");
 assert.ok(list.length>=18);
 for(const file of list){
  const bytes=Buffer.byteLength(fs.readFileSync(file,"utf8"),"utf8");
  assert.ok(bytes<28000,path.relative(root,file)+" should stay under 28KB");
 }
});

test("Tarot numerology deterministic service keeps known values",()=>{
 const source=fs.readFileSync(path.join(root,"features/fortune/tarot/calculator.js"),"utf8");
 const context={window:{}};vm.createContext(context);vm.runInContext(source,context);
 const result=context.window.CrewFortuneTarot.calculate("1985-07-06",new Date("2026-10-04T00:00:00Z"));
 assert.equal(result.lifePathNumber,9);
 assert.equal(result.personalityCardNumber,9);
 assert.equal(result.soulCardNumber,9);
 assert.equal(result.attitudeNumber,4);
 assert.equal(result.birthCardDisplay,"9 隱者");
 assert.equal(result.personalYearCalendarYear,2026);
});

test("every public legacy entry routes into the unified React SPA",()=>{
 const pages=["index.html","settings.html","teacher.html","teacher-live.html","teacher-textbook.html","teacher-vocabulary.html","teacher-course.html","teacher-pronunciation.html","story.html","story-shelf.html","story-create.html","story-reader.html","story-live.html","fortune.html","fortune-reading.html","fortune-live.html"];
 for(const page of pages){
  const source=fs.readFileSync(path.join(root,page),"utf8");
  assert.ok(source.includes("crew-app/#/"),page+" should forward to Crew React");
  assert.ok(!source.includes("features/shared/design-system.css"),page+" should no longer render a legacy UI");
 }
});

test("unified React router owns all Crew product surfaces",()=>{
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 const routes=["/","/settings","/teacher","practice","learn","tutor","me","vocabulary","course","pronunciation","textbook","phrasebook","reports","reading-library","/teacher/live","/story","shelf","create","edit/:id","physical","physical/:id","read/:id","/story/live","/fortune","history","reading","/fortune/live"];
 for(const route of routes)assert.ok(app.includes(route),"missing React route "+route);
});

test("Teacher React mirrors native app feature names",()=>{
 const practice=fs.readFileSync(path.join(root,"web-spa/src/teacher/PracticePage.tsx"),"utf8");
 const learn=fs.readFileSync(path.join(root,"web-spa/src/teacher/LearnPage.tsx"),"utf8");
 const hub=fs.readFileSync(path.join(root,"web-spa/src/pages/LearnSectionPage.tsx"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 const combined=practice+"\n"+learn+"\n"+hub+"\n"+tutor;
 const zh=readUiLocale("teacher");
 for(const label of ["practice.teacher","practice.friend","practice.textbook","practice.vocab","practice.course","practice.pronunciation"]){
  const [section,key]=label.split(".");
  assert.ok(zh[section][key],label+" should be translated");
  assert.ok(combined.includes('t("'+label+'")'),label+" should be used");
 }
 assert.ok(!combined.includes("表達教練"));
 assert.ok(!combined.includes("工作情境"));
});

test("Teacher React keeps adaptive vocabulary review behavior",()=>{
 const source=fs.readFileSync(path.join(root,"web-spa/src/teacher/VocabularyPage.tsx"),"utf8");
 assert.ok(source.includes("recordPlacement"));
 const placement=fs.readFileSync(path.join(root,"web-spa/src/teacher/adaptivePlacement.ts"),"utf8");
 assert.ok(placement.includes("crew_vocab_score"));
 assert.ok(placement.includes("probeWins>=2"));
 assert.ok(source.includes("function nextQuestion("));
 assert.ok(source.includes("setShowCompletion(true)"));
 assert.ok(!source.includes("window.setTimeout(()=>{setWord"));
 assert.ok(source.includes("speakLearningText"));
});

test("all React Live products use shared manual-interrupt session hook",()=>{
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const controls=fs.readFileSync(path.join(root,"web-spa/src/live/LiveControls.tsx"),"utf8");
 assert.ok(hook.includes("manualInterruptOnly:true"));
 assert.ok(controls.includes('live.state!=="speaking"'));
 for(const page of ["teacher/LivePage.tsx","teacher/PronunciationPage.tsx","teacher/TextbookPage.tsx","story/LivePage.tsx","fortune/LivePage.tsx"]){
  const source=fs.readFileSync(path.join(root,"web-spa/src",page),"utf8");
  assert.ok(source.includes("useLiveSession"),page+" should use shared Live state");
  assert.ok(!source.includes("liveModel"),page+" should not expose model UI");
  assert.ok(!source.includes("底層仍沿用"),page+" should not show implementation copy");
  assert.ok(!source.includes("畫面跟著 Live state"),page+" should not show implementation copy");
  assert.ok(!source.includes("liveModel"),page+" should not expose model UI");
 }
});

test("Teacher profiles use local public avatar assets",()=>{
 const profiles=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherProfiles.ts"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 for(const name of ["emma","alex","james","mia","sophie","lina"]){
  assert.ok(fs.existsSync(path.join(root,"assets/teacher/teacher-"+name+".webp")),"missing public avatar for "+name);
  assert.ok(profiles.includes("teacher-"+name+".webp"),"profile registry should import "+name+" avatar");
 }
 assert.ok(tutor.includes("getTeacherProfile"));
 assert.ok(live.includes("getTeacherProfile"));
 assert.ok(!tutor.includes("raw.githubusercontent.com/magic76/crew-teacher"));
 assert.ok(!live.includes("raw.githubusercontent.com/magic76/crew-teacher"));
});

test("React build toolchain is the primary Web toolchain",()=>{
 const pkg=JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
 assert.equal(pkg.dependencies.react,"19.3.0");
 assert.equal(pkg.dependencies["react-router-dom"],"7.18.4");
 assert.equal(pkg.dependencies.zustand,"5.0.15");
 assert.ok(pkg.scripts["check:web"]);
 assert.ok(pkg.scripts["build:web"]);
 const config=fs.readFileSync(path.join(root,"vite.web.config.ts"),"utf8");
 assert.ok(config.includes('root: "web-spa"'));
 assert.ok(config.includes('"../crew-app"'),"keep legacy GitHub Pages build");
 assert.ok(config.includes('"../dist"'),"Cloudflare build should serve the React app from root");
});


test("superseded Teacher-only SPA is removed",()=>{
 assert.ok(!fs.existsSync(path.join(root,"teacher-spa")),"teacher-spa should be replaced by web-spa");
 assert.ok(!fs.existsSync(path.join(root,"teacher-app")),"teacher-app should be replaced by crew-app");
 assert.ok(!fs.existsSync(path.join(root,"vite.teacher.config.ts")),"Teacher-only Vite config should be removed");
 const pkg=JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
 assert.equal(pkg.scripts["build:teacher"],undefined);
 assert.equal(pkg.scripts["check:teacher"],undefined);
});

test("Live model names stay internal",()=>{
 const core=fs.readFileSync(path.join(root,"crew-live.js"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const panel=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 assert.ok(!core.includes('this._status("正在連線 "+model'));
 assert.ok(!core.includes('this._status(attempt.model+'));
 assert.ok(hook.includes('replace(/gemini-'));
 assert.ok(panel.includes('replace(/gemini-'));
});


test("Teacher Web mirrors native selectable tutor profiles",()=>{
 const profiles=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherProfiles.ts"),"utf8");
 const store=fs.readFileSync(path.join(root,"web-spa/src/store/teacherStore.ts"),"utf8");
 const picker=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherProfilePicker.tsx"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 for(const name of ["Emma","Alex","James","Mia","Sophie","Lina"])assert.ok(profiles.includes('name:"'+name+'"'),"missing tutor "+name);
 for(const voice of ["Sulafat","Sadachbia","Algieba","Leda","Gacrux","Callirrhoe"])assert.ok(profiles.includes('recommendedVoice:"'+voice+'"'),"missing recommended voice "+voice);
 assert.ok(store.includes("teacherProfile"));
 assert.ok(store.includes("setTeacherProfile"));
 assert.ok(store.includes("profile.recommendedVoice"),"changing tutor should apply the recommended voice");
 assert.ok(picker.includes("TEACHER_PROFILES"));
 assert.ok(tutor.includes("TeacherProfilePicker"));
 assert.ok(!live.includes("TeacherProfilePicker"),"teacher selection stays outside the active call");
 assert.ok(live.includes("buildTeacherSessionPolicy"));
});

test("Teacher session openings stay natural across new sessions and reconnects",()=>{
 const profiles=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherProfiles.ts"),"utf8");
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const pronunciation=fs.readFileSync(path.join(root,"web-spa/src/teacher/PronunciationPage.tsx"),"utf8")+fs.readFileSync(path.join(root,"web-spa/src/teacher/pronunciationCoachPolicy.ts"),"utf8");
 const textbook=fs.readFileSync(path.join(root,"web-spa/src/teacher/TextbookPage.tsx"),"utf8");
 const core=fs.readFileSync(path.join(root,"crew-live.js"),"utf8");
 const opening=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherOpeningPrompts.ts"),"utf8");
 const selection=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherCallOpening.ts"),"utf8");
 assert.match(live,/useTeacherOpening\(\{[^;]+,intent\}\)/);
 assert.ok(profiles.includes("Hi there"));
 assert.ok(profiles.includes("after an interruption, reconnect, session resumption, or topic transition"));
 assert.ok(selection.includes("DEFAULT_TEACHER_OPENING")&&opening.includes("This is the only proactive opening for this session"));
 assert.ok(selection.includes("teacherResumeOpening(previous.turns)")&&opening.includes("Do not greet, re-introduce yourself, or restart the session"));
 assert.ok(selection.includes("teacherRoleplayOpening(mission?.title||scene||\"selected\")")&&opening.includes("Skip generic greetings"));
 assert.ok(pronunciation.includes("Do not greet"));
 assert.ok(textbook.includes("Do not greet or restart the conversation"));
 assert.ok(core.includes("this.openingSent=false"));
 assert.ok(core.includes("this.openingSent=true"));
 assert.ok(core.includes("||this.openingSent"),"core should prevent repeated proactive openings");
});


test("Story React mirrors native shelf editor player and physical-book flows",()=>{
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 const shelf=fs.readFileSync(path.join(root,"web-spa/src/story/ShelfPage.tsx"),"utf8");
 const editor=fs.readFileSync(path.join(root,"web-spa/src/story/EditorPage.tsx"),"utf8");
 const reader=fs.readFileSync(path.join(root,"web-spa/src/story/ReaderPage.tsx"),"utf8");
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 const physical=fs.readFileSync(path.join(root,"web-spa/src/story/PhysicalBookPage.tsx"),"utf8");
 const mine=fs.readFileSync(path.join(root,"web-spa/src/story/MyPage.tsx"),"utf8");
 const analyzer=fs.readFileSync(path.join(root,"features/story/physical/analyzer.js"),"utf8");
 for(const route of ["edit/:id","physical","physical/:id"])assert.ok(app.includes(route));
 for(const key of ["shelf.resume","shelf.create","shelf.physical","shelf.explore"]){
  assert.ok(shelf.includes('t("'+key+'")'),key+" should be translated");
 }
 const storyUi=readUiLocale("story");assert.equal(storyUi.shelf.resume,"繼續閱讀");
 for(const key of ["title","deletePage","emotion","dialogue"])assert.ok(editor.includes('t("editor.'+key+'")'));
 const storyEditorLabels=readUiLocale("story").editor;
 assert.equal(storyEditorLabels.title,"編輯繪本");
 assert.equal(storyEditorLabels.deletePage,"刪除此頁");
 assert.ok(reader.includes("StoryPlayerView"));
 for(const label of ["播放","story-page-progress","story-talk-btn","暫停","繼續","再聽一次","更多"])assert.ok(player.includes(label));
 assert.ok(player.includes("onClick={live.interrupt}"),"story player retains interrupt-the-narrator action");
 assert.ok(!player.includes("繼續本頁"));
 for(const label of ["拍故事書封面","拍第一頁","拍下一頁"])assert.ok(physical.includes(label));
 for(const key of ["my.narrationLanguage","my.voice","my.preferences"])assert.ok(mine.includes('t("'+key+'")'));
 const storyLabels=readUiLocale("story").my;
 assert.equal(storyLabels.narrationLanguage,"說書語言");
 assert.ok(analyzer.includes("visibleText"));
 assert.ok(analyzer.includes("spoilerBoundary"));
});

test("Fortune React exposes APK-style result tabs and deterministic evidence",()=>{
 const reading=fs.readFileSync(path.join(root,"web-spa/src/fortune/ReadingPage.tsx"),"utf8");
 const bazi=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/BaZiTabs.tsx"),"utf8");
 const tarot=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/TarotTabs.tsx"),"utf8");
 const vedic=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/VedicTabs.tsx"),"utf8");
 const bzCalc=fs.readFileSync(path.join(root,"features/fortune/bazi/calculator.js"),"utf8");
 const tarotCalc=fs.readFileSync(path.join(root,"features/fortune/tarot/calculator.js"),"utf8");
 const vedicEnrich=fs.readFileSync(path.join(root,"features/fortune/vedic/enrich.js"),"utf8");
 // The reading page now opens a deliberate share-preview instead of calling the legacy helper.
 // Protect the entire entry -> preview -> render/native/copy/download contract.
 const dialog=fs.readFileSync(path.join(root,"web-spa/src/fortune/FortuneShareDialog.tsx"),"utf8");
 const canvas=fs.readFileSync(path.join(root,"web-spa/src/fortune/fortuneCardCanvas.ts"),"utf8");
 const invites=fs.readFileSync(path.join(root,"web-spa/src/fortune/fortuneInvite.ts"),"utf8");
 assert.match(reading,/const\[shareOpen,setShareOpen\]=useState\(false\)/,"reading must own explicit dialog state");
 assert.match(reading,/onClick=\{\(\)=>setShareOpen\(true\)\}/,"share entry must be clickable");
 assert.match(reading,/<FortuneShareDialog reading=\{reading\} oneLine=\{oneLine\} open=\{shareOpen\} onClose=\{\(\)=>setShareOpen\(false\)\}\/>/,"current reading, summary, open and close must be wired");
 assert.match(dialog,/renderCollectibleCard\(model,art.current,new Date\(\),locale\)/,"preview must render the real collectible model and artwork");
 assert.match(dialog,/collectiblePngFile\(canvas\)/,"PNG preparation must be reachable");
 assert.match(dialog,/fortuneInviteUrl\(reading.mode,model.id,locale\)/,"public URL must come from allowed identity");
 assert.match(dialog,/nativeCollectibleShare\(file,invitation,url\)/,"native share receives file, invitation and link");
 assert.match(dialog,/onClick=\{\(\)=>void nativeShare\(\)\}/,"native share button must invoke its handler");
 assert.match(dialog,/onClick=\{\(\)=>void copy\(invitation\)\}/,"invitation copy must be wired");
 assert.match(dialog,/onClick=\{\(\)=>void copy\(url\)\}/,"URL copy must be wired");
 assert.match(dialog,/onClick=\{download\}/,"explicit PNG download must be wired");
 assert.match(canvas,/canvas.width=1080;canvas.height=1350/,"share PNG dimensions must be preserved");
 assert.match(invites,/new URLSearchParams\(\{m:mode,a:archetype,theme:"identity",src:"card"\}\)/,"share URL only carries public identifiers");
 for(const key of ["reading.tab.key","reading.tab.time"])assert.ok(bazi.includes(key));assert.ok(bazi.includes("luckPillars"),"timeline still shows the real BaZi luck cycles");assert.ok(!bazi.includes('["full","完整解讀"]'));
 for(const key of ["reading.tab.key","reading.tab.time","reading.tab.life"])assert.ok(tarot.includes(key));assert.ok(!tarot.includes('["full","完整解讀"]'));
 for(const key of ["reading.tab.key","reading.tab.life","reading.tab.details"])assert.ok(vedic.includes(key));assert.ok(!vedic.includes('["full","完整解讀"]'));
 for(const key of ["annualTimeline","wealthProfile","careerProfile","relationshipProfile"])assert.ok(bzCalc.includes(key));
 assert.ok(tarotCalc.includes("personalMonthTimeline"));
 for(const key of ["currentTransits","majorTransitTimeline","houseLords","familyChildrenProfile"])assert.ok(vedicEnrich.includes(key));
});

test("Fortune old web history routes to paid books while native storage contract stays intact",()=>{
 const historyPage=fs.readFileSync(path.join(root,"web-spa/src/fortune/HistoryPage.tsx"),"utf8");
 const store=fs.readFileSync(path.join(root,"features/fortune/shared/profile.js"),"utf8");
 assert.ok(historyPage.includes('<Navigate to="/fortune/purchases" replace/>'));
 assert.ok(store.includes("function get(id)"));
 assert.ok(store.includes("filter(function(x){return !x||x.id!==id})"),"history updates should upsert by reading id");
});


test("Fortune keeps Live as secondary help instead of a primary product surface",()=>{
 const layout=fs.readFileSync(path.join(root,"web-spa/src/fortune/FortuneLayout.tsx"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/fortune/HomePage.tsx"),"utf8");
 const reading=fs.readFileSync(path.join(root,"web-spa/src/fortune/ReadingPage.tsx"),"utf8");
 const common=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/Common.tsx"),"utf8");
 const bazi=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/BaZiTabs.tsx"),"utf8");
 const tarot=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/TarotTabs.tsx"),"utf8");
 const vedic=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/VedicTabs.tsx"),"utf8");
 assert.ok(!layout.includes("/fortune/live"),"Fortune primary tabs should be data/history only");
 assert.ok(!home.includes("readFortuneHistoryPreviews"),"Free charts must not appear in a saved library");
 assert.ok(!home.includes("prepareFriendExplanation"),"Duplicate continuation card no longer launches narration from the hub");
 assert.ok(!home.includes("開始對話"),"Fortune home should not lead with teacher chat");
 assert.doesNotMatch(reading,/<FortuneFollowUp|reading\.followup\.title|CrewAI\.call/,"Free reading does not spend Gemini quota or offer separate text follow-up");
 assert.equal(readUiLocale("fortune").reading.askMore,"想再問清楚一點？");
 assert.ok(reading.includes("/fortune/live?from=reading"),"the optional result follow-up should still exist");
 assert.ok(!common.includes("問老師"),"topic evidence cards should remain data-only");
 for(const source of [bazi,tarot,vedic]){
  assert.ok(!source.includes("onAsk"),"result timelines should not route individual facts into Live");
  assert.ok(!source.includes("問老師"),"result tabs should not promote Live");
 }
});


test("Story Player narration is Gemini Live, not browser speechSynthesis",()=>{
 const reader=fs.readFileSync(path.join(root,"web-spa/src/story/ReaderPage.tsx"),"utf8");
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 const narrator=fs.readFileSync(path.join(root,"web-spa/src/story/player/useStoryNarrator.ts"),"utf8");
 const prompt=fs.readFileSync(path.join(root,"web-spa/src/story/player/narration.ts"),"utf8");
 assert.ok(reader.includes("StoryPlayerView"));
 assert.ok(player.includes("useStoryNarrator"));
 assert.ok(narrator.includes("useLiveSession"));
 assert.ok(narrator.includes("sendPreparedImage"));
 assert.ok(narrator.includes("sendText"));
 assert.ok(prompt.includes("turnComplete 自動翻到下一頁"));
 assert.ok(prompt.includes("不要主動停下來等孩子回答"));
 assert.ok(narrator.includes("onTurnComplete"));
 assert.ok(narrator.includes('book.readingMode==="physical"'));
 assert.ok(narrator.includes('live.state!=="listening"'));
 assert.ok(narrator.includes("pendingAdvanceRef"));
 assert.ok(narrator.includes("650"));
 assert.ok(player.includes("handlePageAdvance"));
 assert.ok(!reader.includes("speechSynthesis"));
 assert.ok(!player.includes("speechSynthesis"));
 assert.ok(!reader.includes("SpeechSynthesisUtterance"));
 assert.ok(!player.includes("SpeechSynthesisUtterance"));
});


test("published Android apps expose verified Google Play links while Fortune stays unpublished",()=>{
 const component=fs.readFileSync(path.join(root,"web-spa/src/components/PlayStoreLink.tsx"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/pages/SettingsPage.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/MyPage.tsx"),"utf8");
 const fortuneHome=fs.readFileSync(path.join(root,"web-spa/src/fortune/HomePage.tsx"),"utf8");
 const fortuneLayout=fs.readFileSync(path.join(root,"web-spa/src/fortune/FortuneLayout.tsx"),"utf8");
 assert.ok(component.includes("id=com.crewpocket.teacher"));
 assert.ok(component.includes("id=com.crewpocket.story"));
 assert.ok(!component.includes("com.crewpocket.fortune"));
 assert.ok(home.includes('product="teacher"'));
 assert.ok(!home.includes('product="story"'));
 assert.ok(!home.includes('product="fortune"'));
 assert.ok(teacher.includes('product="teacher"'));
 assert.ok(story.includes('product="story"'));
 assert.ok(!fortuneHome.includes("PlayStoreLink"));
 assert.ok(!fortuneLayout.includes("PlayStoreLink"));
});


test("Teacher and Story expose Google Play links while Fortune stays unlisted",()=>{
 const play=fs.readFileSync(path.join(root,"web-spa/src/components/PlayStoreLink.tsx"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/pages/SettingsPage.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/MyPage.tsx"),"utf8");
 const fortuneHome=fs.readFileSync(path.join(root,"web-spa/src/fortune/HomePage.tsx"),"utf8");
 const fortuneLayout=fs.readFileSync(path.join(root,"web-spa/src/fortune/FortuneLayout.tsx"),"utf8");
 assert.ok(play.includes("com.crewpocket.teacher"));
 assert.ok(play.includes("com.crewpocket.story"));
 assert.ok(home.includes('PlayStoreLink product="teacher"'));
 assert.ok(!home.includes('PlayStoreLink product="story"'));
 assert.ok(!home.includes('PlayStoreLink product="fortune"'));
 assert.ok(teacher.includes('PlayStoreLink product="teacher"'));
 assert.ok(story.includes('PlayStoreLink product="story"'));
 assert.ok(!play.includes("com.crewpocket.fortune"),"Fortune is not published on Google Play yet");
 assert.ok(!fortuneHome.includes("PlayStoreLink"));
 assert.ok(!fortuneLayout.includes("PlayStoreLink"));
});

test("Crew Web hides root and nested scrollbar chrome without disabling scrolling",()=>{
 const styles=fs.readFileSync(path.join(root,"web-spa/src/styles.css"),"utf8");
 const policy=fs.readFileSync(path.join(root,"web-spa/src/scrollbar-policy.css"),"utf8");
 const legacy=fs.readFileSync(path.join(root,"crew.css"),"utf8");
 for(const source of [policy,legacy]){
  const css=source.replace(/\s+/g,"");
  assert.ok(css.includes("scrollbar-width:none!important"));
  assert.ok(css.includes("-ms-overflow-style:none!important"));
  assert.ok(css.includes("scrollbar-gutter:auto!important"));
  assert.ok(css.includes("html::-webkit-scrollbar"));
  assert.ok(css.includes("body::-webkit-scrollbar"));
  assert.ok(css.includes("#root::-webkit-scrollbar"));
  assert.ok(css.includes("width:0!important"));
  assert.ok(css.includes("height:0!important"));
  assert.ok(css.includes("background:transparent!important"));
 }
 assert.ok(styles.includes("overflow:auto")||styles.includes("overflow-x:auto"),"SPA must keep scrollable surfaces");
 assert.ok(legacy.includes("overflow:auto")||legacy.includes("overflow-x:auto"),"legacy surfaces must keep scrolling enabled");
});


test("Google Play cards visibly name the app instead of only the store",()=>{
 const play=fs.readFileSync(path.join(root,"web-spa/src/components/PlayStoreLink.tsx"),"utf8");
 assert.ok(play.includes("<strong>{appName}</strong>")&&play.includes('const appName=product==="teacher"?t("androidApp.name"):app.name'),"visible application name must not become generic store text");
 assert.ok(play.includes('teacher:{name:"Koolo"')&&play.includes('t("androidApp.name")'),"Teacher download uses the live Koolo brand");
 assert.ok(play.includes("Koolo Story"));
 assert.ok(play.includes("Koolo Fortune"));
 assert.ok(play.includes("COMING SOON"));
 assert.ok(play.includes("GET IT ON Google Play"));
 assert.ok(!play.includes("<strong>Google Play</strong>"),"Google Play should not be the primary card title");
});


test("core Web entry points follow the Android app parity contract",()=>{
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/PracticePage.tsx"),"utf8");
 const teacherTutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/PracticeTutorStrip.tsx"),"utf8");
 const teacherNext=fs.readFileSync(path.join(root,"web-spa/src/teacher/ContinueLearningCard.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/ShelfPage.tsx"),"utf8");
 const storyMy=fs.readFileSync(path.join(root,"web-spa/src/story/MyPage.tsx"),"utf8");
 const fortune=fs.readFileSync(path.join(root,"web-spa/src/fortune/HomePage.tsx"),"utf8");
 const fortuneLayout=fs.readFileSync(path.join(root,"web-spa/src/fortune/FortuneLayout.tsx"),"utf8");

 const teacherUi=readUiLocale("teacher");
 assert.equal(teacherUi.practice.title,"今天想和誰聊聊？"); // Kept for existing Role page.
 assert.ok(teacher.includes('tToday("learnToday.teachersCourses")'));
 for(const key of ["teacher","textbook","vocab","course","quick","continue"])
  assert.ok(teacher.includes('t("practice.'+key+'")'),key);
 assert.ok(teacherTutor.includes("目前老師"));
 assert.ok(teacherNext.includes('t("continue.next")'));
 assert.equal(readUiLocale("teacher").continue.next,"今天下一步");
 assert.ok(teacherNext.includes("buildDailyLearningPlan"));

 const storyUi=readUiLocale("story");
 assert.equal(storyUi.shelf.title,"今天想讀什麼故事？");
 const storyHeader=fs.readFileSync(path.join(root,"web-spa/src/story/StoryLayout.tsx"),"utf8");
 for(const key of ["title","intro"])assert.ok(storyHeader.includes('t("shelf.'+key+'")'),key);
 for(const key of ["recent","create","physical","myStory","explore"])
  assert.ok(story.includes('t("shelf.'+key+'")'),key);
 assert.ok(storyMy.includes("BUILT_IN_STORIES.length"),"Story included count must come from the actual catalog");
 assert.ok(!story.includes("和 APK 一樣"));
 assert.ok(!storyMy.includes("和 APK"));

 const fortuneUi=readUiLocale("fortune");
 assert.equal(fortuneUi.home.titleLine2,"看懂自己的節奏。");
 for(const key of ["baziDesc","tarotDesc","vedicDesc"])
  assert.ok(fortune.includes('t("home.'+key+'")'),key);
 assert.ok(!fortune.includes('to="/fortune/history"'));
 assert.ok(fortune.includes('id="fortune-new-reading"'));
 assert.ok(!fortune.includes("readFortuneHistoryPreviews"));
 assert.ok(fortuneLayout.includes('to="/fortune/purchases"'));
 assert.ok(!fortuneLayout.includes("ProductTabs"),"Fortune history should be a header action like Android, not a primary tab");
});


test("Teacher Web mirrors app learning deck reports and reading library",()=>{
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 const mine=fs.readFileSync(path.join(root,"web-spa/src/pages/MeSectionPage.tsx"),"utf8");
 const deck=fs.readFileSync(path.join(root,"web-spa/src/teacher/learningDeck.ts"),"utf8");
 const phrasebook=fs.readFileSync(path.join(root,"web-spa/src/teacher/PhrasebookPage.tsx"),"utf8");
 const reports=fs.readFileSync(path.join(root,"web-spa/src/teacher/ReportsPage.tsx"),"utf8");
 const library=fs.readFileSync(path.join(root,"web-spa/src/teacher/readingLibrary.ts"),"utf8");
 const pronunciation=fs.readFileSync(path.join(root,"web-spa/src/teacher/PronunciationPage.tsx"),"utf8");
 for(const route of ["phrasebook","reports","reading-library"])assert.ok(app.includes(route));
 const snapshot=fs.readFileSync(path.join(root,"web-spa/src/teacher/LearningSnapshot.tsx"),"utf8");
 const learn=fs.readFileSync(path.join(root,"web-spa/src/pages/LearnHubExtras.tsx"),"utf8");
 for(const key of ["phrases","reports"])assert.ok(snapshot.includes('t("my.'+key+'")'),key);
 assert.ok(learn.includes('to="/teacher/reports"')&&learn.includes('to="/teacher/phrasebook?view=review&due=1"'));
 assert.ok(phrasebook.includes('to="/teacher/phrasebook?view=review"'),"All saved items remain reachable from review");
 assert.doesNotMatch(mine,/learningDeck|\/teacher\/reports|\/teacher\/phrasebook/);
 assert.ok(fs.readFileSync(path.join(root,"web-spa/src/pages/LearnHubExtras.tsx"),"utf8").includes("/teacher/reading-library"));
 const ui=readUiLocale("teacher").my;assert.equal(ui.phrases,"收藏片語");
 assert.ok(deck.includes("saveReportLearning"));
 assert.ok(deck.includes("nextReviewAt"));
 assert.ok(phrasebook.includes('t("phrasebook.reviewed")'));
 assert.equal(readUiLocale("teacher").phrasebook.reviewed,"我複習過了");
 assert.ok(reports.includes("道地修正"));
 assert.ok(reports.includes("帶走的表達"));
 assert.ok(library.includes("classic_aesop_north_wind"));
 assert.ok(library.includes("classic_twain_river"));
 assert.match(pronunciation,/import \{readingPassages\} from "\.\/readingPassages"/);
 assert.match(fs.readFileSync(path.join(root,"web-spa/src/teacher/readingPassages.ts"),"utf8"),/export const readingPassages=\[\.\.\.quick,\.\.\.CLASSIC_READING_LIBRARY\]/);
});

test("Fortune Web mirrors app profile presets birth-place search and year highlights",()=>{
 const reading=fs.readFileSync(path.join(root,"web-spa/src/fortune/ReadingPage.tsx"),"utf8");
 const profile=fs.readFileSync(path.join(root,"web-spa/src/fortune/profileStore.ts"),"utf8");
 const place=fs.readFileSync(path.join(root,"web-spa/src/fortune/birthPlaceSearch.ts"),"utf8");
 const highlights=fs.readFileSync(path.join(root,"web-spa/src/fortune/yearHighlights.ts"),"utf8");
 const tools=fs.readFileSync(path.join(root,"web-spa/src/fortune/ProfileTools.tsx"),"utf8");
 assert.ok(reading.includes("FortuneProfileTools"));
 assert.ok(reading.includes("FortuneYearHighlights"));
 assert.ok(profile.includes("crew_fortune_presets_v1"));
 assert.ok(profile.includes("presetKey"));
 assert.ok(place.includes("https://geocoding-api.open-meteo.com/v1/search"));
 assert.ok(place.includes("utcOffsetForBirth"));
 assert.ok(tools.includes('t("profile.save")'));
 assert.equal(readUiLocale("fortune").profile.save,"儲存常用資料");
 assert.ok(tools.includes('t("profile.select")'));
 for(const token of ["wealthProfile","careerProfile","relationshipProfile","personalYearTimeline","majorTransitTimeline","mahadashaTimeline"])assert.ok(highlights.includes(token));
});

test("Story Player keeps in-session interaction history like the app player",()=>{
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 assert.ok(player.includes("互動紀錄"));
 assert.ok(player.includes("live.turns"));
 assert.ok(player.includes("阿奇"));
});


test("Teacher Web mirrors Android authored course map and daily coordinator",()=>{
 const catalog=fs.readFileSync(path.join(root,"web-spa/src/teacher/courseCatalog.ts"),"utf8");
 const catalogData=["courseCatalogTravel.ts","courseCatalogBusiness.ts","courseCatalogDaily.ts"].map(file=>fs.readFileSync(path.join(root,"web-spa/src/teacher",file),"utf8")).join("\n");
 const course=fs.readFileSync(path.join(root,"web-spa/src/teacher/CoursePage.tsx"),"utf8");
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const coordinator=fs.readFileSync(path.join(root,"web-spa/src/teacher/learningCoordinator.ts"),"utf8");
 const practice=fs.readFileSync(path.join(root,"web-spa/src/teacher/PracticePage.tsx"),"utf8");
 assert.equal((catalogData.match(/"id": "(?:travel|biz|daily)_u\d_l\d"/g)||[]).length,31);
 assert.ok(catalog.includes("TRAVEL_COURSE_LESSONS"));
 assert.ok(course.includes("COURSE_TRACKS"));
 assert.ok(course.includes("lessonUnlocked"));
 assert.ok(course.includes('t("course.kicker")')&&course.includes("COURSE_TRACKS")&&course.includes("COURSE_UNITS")&&course.includes("COURSE_LESSONS"),"current guided course map retains track, unit and lesson catalogs");
 assert.ok(readUiLocale("teacher").course.intro.includes("{{lessons}}"));
 assert.ok(!live.includes("evaluateCourseSession"));
 assert.ok(live.includes("saveVoicePracticeProgress"));
 assert.ok(practice.includes("ContinueLearningCard"));
 assert.ok(!practice.includes("PracticeTutorStrip"));
 const vocabIndex=coordinator.indexOf('action:"vocabulary"');
 const courseIndex=coordinator.indexOf('action:"course"');
 const conversationIndex=coordinator.indexOf('action:"conversation"');
 assert.ok(vocabIndex>=0&&vocabIndex<courseIndex&&courseIndex<conversationIndex);
 assert.match(coordinator,/export function todayStep/);
 assert.match(coordinator,/textbook:textbook\?\.images\?\.length\?textbook:undefined/);
 assert.doesNotMatch(coordinator,/return\{[^\n]*action:"textbook"/);
});

test("Teacher vocabulary uses spaced review recovery and date-aware progress",()=>{
 const page=fs.readFileSync(path.join(root,"web-spa/src/teacher/VocabularyPage.tsx"),"utf8");
 const progress=fs.readFileSync(path.join(root,"web-spa/src/teacher/vocabularyProgress.ts"),"utf8");
 const queue=fs.readFileSync(path.join(root,"web-spa/src/teacher/vocabularyQueue.ts"),"utf8");
 assert.ok(page.includes("recordVocab"));
 assert.ok(page.includes("incrementTodayVocabulary"));
 assert.ok(progress.includes("nextReviewAt"));
 for(const days of ["return 7","return 14","return 30","return 60","return 120"])assert.ok(progress.includes(days));
 assert.ok(queue.includes("slot%7"));
 assert.ok(queue.includes("flowRecovery"));
});

test("Teacher Web keeps Android course progress alongside existing reports and phrasebook",()=>{
 const mine=fs.readFileSync(path.join(root,"web-spa/src/pages/MeSectionPage.tsx"),"utf8");
 const textbook=fs.readFileSync(path.join(root,"web-spa/src/teacher/TextbookPage.tsx"),"utf8");
 const snapshot=fs.readFileSync(path.join(root,"web-spa/src/teacher/LearningSnapshot.tsx"),"utf8");
 const learn=fs.readFileSync(path.join(root,"web-spa/src/pages/LearnHubExtras.tsx"),"utf8");
 for(const token of ["completedLessons()","learningDeck()"])assert.ok(snapshot.includes(token));
 for(const route of ["/teacher/reports","/teacher/phrasebook"])assert.ok(learn.includes(route));
 assert.doesNotMatch(mine,/completedLessonsSummary|learningDeck|\/teacher\/reports|\/teacher\/phrasebook/);
 const course=fs.readFileSync(path.join(root,"web-spa/src/teacher/courseProgress.ts"),"utf8");
 assert.ok(course.includes("totalStars"),"course stars remain persisted by the course engine");
 assert.ok(textbook.includes("completeMaterial"));
 assert.ok(textbook.includes("CrewTextbookStore?.remove"));
 assert.ok(textbook.includes('t("textbook.finish")'));
 assert.equal(readUiLocale("lesson").textbook.finish,"完成教材");
});


test("Teacher Live follows latest Android tutor portrait hierarchy",()=>{
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const strip=fs.readFileSync(path.join(root,"web-spa/src/teacher/PracticeTutorStrip.tsx"),"utf8");
 const picker=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherProfilePicker.tsx"),"utf8");
 const styles=fs.readFileSync(path.join(root,"web-spa/src/styles.css"),"utf8");
 const header=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherCallHeaderButtons.tsx"),"utf8");
 assert.ok(!live.includes("live-header-avatar"),"Live header should not duplicate the tutor portrait");
 assert.ok(header.includes("teacher-presence"));
 assert.ok(live.includes("presenceState"));
 assert.ok(strip.includes("profile.bestFor"));
 assert.match(strip,/<b>更換\s*<Arrow\s*\/><\/b>/);
 assert.ok(picker.includes("copy(detail).bestFor")&&picker.includes('t("picker.bestFor")'),"localized best-for explanation remains in tutor details");
 assert.ok(styles.includes("teacher-presence-speaking"));
 const motion=fs.readFileSync(path.join(root,"web-spa/src/motion.css"),"utf8");
 assert.ok(motion.includes(".teacher-gallery-card .crew-role-portrait .teacher-profile-image{display:block;width:100%;height:100%;border-radius:inherit}"));
});


test("Story and Fortune use shared global Gemini settings without duplicate Key cards",()=>{
 const settings=fs.readFileSync(path.join(root,"web-spa/src/pages/SettingsPage.tsx"),"utf8");
 const panel=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/MyPage.tsx"),"utf8");
 const fortune=fs.readFileSync(path.join(root,"web-spa/src/fortune/HomePage.tsx"),"utf8");
 const create=fs.readFileSync(path.join(root,"web-spa/src/story/CreatePage.tsx"),"utf8");
 const reading=fs.readFileSync(path.join(root,"web-spa/src/fortune/ReadingPage.tsx"),"utf8");
 assert.ok(!story.includes("GeminiSetupNotice"));
 assert.ok(!fortune.includes("GeminiSetupNotice"));
 assert.ok(create.includes('t("create.keyError")'));
 assert.equal(readUiLocale("story").create.keyError,"需要先設定 Gemini Key 才能創作故事。");
 assert.ok(reading.includes('if(!geminiKey())'));assert.doesNotMatch(reading,/CrewAI\.call/);
 assert.ok(settings.includes('t("gemini.intro")'),"shared-key guidance must be available in advanced settings");
  assert.ok(readUiLocale("settings").gemini.intro.includes("Koolo Teacher、Story、Fortune、Play 等需要 AI 的功能共用一組 Key"));
 assert.ok(panel.includes("https://aistudio.google.com/apikey"));
 assert.ok(readUiLocale("settings").gemini.privacy.includes("Google 專案管理"));
 assert.ok(!story.includes("aistudio.google.com"),"Story should not have separate Key setup");
 assert.ok(!fortune.includes("aistudio.google.com"),"Fortune should not have separate Key setup");
});


test("Teacher Web uses one unified photographic portrait per tutor through a shared avatar component",()=>{
 const avatar=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherAvatar.tsx"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 const picker=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherProfilePicker.tsx"),"utf8");
 const liveHeader=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherCallHeaderButtons.tsx"),"utf8");
 for(const id of ["emma","alex","james","mia","sophie","lina","oliver","victor","aria","ruby","leo","nora","kai","olivia","ethan","chloe"]){
  assert.ok(fs.existsSync(path.join(root,"assets/teacher/teacher-"+id+".webp")),id+" unified portrait missing");
 }
 assert.ok(!fs.existsSync(path.join(root,"assets/teacher/teacher-portraits-hq.webp")),"legacy HQ sprite must be retired");
 assert.ok(!avatar.includes("portraitSprite")&&!avatar.includes("HQ_POSITION"),"avatar must not reference the retired sprite");
 assert.ok(avatar.includes('backgroundImage:"url("+profile.avatar+")"'));
 assert.ok(!avatar.includes('url("/assets/teacher/'),"portrait URL must be Vite-resolved on /crew-app/");
 for(const id of ["emma","alex","james","mia"])assert.ok(!avatar.includes(id+':"'));
 for(const source of [tutor,picker,liveHeader])assert.ok(source.includes("TeacherAvatar"));
 assert.ok(tutor.includes('t("tutor.listen")'));
 assert.equal(readUiLocale("teacher").tutor.listen,"試聽老師");
 assert.ok(tutor.includes("teacher-home-identity"));
 assert.ok(!tutor.includes("Callisto"));
 assert.ok(!tutor.includes("Europa"));
});


test("Crew home prioritizes chat and preserves free play with conditional Gemini onboarding",()=>{
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const css=fs.readFileSync(path.join(root,"web-spa/src/pages/home.css"),"utf8");
 assert.equal(readUiLocale("home").headline,"和 Koolo 朋友聊聊吧");
 const portal=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePortal.tsx"),"utf8");
 assert.match(home,/<HomePortal\b/);
 const modeRail=fs.readFileSync(path.join(root,"web-spa/src/pages/HomeModeRail.tsx"),"utf8");
 assert.ok(modeRail.includes('world.modes.'),"Secondary rail changes descriptions, not the Zoe headline");
  assert.match(portal,/t\("world\.chatStableWith",\{name:friendName\}\)/,"Main CTA keeps its quota-neutral label");
 assert.ok(portal.includes('className="crew-portal-cta"'),"World Portal must keep a real CTA");
 assert.ok(home.includes('t("continue")'));
 assert.equal(readUiLocale("home").continue,"繼續上次");
 assert.ok(home.includes('t("explore")'));
 assert.equal(readUiLocale("home").explore,"探索 Koolo");
 assert.ok(home.includes('t("setup.title")'));
 assert.ok(readUiLocale("home").setup.title.includes("免費"));
 assert.ok(home.includes('t("setup.shortDesc")'));
 assert.ok(home.includes('trial.resolved&&(!trial.enabled||trial.remaining===0)'));
 assert.ok(home.indexOf('className="crew-home-start"')<home.indexOf('className="crew-home-game-pick"'),"onboarding precedes content");
 assert.ok(home.includes('geminiKey()'));
 assert.ok(home.includes('geminiVerified()'));
 assert.doesNotMatch(home,/crew-home-product-grid|crew-home-products/);
 assert.ok(home.includes('to={"/games/"+featuredGame}'),"daily games are directly playable");
 assert.ok(home.includes('t("product.play")'),"SEO keeps the Play link");
 assert.equal(readUiLocale("home").product.play,"與 Koolo 朋友玩遊戲");
 assert.ok(css.includes("@media(max-width:620px)"));
});

test("mobile chrome keeps key actions reachable and Fortune header actions grouped",()=>{
 const chrome=fs.readFileSync(path.join(root,"web-spa/src/components/AppChrome.tsx"),"utf8");
 const styles=fs.readFileSync(path.join(root,"web-spa/src/styles.css"),"utf8");
 assert.ok(chrome.includes("app-header-actions"));
 assert.ok(styles.includes("padding-bottom:calc(var(--nav-h,68px) + 34px + env(safe-area-inset-bottom))"));
 assert.ok(styles.includes(".fortune-header-history"));
 assert.ok(styles.includes("min-height:44px"));
 assert.ok(styles.includes(".fortune-result-tabs button"));
 assert.ok(styles.includes(".btn.small"));
});

test("wide desktop layout uses a side rail instead of a stretched phone nav",()=>{
 const styles=fs.readFileSync(path.join(root,"web-spa/src/styles.css"),"utf8");
 assert.ok(styles.includes("@media(min-width:1100px)"));
 assert.ok(styles.includes("width:min(1040px,calc(100% - 200px))"));
 assert.ok(styles.includes(".global-nav{left:18px;right:auto;top:88px;bottom:auto"));
});

test("Crew source does not ship SOLVING debug markers",()=>{
 const sourceFiles=[
  ...files(path.join(root,"web-spa","src"),".ts"),
  ...files(path.join(root,"web-spa","src"),".tsx"),
  ...files(path.join(root,"features"),".js"),
  path.join(root,"crew-live.js")
 ];
 for(const file of sourceFiles){
  const source=fs.readFileSync(file,"utf8");
  assert.ok(!source.includes("SOLVING"),path.relative(root,file)+" should not contain SOLVING debug output");
 }
});


test("Crew Web hides implementation details from primary product UI",()=>{
 const settings=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 const live=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const textbook=fs.readFileSync(path.join(root,"web-spa/src/teacher/TextbookPage.tsx"),"utf8");
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 assert.ok(settings.includes('t("gemini.diagnostics")'));
 assert.ok(readUiLocale("settings").gemini.diagnostics==="連線診斷");
 assert.ok(readUiLocale("settings").gemini.diagnosticsDesc.includes("瀏覽器支援麥克風 API"));
 assert.ok(!tutor.includes("VOICES"));
 assert.ok(!live.includes("VOICES"));
 assert.ok(!tutor.includes("老師音色"));
 assert.ok(!live.includes("老師音色"));
 assert.ok(textbook.includes('t("textbook.ready")'));
 assert.equal(readUiLocale("lesson").textbook.ready,"教材已準備好");
 assert.ok(!player.includes("Live Story Player"));
 assert.ok(!player.includes("Gemini Live 阿奇負責"));
});

test("Crew home keeps primary routes while collapsing Android downloads",()=>{
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const play=fs.readFileSync(path.join(root,"web-spa/src/components/PlayStoreLink.tsx"),"utf8");
 assert.ok(home.includes('to="/teacher"')&&home.includes('to="/games"'),"SEO entry keeps core destinations");
 assert.ok(home.includes('to="/story"'));
 assert.ok(home.includes('to="/fortune"'));
 assert.ok(home.includes('<details className="crew-home-android">'));
 assert.ok(home.includes('<PlayStoreLink product="teacher"'),"collapsed Android download advertises the standalone teacher app; Fortune remains in the primary routes");
 assert.ok(!home.includes("一個 App 搞定"));
 assert.ok(play.includes("Google Play 準備中"));
 assert.ok(play.includes("url:null"));
 assert.ok(!play.includes("com.crewpocket.fortune"));
});


test("Story Web mirrors Android playback state UX",()=>{
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 const narrator=fs.readFileSync(path.join(root,"web-spa/src/story/player/useStoryNarrator.ts"),"utf8");
 assert.ok(player.includes('if(finished)return"再聽一次"'));
 assert.ok(player.includes('if(paused)return"繼續"'));
 assert.ok(player.includes('if(state==="speaking"||state==="listening")return"暫停"'));
 assert.ok(player.includes("想插話可按打斷")&&player.includes("onClick={live.interrupt}"),"live story narrator can still be interrupted");
 assert.ok(player.includes("story-player-more-controls"));
 assert.ok(!player.includes("▶ 繼續本頁"));
 assert.ok(narrator.includes('if(live.state!=="listening"||pausedRef.current)return'));
 assert.ok(narrator.includes("pendingFinishRef"));
 assert.ok(narrator.includes("window.setTimeout"));
});


test("Crew Web resumes Live and Story Shelf without restoring free Fortune history",()=>{
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const chrome=fs.readFileSync(path.join(root,"web-spa/src/components/AppChrome.tsx"),"utf8");
 const player=fs.readFileSync(path.join(root,"web-spa/src/story/player/StoryPlayerView.tsx"),"utf8");
 const settings=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 const fortune=fs.readFileSync(path.join(root,"web-spa/src/fortune/ReadingPage.tsx"),"utf8");
 assert.ok(home.includes("/teacher/live?history="));
 assert.ok(home.includes("?page="));
 assert.ok(home.includes("CrewStoryStore?.last()"));
 assert.doesNotMatch(home,/crew_fortune_readings_v2|\/fortune\/reading\?history=/,"Free readings must be recalculated instead of resumed from old records");
 assert.match(home,/for\(const kind of \["teacher","story"\] as const\)/);
 assert.ok(home.includes("return items.slice(0,1)"),"A single ordinary recent activity remains");
 assert.ok(home.includes("sort((a,b)=>b.timestamp-a.timestamp)"));
 assert.ok(home.indexOf('t("continue")')<home.indexOf('t("android")'));
 assert.ok(chrome.includes('id:"me",to:"/me",icon:"profile"'),"My Crew must be visible in primary navigation");
 assert.match(fs.readFileSync(path.join(root,"web-spa/src/pages/MeSectionPage.tsx"),"utf8"),/<MyAccountGroups\/>/);
 assert.match(fs.readFileSync(path.join(root,"web-spa/src/pages/MyAccountGroups.tsx"),"utf8"),/to="\/settings"/,"Settings must remain reachable via My Crew");
 assert.ok(player.includes("story-page-progress"));
 assert.ok(player.includes("<summary>更多</summary>"));
 assert.ok(!player.includes("story-page-slider"));
 assert.ok(settings.includes('t("gemini.save")'));
 assert.ok(readUiLocale("settings").gemini.save.includes("儲存 Key"));
 // Advanced model settings and destructive record management now have distinct owners.
 const preferences=fs.readFileSync(path.join(root,"web-spa/src/pages/SettingsPage.tsx"),"utf8");
 assert.ok(preferences.includes('t("gemini.advanced")'));
 const data=preferences.slice(preferences.indexOf('id="settings-data"'),preferences.indexOf('id="settings-device"'));
 assert.match(data,/window\.confirm\(t\("group\.clearLocalScope"\)\+"\\n\\n"\+t\("gemini\.clearRecord"\)\+"\?"\)/);
 for(const name of ["teacher","story","fortune","teacher_pronunciation","teacher_textbook"])assert.ok(data.includes('"'+name+'"'),name+" retains record cleanup");
 assert.ok(data.includes('localStorage.removeItem("crew_history_"+name)'));
 assert.ok(data.includes('localStorage.removeItem("crew_live_last_"+name)'));
 assert.ok(data.includes('t("gemini.clearedRecord")'));
 assert.doesNotMatch(settings,/localStorage\.removeItem\("crew_history_"/);
 assert.match(fortune,/setCurrentFortuneReading\(item\)/);
 assert.match(fortune,/CrewFortuneProfile\.save\(\{\.\.\.resolved,mode\}\)/);
 assert.doesNotMatch(fortune,/CrewFortuneProfile\.addHistory|addHistory\("fortune"|CrewFortuneProfile\.clearHistory|localStorage\.removeItem\("crew_fortune_readings_v2"/);
});

test("Crew home no longer embeds Briefing but keeps its route distinct",()=>{
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 const chrome=fs.readFileSync(path.join(root,"web-spa/src/components/AppChrome.tsx"),"utf8");
 assert.ok(!home.includes("BriefingPreview"));
 assert.ok(!home.includes("fetchIndex("));
 assert.ok(!home.includes("../briefing/data"));
 assert.ok(app.includes('<Route path="/research"'));
 assert.ok(app.includes('<Route path="/research/board"'));
 assert.ok(app.includes('<AppChrome product="briefing"><BriefingPage/>'));
 assert.ok(chrome.includes('briefing:"Briefing"'));
});

test("Live product polish keeps one focal character and secondary tools collapsed",()=>{
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/LivePage.tsx"),"utf8");
 const controls=fs.readFileSync(path.join(root,"web-spa/src/live/LiveControls.tsx"),"utf8");
 const settings=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 const shelf=fs.readFileSync(path.join(root,"web-spa/src/story/ShelfPage.tsx"),"utf8");
 const learn=fs.readFileSync(path.join(root,"web-spa/src/teacher/LearnPage.tsx"),"utf8");
 const vedic=fs.readFileSync(path.join(root,"web-spa/src/fortune/result/VedicTabs.tsx"),"utf8");
 const teacherHeader=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherCallHeaderButtons.tsx"),"utf8");
 assert.ok(teacherHeader.includes("teacher-live-avatar"));
 assert.ok(teacherHeader.includes("TeacherAvatar profile={profile}"));
 assert.ok(!teacher.includes('<section className="session-person">'));
 assert.ok(!teacher.includes('<div className="live-orb"><span>{profile.name.slice(0,1)}</span></div>'));
 assert.ok(story.includes("story-live-avatar"));
 assert.ok(!story.includes('<section className="session-person">'));
 assert.ok(teacher.includes("<TeacherLiveTools "),"Live must mount the extracted teacher tools");
 const teacherTools=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherLiveTools.tsx"),"utf8");
 assert.ok(teacherTools.includes('<summary>{t("live.tools.more")}</summary>'));
 assert.equal(readUiLocale("lesson").live.tools.more,"更多功能");
 assert.ok(story.includes('<summary>{t("storyLive.more")}</summary>'));
 assert.equal(readUiLocale("voice").storyLive.more,"更多功能");
 assert.ok(!controls.includes("live-audio-settings"));
 assert.ok(!controls.includes('type="range"'));
 assert.ok(settings.includes('t("gemini.configured")'));
 assert.ok(readUiLocale("settings").gemini.configured.includes("Gemini Key"));
 assert.ok(settings.includes('t("gemini.reconfigure")'));
 assert.ok(settings.includes("showSetup"));
 assert.ok(shelf.includes("story-book-open"));
 assert.ok(shelf.includes("story-book-menu"));
 assert.ok(!learn.includes("與 App 同步"));
 assert.ok(!learn.includes("3 個 Track"));
 assert.ok(vedic.includes("目前大章節"));
 assert.ok(vedic.includes("出生星宿、行星、宮位與完整週期都保留在"));
});


test("Teacher unified portraits scale by height in tall frames for all tutors",()=>{
 const avatar=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherAvatar.tsx"),"utf8");
 assert.ok(avatar.includes('backgroundSize:portrait?"auto 100%":"cover"'));
 assert.ok(!avatar.includes('hq===undefined')&&!avatar.includes('"600% 100%"'));
});


test("Live still photos keep the newest frame and prompt in one realtime input",()=>{
 const live=fs.readFileSync(path.join(root,"crew-live.js"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 const start=live.indexOf("LiveSession.prototype.sendImage");
 const end=live.indexOf("LiveSession.prototype._startCapture",start);
 const sendImage=live.slice(start,end);
 assert.ok(sendImage.includes("this.visionSeq+=1"));
 assert.ok(sendImage.includes("video:{"));
 assert.ok(sendImage.includes("realtimeInput.text="));
 assert.ok(sendImage.includes("Ignore all earlier photos"));
 assert.ok(sendImage.includes("this.options.manualSpeaking"),"manual speaking sends inlineData + text together");
 assert.ok(hook.includes("最新照片已送出"));
});


test("Live trust UX locks session config and confirms the actual latest photo",()=>{
 const teacher=fs.readFileSync(path.join(root,"web-spa/src/teacher/LivePage.tsx"),"utf8");
 const story=fs.readFileSync(path.join(root,"web-spa/src/story/LivePage.tsx"),"utf8");
 const teacherTools=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherLiveTools.tsx"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 assert.ok(teacher.includes("<TeacherLiveTools "),"Teacher Live must mount its extracted settings and camera panel");
 for(const source of [teacherTools,story]){
  assert.ok(source.includes("disabled={sessionActive}"),"active Live config should not pretend to apply immediately");
  assert.ok(source.includes("MaterialLiveCamera")||source.includes('capture="environment"'),"mobile Live should expose a camera capture path");
  assert.ok(source.includes("visionSending"));
  assert.ok(source.includes("lastImage"));
  assert.ok(source.includes("vision-latest"));
 }
 assert.ok(teacherTools.includes("live.tools.nextNote"));
 assert.ok(readUiLocale("lesson").live.tools.nextNote.includes("這些設定會套用到下一次對話"));
 assert.ok(story.includes('t("storyLive.configNote")'));
 assert.ok(readUiLocale("voice").storyLive.configNote.includes("故事設定會套用到下一次"));
 assert.ok(hook.includes("visionSendingRef"));
 assert.ok(hook.includes("sessionRef.current!==s"),"a photo prepared for an old session must never leak into a new session");
 assert.ok(hook.includes("照片處理失敗"));
});

test("Gemini saved and verified states stay separate with actionable Live recovery",()=>{
 const runtime=fs.readFileSync(path.join(root,"web-spa/src/lib/runtime.ts"),"utf8");
 const settings=fs.readFileSync(path.join(root,"web-spa/src/pages/GeminiConnectionPanel.tsx"),"utf8");
 const chrome=fs.readFileSync(path.join(root,"web-spa/src/components/AppChrome.tsx"),"utf8");
 const home=fs.readFileSync(path.join(root,"web-spa/src/pages/HomePage.tsx"),"utf8");
 const controls=fs.readFileSync(path.join(root,"web-spa/src/live/LiveControls.tsx"),"utf8");
 const hook=fs.readFileSync(path.join(root,"web-spa/src/live/useLiveSession.ts"),"utf8");
 assert.ok(runtime.includes("geminiVerified"));
 assert.ok(runtime.includes("setGeminiVerified(false)"));
 assert.ok(settings.includes('t("gemini.initialPending")'));
 assert.ok(readUiLocale("settings").gemini.initialPending.includes("尚未驗證"));
 assert.ok(settings.includes("setGeminiVerified(true)"));
 assert.ok(!chrome.includes('t("gemini.pending")'),"header no longer duplicates Gemini status");
 const me=fs.readFileSync(path.join(root,"web-spa/src/pages/MyAccountGroups.tsx"),"utf8");
 assert.ok(chrome.includes('to="/account"')||me.includes('to="/account"'),"account must remain reachable in the header or My menu");
 assert.equal(readUiLocale("common").gemini.pending,"Gemini 待驗證");
 assert.ok(home.includes('t("setup.verify")'));
 assert.equal(readUiLocale("home").setup.verify,"Gemini Key 尚未驗證");
 assert.ok(controls.includes("GeminiSetupNotice"),"key recovery should use shared onboarding");
 assert.ok(controls.includes('t("controls.retryMic")'));
 assert.ok(controls.includes('t("controls.reconnect")'));
 assert.equal(readUiLocale("voice").controls.retryMic,"重新允許麥克風");
 assert.equal(readUiLocale("voice").controls.reconnect,"重新連線");
 assert.ok(hook.includes('errorKind'));
 assert.match(hook,/if\(kind==="key"&&!grant\)setGeminiVerified\(false\)/);
});

test("Tutor picker keeps provider voice IDs internal",()=>{
 const profiles=fs.readFileSync(path.join(root,"web-spa/src/teacher/teacherProfiles.ts"),"utf8");
 const picker=fs.readFileSync(path.join(root,"web-spa/src/teacher/TeacherProfilePicker.tsx"),"utf8");
 const tutor=fs.readFileSync(path.join(root,"web-spa/src/teacher/TutorPage.tsx"),"utf8");
 assert.ok(profiles.includes("voiceLabel"));
 assert.ok(picker.includes("detail.voiceLabel"));
 assert.ok(!picker.includes("english?detail.recommendedVoice:detail.voiceLabel"));
 assert.ok(tutor.includes('t("tutor.listen")'));
 assert.equal(readUiLocale("teacher").tutor.listen,"試聽老師");
 assert.ok(tutor.includes("teacher-home-identity"));
 assert.ok(picker.includes("detail.id===active?activeVoice:detail.recommendedVoice"));
 for(const id of ["Kore","Hyperion","Prospero","Callisto","Europa"])assert.ok(!picker.includes(id));
});

test("React owns feature pages; retired DOM controllers and renderers cannot be deployed",()=>{
 const retired=["features/fortune/bazi/render.js","features/fortune/home/page.js","features/fortune/live/page.js","features/fortune/reading/page.js","features/fortune/tarot/render.js","features/fortune/vedic/render.js","features/shared/icons.js","features/story/create/page.js","features/story/home/page.js","features/story/live/page.js","features/story/reader/page.js","features/story/shelf/page.js","features/teacher/live/page.js","features/teacher/pronunciation/page.js","features/teacher/textbook/page.js","features/teacher/vocabulary/page.js"];
 for(const file of retired)assert.equal(fs.existsSync(path.join(root,file)),false,file);
 const runtime=fs.readFileSync(path.join(root,"web-spa/src/lib/runtime.ts"),"utf8");
 assert.doesNotMatch(runtime,/CrewFortune(?:BaZi|Tarot|Vedic)Render|\/features\/fortune\/(?:bazi|tarot|vedic)\/render\.js/);
 for(const mode of ["bazi","tarot","vedic"])assert.ok(runtime.includes("/features/fortune/"+mode+"/calculator.js"),mode+" calculator stays available");
 for(const file of ["crew.js","crew-live.js","crew-live-ui.js","crew-live-input-worklet.js","crew-live-output-worklet.js","features/shared/db.js","features/shared/gemini-vision.js","features/teacher/reports/session-report.js","features/story/shelf/store.js"])assert.ok(fs.existsSync(path.join(root,file)),file+" stays available");
});
