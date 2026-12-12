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
 assert.match(page,/onClick=\{\(\)=>launch\(teacher\)\}/);
 assert.doesNotMatch(page,/\/friend\/live\?id=zoe|Talk with Zoe/);
 assert.match(page,/normalizeCustomScenario\(script\)/);
 assert.match(page,/state:\{customScenario:destination.script\}/);
 assert.match(page,/maxLength=\{CUSTOM_SCENARIO_MAX\}/);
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
 assert.match(css,/\.vp-destinations\{[^}]*overflow-x:auto/);
 assert.match(css,/min-height:100dvh/);
 assert.match(css,/\.vp-intro h1\{[^}]*text-wrap:balance/);
});
test("portal copy covers every supported UI locale",()=>{
 const all=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){assert.deepEqual(Object.keys(all[code]).sort(),Object.keys(all.en).sort());assert.ok(Object.values(all[code]).every(value=>typeof value==="string"&&value.trim()))}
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
 assert.match(page,/className="vp-mini-tutor">· \{profile.name\}/);
 assert.doesNotMatch(page,/TeacherAvatar|vp-showcase|vp-gallery-rail|new WebSocket|getUserMedia/);
});
test("voice-first orb is a real layered animation with independent motion, not a photo or recording",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<VoicePortalOrb\/>/);
 assert.match(orb,/<svg[^>]*aria-hidden="true"/);
 for(const suffix of ["a","b","c"]){assert.ok(orb.includes("vp-orb-layer-"+suffix));assert.ok(css.includes("@keyframes vp-membrane-"+suffix));assert.ok(css.includes("animation:vp-membrane-"+suffix))}
 assert.match(css,/@keyframes vp-orb-breathe/);
 assert.match(css,/@keyframes vp-orb-rotate/);
 assert.match(css,/@keyframes vp-orbit-tilt/);
 assert.doesNotMatch(orb,/requestAnimationFrame|setInterval|<image|<video|AudioContext|getUserMedia/);
 assert.match(page,/<Link to=\{TEACHER\} className="vp-start" onClick=\{event=>follow\(event,teacher\)\}/);
 assert.equal((page.match(/<Link to=\{TEACHER\}/g)||[]).length,1);
 assert.match(css,/\.voice-portal \.vp-start\{[^}]*min-height:54px/);
 assert.match(css,/\.vp-teacher-switch\{[^}]*min-height:44px/);
 assert.match(css,/\.voice-portal \.vp-mini\{[^}]*min-height:44px/);
 assert.match(page,/onClick=\{\(\)=>launch\(cafe\)\}/);
 assert.match(page,/onClick=\{\(\)=>launch\(airport\)\}/);
 assert.match(page,/<nav className="vp-dock"/);
 for(const route of ["/portal","/learn","/adventure","/me"])assert.ok(page.includes('to="'+route+'"'));
 assert.doesNotMatch(page,/vp-footer/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 assert.equal(locales["zh-TW"].title,"開口，就開始。");
 for(const code of ["zh-TW","zh-CN"])assert.doesNotMatch(Object.values(locales[code]).join(" "),/穿越|傳送門|传送门|Zoe/);
});
