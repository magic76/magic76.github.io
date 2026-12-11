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

test("teacher speech mode defaults to manual and settings reuse the live switch when connected",()=>{
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const style=read("web-spa/src/teacher/teacherCall.css");
 const sharedStyle=read("web-spa/src/friends/friendCall.css");
 const menu=page.indexOf('<FriendCallMenu inCall');
 const picker=page.indexOf('sp.picker(sessionActive,live)');
 const end=page.indexOf('</FriendCallMenu>',menu);
 assert.ok(menu>=0&&menu<picker&&picker<end);
 assert.ok(picker<page.indexOf('<TeacherConversationSettings live='));
 assert.equal((page.match(/sp\.picker\(/g)||[]).length,1);
 assert.doesNotMatch(page,/!sessionActive[^}\n]*sp\.picker/);
 assert.match(settings,/useState\(true\),manual=available&&selected/);
 assert.match(page,/manualSpeaking=\{sp\.manual\}/);
 assert.match(settings,/available\?<div className="friend-language-switch teacher-speech-mode" role="group"/);
 assert.doesNotMatch(settings,/<select\b/);
 assert.match(settings,/aria-pressed=\{selected===value\} disabled=\{locked&&!switcher\(live\)\} onClick=\{\(\)=>\{if\(locked\)change\(live,value\);else setSelected\(value\)\}\}/);
 assert.match(settings,/locked&&!switcher\(live\)&&<small className="teacher-speech-mode-hint">\{t\("lesson:live.tools.switchLater"\)\}/);
 assert.match(style,/\.friend-call-menu-panel \.teacher-speech-mode-options\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(sharedStyle,/body \.friend-call-menu-panel \.friend-language-options button\{[^}]*min-height:44px/);
 assert.match(sharedStyle,/body \.friend-call-menu-panel \.friend-language-options button\.selected\{[^}]*color:#fff/);
 assert.match(sharedStyle,/\.friend-call-menu-panel button:focus-visible/);
});
test("teacher settings retain controls and expose only one pace picker per conversation kind",()=>{
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const tools=read("web-spa/src/teacher/TeacherLiveTools.tsx");
 for(const name of ["LanguageModePicker","LivePacePicker","FriendCallMenuPreferences"])assert.ok(settings.includes(name),name);
 for(const name of ["teacherOptions","quickActions","InlineTeacherBoardMenu","TeacherLiveTools","FriendChatHistory","GroundingSources"])assert.ok(page.includes(name),name);
 assert.match(page,/!fortuneKind&&<TeacherConversationSettings/);
 assert.match(page,/!guest&&<TeacherLiveTools includePace=\{!!fortuneKind\}/);
 assert.match(tools,/\{includePace&&<label><span className="label">\{t\("tutor.paceLabel"\)\}/);
 for(const name of ["setTargetLanguage","setConversationMode","setLearnerSpeakingLevel","setLanguageStyle","TeacherPinyinSetting","cameraFile","galleryFile"])assert.ok(tools.includes(name),name);
});

test("manual teacher call uses one speech button for start, finish and interrupt",()=>{
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 assert.match(dock,/const interruptible=!recording&&\(waiting\|\|live\.openingProtected\)/);
 assert.match(dock,/recording\?"controls\.manualFinish":interruptible\?"controls\.interruptTeacher":"controls\.manualStart"/);
 assert.match(dock,/if\(live\.muted\)live\.toggleMute\(\);else if\(recording\)live\.finishReading\(\);else if\(interruptible\)\{if\(live\.interrupt\(\)\)window\.dispatchEvent\(new Event\("crew-friend-call-interrupt"\)\)\}else live\.beginReading\(\)/);
 assert.match(dock,/disabled=\{!ready\|\|!live\.micEnabled\|\|\(!recording&&!live\.muted&&interruptible&&disableInterrupt\)\}/);
 assert.match(dock,/\{!manualSpeaking&&<button/);
 assert.equal(voiceZh.controls.interruptTeacher,"打斷老師");
});

test("ordinary teacher speech slider is wired to the live engine and does not replace tap actions",()=>{
 const slider=read("web-spa/src/friends/SpeechModeSlider.tsx");
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 const hook=read("web-spa/src/live/useLiveSession.ts");
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const style=read("web-spa/src/live/liveComposer.css");
 assert.match(page,/\.\.\.sp\.transport/);
 assert.match(settings,/manualSpeaking:available,automaticSpeaking:available\?!manual:undefined/);
 assert.match(page,/speechMode=\{sp.switcher\(live\)\}/);
 assert.match(settings,/\(next:boolean\)=>change\(live,next\)/);
 assert.match(settings,/!live.setAutomaticSpeaking\(!next\)\)return false;setSelected\(next\);return true/);
 assert.match(hook,/sessionRef.current\?\.setAutomaticSpeaking\?\.\(automatic\)/);
 assert.match(dock,/<SpeechModeSlider manual=\{manualSpeaking\} onChange=\{speechMode\} label=\{manualSpeaking\?speechLabel:autoLabel\}>\{primary\}/);
 assert.match(slider,/setPointerCapture\(event.pointerId\)/);
 assert.match(slider,/delta<=-threshold\)choose\(false\)/);
 assert.match(slider,/delta>=threshold\)choose\(true\)/);
 assert.match(slider,/event.preventDefault\(\);event.stopPropagation\(\)/);
 assert.match(slider,/onPointerCancel/);
 assert.match(style,/\.teacher-speech-other svg\{[^}]*transform:scale\(\.54\)/);
 assert.match(style,/\[data-dragging="true"\] \.teacher-speech-other svg\{transform:scale\(1\)/);
 assert.match(style,/\.teacher-speech-rail path\{[^}]*stroke:#454955;stroke-width:1;vector-effect:non-scaling-stroke/);
 assert.match(style,/\.teacher-speech-slider\[data-dragging="true"\] \.teacher-speech-main\{transition:none\}/);
 assert.match(style,/transition:left \.2s var\(--speech-motion\)/);
 assert.match(style,/\.teacher-speech-label\{[^}]*text-align:center/);
 assert.match(style,/\.friend-phone-buttons:has\(>\.teacher-speech-slider\)\{display:grid;grid-template-columns:minmax\(48px,1fr\) minmax\(112px,144px\) minmax\(48px,1fr\)/);
 assert.match(slider,/next!==manual&&onChange\(next\)/);
 assert.match(slider,/navigator\.vibrate\?\.\(12\)/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{[^}]*transition:none/);
});

test("speech drag switches only after a directional threshold, and cancellation does not change the mode",()=>{
 const slider=read("web-spa/src/friends/SpeechModeSlider.tsx");
 const finish=slider.slice(slider.indexOf(" const finish="),slider.indexOf(" return <div")).replace("event:PointerEvent<HTMLDivElement>","event");
 const run=Function("gesture","setOffset","manual","choose",finish+";return finish");
 for(const manual of [true,false]){
  const direction=manual?-1:1;
  for(const [distance,cancel,dragged,expected] of [[8,false,true,[]],[35,false,true,[!manual]],[35,true,true,[]],[-40,false,true,[]],[35,false,false,[]]]){
   const choices=[],offsets=[],gesture={current:{id:1,start:100,dragged}};
   run(gesture,x=>offsets.push(x),manual,x=>choices.push(x))({pointerId:1,clientX:100+direction*distance,currentTarget:{clientWidth:144}},cancel);
   assert.deepEqual(choices,expected);assert.equal(gesture.current,null);assert.deepEqual(offsets,[null]);
  }
 }
});

test("drag progress follows the pointer and only an accepted mode change vibrates",()=>{
 const slider=read("web-spa/src/friends/SpeechModeSlider.tsx");
 const move=slider.slice(slider.indexOf(" const move="),slider.indexOf(" const finish=")).replace("event:PointerEvent<HTMLDivElement>","event");
 const run=Function("gesture","suppressClick","setOffset","manual",move+";return move");
 for(const manual of [true,false]){
  const values=[],gesture={current:{id:1,start:100,dragged:false}},suppressClick={current:false};
  const drag=run(gesture,suppressClick,x=>values.push(x),manual);
  const direction=manual?-1:1;
  for(const d of [4,18,36,72,120,-40])drag({pointerId:1,clientX:100+direction*d,currentTarget:{clientWidth:144}});
  assert.deepEqual(values,[.25,.5,1,1,0]);
  assert.equal(suppressClick.current,true);
 }
 const choose=slider.slice(slider.indexOf(" const choose="),slider.indexOf(" const down=")).replace("next:boolean","next");
 const make=Function("manual","onChange","navigator",choose+";return choose");
 const feedback=[],attempts=[];
 make(true,value=>{attempts.push(value);return false},{vibrate:n=>feedback.push(n)})(false);
 make(true,value=>{attempts.push(value);return true},{vibrate:n=>feedback.push(n)})(true);
 make(true,value=>{attempts.push(value);return true},{vibrate:n=>feedback.push(n)})(false);
 make(true,()=>true,{})(false);
 assert.deepEqual(attempts,[false,false]);assert.deepEqual(feedback,[12]);
});

test("waterdrop rail mirrors the selected mode and expands to a capsule without moving controls",()=>{
 const slider=read("web-spa/src/friends/SpeechModeSlider.tsx");
 const style=read("web-spa/src/live/liveComposer.css");
 assert.match(slider,/<svg className="teacher-speech-rail" viewBox="0 0 144 66" preserveAspectRatio="none" aria-hidden="true" focusable="false">/);
 assert.match(style,/\.teacher-speech-rail\{[^}]*position:absolute[^}]*pointer-events:none/);
 const shapes=[...style.matchAll(/d:path\("([^"]+)"\)/g)].map(match=>match[1]);
 assert.equal(shapes.length,3);
 const [manual,auto,open]=shapes;
 const coords=value=>value.match(/-?\d+(?:\.\d+)?/g).map(Number);
 const structure=value=>value.replace(/-?\d+(?:\.\d+)?/g,"#");
 assert.equal(structure(manual),structure(auto));
 assert.equal(structure(manual),structure(open));
 assert.match(manual,/^M36 11 C62 11 82 1 108 1/);
 assert.match(auto,/^M36 1 C62 1 82 11 108 11/);
 assert.match(open,/^M36 1 C62 1 82 1 108 1/);
 for(const shape of shapes){
  const points=coords(shape);
  assert.equal(points.length,38);
  for(let i=0;i<points.length;i+=2){assert.ok(points[i]>=1&&points[i]<=143);assert.ok(points[i+1]>=1&&points[i+1]<=65)}
 }
 assert.ok(slider.includes('d={manual?"'+manual+'":"'+auto+'"}'),"SVG attributes retain the idle shape without CSS path support");
 assert.match(style,/\.teacher-speech-slider\[data-manual="false"\] \.teacher-speech-rail path\{d:path/);
 assert.match(style,/\.teacher-speech-slider:is\(:active,:has\(button:focus-visible\),\[data-dragging="true"\]\) \.teacher-speech-rail path\{d:path[^}]*transition-delay:0s/);
 assert.match(style,/transition:d \.2s var\(--speech-motion\) \.18s/);
 // Each end is made from two quarter-circle cubics, with mirrored radii
 // and vertical tangents at the outermost points. Keep the larger knob
 // centered at x108 or x36; do not alter the drag or label coordinates.
 for(const shape of [manual,open])assert.match(shape,/C126 1 140 15 140 33 C140 51 126 65 108 65/);
 for(const shape of [auto,open])assert.match(shape,/C18 65 4 51 4 33 C4 15 18 1 36 1/);
 assert.match(manual,/C24 55 14 45 14 33 C14 21 24 11 36 11/);
 assert.match(auto,/C120 11 130 21 130 33 C130 45 120 55 108 55/);
 assert.match(style,/\.friend-phone-buttons:has\(>\.teacher-speech-slider\)\{[^}]*border-radius:999px/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-speech-rail path,[^}]*transition:none/);
});
