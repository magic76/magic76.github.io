import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const read=path=>readFileSync(path,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");
const hook=read("web-spa/src/live/useSuggestedReplies.ts");
const session=read("web-spa/src/live/useLiveSession.ts");
test("teacher call removes status dot from teacher avatar",()=>{
 const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 const avatar=read("web-spa/src/teacher/TeacherAvatar.tsx");
 const style=read("web-spa/src/teacher/teacherCall.css");
 // Verify the connected and pre-call portrait owners, not the old inline DOM.
 assert.match(page,/\{!voiceConnected&&!endingCourse&&<div className="live-identity">/);
 assert.match(page,/if\(leavingCall\)return <main[^>]*><p role="status">/);
 assert.match(page,/<TeacherPrecallPortrait profile=\{profile\} state=\{presenceState\} hidden=\{pic\} image=\{TEACHER_SCENE_PORTRAITS\[profile\.id\]\}\/>/);
 assert.match(page,/<TeacherHeaderIdentity live=\{live\} profile=\{profile\} language=\{s.targetLanguage\} connected=\{voiceConnected&&!endingCourse\} movable=\{pic\} avatarAudio=\{aa\}\/>/);
  // Connected identities always keep the static photo and expandable photo overlay.
 assert.doesNotMatch(header,/ANIMATED_AVATAR_IDS|CallAvatarStage|avatarAudio\.speaking/);
 assert.match(header,/const speaking=connected&&live\.state==="speaking"/);
 assert.match(header,/className="teacher-header-portrait" data-speaking=\{speaking\}/);
 assert.match(header,/movable&&showPortrait&&expanded&&<TeacherMovablePhoto/);
 assert.match(header,/export function TeacherPrecallPortrait[\s\S]*?className="teacher-presence-shell" data-state=\{state\}[\s\S]*?className="teacher-presence-orbit" aria-hidden="true"[\s\S]*?<TeacherAvatar profile=\{profile\} image=\{image\}\/>/);
 assert.match(header,/className="teacher-header-portrait" data-speaking=\{speaking\}(?:(?!<\/button>)[\s\S])*?<TeacherAvatar profile=\{profile\} decorative\/><\/button>/);
 assert.match(header,/!movable&&connected&&expanded&&createPortal\([\s\S]*?className="teacher-floating-portrait-button" data-speaking=\{speaking\}(?:(?!<\/button>)[\s\S])*?<TeacherAvatar profile=\{profile\} decorative\/><\/button>/);
 assert.match(avatar,/className=\{"teacher-avatar-image "\+className\}/);
 for(const source of [page,header,avatar])assert.doesNotMatch(source,/\blive-presence-dot\b/);
 // Preserve speaking feedback and the reduced-motion contract.
 assert.match(header,/const speaking=connected&&live.state==="speaking"/);
 assert.match(style,/\.teacher-header-portrait\[data-speaking="true"\],\.teacher-floating-portrait-button\[data-speaking="true"\]\{[^}]*box-shadow:/);
 assert.match(style,/\.teacher-floating-portrait-button\[data-speaking="true"\]::after\{[^}]*animation:teacher-portrait-speak/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-call-page[^}]*\.teacher-presence-orbit[^}]*animation:none!important;transition:none!important/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-floating-portrait-button,\.teacher-floating-portrait-button\[data-speaking="true"\]::after\{animation:none!important;transition:none!important/);
});
test("teacher generates two or three suggestions after a valid completed AI reply",()=>{
 assert.match(page,/useSuggestedReplies\(\{language:s\.targetLanguage,nativeLanguage:s\.nativeLanguage,guestAuxiliary:(?:Boolean\(guestAuxiliaryToken\)|!!guestAuxiliaryToken)\}\)/);
 assert.doesNotMatch(page,/onInputSpeech:replyHints\.onInputSpeech/);
 assert.match(page,/if\(_turn\.hasValidOutput&&_turn\.output\?\.trim\(\)\)replyHints\.generate\(completedTurns\)/);
 assert.match(page,/completedAssists=\{replyHints\.assists\}/);
 assert.match(page,/suggestionsEnabled=\{replyHints\.enabled\}/);
 assert.match(bubbles,/replies\.slice\(0,3\)/);
});
test("latest-only hints require a BYOK key or an authorized guest grant",()=>{
 assert.match(hook,/setAssists\(new Map\(\[\[id,\{replies\}\]\]\)\)/);
 assert.match(hook,/requestedTurns\.current\.has\(id\)/);
 assert.match(hook,/suggestWithProvider\(turns,language,nativeLanguage,controller\.signal\)/);
 assert.match(bubbles,/completedAssists\.get\(turns\[key\]\?\.id/);
 assert.match(hook,/!controller\.signal\.aborted&&activeRef\.current/);
 assert.match(hook,/pending\.current\?\.abort\(\)/);
 assert.match(hook,/if\(!activeRef\.current\|\|\(!guestAuxiliary&&!geminiKey\(\)\)/);
 assert.match(session,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete\?/);
 assert.ok(Buffer.byteLength(page)<=26000);
});

test("learn avatar bridge is visual only, scoped to a new ordinary same-teacher entry",()=>{
 const card=read("web-spa/src/teacher/CurrentTeacherCard.tsx");
 const css=read("web-spa/src/teacher/teacherCall.css");
 const marker=Function("ready","location","selected","teacher","return "+card.match(/const avatarBridgeState=([^;]+);/)[1]);
 const choice={id:"conversation",href:"/teacher/live"},teacher={id:"emma"};
 for(const pathname of ["/learn","/learn/"])assert.deepEqual(marker(true,{pathname},choice,teacher),{learnAvatarBridge:"emma"});
 for(const [ready,pathname,selected] of [[false,"/learn",choice],[true,"/teacher",choice],[true,"/learn",{id:"resume",href:choice.href}],[true,"/learn",{id:"course",href:choice.href}],[true,"/learn",{...choice,href:"/teacher/live?mission=hotel"}]])assert.equal(marker(ready,{pathname},selected,teacher),undefined);
 assert.match(card,/to=\{selected.href\} state=\{avatarBridgeState\}/);
 assert.match(page,/useAvatarBridge\(profile.id,live,sp.available\)/);
 assert.match(page,/data-learn-bridge=\{bridge\|\|undefined\}/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\s*\.teacher-call-page\[data-learn-bridge\] \.live-identity \.teacher-presence-shell\[data-state="idle"\]::after\{[^}]*pointer-events:none;animation:teacher-learn-bridge 200ms ease-out 1 both\}/);
 assert.match(css,/@keyframes teacher-learn-bridge\{from\{transform:scale\(1\);opacity:\.8\}to\{transform:scale\(1.22\);opacity:0\}\}/);

 const source=stripTypeScriptTypes(read("web-spa/src/teacher/useAvatarBridge.ts")).replace(/^import.*;\s*$/gm,"").replace("export function","function");
 const create=Function("useState","useEffect","useLocation","useNavigationType","window",source+"\nreturn useAvatarBridge;");
 function fixture(options={}){
  let entry,initialized=false,effect,clear,change,cleanupCount=0;
  const route={key:"first",pathname:"/teacher/live",search:"",hash:"",state:{learnAvatarBridge:"emma"},...options.route};
  const live={state:"idle",resumePending:false,...options.live};
  const motion={matches:!options.reduce,addEventListener:(_,fn)=>{change=fn},removeEventListener:(_,fn)=>{assert.equal(fn,change);cleanupCount++}};
  const win={matchMedia:options.unsupported?undefined:()=>motion,setTimeout:(fn,ms)=>{assert.equal(ms,300);clear=fn;return 1},clearTimeout:id=>{assert.equal(id,1);cleanupCount++}};
  const hook=create(init=>{if(!initialized){entry=init();initialized=true}return [entry,value=>{entry=value}]},fn=>{effect=fn},()=>route,()=>options.navigation||"PUSH",win);
  return {route,live,render:()=>hook(options.teacher||"emma",live,options.ordinary!==false),effect:()=>effect(),finish:()=>clear(),reduce:()=>change(),cleanups:()=>cleanupCount};
 }
 for(const options of [{navigation:"POP"},{navigation:"REPLACE"},{route:{state:null}},{teacher:"alex"},{route:{search:"?lesson=x"}},{route:{search:"?intent=assessment"}},{route:{hash:"#other"}},{route:{pathname:"/friend/live"}},{ordinary:false},{live:{resumePending:true}},{live:{state:"connecting"}},{reduce:true},{unsupported:true}])assert.equal(fixture(options).render(),false,JSON.stringify(options));
 const cue=fixture();assert.equal(cue.render(),true);const cleanup=cue.effect();cue.finish();assert.equal(cue.render(),false);cleanup();assert.equal(cue.cleanups(),2);
 const duplicate=fixture();assert.equal(duplicate.render(),true);duplicate.route.key="second";assert.equal(duplicate.render(),false);duplicate.effect();duplicate.route.key="first";assert.equal(duplicate.render(),false);
 const started=fixture();assert.equal(started.render(),true);started.live.state="connecting";assert.equal(started.render(),false);started.effect();started.live.state="idle";assert.equal(started.render(),false);
 const preference=fixture();assert.equal(preference.render(),true);preference.effect();preference.reduce();assert.equal(preference.render(),false);
});

test("ordinary teacher photo starts closed and only mounts from the original header trigger",()=>{
 const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 const widget=read("web-spa/src/teacher/TeacherMovablePhoto.tsx");
 const css=read("web-spa/src/teacher/teacherCall.css");
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx");
 assert.match(page,/const pic=sp.available&&!material&&!endingCourse/);
 assert.match(header,/if\(hidden\)return null/);
 assert.doesNotMatch(header+css,/teacher-precall-photo/);
 assert.match(header,/\[expanded,setExpanded\]=useState\(false\)/);
 assert.match(header,/showPortrait=connected\|\|movable/);
 assert.match(header,/movable&&showPortrait&&expanded&&<TeacherMovablePhoto profile=\{profile\} onClose=\{close\}\/>/);
 assert.match(header,/useEffect\(\(\)=>\{setExpanded\(false\)\},\[profile.id,movable\]\)/);
 assert.match(header,/\["idle","ended","error","requesting-mic","connecting"\].includes\(live.state\)/);
 assert.match(header,/aria-expanded=\{expanded\} onClick=\{\(\)=>setExpanded\(v=>!v\)\}/);
 assert.match(widget,/<img ref=\{image\} src=\{profile.avatar\} alt=\{profile.name\} draggable=\{false\}/);
 assert.match(widget,/onClick=\{event=>event.stopPropagation\(\)\}/);
 assert.match(widget,/<button ref=\{dismiss\} type="button" className="teacher-photo-dismiss"/);
 assert.match(widget,/attachTeacherPhoto\(layer.current,panel.current,image.current,dismiss.current,\(\)=>closeRef.current\(\)\)/);
 assert.doesNotMatch(widget+css,/teacher-photo-move\b/);
 assert.match(widget,/tabIndex=\{0\} aria-label=\{profile.name\+" · "\+moveLabel\}/);
 assert.match(css,/\.teacher-photo-layer\{[^}]*pointer-events:none/);
 assert.match(css,/\.teacher-movable-photo\{[^}]*touch-action:none[^}]*border-radius:16px/);
 assert.match(css,/\.teacher-movable-photo>img\{[^}]*object-fit:contain;pointer-events:auto;touch-action:none[^}]*-webkit-touch-callout:none/);
 assert.match(css,/\.teacher-floating-portrait-button\{border-radius:16px/);
 assert.match(picker,/previewTeacherVoiceRecorded\(detail,targetLanguage/);
 assert.match(picker,/select\(profile.id\);onCloseRef.current\(\)/);
 assert.doesNotMatch(widget+header,/localStorage|sessionStorage|CallPhotoAvatar/);
});

test("photo positions clamp at all four edges and after viewport rotation",()=>{
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/teacherPhotoPosition.ts")).replace(/^export /gm,"");
 const clamp=Function(source+";return clampTeacherPhoto")();
 for(const [width,height] of [[360,640],[390,844],[430,932],[844,390]]){
  const b={left:8,top:76,right:width-8,bottom:height-100},size=Math.min(160,width*.38,height*.32,b.right-b.left,b.bottom-b.top);
  assert.deepEqual(clamp({x:-100,y:-100},b,size),{x:8,y:76});
  assert.deepEqual(clamp({x:1000,y:1000},b,size),{x:b.right-size,y:b.bottom-size});
  assert.deepEqual(clamp({x:8,y:76},b,size),{x:8,y:76});
 }
 const sourceText=read("web-spa/src/teacher/teacherPhotoPosition.ts");
 assert.match(sourceText,/image.setPointerCapture\(event.pointerId\)/);
 assert.match(sourceText,/event.pointerType==="touch"\|\|!event.isPrimary/);
 assert.match(sourceText,/image.addEventListener\("pointercancel",end\)/);
 assert.match(sourceText,/image.addEventListener\("lostpointercapture",end\)/);
 assert.match(sourceText,/image.addEventListener\("touchstart",touchStart,\{passive:false\}\)/);
 assert.match(sourceText,/image.addEventListener\("touchmove",touchMove,\{passive:false\}\)/);
 assert.match(sourceText,/image.addEventListener\("touchcancel",touchEnd,\{passive:false\}\)/);
 assert.match(sourceText,/image.addEventListener\("contextmenu",suppressNative\)/);
 assert.match(sourceText,/image.addEventListener\("dragstart",suppressNative\)/);
 assert.match(sourceText,/unbindDismiss=bindPhotoButton\(dismiss,onClose\)/);
 assert.doesNotMatch(sourceText,/nextCorner|unbindMove/);
 assert.match(sourceText,/skipClick&&event.detail!==0/);
 assert.match(sourceText,/Math.hypot\(event.clientX-start.x,event.clientY-start.y\)>12/);
 assert.match(sourceText,/panel.addEventListener\("keydown",keys\)/);
 assert.match(sourceText,/viewport\?\.addEventListener\("resize",layout\)/);
 assert.match(sourceText,/observer\?\.disconnect\(\)/);
 assert.doesNotMatch(sourceText,/window.addEventListener\("pointer/);
});

test("photo controls handle a touch tap once, ignore a swipe and still accept keyboard and mouse",()=>{
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/teacherPhotoPosition.ts")).replace(/^export /gm,"");
 const bind=Function(source+";return bindPhotoButton")();
 const handlers=new Map(),button={
  getBoundingClientRect:()=>({left:0,top:0,right:44,bottom:44}),
  addEventListener:(name,fn)=>handlers.set(name,fn),
  removeEventListener:(name,fn)=>{assert.equal(handlers.get(name),fn);handlers.delete(name)}
 };
 let actions=0;
 const cleanup=bind(button,()=>actions++);
 const touch={pointerType:"touch",isPrimary:true,pointerId:1,clientX:20,clientY:20,preventDefault(){}};
 const send=(name,props)=>handlers.get(name)(props);
 send("pointerdown",touch);send("pointerup",touch);assert.equal(actions,1);
 send("click",{detail:1});assert.equal(actions,1,"compatibility click cannot repeat the touch action");
 send("pointerdown",touch);send("pointerup",{...touch,clientX:40});send("click",{detail:1});assert.equal(actions,1,"a swipe is not a tap");
 send("pointerdown",touch);send("pointercancel",touch);assert.equal(actions,1);
 send("click",{detail:0});assert.equal(actions,2,"keyboard activation");
 send("pointerdown",{pointerType:"mouse"});send("click",{detail:1});assert.equal(actions,3);
 cleanup();assert.equal(handlers.size,0);
});
