import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const options=read("web-spa/src/teacher/useTeacherLiveEntryOptions.tsx");
const tutor=read("web-spa/src/teacher/CurrentTeacherCard.tsx");
const controls=read("web-spa/src/live/LiveControls.tsx");
const css=read("web-spa/src/teacher/parity.css");
const voiceZh=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/voice.json"));

test("Live session offers a direct teacher-change entry with an explicit session-end confirmation",()=>{
 assert.match(page,/const teacherOptions=useTeacherLiveEntryOptions\(/);
 assert.match(page,/\{teacherOptions\}/);
 assert.match(options,/className="teacher-live-change-action"/);
 assert.match(options,/window\.confirm\(confirmation\)/);
 assert.match(options,/await live\.stop\(true\)/);
 assert.match(options,/navigate\("\/learn",\{state:\{openTeacherPicker:true\}\}\)/);
 assert.match(tutor,/useLocation\(\)/);
 assert.match(tutor,/openTeacherPicker\?:boolean/);
 assert.match(tutor,/useEffect\(\(\)=>\{if\(openTeacherPicker\)setPicker\(true\)\}/);
});

test("Mobile live controls keep only conversation actions visible until options are expanded",()=>{
 assert.match(read("web-spa/src/teacher/TeacherLiveQuickActions.tsx"),/<details className="teacher-live-quick-actions">/);
 assert.doesNotMatch(controls,/live-audio-settings|volumeSummary|type="range"|live\.setVolume/);
 assert.equal(voiceZh.controls.volumeSummary,"AI 音量 · {{v}}%");
 assert.match(controls,/<button type="button" className="live-btn end crew-voice-end"/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\) minmax\(70px,\.72fr\)/);
 assert.match(css,/\.crew-voice-dock \.crew-voice-end\{grid-column:auto/);
 assert.match(css,/\.teacher-live-avatar\{width:92px;height:92px\}/);
});

test("teacher speech mode stays visible in the identity area throughout the call without pretending to switch VAD",()=>{
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const style=read("web-spa/src/teacher/teacherCall.css");
 const identity=page.indexOf('className="live-identity"');
 const picker=page.indexOf('sp.picker(sessionActive)');
 const dock=page.indexOf('className="teacher-call-voice-dock"');
 assert.ok(identity>=0&&identity<picker&&picker<dock);
 assert.equal((page.match(/sp\.picker\(/g)||[]).length,1);
 assert.doesNotMatch(page,/!sessionActive[^}\n]*sp\.picker/);
 assert.match(settings,/available\?<div className="teacher-speech-mode" role="group"/);
 assert.doesNotMatch(settings,/<select\b/);
 assert.match(settings,/aria-pressed=\{selected===value\} disabled=\{locked\} onClick=\{\(\)=>\{if\(!locked\)setSelected\(value\)\}\}/);
 assert.match(settings,/locked&&<small className="teacher-speech-mode-hint">\{t\("lesson:live.tools.switchLater"\)\}/);
 assert.match(style,/\.teacher-speech-mode-options\{[^}]*background:#18191d/);
 assert.match(style,/\.teacher-speech-mode-options button\{[^}]*min-height:44px/);
 assert.match(style,/\.teacher-speech-mode-options button\[aria-pressed="true"\]\{[^}]*color:#fff/);
 assert.match(style,/\.teacher-speech-mode-options button:focus-visible\{/);
});
