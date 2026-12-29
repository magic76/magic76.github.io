const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("portal is the sole public and TV home while the previous experimental URL remains compatible",()=>{
 const app=read("web-spa/src/App.tsx"),deploy=read("scripts/prepare-cloudflare.mjs");
 assert.match(app,/const VoicePortalPage=lazy\(\(\)=>withNamespace\("homePhoto",import\("\.\/pages\/VoicePortalPage"\)\)\)/);
 assert.match(app,/<Route path="\/portal" element=\{<VoicePortalPage\/>\}\/\>/);
 assert.match(app,/<Route path="\/" element=\{<VoicePortalPage\/>\}\/>/);
 assert.match(app,/preloadInitialHome=VoicePortalPage\.preload/);
 assert.doesNotMatch(app,/!\/\^\\\/portal\\\/\*\$\/\.test\(pathname\)/);
 assert.match(deploy,/const privatePaths=\[[\s\S]*?"\/portal"/);
 assert.doesNotMatch(app,/legacyTvHome|import\("\.\/pages\/HomePage"\)|\bHomePage\.preload|<HomePage\/>/);
});
test("portal reuses real voice and bounded custom-scenario entry rather than opening a separate connection",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(page,/\/teacher\/live\?intent=continue/);
 assert.match(page,/mode==="free"\?TEACHER/);
 assert.doesNotMatch(page,/\/friend\/live\?id=zoe|Talk with Zoe/);
 const custom=read("web-spa/src/teacher/CustomScenarioEntry.tsx");
 assert.match(custom,/normalizeCustomScenario\(script\)/);
 assert.match(custom,/state:\{customScenario,\.\.\.journey,startVoice:true\}/);
 assert.match(custom,/maxLength=\{CUSTOM_SCENARIO_MAX\}/);
 assert.match(page,/state:\{\.\.\.portalState\(choice\),startVoice:true\}/);
 assert.match(page,/if\(busy.current\)return/);
 assert.match(page,/clearTimeout\(timer.current\)/);
 assert.match(page,/paused\|\|motionRestricted\(\)\|\|!visible/);
 assert.doesNotMatch(page,/new WebSocket|useLiveSession|requestAnimationFrame|setInterval|audio:true/);
});
test("portal motion is scoped, pauses when hidden and respects reduced motion",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/document.addEventListener\("visibilitychange",update\)/);
 assert.match(page,/document.removeEventListener\("visibilitychange",update\)/);
 assert.match(page,/connection\?\.saveData/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/data-motion="off"/);
 assert.match(css,/\.vp-launch-rail\{[^}]*display:grid/);
 assert.match(css,/min-height:100dvh/);
 assert.match(css,/\.vp-intro h1\{[^}]*text-wrap:balance/);
});
test("portal copy covers every supported UI locale",()=>{
 const all=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){assert.deepEqual(Object.keys(all[code]).sort(),Object.keys(all.en).sort());assert.ok(Object.entries(all[code]).every(([key,value])=>key==="modes"?Object.keys(value).sort().join(",")==="course,free,reading,scenario"&&Object.values(value).every(mode=>Object.keys(mode).sort().join(",")==="description,label,start"&&Object.values(mode).every(text=>typeof text==="string"&&text.trim())):typeof value==="string"&&value.trim()))}
});

test("portal binds teacher portrait and target language to shared state and preserves voice audition",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx"),store=read("web-spa/src/store/teacherStore.ts");
 assert.match(page,/useTeacherStore\(s=>s.teacherProfile\)/);
 assert.match(page,/profile=getTeacherProfile\(ready\?selectedProfile:"emma"\)/);
 assert.match(page,/useTeacherStore\(s=>s.targetLanguage\)/);
 assert.match(read("web-spa/src/components/HeaderControls.tsx"),/useTeacherStore\(s=>s.setTargetLanguage\)/);
 assert.match(page,/<TeacherAvatar profile=\{profile\} className="vp-teacher-avatar" decorative\/>/);
 assert.doesNotMatch(page,/accentLabel|vp-accent|vp-teacher-wave/);
 assert.match(read("web-spa/src/components/HeaderControls.tsx"),/TARGET_LANGUAGES.map/);
 assert.match(page,/aria-haspopup="dialog" aria-expanded=\{picker\}/);
 assert.match(page,/<TeacherProfilePicker onClose=\{\(\)=>setPicker\(false\)\}/);
 assert.match(picker,/useTeacherStore\(s=>s.setTeacherProfile\)/);
 assert.match(picker,/TEACHER_PROFILES.map/);
 assert.match(picker,/select\(profile.id\);onCloseRef.current\(\)/);
 assert.match(picker,/previewTeacherVoiceRecorded/);
 assert.match(store,/set\(\{teacherProfile:profile.id,voice:profile.recommendedVoice\}\)/);
 assert.match(page,/<strong>\{profile.name\} · \{copy.teacher.split\(" · "\)\[0\]\} \{targetCode\}<\/strong>/);
 assert.match(page,/aria-label=\{t\("tutor.change"\)\+" · "\+profile.name\+" · "\+t\("learn.targetLabel"\)\+" "\+targetCode\}/);
 assert.doesNotMatch(page,/vp-showcase|vp-gallery-rail|new WebSocket|audio:true/);
});
test("voice-first curved glass orb retains transparency, independent motion and safe lifecycle",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<VoicePortalOrb motion=\{!paused&&visible&&!launching\}\/>/);
 assert.match(orb,/<svg[^>]*aria-hidden="true"/);
 assert.match(orb,/<radialGradient id="vp-orb-body"[^>]*>\s*<stop[^>]*stopOpacity="\.025"\/>/);
 assert.match(orb,/<stop[^>]*offset="\.48"[^>]*stopOpacity="\.045"\/>/);
 assert.match(orb,/<path[^>]*className="vp-orb-glass-rim"[^>]*fill="none"/);
 assert.match(orb,/vp-glass-reflection/);
 assert.match(orb,/vp-glass-band/);
 assert.match(orb,/frame\.map/);
 assert.match(orb,/fillRule="evenodd"/);
 assert.doesNotMatch(orb,/<polygon|frame\.facets/);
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
 assert.match(page,/<Link key=\{item.id\} data-choice=\{item.id\} to=\{destinationFor\(item.id\)\} state=\{portalState\(item.id\)\} className="vp-start"/);
 assert.equal((page.match(/className="vp-start"/g)||[]).length,1);
 assert.match(css,/\.voice-portal \.vp-start\{[^}]*min-height:64px/);
 assert.match(css,/\.vp-teacher-switch\{[^}]*min-height:44px/);
 assert.match(css,/\.vp-launch-rail\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.doesNotMatch(page,/const CAFE|const airport|launch\(cafe\)|launch\(airport\)/);
 assert.doesNotMatch(page,/<nav className="vp-dock"/);
 assert.doesNotMatch(page,/vp-footer/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 assert.equal(locales["zh-TW"].title,"開口，就開始。");
 for(const code of ["zh-TW","zh-CN"])assert.doesNotMatch(JSON.stringify(locales[code]),/穿越|傳送門|传送门|Zoe/);
});

