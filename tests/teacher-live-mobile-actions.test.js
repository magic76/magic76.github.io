import {runInNewContext as evaluateMode} from "node:vm";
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

test("ordinary teacher speech defaults to manual and uses only the dock switch",()=>{
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const speech=read("web-spa/src/live/useCallSpeechMode.ts");
 const menu=page.slice(page.indexOf("<FriendCallMenu inCall"),page.indexOf("</FriendCallMenu>"));
 assert.doesNotMatch(menu,/sp\.picker|teacher-speech-mode/);
 assert.doesNotMatch(settings,/const picker=/);
 assert.match(speech,/useState\(available\),manual=switchable&&selected/);
 assert.match(speech,/live\.setAutomaticSpeaking\(!next\)/);
 assert.match(page,/manualSpeaking=\{sp\.manual\}/);
 assert.match(page,/speechMode=\{sp\.switcher\(live\)\}/);
 assert.match(menu,/\{!sp\.available&&quickActions\}/);
 assert.match(page,/compact:sp\.available/);
 assert.match(options,/!compact&&<p>\{teacherProfileDisplay\(profile,locale\.resolvedLanguage\|\|"en"\)\.description\}/);
 assert.doesNotMatch(options,/teacherLanguageLiveHint|teacher-live-language-hint/);
 assert.match(menu,/qa=\{p\.get\("qa"\)==="1"\} showLessons=\{!sp\.available\}/);
 const board=read("web-spa/src/teacher/InlineTeacherBoard.tsx");
 assert.match(board,/if\(!qa\)\{setAdmin\(false\);return;\}/);
 assert.match(board,/qa&&admin&&<><button/);
 assert.match(board,/showLessons&&board\.enabled&&/);
});
test("teacher settings retain controls and expose only one pace picker per conversation kind",()=>{
 const settings=read("web-spa/src/teacher/TeacherConversationSettings.tsx");
 const tools=read("web-spa/src/teacher/TeacherLiveTools.tsx");
 for(const name of ["LanguageModePicker","LivePacePicker","FriendCallMenuPreferences"])assert.ok(settings.includes(name),name);
 for(const name of ["teacherOptions","quickActions","InlineTeacherBoardMenu","TeacherLiveTools","FriendChatHistory","GroundingSources"])assert.ok(page.includes(name),name);
 assert.match(page,/!fortuneKind&&<TeacherConversationSettings/);
 assert.match(page,/!guest&&<TeacherLiveTools includePace=\{!!fortuneKind\}/);
 assert.match(tools,/\{includePace&&<div className=\{"live-config /);
 assert.match(tools,/<label><span className="label">\{t\("tutor.paceLabel"\)\}/);
 for(const name of ["TeacherPinyinSetting","TeacherStillCamera","galleryFile","onPickTeacher","sendImageFile","visionSending"])assert.ok(tools.includes(name),name);
 const tutor=read("web-spa/src/teacher/TutorPage.tsx"),preferences=read("web-spa/src/components/RolePreferencesDialog.tsx"),regional=read("web-spa/src/components/RegionalStyleSettings.tsx");
 for(const name of ["setTargetLanguage","setConversationMode","setLearnerSpeakingLevel"]){assert.ok(!tools.includes(name),name);assert.ok(tutor.includes(name),name);assert.ok(preferences.includes(name),name)}
 assert.doesNotMatch(tools,/setLanguageStyle|live\.tools\.(chatMode|levelAuto|levelNote)|TARGET_LANGUAGES/);
 assert.match(preferences,/<RegionalStyleSettings role=\{role\}/);
 assert.match(regional,/setLanguageStyle/);
 assert.match(tools,/disabled=\{sessionActive\} onClick=\{onPickTeacher\}/);
 assert.equal((tools.match(/live\.sendImageFile\(/g)||[]).length,3);
});

test("manual teacher call uses one speech button for start, finish and interrupt",()=>{
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 assert.match(dock,/const interruptible=!recording&&\(waiting\|\|live\.openingProtected\)/);
 assert.match(dock,/recording\?"controls\.manualFinish":interruptible\?"controls\.interruptTeacher":"controls\.manualStart"/);
 assert.match(dock,/if\(live\.muted\)live\.toggleMute\(\);else if\(recording\)live\.finishReading\(\);else if\(interruptible\)\{if\(live\.interrupt\(\)\)window\.dispatchEvent\(new Event\("crew-friend-call-interrupt"\)\)\}else live\.beginReading\(\)/);
 assert.match(dock,/disabled=\{!ready\|\|!live\.micEnabled\|\|\(!recording&&!live\.muted&&interruptible&&disableInterrupt\)\}/);
 assert.match(dock,/\{!manualSpeaking&&interrupt\}/);
 assert.equal(voiceZh.controls.interruptTeacher,"打斷老師");
});

test("ordinary call dock keeps the main action stationary and mode switching independent",()=>{
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 const hook=read("web-spa/src/live/useLiveSession.ts");
 const speech=read("web-spa/src/live/useCallSpeechMode.ts");
 const style=read("web-spa/src/live/callDock.css");
 assert.match(page,/\.\.\.sp\.transport/);
 assert.match(speech,/manualSpeaking:switchable,automaticSpeaking:switchable\?!manual:undefined/);
 assert.match(page,/speechMode=\{sp.switcher\(live\)\}/);
 assert.match(speech,/\(next:boolean\)=>live.micEnabled&&\(live.state==="listening"\|\|live.state==="speaking"\)&&change\(live,next\)/);
 assert.match(speech,/!live.setAutomaticSpeaking\(!next\)\)return false;setSelected\(next\);return true/);
 assert.match(hook,/sessionRef.current\?\.setAutomaticSpeaking\?\.\(automatic\)/);
 assert.doesNotMatch(dock,/const modern=Boolean\(speechMode\)/);
 assert.match(dock,/<div className="friend-phone-buttons is-modern" data-call-phase=\{phase\}>/);
 assert.match(dock,/\{speechMode\?<div className="friend-call-mode"/);
 assert.match(dock,/<div className="friend-call-primary">\{primary\}<\/div>/);
 assert.match(dock,/className="friend-call-mode"/);
 assert.match(dock,/className="friend-call-mode" role="group" aria-label=\{t\("controls.speechMode"\)\}/);
 assert.match(dock,/aria-pressed=\{!manualSpeaking\} aria-label=\{t\("controls.speechAutomatic"\)\}[^>]*onClick=\{\(\)=>choose\(false\)\}><InputModeIcon manual=\{false\}\/>/);
 assert.match(dock,/aria-pressed=\{manualSpeaking\} aria-label=\{t\("controls.speechManual"\)\}[^>]*onClick=\{\(\)=>choose\(true\)\}><InputModeIcon manual\/>/);
 assert.match(dock,/function InputModeIcon\(\{manual\}/);
 assert.match(dock,/live.muted\?<MicIcon muted\/>:recording\?<svg[^>]*>[\s\S]*?:interruptible\?<TurnIcon\/>:<MicIcon\/>/);
 assert.match(dock,/<MicIcon muted=\{live.muted\}\/>/);
 assert.match(dock,/aria-label=\{t\("controls.myTurn"\)\} title=\{t\("controls.myTurn"\)\}>\s*<TurnIcon\/>/);
 assert.doesNotMatch(dock,/<small>/);
 assert.doesNotMatch(dock,/SpeechModeSlider|onPointerDown|onPointerMove/);
 assert.doesNotMatch(style,/teacher-speech-rail|teacher-speech-slider/);
 assert.match(dock,/aria-label=\{speechLabel\}/);
 assert.match(dock,/aria-label=\{t\("callCaptions.hangUp"\)\}/);
 assert.match(read("web-spa/src/live/LiveComposer.tsx"),/aria-label=\{t\("textChat.ui.message"\)\} aria-expanded/);
 assert.match(style,/\.friend-phone-buttons\.is-modern\{[^}]*grid-template-columns:minmax\(0,1fr\) 84px minmax\(0,1fr\)/);
 assert.match(style,/\.friend-call-primary\{[^}]*margin-top:-34px/);
 assert.doesNotMatch(style,/\.friend-call-primary>\.friend-phone-button:enabled\{background:var\(--call-button\)/);
 assert.match(dock,/phase==="waiting"\?<svg[^>]*><circle[^>]+\/><circle[^>]+\/><circle[^>]+\/><\/svg>:interruptible\?<TurnIcon/);
 assert.match(style,/\.friend-call-primary>\.friend-phone-button\{[^}]*background:transparent;color:#fff;box-shadow:none/);
 assert.match(style,/\.friend-phone-buttons\.is-modern \.friend-phone-button small\{display:none/);
 assert.match(style,/\.friend-call-mode button\{[^}]*min-width:44px;min-height:44px/);
 assert.match(style,/\.friend-call-mode button\[aria-pressed="true"\]\{background:[^}]+color:#fff/);
 assert.match(style,/\.friend-phone-buttons\.is-modern::before\{[^}]*pointer-events:none[^}]*radial-gradient\(circle at 50% 8px,transparent 40px/);
});

test("mode selection vibrates only after the same session accepts a different mode",()=>{
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 const choose=dock.slice(dock.indexOf(" const choose="),dock.indexOf(" return <div className=\"friend-phone-controls\"")).replace("next:boolean","next");
 const make=Function("manualSpeaking","speechMode","navigator",choose+";return choose");
 const feedback=[],attempts=[];
 make(true,value=>{attempts.push(value);return false},{vibrate:n=>feedback.push(n)})(false);
 make(true,value=>{attempts.push(value);return true},{vibrate:n=>feedback.push(n)})(true);
 make(true,value=>{attempts.push(value);return true},{vibrate:n=>feedback.push(n)})(false);
 make(false,value=>{attempts.push(value);return true},{vibrate:n=>feedback.push(n)})(true);
 make(true,()=>true,{})(false);
 assert.deepEqual(attempts,[false,false,true]);assert.deepEqual(feedback,[12,12]);
});

test("raised call button reflects real state and respects reduced motion; hangup stays in header throughout active calls and elsewhere in the dock",()=>{
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const style=read("web-spa/src/live/callDock.css");
 assert.match(friend,/\{active&&<FriendCallEnd live=\{live\} onEnd=\{endAndReturn\}\/>\}/);
 assert.match(page,/\{sessionActive&&!endingCourse&&<FriendCallEnd live=\{live\} onEnd=\{endAndReturn\}\/>\}/);
 assert.match(friend,/\{!active&&<CallStatus/);
 assert.match(page,/\{\(!sessionActive\|\|endingCourse\)&&<CallStatus/);
 for(const route of [friend,page])assert.match(route,/<FriendCallControls [^>]* header /);
 assert.match(dock,/<span className="status connected" data-setup=\{setup\|\|undefined\} data-state=\{state\} role="status" aria-live="polite"><i className="status-dot"\/><span>\{label\}<\/span><\/span>/);
 assert.match(dock,/const setup=live.state==="error"&&live.errorKind==="key"/);
 assert.match(page,/<CallStatus live=\{live\} state=\{presenceState\} label=\{voiceStatus\}\/>/);
 assert.match(friend,/<CallStatus live=\{live\} state=\{friendVisualState\} label=\{friendVoiceStatus\}\/>/);
 assert.match(dock,/const phase=!ready\?"inactive":live.muted\?"muted":recording\?"recording":live.state==="speaking"\?"replying":interruptible\?"waiting":!manualSpeaking\?"listening":"ready"/);
 assert.match(dock,/role="status" aria-live="polite">\{statusLabel\|\|t\(!ready/);
 assert.match(dock,/<div className="friend-phone-buttons is-modern"/);
 assert.doesNotMatch(dock,/<div className="friend-phone-buttons">/);
 assert.match(dock,/\{!header&&<FriendCallEnd live=\{live\} onEnd=\{onEnd\}\/>\}/);
 assert.match(dock,/disabled=\{!ready\|\|!live.micEnabled\} aria-pressed=\{!manualSpeaking\}/);
 assert.match(dock,/disabled=\{!ready\|\|!live.micEnabled\} aria-pressed=\{manualSpeaking\}/);
 assert.match(dock,/keyboard\|\|\(header&&<button[^>]*disabled/);
 assert.match(dock,/className="friend-call-menu-trigger friend-call-end"[^>]*onClick=\{\(\)=>void onEnd\(\)\}/);
 assert.match(style,/\[data-call-phase="recording"\][^{]*\{--call-orbit:[^}]*--call-button:/);
 assert.match(style,/\[data-call-phase="replying"\][^{]*\{--call-orbit:[^}]*--call-button:/);
 assert.match(style,/\[data-call-phase="waiting"\][^{]*\{animation-duration:2\.6s\}/);
 assert.match(style,/\[data-call-phase="replying"\][^{]*\{animation-duration:1\.2s\}/);
 assert.match(style,/@keyframes koolo-call-breathe/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
});

test("teacher lessons share explicitly negotiated speech modes while specialized friend calls stay excluded",()=>{
 const friend=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const speech=read("web-spa/src/live/useCallSpeechMode.ts");
 const controls=read("web-spa/src/friends/FriendCallControls.tsx");
 assert.match(friend,/useCallSpeechMode\(!shortsPost&&!canvasEnabled&&!dailyHandoff\)/);
 assert.match(page,/useCallSpeechMode\(!course&&!mission&&!isRoleplay&&!isReview&&!fortuneKind,true\)/);
 assert.match(friend,/useLiveSession\(\{\s*\.\.\.sp.transport/);
 assert.match(friend,/manualSpeaking=\{sp.manual\} speechMode=\{sp.switcher\(live\)\}/);
 assert.match(friend,/blocked=\{dailyLookupPending\|\|sp.blocked\(live\)\}/);
 assert.match(friend,/sp.status\(live,t\("liveStatus.processing"\)\)/);
 assert.match(controls,/interruptible&&!live.muted&&interruptLabel\?interruptLabel/);
 assert.match(speech,/!live.muted&&!\["recovering","no-transcript","no-reply"\].includes\(live.voicePhase\)/);
 assert.match(speech,/switchable\?\(next:boolean\)=>live.micEnabled&&\(live.state==="listening"\|\|live.state==="speaking"\)&&change\(live,next\):undefined/);
});

test("course defaults to automatic, ordinary conversation to manual, and unsupported calls cannot switch",()=>{
 const speech=read("web-spa/src/live/useCallSpeechMode.ts");
 const body=speech.slice(speech.indexOf("export function useCallSpeechMode")).replace("export function","function").replaceAll(":ReturnTypeOfLive","").replaceAll(":boolean","").replace("waitingLabel?:string","waitingLabel");
 const mount=(ordinary,switchable,accept=true)=>{
  let selected,initialized=false;const requests=[];
  const hook=Function("useState","useTranslation",body+";return useCallSpeechMode")(
   initial=>{if(!initialized){selected=initial;initialized=true}return [selected,next=>{selected=next}]},
   ()=>({t:key=>key})
  );
  const live={micEnabled:true,state:"listening",readingPhase:"ready",voicePhase:"idle",openingProtected:false,muted:false,setAutomaticSpeaking:next=>{requests.push(next);return accept}};
  return {render:()=>hook(ordinary,switchable),live,requests};
 };
 for(const [ordinary,allowed,manual] of [[true,true,true],[false,true,false],[false,false,false]]){
  const x=mount(ordinary,allowed),initial=x.render();
  assert.equal(initial.available,ordinary);
  assert.equal(initial.manual,manual);
  assert.equal(initial.transport.manualSpeaking,allowed);
  assert.equal(initial.transport.automaticSpeaking,allowed?!manual:undefined);
  if(!allowed){assert.equal(initial.switcher(x.live),undefined);assert.deepEqual(x.requests,[]);continue}
  x.live.state="connecting";assert.equal(initial.switcher(x.live)(!manual),false);assert.deepEqual(x.requests,[]);
  x.live.state="listening";assert.equal(initial.switcher(x.live)(!manual),true);
  assert.deepEqual(x.requests,[manual]);assert.equal(x.render().manual,!manual);
  assert.equal(x.render().available,ordinary,"course policy must not become compact ordinary UI");
  x.live.readingPhase="reading";assert.equal(x.render().blocked(x.live),true);
 }
 const rejected=mount(false,true,false);assert.equal(rejected.render().switcher(rejected.live)(true),false);assert.equal(rejected.render().manual,false);
});


test("teacher image dock reuses authorized image input without a second connection or duplicate active settings controls",()=>{
 const tools=read("web-spa/src/teacher/TeacherLiveTools.tsx");
 const dockStyle=read("web-spa/src/live/callDock.css");
 assert.match(page,/keyboard=\{homePhoto\.file\?composerDock\.button:inputDock\(live,profile,composerDock,sp\.available,p\)\}/);
 assert.doesNotMatch(page,/accessory=\{[^}]*TeacherImageDock/);
 assert.match(tools,/if\(!composer\.button\|\|!live\.micEnabled\|\|!\(live\.state==="listening"\|\|live\.state==="speaking"\)\)return undefined/);
 assert.match(tools,/return live\.guestMode\?composer\.button:<TeacherImageDock/);
 assert.match(tools,/const \[camera,setCamera\]=useState\(compact\)/);
 assert.doesNotMatch(tools,/teacher-image-text-action/);
 assert.match(tools,/teacher-camera-shutter/);
 assert.match(tools,/teacher-camera-gallery/);
 assert.match(tools,/!sessionActive&&<TeacherImageTools live=\{live\} profile=\{profile\}\/>/);
 assert.match(tools,/open&&!canShare&&<QuickDialog title=\{label\} onClose=\{\(\)=>setOpen\(false\)\}/);
 assert.match(tools,/aria-haspopup=\{canShare\?undefined:"dialog"\} aria-expanded=\{canShare\?sharing:open\} aria-pressed=\{canShare\?sharing:undefined\} disabled=\{!connected\}/);
 assert.doesNotMatch(tools,/capture="environment"|cameraFile|sendVideoFrame\(/);
 assert.match(tools,/getUserMedia\(\{video:\{facingMode:\{ideal:"environment"\},width:\{ideal:1280\}\},audio:false\}\)/);
 assert.match(tools,/muted playsInline autoPlay/);
 assert.match(tools,/if\(!active\|\|document\.hidden\|\|!video\)\{next\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\);return\}/);
 assert.match(tools,/return\(\)=>\{alive\.current=false;active=false;document\.removeEventListener\("visibilitychange",hide\);release\(\)\}/);
 assert.match(tools,/stream\?\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\)/);
 assert.match(tools,/if\(await live\.sendImageFile\(new File\(\[blob\],"photo.jpg",\{type:"image\/jpeg"\}\),"",true\)\)\{if\(alive\.current\)onSelected\(\)\}/);
 assert.match(tools,/live\.sendImageFile\(f,"",true\)\.then\(ok=>\{if\(ok\)onSelected\?\.\(\)\}\)/);
 assert.match(tools,/<TeacherImageTools live=\{live\} profile=\{profile\} compact onSelected=\{\(\)=>setOpen\(false\)\}/);
 assert.equal((tools.match(/disabled=\{live\.state!=="listening"\|\|live\.visionSending\}/g)||[]).length,2);
 assert.equal((tools.match(/live\.sendImageFile\(/g)||[]).length,3);
 assert.doesNotMatch(tools,/live\.start\(|live\.stop\(|new WebSocket/);
 assert.doesNotMatch(dockStyle,/\.friend-call-side:has\(\.teacher-image-dock-button\)\{flex-wrap:wrap/);
 assert.match(dockStyle,/\.teacher-still-camera video\{[^}]*max-height:42dvh/);
 assert.match(read("crew-live.js"),/if\(self\.mobileLifecycle&&doc\.hidden\)\{stopBackground\(\);return;\}/);
});


test("connected teacher header uses one identity row and optional non-modal speaking portrait",()=>{
 const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx"),style=read("web-spa/src/teacher/teacherCall.css");
 assert.match(page,/<TeacherHeaderIdentity live=\{live\} profile=\{profile\} language=\{s.targetLanguage\} connected=\{voiceConnected&&!endingCourse\} movable=\{pic\}/);
 assert.match(page,/\{!voiceConnected&&<div className="live-identity">/);
 assert.match(page,/<TeacherPrecallPortrait profile=\{profile\} state=\{presenceState\} hidden=\{pic\}/);
 assert.match(page,/<FriendVoiceMute volume=\{live.volume\} onVolume=\{live.setVolume\} compact\/>/);
 assert.match(page,/\{canRefresh&&<TeacherCallReconnect live=\{live\} onClose=\{\(\)=>setCallOptions\(false\)\}/);
 assert.match(header,/const speaking=connected&&live.state==="speaking"/);
 assert.match(header,/connected&&expanded&&createPortal/);
 assert.match(header,/if\(!connected\)setExpanded\(false\)/);
 assert.match(header,/aria-expanded=\{expanded\} onClick=\{\(\)=>setExpanded\(v=>!v\)\}/);
 assert.match(header,/event.key==="Escape"\)\{setExpanded\(false\)/);
 assert.match(header,/live.refreshConnection\(\);onClose\(\)/);
 assert.doesNotMatch(header,/live\.start\(|live\.stop\(/);
 assert.match(style,/\.teacher-floating-portrait\{position:fixed;[^}]*pointer-events:none/);
 assert.match(style,/\.teacher-floating-portrait-button\[data-speaking="true"\]::after\{[^}]*animation:teacher-portrait-speak/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-floating-portrait-button,[^}]*animation:none!important/);
});


test("shared material camera is explicit, direct-key and manual until teacher auto-send opt-in",()=>{
 const tools=read("web-spa/src/teacher/TeacherLiveTools.tsx"),camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),engine=read("crew-live.js");
 assert.match(tools,/const canShare=!live.guestMode&&!live.paidVoice&&!!geminiKey\(\)/);
 assert.match(tools,/if\(canShare\)\{if\(sharing\)closeShared\(\);else setSharing\(true\)\}else setOpen\(true\)/);
 assert.doesNotMatch(tools,/teacher-share-camera-action/);
 assert.match(tools,/if\(f&&connected\)void live\.sendImageFile\(f,"",true\)/);
 assert.match(tools,/createPortal\(<MaterialLiveCamera[^>]* shared onClose=\{closeShared\}/);
 assert.match(camera,/const \[autoSend,setAutoSend\]=useState\(false\)/);
 assert.match(camera,/!friendMode&&<button[^>]*disabled=\{!active\|\|requesting\|\|attaching\|\|live.visionSending\|\|!!live.pendingImage\|\|!connected\} onClick=\{\(\)=>void enableAutoSend\(\)\}/);
 assert.match(camera,/version===requestVersion.current&&streamRef.current&&!document.hidden&&!attachmentBusy.current&&!current.pendingImage&&!current.visionSending/);
 assert.match(camera,/resetZoom\(\);setAutoSend\(false\)/);
 assert.match(camera,/video.srcObject!==stream\)video.srcObject=stream/);
 assert.match(camera,/if\(manual\|\|requesting\|\|!active\|\|paused\|\|locked\|\|!connected\|\|!video\)return/);
 assert.match(camera,/return\(\)=>\{controller.stop\(\);companion.current=null\}/);
 assert.equal((camera.match(/startCameraCompanion\(/g)||[]).length,1);
 assert.doesNotMatch(camera,/sendVideoFrame|window\.setInterval/);
 const controller=read("web-spa/src/teacher/cameraCompanion.ts");
 assert.equal((controller.match(/window\.setInterval\(/g)||[]).length,1);
 assert.match(controller,/window\.clearInterval\(timer\)/);
 const mode=camera.match(/const manual=(.*?);/)[1];
 for(const [shared,friendMode,autoSend,expected] of [[false,false,false,false],[true,true,false,true],[true,true,true,true],[true,false,false,true],[true,false,true,false]]){
  assert.equal(evaluateMode(mode,{shared,friendMode,autoSend}),expected);
 }
 assert.match(camera,/canvas\.toBlob\(resolve,"image\/jpeg",\.84\)/);
 assert.match(camera,/<button type="button" className="teacher-shared-attach"[^>]*onClick=\{\(\)=>void attach\(\)\}[^>]*><video/);
 assert.match(camera,/live\.visionSending\|\|!connected\|\|document\.hidden/);
 assert.match(camera,/data-attached=\{!!live\.pendingImage\}/);
 assert.match(camera,/onClick=\{onGallery\}/);
 assert.match(camera,/if\(shared\)return/);
 assert.match(camera,/version!==requestVersion.current\|\|document.hidden\|\|!streamRef.current/);
 assert.equal((camera.match(/live\.sendImageFile\(/g)||[]).length,1);
 assert.match(camera,/live\.sendImageFile\(new File\(\[blob\],"material.jpg",\{type:"image\/jpeg"\}\),"",true\)/);
 const style=read("web-spa/src/live/callDock.css");
 assert.match(style,/\.teacher-shared-attach\{[^}]*aspect-ratio:16\/9/);
 assert.match(style,/\.teacher-shared-preview video\{[^}]*object-fit:cover;object-position:center/);
 assert.match(style,/\.teacher-shared-camera\.is-expanded\{position:fixed;inset:0/);
 assert.doesNotMatch(camera+engine,/setSharedCameraFrame|_sharedCameraPhoto/);
 assert.match(engine,/if\(options.stage\)\{\s*if\(!this.options.manualSpeaking\)return false;\s*(?:\/\/[^\n]*\s*)?if\(attempt.readingOpen&&attempt.audioStreamOpen\)return false;\s*attempt.pendingPhoto=photo;\s*return true/);
 assert.match(engine,/if\(photo\)attempt.pendingPhoto=null/);
});


test("shared camera captures the visible 16:9 crop in portrait and landscape",async()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const source=camera.slice(camera.indexOf("async function captureAttachment("),camera.indexOf("export function MaterialLiveCamera"));
 const {stripTypeScriptTypes}=await import("node:module"),{runInNewContext}=await import("node:vm");
 let drawn;
 const blob={type:"image/jpeg"},canvas={width:0,height:0,getContext:()=>({drawImage:(...args)=>{drawn=args.slice(1)}}),toBlob:resolve=>resolve(blob)};
 const capture=runInNewContext(stripTypeScriptTypes(source,{mode:"strip"})+";captureAttachment",{document:{createElement:()=>canvas}});
 assert.equal(await capture({videoWidth:720,videoHeight:1280}),blob);
 assert.deepEqual(drawn,[0,437.5,720,405,0,0,720,405]);
 assert.equal(await capture({videoWidth:1920,videoHeight:1080}),blob);
 assert.deepEqual(drawn,[0,0,1920,1080,0,0,1600,900]);
 assert.equal(await capture({videoWidth:0,videoHeight:1080}),null);
});

test("ordinary teacher camera tip is device-only, passive, one-time and limited to the usable dock",async()=>{
 const tools=read("web-spa/src/teacher/TeacherLiveTools.tsx"),tip=read("web-spa/src/teacher/TeacherCameraTip.tsx"),style=read("web-spa/src/teacher/teacherCall.css");
 assert.match(page,/inputDock\(live,profile,composerDock,sp\.available,p\)/);
 assert.match(tools,/return live\.guestMode\?composer\.button:<TeacherImageDock/);
 assert.match(tools,/showCameraTip&&canShare&&<TeacherCameraTip/);
 const ordinaryScope=Function("ordinary","params","return "+tools.match(/const showCameraTip=([^;]+);/)[1]);
 assert.equal(ordinaryScope(true,new URLSearchParams()),true);
 assert.equal(ordinaryScope(false,new URLSearchParams()),false);
 for(const key of ["grammar","material","scene","qa"])assert.equal(ordinaryScope(true,new URLSearchParams(key+"=1")),false,key);
 const eligible=Function("live","connected","open","sharing","composer","return "+tools.match(/<TeacherCameraTip eligible=\{([^}]+)\}/)[1]);
 const ready={state:"listening",readingPhase:"ready",turns:[]};
 assert.equal(eligible(ready,true,false,false,{expanded:false}),true);
 for(const [patch,connected,open,sharing,expanded] of [[{},false,false,false,false],[{readingPhase:"reading"},true,false,false,false],[{state:"speaking"},true,false,false,false],[{pendingImage:{}},true,false,false,false],[{visionSending:true},true,false,false,false],[{openingProtected:true},true,false,false,false],[{muted:true},true,false,false,false],[{input:"hello"},true,false,false,false],[{turns:[{input:"hello"}]},true,false,false,false],[{},true,true,false,false],[{},true,false,true,false],[{},true,false,false,true]])assert.equal(eligible({...ready,...patch},connected,open,sharing,{expanded}),false);
 const {stripTypeScriptTypes}=await import("node:module");
 const source=tip.slice(tip.indexOf("const CAMERA_TIP_KEY"),tip.indexOf("/** Device-only")).replace("export function","function");
 const claim=Function(stripTypeScriptTypes(source,{mode:"strip"})+";return claimCameraTip")();
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 assert.equal(claim(storage),true);assert.equal(claim(storage),false);
 assert.equal(claim({getItem:()=>null,setItem:()=>{throw Error("denied")}}),false);
 assert.equal(claim({getItem:()=>{throw Error("denied")}}),false);
 const config=JSON.parse(read("config/ui-locales.json")).locales;
 const entries=tip.slice(tip.indexOf("const copy:"),tip.indexOf("const CAMERA_TIP_KEY"));
 for(const {code} of config)assert.ok(entries.includes(code.includes("-")?'"'+code+'":':" "+code+":"),code);
 assert.match(tip,/setTimeout\(dismiss,4000\)/);
 assert.match(tip,/click",onAction,true/);assert.doesNotMatch(tip,/pointerdown/);
 assert.match(tip,/\.teacher-image-dock-button,\.call-composer-switch,\.friend-phone-keyboard,\[data-primary-action\]/);
 assert.doesNotMatch(tip,/sendImageFile|sendVideoFrame|getUserMedia|fetch\(|preventDefault|stopPropagation/);
 assert.match(style,/\.teacher-camera-tip\{[^}]*pointer-events:none;animation:teacher-camera-tip-in 180ms/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-camera-tip\{animation:none\}/);
 assert.match(style,/\.friend-phone-buttons\.is-modern:has\(\.teacher-camera-tip\)\{margin-top:100px\}/);
});
