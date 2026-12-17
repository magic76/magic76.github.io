const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");

test("desktop workspace reuses one Live session on both products",()=>{
 const teacher=read("web-spa/src/teacher/LivePage.tsx");
 const story=read("web-spa/src/story/LivePage.tsx");
 for(const file of [teacher,story]){
  assert.match(file,/className="desktop-live-workspace /);
  assert.match(file,/<DesktopLivePanel/);
  assert.equal((file.match(/useLiveSession\(/g)||[]).length,1);
  assert.match(file,/live\.turns/);
  assert.match(file,/live\.input/);
  assert.match(file,/live\.output/);
 }
 assert.match(teacher,/prominentInterrupt interruptLabel=\{t\("live\.myTurn"\)\}/);
 assert.match(story,/interruptLabel=\{t\("storyLive\.interrupt"\)\}/);
 assert.equal(JSON.parse(read("web-spa/src/i18n/locales/zh-TW/voice.json")).storyLive.interrupt,"打斷阿奇");
});
test("desktop panel exposes transcript, explicit translation and local notes",()=>{
 const panel=read("web-spa/src/components/DesktopLivePanel.tsx");
 const backup=read("web-spa/src/lib/backup.ts");
 assert.match(panel,/setTab\("notes"\)/);
 assert.match(panel,/navigator\.clipboard\.writeText/);
 assert.match(panel,/onClick=\{\(\)=>void translate\(\)\}/);
 assert.match(panel,/localStorage\.setItem\(noteKey,notes\)/);
 assert.match(backup,/crew_teacher_/);
 assert.match(backup,/crew_story_/);
});
test("layout only expands desktop and leaves small screens in native flow",()=>{
 const style=read("web-spa/src/desktop-workspace.css");
 const entry=read("web-spa/src/main.tsx");
 const reader=read("web-spa/src/story/player/StoryPlayerView.tsx");
 assert.match(entry,/import "\.\/desktop-workspace\.css"/);
 assert.match(style,/@media\(min-width:1050px\)/);
 assert.match(style,/@media\(max-width:1049px\)/);
 assert.match(style,/\.desktop-live-workspace \.live-transcript\{display:none\}/);
 assert.match(reader,/story-player desktop-story-workspace/);
});

test("story live translates option labels but keeps the prompt values unchanged",()=>{
 const story=read("web-spa/src/story/LivePage.tsx");
 for(const value of ["溫暖冒險","搞笑","睡前故事","神秘","奇幻"])assert.ok(story.includes('<option value="'+value+'">'),value);
 for(const value of ["short","normal","long","high","medium","low"])assert.ok(story.includes('<option value="'+value+'">{t('),value);
 assert.match(story,/"你是 Crew Story 的互動說故事角色阿奇。故事風格："\+style/);
 assert.match(story,/pace==="short"\?"每次只講 1-2 句。"/);
});

test("compact game voice dock follows the UI locale instead of a zh/en switch",()=>{
 const controls=read("web-spa/src/live/LiveControls.tsx");
 assert.doesNotMatch(controls,/english\?\s*["'`]/);
 assert.match(controls,/t\("compact\.aria"\)/);
});

test("desktop and call headers use Koolo branding",()=>{
 const panel=read("web-spa/src/components/DesktopLivePanel.tsx");
 for(const name of ["Koolo Teacher","Koolo Friends","Koolo Story"])assert.ok(panel.includes(name),name);
 assert.doesNotMatch(panel,/\bCrew (?:Teacher|Friends|Story)\b/);
 const teacher=read("web-spa/src/teacher/LivePage.tsx"),header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 assert.match(teacher,/<TeacherHeaderIdentity live=\{live\} profile=\{profile\} language=\{s.targetLanguage\}/);
 assert.match(header,/<small>\{connected\?language\+" · "\+formatCallClock\(Math.floor\(live.durationMs\/1000\)\):"Koolo Teacher · "\+language\}<\/small>/);
 assert.match(read("web-spa/src/story/LivePage.tsx"),/<small>Koolo Story<\/small>/);
});

test("teacher desktop uses independent bounded scroll areas and readable dark call surfaces",()=>{
 const css=read("web-spa/src/teacher/teacherCall.css");
 assert.match(css,/\.friend-bubble-ai\{background:#303967;color:#f5f5f5/);
 assert.match(css,/\.friend-bubble-translation\{color:#cbd5e1;border-color:#50535d/);
 assert.match(css,/\.guest-trial-finish h2\{color:#f5f5f5/);
 assert.match(css,/\.live-recovery \.live-btn\{background:#5045bd;color:#fff/);
 assert.match(css,/@media\(min-width:1050px\)\{[\s\S]*grid-template-rows:minmax\(0,1fr\)/);
 assert.match(css,/\.friend-chat-bubbles\{flex:1 1 0;min-height:0;overflow-y:auto/);
 assert.match(css,/\.workspace-dialogue\{min-height:0;overflow-y:auto/);
 assert.match(css,/\.teacher-call-voice-dock\{flex:0 0 auto;margin-top:0\}/);
});

test("teacher desktop history is opt-in and shares the existing call without a blank column",()=>{
 const page=read("web-spa/src/teacher/LivePage.tsx");
 const css=read("web-spa/src/teacher/teacherCall.css");
 const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 assert.match(page,/\[historyOpen,setHistoryOpen\]=useDesktopHistory\(\)/);
 assert.match(header,/export function useDesktopHistory\(\)\{\s*const \[historyOpen,setHistoryOpen\]=useState\(false\)/);
 assert.match(page,/<TeacherCallHeaderButtons live=\{live\} endingCourse=\{endingCourse\} historyOpen=\{historyOpen\} onHistoryToggle=\{\(\)=>setHistoryOpen\(v=>!v\)\}/);
 assert.match(header,/className="teacher-history-toggle" aria-expanded=\{historyOpen\}/);
 assert.match(header,/onClick=\{onHistoryToggle\}/);
 assert.match(page,/canRefresh&&<TeacherCallReconnect live=\{live\} onClose=\{\(\)=>setCallOptions\(false\)\}/);
 assert.match(header,/export function TeacherCallReconnect[\s\S]*?className="teacher-call-refresh"/);
 assert.match(header,/disabled=\{live.state!=="listening"&&live.state!=="speaking"\} onClick=\{\(\)=>\{live.refreshConnection\(\);onClose\(\)\}\}/);
 assert.match(header,/onClick=\{onHistoryToggle\}/);
 assert.match(page,/\{historyOpen&&!endingCourse&&<DesktopLivePanel kind="teacher"/);
 assert.equal((page.match(/<DesktopLivePanel\b/g)||[]).length,1);
 assert.match(header,/if\(!desktop.matches\)setHistoryOpen\(false\)/);
 assert.match(header,/desktop\.addEventListener\("change",closeOnMobile\)/);
 assert.match(header,/desktop\.removeEventListener\("change",closeOnMobile\)/);
 assert.match(page,/<FriendChatHistory turns=\{live\.captionTurns\}/);
 assert.match(page,/<FriendCallCaptions[\s\S]*?turns=\{live\.captionTurns\}/);
 assert.match(css,/\.teacher-history-toggle\{display:none\}/);
 assert.match(css,/@media\(min-width:1050px\)\{\s*\.teacher-history-toggle\{display:grid/);
 assert.match(css,/\.teacher-desktop-workspace\{flex:1 1 0;grid-template-columns:minmax\(0,1fr\);/);
 assert.match(css,/\.teacher-desktop-workspace:has\(>\.desktop-live-panel\)\{grid-template-columns:minmax\(0,1fr\) minmax\(320px,38%\)/);
 assert.match(css,/\.teacher-desktop-workspace:not\(:has\(>\.desktop-live-panel\)\)>\.teacher-live-stage\.friend-phone-stage\{width:100%;max-width:840px;justify-self:center/);
 assert.ok(Buffer.byteLength(page)<=26000);
});

test("optional teacher history and profile selection have local suspense boundaries and load only when opened",()=>{
 const page=read("web-spa/src/teacher/LivePage.tsx"),panels=read("web-spa/src/teacher/LazyLivePanels.tsx");
 assert.match(page,/import\{DesktopLivePanel,TeacherProfilePicker\}from"\.\/LazyLivePanels"/);
 assert.doesNotMatch(page,/from"\.\.\/components\/DesktopLivePanel"|from"\.\/TeacherProfilePicker"/);
 assert.match(page,/\{historyOpen&&!endingCourse&&<DesktopLivePanel/);
 assert.match(page,/\{picker&&<TeacherProfilePicker onClose=\{\(\)=>setPicker\(false\)\}/);
 assert.match(panels,/const History=lazy\(\(\)=>import\("\.\.\/components\/DesktopLivePanel"\)/);
 assert.match(panels,/const Picker=lazy\(\(\)=>import\("\.\/TeacherProfilePicker"\)/);
 assert.match(panels,/<Suspense fallback=\{<aside className="desktop-live-panel" role="status" aria-busy="true"/);
 assert.match(panels,/<History \{\.\.\.props\}\/>/);
 assert.match(panels,/<Picker \{\.\.\.props\}\/>/);
 assert.match(panels,/onClick=\{props.onClose\}/);
 assert.match(read("web-spa/src/teacher/TeacherProfilePicker.tsx"),/from"\.\/teacherVoicePreview"/);
});
