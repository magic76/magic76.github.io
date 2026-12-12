const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("portal is a separate lazy route with a noindex app shell, not a new homepage",()=>{
 const app=read("web-spa/src/App.tsx"),deploy=read("scripts/prepare-cloudflare.mjs");
 assert.match(app,/const VoicePortalPage=lazy\(\(\)=>import\("\.\/pages\/VoicePortalPage"\)\)/);
 assert.match(app,/<Route path="\/portal" element=\{<VoicePortalPage\/>\}\/\>/);
 assert.match(app,/<Route path="\/" element=\{<AppChrome product="home"><HomePage\/>/);
 assert.match(app,/!\/\^\\\/portal\\\/\*\$\/\.test\(pathname\)/);
 assert.match(deploy,/const privatePaths=\[[\s\S]*?"\/portal"/);
 assert.doesNotMatch(read("web-spa/src/pages/HomePage.tsx"),/VoicePortalPage|voicePortal\.css/);
});
test("portal reuses real voice and bounded custom-scenario entry rather than opening a separate connection",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(page,/\/teacher\/live\?intent=continue/);
 assert.match(page,/mode==="free"\?TEACHER/);
 assert.doesNotMatch(page,/\/friend\/live\?id=zoe|Talk with Zoe/);
 const custom=read("web-spa/src/teacher/CustomScenarioEntry.tsx");
 assert.match(custom,/normalizeCustomScenario\(script\)/);
 assert.match(custom,/state:\{customScenario:valid,\.\.\.journey\}/);
 assert.match(custom,/maxLength=\{CUSTOM_SCENARIO_MAX\}/);
 assert.match(page,/state:portalState\(mode\)/);
 assert.match(page,/if\(busy.current\)return/);
 assert.match(page,/clearTimeout\(timer.current\)/);
 assert.match(page,/paused\|\|motionRestricted\(\)\|\|!visible/);
 assert.doesNotMatch(page,/getUserMedia|new WebSocket|useLiveSession|requestAnimationFrame|setInterval|localStorage/);
});
test("portal motion is scoped, pauses when hidden and respects reduced motion",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/document.addEventListener\("visibilitychange",update\)/);
 assert.match(page,/document.removeEventListener\("visibilitychange",update\)/);
 assert.match(page,/connection\?\.saveData/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/data-motion="off"/);
 assert.match(css,/\.vp-modes\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:100dvh/);
 assert.match(css,/\.vp-intro h1\{[^}]*text-wrap:balance/);
});
test("portal copy covers every supported UI locale",()=>{
 const all=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){assert.deepEqual(Object.keys(all[code]).sort(),Object.keys(all.en).sort());assert.ok(Object.entries(all[code]).every(([key,value])=>key==="modes"?Object.keys(value).sort().join(",")==="course,free,reading,scenario"&&Object.values(value).every(mode=>Object.keys(mode).sort().join(",")==="description,label,start"&&Object.values(mode).every(text=>typeof text==="string"&&text.trim())):typeof value==="string"&&value.trim()))}
});

