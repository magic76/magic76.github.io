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
 assert.match(page,/\/friend\/live\?id=zoe&intent=speak/);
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
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:100dvh/);
 assert.match(css,/\.vp-intro h1\{[^}]*text-wrap:balance/);
});
test("portal copy covers every supported UI locale",()=>{
 const all=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){assert.deepEqual(Object.keys(all[code]).sort(),Object.keys(all.en).sort());assert.ok(Object.values(all[code]).every(value=>typeof value==="string"&&value.trim()))}
});

test("portal displays the actual selected tutor and reuses the shared horizontal teacher picker",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx"),store=read("web-spa/src/store/teacherStore.ts");
 assert.match(page,/useTeacherStore\(s=>s.teacherProfile\)/);
 assert.match(page,/profile=getTeacherProfile\(selectedProfile\)/);
 assert.match(page,/<TeacherAvatar profile=\{profile\} className="vp-featured-portrait" decorative\/>/);
 assert.match(page,/<h2 id="vp-teacher-name">\{profile.name\}<\/h2>/);
 assert.match(page,/aria-label=\{copy.start\+" · "\+profile.name\}/);
 assert.match(page,/aria-haspopup="dialog" aria-expanded=\{picker\}/);
 assert.match(page,/<TeacherProfilePicker onClose=\{\(\)=>setPicker\(false\)\}/);
 assert.match(picker,/useTeacherStore\(s=>s.setTeacherProfile\)/);
 assert.match(picker,/TEACHER_PROFILES.map/);
 assert.match(picker,/select\(profile.id\);onCloseRef.current\(\)/);
 assert.match(store,/set\(\{teacherProfile:profile.id,voice:profile.recommendedVoice\}\)/);
 assert.match(css,/\.vp-showcase-portrait \.vp-featured-portrait\{[^}]*inset:0;[^}]*border-radius:0/);
 assert.match(css,/\.vp-teacher-switch\{[^}]*min-height:44px/);
 assert.doesNotMatch(page,/getUserMedia|new WebSocket/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 assert.equal(locales["zh-TW"].title,"找到今天最對味的老師");
 for(const code of ["zh-TW","zh-CN"])assert.doesNotMatch(Object.values(locales[code]).join(" "),/穿越|傳送門|传送门/);
});

test("portal matches the teacher showcase layout without a call-screen composition",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 const portrait=page.slice(page.indexOf('<div className="vp-showcase-portrait">'),page.indexOf('<div className="vp-showcase-copy">'));
 assert.match(portrait,/<TeacherAvatar profile=\{profile\} className="vp-featured-portrait" decorative\/>/);
 assert.doesNotMatch(portrait,/<Link|<button|<strong>|copy.start|name="mic"/);
 assert.equal((page.match(/<Link to=\{TEACHER\}/g)||[]).length,1);
 assert.match(page,/<Link to=\{TEACHER\} className="vp-start" onClick=\{event=>follow\(event,teacher\)\}/);
 assert.match(page,/t\("tutor.start",\{name:profile.name\}\)/);
 assert.match(css,/\.voice-portal \.vp-start\{[^}]*min-height:48px;[^}]*border-radius:999px/);
 assert.match(css,/\.vp-showcase\{[^}]*grid-template-columns:minmax\(0,1.06fr\) minmax\(0,1fr\)/);
 assert.doesNotMatch(page,/vp-orbit|vp-core|name="mic"/);
 assert.doesNotMatch(css,/\.vp-core|\.vp-mic\b/);
 assert.match(page,/TEACHER_PROFILES.map\(item=>/);
 assert.match(page,/useTeacherStore\(s=>s.setTeacherProfile\)/);
 assert.match(page,/aria-pressed=\{profile.id===item.id\}/);
 assert.match(page,/selectTeacher\(item.id\)/);
 assert.match(page,/selectTeacher\(next.id\)/);
 assert.match(css,/\.vp-gallery-rail\{[^}]*overflow-x:auto/);
 assert.match(css,/\.vp-gallery-card\[aria-pressed="true"\]/);
 assert.match(page,/<nav className="vp-dock"/);
 for(const route of ["/portal","/learn","/adventure","/me"])assert.ok(page.includes('to="'+route+'"'));
});