test("home prioritizes direct chat while the portal keeps its course recommendation",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),entry=read("web-spa/src/teacher/LearningPlanEntry.tsx"),css=read("web-spa/src/pages/voicePortal.css"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx");
 assert.match(page,/availableModes.map\(item=><Link key=\{item.id\}/);
 assert.match(page,/const MODES:\{id:PortalMode;icon:IconName\}\[\]=\[\{id:"course",icon:"graduation"\},\{id:"free",icon:"messages-square"\}\]/);
 assert.doesNotMatch(page,/centerMode|syncMode|vp-scroll-emphasis/);
 assert.match(page,/useLearningPlanRecommendation\(ready&&!isHome,english\)/);
 assert.match(page,/english\?next\?\.href\|\|"\/learn\/plan":"\/learn"/);
 assert.match(page,/mode==="scenario"\?"\/teacher\/course":"\/teacher\/pronunciation"/);
 assert.match(entry,/export function useLearningPlanRecommendation/);
 assert.match(entry,/planner\.selectPersonalizedLesson/);
 assert.match(entry,/getAssessmentMemberId\(\)!==owner/);
 assert.match(entry,/const \{first,reviewing\}=planner\.selectPersonalizedLesson/);
 assert.match(page,/data-mode=\{mode\}/);
 for(const mode of ["course","scenario","reading"])assert.ok(css.includes('data-mode="'+mode+'"'));
 assert.match(orb,/vp-glass-band/);
 assert.match(css,/transition:stop-color/);
 assert.match(orb,/portalCurveFrame/);
});
test("portal return is allowlisted and carried through existing course routes without changing other callers",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),journey=read("web-spa/src/pages/portalJourney.ts"),live=read("web-spa/src/teacher/LivePage.tsx"),reading=read("web-spa/src/teacher/PronunciationPage.tsx"),course=read("web-spa/src/teacher/CoursePage.tsx"),briefing=read("web-spa/src/teacher/CourseBriefing.tsx"),results=read("web-spa/src/teacher/TeacherLiveResults.tsx");
 assert.match(journey,/mode==="free"\|\|mode==="course"\|\|mode==="scenario"\|\|mode==="reading"\?mode:null/);
 assert.match(page,/setMode\(isHome\?"free":readPortalMode\(location\.state\)\|\|"course"\)/);
 assert.match(journey,/export function usePortalNavigate\(\)/);
 assert.match(journey,/mode&&!options\?\.state&&\(to==="\/learn"\|\|to==="\/learn\/plan"\|\|to==="\/teacher\/course"\)/);
 assert.match(journey,/navigate\("\/",\{\.\.\.options,replace:true,state:portalState\(mode\)\}\)/);
 assert.match(journey,/return navigate\(to,\{\.\.\.options,replace:true\}\)/);
 assert.match(live,/usePortalNavigate as nav/);
 assert.match(live,/navigate=nav\(\)/);
 assert.match(reading,/const navigate=usePortalNavigate\(\)/);
 assert.match(live,/navigate\("\/learn\/plan"\)/);
 assert.match(live,/navigate\("\/teacher\/course"\)/);
 assert.match(reading,/async function endCall\(\)\{[^\n]*try\{await live.stop\(true\)\}finally\{if\(!debug\)navigate\("\/learn"\)\}\}/);
 assert.match(course,/to=\{route\(lesson.id\)\} state=\{journey\}/);
 assert.match(briefing,/to=\{liveCourseHref\(lesson.id\)\} state=\{startJourney\}/);
 assert.match(results,/to="\/" state=\{journey\}/);
});

test("organic glass contours use closed tangent-continuous cubic curves and leave the center open",async()=>{
 const vm=require("node:vm"),path=require("node:path"),{rolldown}=require("rolldown");
 const bundle=await rolldown({input:path.join(__dirname,"../web-spa/src/pages/portalMesh.ts"),external:()=>true});
 const {output}=await bundle.generate({format:"cjs"});
 await bundle.close();
 const module={exports:{}};
 vm.runInNewContext(output[0].code,{module,exports:module.exports});
 const frame=module.exports.portalCurveFrame;
 const first=frame(0),later=frame(4);
 assert.equal(first.length,3);
 assert.notEqual(first[0].outerPath,later[0].outerPath);
 assert.notEqual(first[0].outerPath,first[1].outerPath);
 for(let time=0;time<60;time+=.25){
  const layers=frame(time);
  assert.equal(layers.length,3);
  for(const layer of layers){
   assert.equal(layer.outer.length,20);
   assert.equal(layer.inner.length,20);
   for(const path of [layer.outerPath,layer.innerPath]){
    assert.match(path,/^M[^C]+(?:C[^C]+){20}Z$/);
    assert.doesNotMatch(path,/NaN|Infinity|L/);
    const values=path.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const close=(a,b)=>Math.abs(a-b)<.04;
    const start=values.slice(0,2),last=values.slice(-2);
    assert.deepEqual(start,last,"closed curve");
    // Incoming and outgoing tangent vectors are equal at every join.
    for(let i=0;i<20;i++){
     const j=2+6*i,k=2+6*((i+1)%20);
     assert.ok(close(values[j+4]-values[j+2],values[k]-values[j+4]));
     assert.ok(close(values[j+5]-values[j+3],values[k+1]-values[j+5]));
    }
   }
   for(let i=0;i<20;i++){
    const radius=([x,y])=>Math.hypot(x-180,y-160);
    const outer=radius(layer.outer[i]),inner=radius(layer.inner[i]);
    assert.ok(outer>84&&outer<110);
    assert.ok(inner>49&&outer-inner>=4&&outer-inner<=34.001);
   }
   assert.equal(layer.bandPath,layer.outerPath+layer.innerPath);
  }
 }
});