test("portal binds teacher, target language and actual accent to shared state and preserves voice audition",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx"),store=read("web-spa/src/store/teacherStore.ts");
 assert.match(page,/useTeacherStore\(s=>s.teacherProfile\)/);
 assert.match(page,/profile=getTeacherProfile\(selectedProfile\)/);
 assert.match(page,/useTeacherStore\(s=>s.targetLanguage\)/);
 assert.match(page,/useTeacherStore\(s=>s.setTargetLanguage\)/);
 assert.match(page,/accentLabel\(target,region,locale\)/);
 assert.match(page,/TARGET_LANGUAGES.map/);
 assert.match(page,/aria-haspopup="dialog" aria-expanded=\{picker\}/);
 assert.match(page,/<TeacherProfilePicker onClose=\{\(\)=>setPicker\(false\)\}/);
 assert.match(picker,/useTeacherStore\(s=>s.setTeacherProfile\)/);
 assert.match(picker,/TEACHER_PROFILES.map/);
 assert.match(picker,/select\(profile.id\);onCloseRef.current\(\)/);
 assert.match(picker,/previewTeacherVoiceRecorded/);
 assert.match(store,/set\(\{teacherProfile:profile.id,voice:profile.recommendedVoice\}\)/);
 assert.match(page,/<strong>\{profile.name\}<\/strong>/);
 assert.doesNotMatch(page,/TeacherAvatar|vp-showcase|vp-gallery-rail|new WebSocket|getUserMedia/);
});
test("voice-first faceted glass orb retains transparency, independent motion and safe lifecycle",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<VoicePortalOrb motion=\{!paused&&visible\}\/>/);
 assert.match(orb,/<svg[^>]*aria-hidden="true"/);
 assert.match(orb,/<radialGradient id="vp-orb-body"[^>]*>\s*<stop[^>]*stopOpacity="\.025"\/>/);
 assert.match(orb,/<stop[^>]*offset="\.48"[^>]*stopOpacity="\.045"\/>/);
 assert.match(orb,/<polygon[^>]*className="vp-orb-glass-rim"[^>]*fill="none"/);
 assert.match(orb,/vp-glass-reflection/);
 assert.match(orb,/vp-glass-face/);
 assert.match(orb,/frame\.facets\.map/);
 assert.match(orb,/if\(!motion\)return/);
 assert.match(orb,/if\(!media.matches\)handle=window.requestAnimationFrame\(tick\)/);
 assert.match(orb,/now-previous>=1000\/30/);
 assert.match(orb,/window.cancelAnimationFrame\(handle\)/);
 assert.match(orb,/return\(\)=>\{stop\(\);media.removeEventListener\("change",sync\)\}/);
 assert.doesNotMatch(orb+css,/vp-orb-layer|vp-membrane-|vp-orb-liquid|vp-liquid-flow|vp-liquid-glow/);
 assert.match(css,/@keyframes vp-orb-breathe/);
 assert.match(css,/@keyframes vp-orb-rotate/);
 assert.match(css,/@keyframes vp-orbit-tilt/);
 assert.doesNotMatch(orb,/setInterval|<image|<video|AudioContext|getUserMedia/);
 assert.match(page,/<Link to=\{destination\} state=\{portalState\(mode\)\} className="vp-start" onClick=\{launch\}/);
 assert.equal((page.match(/className="vp-start"/g)||[]).length,1);
 assert.match(css,/\.voice-portal \.vp-start\{[^}]*min-height:54px/);
 assert.match(css,/\.vp-teacher-switch\{[^}]*min-height:44px/);
 assert.match(css,/\.voice-portal \.vp-mode\{[^}]*min-height:68px/);
 assert.doesNotMatch(page,/const CAFE|const airport|launch\(cafe\)|launch\(airport\)/);
 assert.match(page,/<nav className="vp-dock"/);
 for(const route of ["/portal","/learn","/adventure","/me"])assert.ok(page.includes('to="'+route+'"'));
 assert.doesNotMatch(page,/vp-footer/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 assert.equal(locales["zh-TW"].title,"開口，就開始。");
 for(const code of ["zh-TW","zh-CN"])assert.doesNotMatch(JSON.stringify(locales[code]),/穿越|傳送門|传送门|Zoe/);
});