test("glass material upgrades follow the existing curved geometry and remain translucent",()=>{
 const orb=read("web-spa/src/pages/VoicePortalOrb.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(orb,/<path className="vp-orb-mist" d=\{frame\[0\]\.outerPath\} fill="url\(#vp-core-mist\)"/);
 const mist=orb.match(/<radialGradient id="vp-core-mist"[^>]*>([\s\S]*?)<\/radialGradient>/);
 assert.ok(mist);
 const opacity=Array.from(mist[1].matchAll(/stopOpacity="([\d.]+)"/g),m=>Number(m[1]));
 assert.equal(opacity.length,4);
 assert.ok(opacity.every(v=>v>=0&&v<=.065),"the additional mist must not obscure the transparent center");
 assert.match(orb,/d=\{layer\.outerPath\} fill="none" stroke="url\(#vp-edge-refraction\)"/);
 assert.match(orb,/className="vp-orb-specular" d=\{frame\[0\]\.outerPath\} pathLength="100"/);
 assert.match(orb,/className="vp-orb-specular vp-orb-specular-secondary" d=\{frame\[1\]\.innerPath\} pathLength="100"/);
 assert.match(orb,/\[0,1,2\]\.map\(\(id\)=>/);
 assert.match(orb,/frame\[id\]\.outer\[\(id\*7\+3\)%20\]/);
 assert.match(css,/stroke-dasharray:13 87/);
 assert.match(css,/@keyframes vp-specular-travel\{from\{stroke-dashoffset:12\}to\{stroke-dashoffset:-88\}\}/);
 for(const id of ["vp-core-mist","vp-edge-refraction","vp-specular-sweep","vp-pearl-point"]){
  const gradient=orb.match(new RegExp('<(?:linear|radial)Gradient id="'+id+'"[^>]*>([\\s\\S]*?)<\\/(?:linear|radial)Gradient>'));
  assert.ok(gradient);
  assert.match(gradient[1],/className="vp-orb-(?:primary|secondary|pearl|depth)"/);
 }
 for(const animation of ["vp-mist-breathe","vp-specular-travel","vp-pearl-shimmer"])assert.ok(css.includes("animation:"+animation));
 assert.match(css,/data-motion="off"/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(orb,/<filter|<feGaussianBlur|<canvas|<image|<video/);
});


test("rear orbital paths are elliptical and their rotating particles remain on the track",()=>{
 const orb=read("web-spa/src/pages/VoicePortalOrb.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 const rear=orb.slice(orb.indexOf('</defs>'),orb.indexOf('<GlassCurves motion={motion}/>'));
 assert.match(rear,/<ellipse cx="180" cy="160" rx="145" ry="88" transform="rotate\(27 180 160\)"/);
 const track=rear.match(/<g className="vp-orb-track"><ellipse cx="180" cy="160" rx="(\d+)" ry="(\d+)"[^>]*\/>([\s\S]*?)<\/g>/);
 assert.ok(track);
 const rx=Number(track[1]),ry=Number(track[2]);
 assert.ok(rx>ry&&ry>0);
 const particles=Array.from(track[3].matchAll(/<circle[^>]*cx="(\d+)" cy="(\d+)"/g));
 assert.equal(particles.length,2);
 for(const [,x,y] of particles)assert.ok(Math.abs(((Number(x)-180)/rx)**2+((Number(y)-160)/ry)**2-1)<.0001);
 assert.doesNotMatch(rear,/<circle cx="180" cy="160"/);
 assert.match(css,/\.vp-orb-track\{animation:vp-orb-rotate/);
 assert.match(orb,/<g className="vp-orb-orbit"[^>]*>\s*<ellipse cx="180" cy="160" rx="164" ry="55"/);
});


test("portal merges practice options into a launch rail and keeps secondary destinations reachable",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css"),home=read("web-spa/src/pages/homeShortcuts.ts"),explore=read("web-spa/src/pages/ExploreSectionPage.tsx");
 assert.doesNotMatch(page,/vp-shortcuts|className="vp-modes"|HomePortal|fetchShortsFeed|MobileHomePage|DesktopHomePage/);
 assert.doesNotMatch(page,/<nav className="vp-dock"/);
 assert.match(page,/const HomeShortsPreview=lazy\(\(\)=>import\("\.\.\/teacher\/HomeShortsPreview"\)/);
 assert.match(page,/\{showShorts&&<div className="vp-home-shorts" ref=\{shortsSlot\}/);
 assert.match(page,/const showShorts=location\.pathname\.replace\([^\n]*==="\/portal"/);
 assert.doesNotMatch(page,/\{isHome&&<div className="vp-home-shorts"/);
 assert.match(page,/shortsNear\?<HomeShortsPreview maxPosts=\{3\} compact/);
 assert.match(page,/if\(!showShorts\|\|!node\|\|shortsNear\)return/);
 assert.match(page,/entries.some\(entry=>entry.isIntersecting\)/);
 assert.doesNotMatch(explore,/fromPortal/);
 for(const route of ["/chat","/adventure","/fortune","/explore?mirror=1"])assert.ok(explore.includes('to:"'+route+'"')||explore.includes('to="'+route+'"'),route);
 assert.match(home,/to:"\/chat"/);
 assert.match(home,/to:"\/teacher\/shorts"/);
 assert.match(read("web-spa/src/components/mobileNavigation.css"),/\.crew-mobile-dock-icon svg\{[^}]*stroke:currentColor;fill:none/);
 assert.match(css,/\.voice-portal \.vp-teacher-avatar\{[^}]*width:38px;height:38px/);
 assert.match(page,/<TeacherAvatar profile=\{profile\} className="vp-teacher-avatar" decorative\/><strong>\{profile\.name\} · \{copy\.teacher\.split\(" · "\)\[0\]\} \{targetCode\}<\/strong><Chevron\/>/);
 assert.match(page,/<svg className="vp-start-arrow"/);
 assert.match(css,/\.voice-portal \.vp-chevron\{[^}]*stroke:currentColor/);
 assert.match(css,/\.vp-header\{[^}]*flex-shrink:0/);
 assert.match(css,/\.voice-portal\{[^}]*var\(--nav-h,68px\)/);
 const all=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 for(const copy of Object.values(all))for(const key of ["friends","moments","explore","moreOptions"])assert.ok(typeof copy[key]==="string"&&copy[key].trim());
});


test("two primary launch actions navigate directly and preserve existing destinations",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.doesNotMatch(page+css,/vp-mode-select/);
 assert.match(page,/data-choice=\{item.id\} to=\{destinationFor\(item.id\)\} state=\{portalState\(item.id\)\}/);
 assert.match(page,/aria-current=\{mode===item.id\?"true":undefined\}/);
 assert.match(page,/onClick=\{event=>launch\(event,item.id\)\}/);
 assert.match(page,/if\(choice==="course"&&preparing\)return/);
 assert.match(page,/navigate\(destinationFor\(choice\),\{state:\{\.\.\.portalState\(choice\),startVoice:true\}\}\)/);


 for(const choice of ["free","course","scenario","reading"])assert.ok(css.includes(`.vp-start[data-choice="${choice}"]{--vp-primary:`));
 assert.match(css,/--vp-glass-emphasis:calc\(var\(--vp-emphasis\) \* \.24\)/);
 assert.match(css,/background:linear-gradient\(120deg,color-mix\(in srgb,#182236,var\(--vp-pearl\) var\(--vp-glass-emphasis\)\)/);
 assert.match(css,/data-motion="off"\] \.vp-start\[data-choice\]\{--vp-emphasis:var\(--vp-rest-emphasis,0%\)\}/);
 assert.match(css,/\.vp-launch-rail\{[^}]*display:grid/);
 assert.match(css,/\.voice-portal \.vp-start\[aria-current="true"\]\{[^}]*background:linear-gradient/);
 assert.match(css,/\.vp-launch-dots i\[data-active="true"\]/);
 assert.match(css,/html:has\(\.voice-portal\),body:has\(\.voice-portal\),body:has\(\.voice-portal\) #root\{background:#070b14;min-height:100dvh\}/);
 assert.match(css,/body:has\(\.voice-portal\)\{margin:0;padding:0\}/);
 assert.match(css,/body:has\(\.voice-portal\) #root\{padding:0;width:100%;max-width:none\}/);
});


test("portal and ordinary tabs share one persistent dock with scoped dark and light surfaces",()=>{
 const app=read("web-spa/src/App.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),css=read("web-spa/src/components/mobileNavigation.css"),desktop=read("web-spa/src/components/desktopNavigation.css"),page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.doesNotMatch(page,/vp-dock/);
 assert.match(app,/<GlobalNav active=\{active\}[^>]*portalPreview=\{portalPreview\} dark=\{portalPreview&&/);
 assert.match(app,/!pathname.endsWith\("\/live"\)/);
 assert.match(chrome,/data-surface=\{dark\?"dark":"light"\}/);
 assert.match(app,/dark=\{portalPreview&&\/\^\\\/portal\\\/\*\$\/\.test\(pathname\)\}/);
 assert.match(chrome,/dark=\{dark\}/);
 assert.match(chrome,/return item.to/);
 assert.match(chrome,/id:"notes",to:"\/notes",icon:"sticky-note"/);
 assert.match(chrome,/return item.to/);
 assert.doesNotMatch(chrome,/from=portal/);
 assert.match(app,/const portalPreview=true/);
 assert.match(css,/\.crew-mobile-dock\[data-surface="dark"\]\{/);
 assert.match(css,/\.crew-mobile-dock-inner::after\{[^}]*transition:left \.38s cubic-bezier\(\.3,1\.35,\.45,1\)/);
 assert.match(css,/\.crew-mobile-dock\[data-preview="true"\]\{display:block\}/);
 assert.match(css,/\.global-nav\[data-preview="true"\]\{display:none!important\}/);
 assert.match(desktop,/body:has\(\.crew-mobile-dock\[data-preview="true"\]\):not\(\.session-page\)/);
});

test("public navigation selects Explore on direct loads and keeps personal collections separate",async()=>{
 const vm=require("node:vm"),path=require("node:path"),{rolldown}=require("rolldown"),module={exports:{}};
 const bundle=await rolldown({input:path.join(__dirname,"../web-spa/src/pages/crewNavigation.ts"),external:()=>true});
 const {output}=await bundle.generate({format:"cjs"});
 await bundle.close();
 vm.runInNewContext(output[0].code,{module,exports:module.exports,URLSearchParams});
 const {portalSectionForRoute:section}=module.exports;
 for(const path of ["/","/portal"])assert.equal(section(path),"home");
 for(const path of ["/explore","/adventure","/games","/fortune"])assert.equal(section(path),"home");
 assert.equal(section("/chat"),"learn");assert.equal(section("/teacher/shorts"),"home");
 assert.equal(section("/learn/plan"),"learn");
 assert.equal(section("/me"),"me");
 assert.equal(section("/fortune/purchases"),"me");
 assert.equal(section("/explore/translate"),"me");
 assert.equal(module.exports.portalNavVisit,undefined);
});

test("homepage SSG is deterministic and keeps real guide links beyond the launch viewport",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),deploy=read("scripts/prepare-cloudflare.mjs"),renderer=read("scripts/ssg-renderer.mjs");
 assert.match(page,/getTeacherProfile\(ready\?selectedProfile:"emma"\)/);
 assert.match(page,/target=ready\?savedTarget:"英文"/);
 assert.match(page,/useState<PortalMode>\(isHome\?"free":"course"\)/);
 assert.match(page,/<\/main>\{showShorts&&<div className="vp-home-shorts"[\s\S]*?<\/div>\}\{isHome&&<section className="vp-home-resources"/);
 assert.match(page,/<GuideHub\/>/);
 assert.match(page,/finishPrimaryNavigation\("\/"\)/);
 assert.match(page,/homeDeepLinkDestination\(location.search\)/);
 assert.match(deploy,/"\/":\["src\/pages\/VoicePortalPage.tsx"\]/);
 assert.doesNotMatch(deploy+renderer,/crew-home-shorts-seed|homeShortsSeed/);
});


test("photo-first home SSG contract rejects incomplete renderings and is shared by renderer and publisher",async()=>{
 const {hasPublicHomeShell}=await import("../scripts/ssg-home-shell.mjs");
 const render=read("scripts/ssg-renderer.mjs"),publish=read("scripts/prepare-cloudflare.mjs");
 const fixture='<main class="voice-portal"><header class="vp-header"></header><h1>拍下你眼前的東西，留一句話</h1><button class="vp-home-orb" aria-label="打開相機拍一張"></button><nav class="vp-home-links"><a href="/teacher/live?intent=continue">Chat</a><a href="/chat">Friends</a></nav></main><section class="vp-home-resources"><section class="crew-guide-hub"><a href="/guides/ai-english-speaking/">Guide</a></section></section>'+
  '<nav class="global-nav"></nav><nav class="crew-mobile-dock" data-surface="light"></nav>';
 assert.equal(hasPublicHomeShell(fixture),true);
 const englishFixture=fixture.replace('href="/teacher/live?intent=continue"','href="/en/teacher/live?intent=continue"').replace('href="/chat"','href="/en/chat"');
 assert.equal(hasPublicHomeShell(englishFixture),true,"English localized links keep the public photo-first shell");
 const japaneseFixture=fixture.replace('href="/teacher/live?intent=continue"','href="/ja/teacher/live?intent=continue"').replace('href="/chat"','href="/ja/chat"');
 assert.equal(hasPublicHomeShell(japaneseFixture),true,"other published locales keep the public photo-first shell");
 for(const incomplete of [undefined,"",'<header class="app-header"></header><h1>Old home</h1>',
  ...["voice-portal","vp-header","vp-home-orb","vp-home-links","vp-home-resources","crew-guide-hub","global-nav","crew-mobile-dock",'href="/teacher/live?intent=continue"','href="/chat"','data-surface="light"','href="/guides/ai-english-speaking/"',"拍下你眼前的東西，留一句話"].map(marker=>fixture.replace(marker,"missing"))]){
  // Removing heading text must actually leave an empty heading rather than substitute a word.
  const html=typeof incomplete==="string"?incomplete.replace("<h1>missing</h1>","<h1></h1>"):incomplete;
  assert.equal(hasPublicHomeShell(html),false,html);
 }
 assert.match(render,/path==="\/"\?\s*!hasPublicHomeShell\(html\)/);
 assert.match(render,/path==="\/"\?hasPublicHomeShell\(html\)/);
 assert.match(publish,/path==="\/"\?\s*!hasPublicHomeShell\(page\):!page\|\|!page.includes\("app-header"\)/);
 assert.match(publish,/path==="\/"&&!hasPublicHomeShell\(body\)/);
});


test("home resources are one native mobile disclosure, open at desktop width, without removing SEO links",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<details className="vp-resource-disclosure" ref=\{resources\}>\s*<summary><span>\{copy.resources\}<\/span><Chevron\/><\/summary>/);
 assert.match(page,/<div className="vp-resource-content"><h2>[\s\S]*?<GuideHub\/><\/div>\s*<\/details><footer className="vp-home-footer"/);
 assert.equal((page.match(/<GuideHub\/>/g)||[]).length,1);
 assert.match(page,/const desktop=window.matchMedia\("\(min-width:768px\)"\)/);
 assert.match(page,/const sync=\(\)=>\{disclosure.open=desktop.matches\};\s*sync\(\);/);
 assert.match(page,/desktop.addEventListener\("change",sync\)/);
 assert.match(page,/return\(\)=>desktop.removeEventListener\("change",sync\)/);
 assert.match(css,/@media\(min-width:768px\)\{\.vp-resource-disclosure\[open\]>summary\{display:none\}/);
 assert.match(css,/\.vp-resource-disclosure>summary\{[^}]*min-height:44px/);
 assert.match(css,/\.vp-resource-disclosure>summary:focus-visible/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 for(const copy of Object.values(locales))assert.ok(typeof copy.resources==="string"&&copy.resources.trim());
 // Exercise the actual breakpoint callback, including resize and cleanup.
 const vm=require("node:vm");
 const effect=page.match(/useLayoutEffect\(\(\)=>\{\s*const disclosure=resources.current;([\s\S]*?)\},\[isHome\]\);/);
 assert.ok(effect);
 const body="const disclosure=resources.current;"+effect[1];
 for(const initial of [false,true]){
  const disclosure={open:!initial};
  let listener;
  const desktop={matches:initial,addEventListener(type,cb){assert.equal(type,"change");listener=cb},removeEventListener(type,cb){assert.equal(type,"change");assert.equal(cb,listener);listener=undefined}};
  const cleanup=vm.runInNewContext("(()=>{"+body+"})()",{resources:{current:disclosure},window:{matchMedia(query){assert.equal(query,"(min-width:768px)");return desktop}}});
  assert.equal(disclosure.open,initial);
  disclosure.open=!initial; // Native user toggle survives until the breakpoint changes.
  assert.equal(disclosure.open,!initial);
  desktop.matches=!initial;listener();assert.equal(disclosure.open,!initial);
  desktop.matches=initial;listener();assert.equal(disclosure.open,initial);
  cleanup();assert.equal(listener,undefined);
 }
});


test("portal and ordinary headers share one viewport logo anchor across mobile and desktop",()=>{
 const shared=read("features/shared/design-system.css"),css=read("web-spa/src/pages/voicePortal.css"),desktop=read("web-spa/src/components/desktopNavigation.css"),chrome=read("web-spa/src/components/AppChrome.tsx"),page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(shared,/:root\{--crew-header-width:min\(760px,calc\(100vw - 28px\)\);--crew-header-height:58px;--crew-header-logo-width:103px;--crew-header-logo-height:31px\}/);
 assert.match(shared,/@media\(max-width:620px\)\{:root\{--crew-header-width:min\(760px,calc\(100vw - 20px\)\)\}\}/);
 assert.match(shared,/@media\(max-width:767px\)\{:root\{--crew-header-height:52px;--crew-header-logo-width:88px;--crew-header-logo-height:26px\}\}/);
 assert.match(shared,/@media\(min-width:1100px\)\{:root\{--crew-header-width:min\(1320px,calc\(100vw - 72px\)\)\}\}/);
 assert.match(shared,/\.app-header \.shell\.inner,\.voice-portal \.vp-header\{width:var\(--crew-header-width\);max-width:none;height:var\(--crew-header-height\);min-height:var\(--crew-header-height\);margin-inline:auto\}/);
 assert.match(shared,/\.app-header \.app-wordmark,\.voice-portal \.vp-logo img\{[^}]*width:var\(--crew-header-logo-width\);height:var\(--crew-header-logo-height\)/);
 assert.match(shared,/\.app-header:has\(>\.shell\.inner\)\{padding-top:env\(safe-area-inset-top,0px\)\}/);
 // Fixed header keeps the viewport anchor; reserve exactly its shared height
 // plus the safe area in the portal so the first screen does not shift.
 assert.match(css,/\.vp-header\{[^}]*position:fixed;top:env\(safe-area-inset-top,0px\);inset-inline:0;z-index:40/);
 assert.match(css,/\.voice-portal\{[^}]*padding:calc\(var\(--crew-header-height\) \+ env\(safe-area-inset-top,0px\)\) 0 /);
 assert.match(css,/html:has\(\.voice-portal\)\{[^}]*scroll-padding-top:calc\(var\(--crew-header-height\) \+ env\(safe-area-inset-top,0px\)\)/);
 assert.match(css,/\.vp-header::before\{[^}]*width:100vw;[^}]*background:#070b14;[^}]*pointer-events:none/);
 assert.match(css,/\.vp-content\{width:min\(calc\(100% - 2 \* clamp\(14px,4vw,32px\)\),570px\)/);
 assert.doesNotMatch(css,/\.vp-logo img\{[^}]*width:|\.vp-header\{[^}]*width:/);
 assert.doesNotMatch(desktop,/\.app-header \.shell\.inner\{[^}]*width:/);
 assert.match(chrome,/<div className="shell inner">\{legacyHeader&&!isFortuneDomain\(\)&&<CrewFeatureMenu\/>\}<Link className="app-brand"/);
 assert.match(chrome,/<div className="app-header-actions">\{sharedHeader\?<HeaderControls\/>:<>\{!legacyHeader&&!isFortuneDomain\(\)&&<CrewFeatureMenu\/>\}<LanguageSwitcher\/>/);
 assert.match(chrome,/legacyHeader=import.meta.env.MODE==="tv-compat"/);
 assert.match(page,/<Link to="\/" className="vp-logo"[^>]*><img src="\/brand\/koolo-wordmark-sticker.png" alt="Koolo" width="160" height="56"\/>/);
 assert.match(chrome,/<img className="app-wordmark" src="\/brand\/koolo-wordmark-sticker.png"[^>]*width="160" height="56"\/>/);
 // The full-color sticker wordmark must retain its navy outline, cream and pink on the dark portal.
 assert.doesNotMatch(css,/\.vp-logo(?:\s+img)?\s*\{[^}]*\b(?:-webkit-)?filter\s*:/);
 assert.match(css,/\.vp-logo\{[^}]*min-height:44px/);
});


test("ordinary and dark portal headers use one fixed-size target language and settings control",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),controls=read("web-spa/src/components/HeaderControls.tsx"),css=read("web-spa/src/components/headerControls.css"),portalCss=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<HeaderControls dark=\{!isHome\} disabled=\{launching\} motion=\{\{paused,onToggle:\(\)=>setPaused\(value=>!value\),enableLabel:copy.motionOn,disableLabel:copy.motionOff\}\}\/>/);
 assert.match(chrome,/sharedHeader=!legacyHeader&&!isFortuneDomain\(\)&&product!=="fortune"&&!headerAction/);
 assert.match(chrome,/sharedHeader\?<HeaderControls\/>/);
 assert.doesNotMatch(page+portalCss,/vp-header-tools|vp-language-code|vp-settings-panel/);
 assert.match(controls,/data-surface=\{dark\?"dark":"light"\}/);
 assert.match(controls,/ready\?savedTarget:"英文"/);
 assert.match(controls,/onChange=\{event=>setTarget\(event.currentTarget.value\)\}/);
 assert.match(controls,/disabled=\{disabled\}/);
 assert.match(controls,/aria-label=\{t\("learn.targetLabel"\)\} title=\{t\("learn.targetLabel"\)\}/);
 assert.match(controls,/<details className="crew-header-settings">/);
 assert.match(controls,/<LanguageSwitcher\/>\s*<Link className="crew-header-settings-link" to="\/settings">/);
 assert.match(controls,/<div className="crew-header-desktop-features"><CrewFeatureMenu\/><\/div>/);
 assert.match(css,/\.crew-header-controls\{[^}]*gap:6px;flex:none/);
 assert.match(css,/\.crew-header-target,\.crew-header-settings>summary\{[^}]*height:44px;min-height:44px/);
 assert.match(css,/\.crew-header-target\{[^}]*width:94px/);
 assert.match(css,/\.crew-header-settings>summary\{width:44px/);
 assert.match(css,/\.crew-header-target:focus-within/);
 assert.match(css,/@media\(max-width:767px\)\{\.crew-header-desktop-features\{display:none\}/);
 // The dark override may change tokens, not geometry.
 const dark=css.match(/\.crew-header-controls\[data-surface="dark"\]\{([^}]+)\}/)?.[1];
 assert.ok(dark);assert.ok(dark.split(";").filter(Boolean).every(decl=>decl.trim().startsWith("--ch-")));
 assert.doesNotMatch(read("web-spa/src/i18n/LanguageSwitcher.tsx"),/setTargetLanguage/);
});


test("portal mode changes reserve description and lesson space without moving the launch rail",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 const rail=page.indexOf('className="vp-launch-rail"'),dots=page.indexOf('className="vp-launch-dots"'),lesson=page.indexOf('<p className="vp-next-lesson">');
 assert.ok(rail>=0&&rail<dots&&dots<lesson,"lesson hint follows the launch rail and dots");
 assert.match(page,/<p className="vp-next-lesson">\{mode==="course"&&english&&next\?<>{t\(next.review\?"course.review":"course.nextLesson"\)} · \{next.title\}<\/>:null\}<\/p>/);
 assert.equal((page.match(/className="vp-next-lesson"/g)||[]).length,1);
 assert.match(css,/\.vp-next-lesson\{[^}]*flex:none;block-size:3em;[^}]*line-height:1\.5;[^}]*overflow-y:auto/);
 assert.match(page,/<div className="vp-mode-descriptions">\{MODES.map\(item=><p key=\{item.id\} data-active=\{mode===item.id\} aria-hidden=\{mode!==item.id\}>\{copy.modes\[item.id\].description\}<\/p>\)\}<\/div>/);
 assert.match(css,/\.vp-mode-descriptions\{display:grid;min-width:0\}/);
 assert.match(css,/\.vp-mode-descriptions p\{grid-area:1\/1;align-self:center;visibility:hidden\}/);
 assert.match(css,/\.vp-mode-descriptions p\[data-active="true"\]\{visibility:visible\}/);
});


test("home teacher picker loads silently without changing other loading states",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(page,/\{picker&&<Suspense fallback=\{null\}><TeacherProfilePicker onClose=\{\(\)=>setPicker\(false\)\}\/>/);
 assert.match(page,/const TeacherProfilePicker=lazy\(/);
 assert.match(page,/item.id==="course"&&preparing\?common\("loading"\)/);
});


test("an explicit voice launch skips duplicate Start without replaying on reload or bypassing resume and guest verification",()=>{
 const source=read("web-spa/src/live/useVoiceEntryStart.ts"),teacher=read("web-spa/src/teacher/LivePage.tsx"),reading=read("web-spa/src/teacher/PronunciationPage.tsx"),guest=read("web-spa/src/live/GuestLiveStarter.tsx");
 assert.match(teacher,/useVoiceEntryStart\(live,!confirmStart&&!room&&!homePhoto\.file\)/);
 assert.match(reading,/useVoiceEntryStart\(live,false,\(\)=>\{prepareNewReading\(\);board.reset\(\)\}\)/);
 for(const page of [teacher,reading])assert.match(page,/autoStart=\{autoStart\}(?: confirmStart=\{confirmStart\})? onGrant=/);
 assert.match(teacher,/<ResumeGate live=\{live\}>/);
 const stripped=require("node:module").stripTypeScriptTypes(source);
 const hook=stripped.slice(stripped.indexOf(" const location=useLocation()"),stripped.lastIndexOf("\n}"));
 const run=new Function("useLocation","useNavigationType","useRef","useCallback","useEffect","useMemo","geminiKey","document","window","state","resumePending","start","legacy","prepare",hook);
 for(const [nav,marked,key,blocked,legacy,expected] of [["PUSH",true,true,false,false,1],["POP",true,true,false,false,0],["PUSH",false,true,false,false,0],["PUSH",true,true,true,false,0],["PUSH",true,false,false,false,0],["POP",false,true,false,true,0]]){
  let starts=0,timer,visibility="hidden",listener;
  const doc={get visibilityState(){return visibility},addEventListener(_name,fn){listener=fn},removeEventListener(){listener=undefined}};
  const claim=run(()=>({state:{startVoice:marked}}),()=>nav,value=>({current:value}),fn=>fn,fn=>fn(),fn=>fn(),()=>key?"key":"",doc,{setTimeout(fn){timer=fn;return 1},clearTimeout(){}}, "idle",blocked,()=>{starts++},legacy,undefined);
  timer?.();assert.equal(starts,0,"hidden tabs never start");visibility="visible";listener?.();listener?.();assert.equal(starts,expected);
  if(expected===1&&marked)assert.equal(claim(),false,"intent cannot be replayed");
 }
 const a=guest.indexOf(' useEffect(()=>{\n  if(phase!=="ready"||wordGame||!autoStart||paidStart||confirmStart)return;'),z=guest.indexOf("\n // Only the dedicated paid-enabled",a);
 assert.ok(a>=0&&z>a);
 const grant=new Function("useEffect","phase","wordGame","autoStart","paidStart","confirmStart","teacherDirect","autoEntry","setAutoEntry","verificationRequired","challenge","document","busy","begin",guest.slice(a,z));
 for(const [phase,paid,verify,expected] of [["ready",false,false,1],["checking",false,false,0],["ready",true,false,0],["ready",false,true,0],["error",false,false,0],["exhausted",false,false,0]]){
  let starts=0,claimed=false,listener,visibility="hidden";
  grant(fn=>fn(),phase,false,()=>{if(claimed)return false;claimed=true;return true},paid,false,false,false,()=>{},verify,"",{get visibilityState(){return visibility},addEventListener(_name,fn){listener=fn},removeEventListener(){}},{current:false},()=>{starts++});
  assert.equal(starts,0);visibility="visible";listener?.();listener?.();assert.equal(starts,expected);
 }
});


test("launch expands the same glass orb from its current center and fades the home chrome with synchronized navigation",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css"),orb=read("web-spa/src/pages/VoicePortalOrb.tsx");
 assert.match(page,/<div className="vp-orb-stage"><VoicePortalOrb motion=\{!paused&&visible&&!launching\}\/\><\/div>/);
 assert.equal((page.match(/<VoicePortalOrb /g)||[]).length,1,"reuse the mounted orb");
 assert.doesNotMatch(page+css,/vp-warp|repeating-conic-gradient/,"no separate tunnel overlay");
 assert.match(orb,/viewBox="0 0 360 320"/);
 assert.match(orb,/<GlassCurves motion=\{motion\}\/>/);
 assert.match(css,/\.vp-orb-stage\{position:relative;[^}]*aspect-ratio:360\/320/);
 assert.match(css,/\.voice-portal\[data-launching="true"\]\[data-motion="on"\] \.vp-orb-stage\{z-index:2;transform-origin:center;animation:vp-glass-open \.45s cubic-bezier\(\.25,\.1,\.55,1\) both\}/);
 assert.match(css,/\.voice-portal\[data-launching="true"\] \.vp-orb \*\{animation-play-state:paused\}/);
 assert.match(css,/@keyframes vp-glass-open\{0%\{transform:scale\(1\);opacity:1\}45%\{transform:scale\(2\.2\);opacity:1\}80%\{opacity:\.8\}100%\{transform:scale\(7\);opacity:0\}\}/);
 assert.match(css,/\.voice-portal\[data-launching="true"\]\[data-motion="on"\] :is\(\.vp-header,\.vp-intro,\.vp-teacher-switch,\.vp-launch-rail,\.vp-launch-dots,\.vp-next-lesson,\.vp-status,\.vp-space\)\{animation:vp-launch-fade \.45s ease-out both\}/);
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)\{\s*body:has\(\.voice-portal\[data-launching="true"\]\[data-motion="on"\]\) :is\(\.crew-mobile-dock,\.global-nav\)\{animation:vp-launch-fade \.45s ease-out both\}/);
 assert.match(css,/@keyframes vp-launch-fade\{from\{opacity:1\}65%,100%\{opacity:0\}\}/);
 assert.match(css,/\.vp-status\{position:absolute;/);
 assert.match(page,/const WARP_MS=450;/);
 const duration=Number(page.match(/const WARP_MS=(\d+);/)[1]);
 for(const layer of ["vp-glass-open","vp-launch-fade"]){
  const timings=[...css.matchAll(new RegExp("animation:"+layer+" ([\\d.]+)s ","g"))];
  assert.ok(timings.length,layer);
  for(const timing of timings)assert.equal(Number(timing[1])*1000,duration,layer+" must finish at navigation");
 }
 assert.match(page,/if\(paused\|\|motionRestricted\(\)\|\|!visible\)\{go\(\);return\}/);
 assert.match(page,/timer.current=window.setTimeout\(go,WARP_MS\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.voice-portal \*,\.voice-portal \*:before,\.voice-portal \*:after\{animation:none!important;transition:none!important\}\}/);
});

test("portal glass controls keep touch targets and readable labels for both actions",()=>{
 const css=read("web-spa/src/pages/voicePortal.css");
 assert.match(css,/\.vp-teacher-switch\{[^}]*min-height:44px;[^}]*border:1px solid transparent;[^}]*background:transparent/);
 assert.match(css,/\.voice-portal \.vp-teacher-avatar\{[^}]*width:38px;height:38px/);
 assert.match(css,/\.vp-launch-rail\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.voice-portal \.vp-start\{[^}]*min-height:64px;[^}]*color:#edf5ff/);
 assert.match(css,/\.voice-portal \.vp-start\[aria-current="true"\]\{[^}]*color:#edf5ff/);
 assert.match(css,/\.vp-launch-dots i\{width:13px;height:3px/);
 assert.match(css,/\.vp-launch-dots i\[data-active="true"\]\{background:var\(--vp-primary\)\}/);
 // The brightest endpoint of any palette still has WCAG AA contrast.
 const luminance=rgb=>rgb.map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const rgb=hex=>hex.match(/.{2}/g).map(n=>parseInt(n,16));
 const base=rgb("182236"),foreground=rgb("edf5ff");
 const brightest=base.map(n=>n*.76+255*.24);
 assert.ok((luminance(foreground)+.05)/(luminance(brightest)+.05)>=4.5);
});

test("portal labels its practice language and identifies an assessment destination without changing routes",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.ok(page.includes('copy.teacher.split(" · ")[0]} {targetCode}'));
 assert.ok(page.includes('t("learn.targetLabel")+" "+targetCode'));
 assert.match(page,/const targetCode=\(TARGET_LANGUAGES.find\(lang=>lang.value===target\)\|\|TARGET_LANGUAGES\[0\]\).code.toUpperCase\(\)/);
 assert.ok(page.includes('choice==="course"&&english&&next?.review?t("course.review")'));
 assert.ok(page.includes('aria-label={modeLabel(item.id,"start")}'));
 assert.ok(page.includes('next?.href||"/learn/plan"'));
});

test("the public home removes secondary promotions while keeping their destinations available",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css"),shared=read("web-spa/src/pages/HomeProductLinks.tsx");
 assert.match(read("web-spa/src/App.tsx"),/<Route path="\/" element=\{<VoicePortalPage\/>\}\/>/);
 assert.doesNotMatch(page,/vp-free-key-ribbon|freeKeyGuideHref|explore\?mirror=1&topic=daily/);

 assert.match(shared,/export function freeKeyGuideHref\(language:string\)/);
 assert.match(shared,/const guide="\/guides\/gemini-key-for-ai-practice\/"/);
 assert.match(shared,/return localePrefix\(locale\)\+guide/);
 assert.match(css,/\.vp-orb-stage\{[^}]*pointer-events:none/);
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 assert.equal(locales["zh-TW"].modes.course.label,"今日練習");
 assert.equal(locales["zh-TW"].modes.free.label,"跟 AI 說英文");
 assert.equal(locales["zh-TW"].quickChat,"直接開聊");
 assert.doesNotMatch(page,/isHome&&choice==="free"\?copy.quickChat/);
 assert.match(page,/<Link to=\{TEACHER\} state=\{\{\.\.\.portalState\("free"\),startVoice:true\}\}/);
 assert.match(page,/const TEACHER="\/teacher\/live\?intent=continue"/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-orb\{[^}]*width:clamp/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-links a\{[^}]*min-height:44px/);
 assert.doesNotMatch(page,/\{isHome&&<div className="vp-launch-rail"/);
 assert.match(page,/\{!isHome&&<div className="vp-launch-dots"/);
 for(const value of Object.values(locales)){
  assert.ok(value.modes.course.label&&value.modes.free.label&&value.quickChat);
   assert.equal(value.modes.course.label,value.modes.course.start);
   assert.equal(value.modes.free.label,value.modes.free.start);
 }
});

test("homepage resource links stay in SSG markup without extending the visible page",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/<section className="vp-home-resources"/);
 assert.match(page,/<GuideHub\/>/);
 assert.match(css,/\.vp-home-resources\{display:none\}/);
 assert.match(page,/<nav className="vp-home-links"/);
});

test("3D voice orb keeps the glass fallback and follows shared call and motion lifecycle",()=>{
 const home=read("web-spa/src/pages/VoicePortalOrb.tsx");
 const dock=read("web-spa/src/friends/FriendCallControls.tsx");
 const layer=read("web-spa/src/components/VoiceOrb.tsx");
 const gl=read("web-spa/src/components/renderOrb.ts");
 assert.ok(home.includes("{!ready&&<GlassCurves motion={motion}/>}"));
 assert.ok(home.includes("<VoiceOrb motion={motion} onReady={setReady}/>"));
 assert.ok(dock.includes('const phase=live.rejoining?"waiting":!ready?"inactive"'));
 assert.ok(dock.includes("(live.rejoining||ready&&live.micEnabled)&&!live.muted&&(!dock?.expanded||recording)&&<VoiceOrb phase={orbPhase} observe={live.observeOutputLevel} observeInput={live.observeInputLevel}/>"));
 assert.ok(layer.includes('mode.current==="recording"?input:0'));
 assert.ok(layer.includes('stopInput?.()'));
 assert.ok(gl.includes('getContext("webgl2"'));
 assert.ok(gl.includes("gl.deleteProgram(program)"));
 for(const marker of ['import("./renderOrb")','prefers-reduced-motion','document.hidden','observer.disconnect()','webglcontextlost','cancelAnimationFrame(frame)','stopMeter?.()','renderer?.dispose()','pointerEvents:call?"none":"auto"','setPointerCapture(pointer)'])assert.ok(layer.includes(marker),marker);
 assert.doesNotMatch(layer+gl,/AudioContext|getUserMedia|setInterval/);
});

test("home keeps the first-sentence route available without repeating its onboarding entry",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css"),sentence=read("web-spa/src/pages/firstSentenceData.ts"),profile=read("web-spa/src/pages/PrescriptionCard.tsx"),app=read("web-spa/src/App.tsx");
 const copy=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/homePhoto.json")).homeOrb;
 assert.equal(copy.title,"眼前這個，英文怎麼說？");
 assert.equal(copy.teacher,"跟老師練習");
 assert.equal(copy.friend,"和朋友聊天");
 assert.equal(copy.casual,"輕鬆聊日常");
 assert.match(page,/眼前這個，\$\{target\}怎麼說？/);
 assert.match(page,/<strong>\{profile.name\}<\/strong><small>\{homePhoto\("homeOrb.teacher"\)/);
 assert.match(page,/homePhoto\("homeOrb.friend"\)/);
 assert.match(page,/homePhoto\("homeOrb.casual"\)/);
 assert.match(page,/homePhoto\("photoEntry.tasks."\+idea\)/);
 assert.doesNotMatch(page,/想直接開口？|vp-home-choice-title|homeIdeas/);
 assert.doesNotMatch(page,/FirstSentenceEntry|繼續練你的第一句|眼前東西|聽得懂說不出/);
 assert.doesNotMatch(css,/\.vp-first/);
 assert.match(app,/first-sentence/);
 assert.doesNotMatch(page,/開口處方/);
 assert.doesNotMatch(css,/\.vp-home-choice-title|home-idea-cycle/);
 assert.match(css,/\.vp-home-link-copy/);
 assert.match(sentence,/title:"你的口說練習方式"/);
 assert.doesNotMatch(profile,/開口處方/);
});

test("home photo prompts and conversation choices are localized without an automatic carousel",()=>{
 const locales=JSON.parse(read("web-spa/src/pages/voicePortalLocales.json"));
 for(const language of Object.keys(locales)){
  const {homeOrb,photoEntry}=JSON.parse(read("web-spa/src/i18n/locales/"+language+"/homePhoto.json"));
  for(const key of ["gallery","teacher","friend","casual","practice"])assert.ok(homeOrb[key]?.trim(),language+"/"+key);
  for(const key of ["day1","day4","day5","day3"])assert.ok(photoEntry.tasks[key]?.trim(),language+"/"+key);
 }
 const page=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(page,/idea&&!orbCue.*homePhoto\("homeOrb.subtitle"\)/);
 assert.match(page,/className="vp-home-gallery-link".*<input type="file" accept="image\/\*" onChange/);
});