test("four mode choices share a single CTA and use the existing personalized course and scenario catalog",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),entry=read("web-spa/src/teacher/LearningPlanEntry.tsx"),css=read("web-spa/src/pages/voicePortal.css"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx");
 assert.match(page,/aria-pressed=\{mode===item.id\}/);
 assert.match(page,/onClick=\{\(\)=>\{if\(!busy.current\)setMode\(item.id\)\}\}/);
 assert.match(page,/useLearningPlanRecommendation\(ready,mode==="course"&&english\)/);
 assert.match(page,/english\?next\?\.href\|\|"\/learn\/plan":"\/learn"/);
 assert.match(page,/mode==="scenario"\?"\/teacher\/course":"\/teacher\/pronunciation"/);
 assert.match(entry,/export function useLearningPlanRecommendation/);
 assert.match(entry,/planner\.selectPersonalizedLesson/);
 assert.match(entry,/getAssessmentMemberId\(\)!==owner/);
 assert.match(entry,/const \{next,summary,result\}=useLearningPlanRecommendation\(ready,withTeacher\)/);
 assert.match(page,/data-mode=\{mode\}/);
 for(const mode of ["course","scenario","reading"])assert.ok(css.includes('data-mode="'+mode+'"'));
 assert.match(orb,/vp-glass-face/);
 assert.match(css,/transition:stop-color/);
 assert.match(orb,/portalMeshFrame/);
});
test("portal return is allowlisted and carried through existing course routes without changing other callers",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),journey=read("web-spa/src/pages/portalJourney.ts"),live=read("web-spa/src/teacher/LivePage.tsx"),reading=read("web-spa/src/teacher/PronunciationPage.tsx"),course=read("web-spa/src/teacher/CoursePage.tsx"),briefing=read("web-spa/src/teacher/CourseBriefing.tsx"),results=read("web-spa/src/teacher/TeacherLiveResults.tsx");
 assert.match(journey,/mode==="free"\|\|mode==="course"\|\|mode==="scenario"\|\|mode==="reading"\?mode:null/);
 assert.match(page,/readPortalMode\(location.state\)\|\|"free"/);
 assert.match(journey,/export function usePortalNavigate\(\)/);
 assert.match(journey,/mode&&!options\?\.state&&\(to==="\/learn"\|\|to==="\/learn\/plan"\|\|to==="\/teacher\/course"\)/);
 assert.match(journey,/navigate\("\/portal",\{\.\.\.options,state:portalState\(mode\)\}\)/);
 assert.match(journey,/return navigate\(to,options\)/);
 assert.match(live,/usePortalNavigate as nav/);
 assert.match(live,/const navigate=nav\(\)/);
 assert.match(reading,/const navigate=usePortalNavigate\(\)/);
 assert.match(live,/navigate\("\/learn\/plan"\)/);
 assert.match(live,/navigate\("\/teacher\/course"\)/);
 assert.match(reading,/async function endCall\(\)\{await live.stop\(true\);if\(!debug\)navigate\("\/learn"\)\}/);
 assert.match(course,/to=\{route\(lesson.id\)\} state=\{journey\}/);
 assert.match(briefing,/to=\{liveCourseHref\(lesson.id\)\} state=\{journey\}/);
 assert.match(results,/to="\/portal" state=\{journey\}/);
});

test("glass mesh rotates a shared 14-face solid with a gently changing silhouette",()=>{
 const vm=require("node:vm"),{transformSync}=require("esbuild");
 const source=read("web-spa/src/pages/portalMesh.ts"),module={exports:{}};
 vm.runInNewContext(transformSync(source,{loader:"ts",format:"cjs",target:"es2022"}).code,{module,exports:module.exports});
 const frame=module.exports.portalMeshFrame;
 const first=frame(0),later=frame(4),points=text=>text.split(" ").map(p=>p.split(",").map(Number));
 assert.equal(first.facets.length,14);
 assert.equal(first.facets.filter(f=>points(f.points).length===4).length,6);
 assert.equal(first.facets.filter(f=>points(f.points).length===3).length,8);
 assert.equal(new Set(first.facets.flatMap(f=>f.points.split(" "))).size,12,"all facets share the same vertices");
 assert.notEqual(first.outline,later.outline);
 assert.notDeepEqual(first.facets.map(f=>f.id),later.facets.map(f=>f.id),"front and back faces change depth order");
 for(let time=0;time<60;time+=.25){
  const f=frame(time);
  assert.equal(f.facets.length,14);
  assert.ok(points(f.outline).length>=4);
  assert.ok(f.facets.every(face=>face.fillOpacity<=.66&&face.edgeOpacity<=.54));
  assert.ok(f.facets.every((face,i)=>i===0||f.facets[i-1].depth<=face.depth));
  assert.ok(points(f.outline).every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x-180,y-160)<130));
 }
});
