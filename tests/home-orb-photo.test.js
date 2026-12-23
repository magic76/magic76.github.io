const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");

test("home is photo-first and keeps direct chat and learning links",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),css=read("web-spa/src/pages/voicePortal.css");
 assert.match(page,/homePhoto\("homeOrb\.title"\)/);assert.match(page,/homePhoto\("homeOrb\.subtitle"\)/);
 assert.match(page,/className="vp-home-orb"[^>]+aria-label=\{homePhoto\("homeOrb\.openCamera"\)\}/);
 assert.match(page,/<Link to=\{TEACHER\} state=\{\{\.\.\.portalState\("free"\),startVoice:true\}\}/);
 assert.match(page,/<Link to="\/learn" onClick=\{\(\)=>trackUsageEvent\("home_entry_click","learn"\)\}/);
 assert.match(page,/trackUsageEvent\("home_entry_click","learn"\)/);
 assert.match(page,/homeDeepLinkDestination\(location\.search\)/);assert.match(page,/schedulePrimaryRouteWarmup\(\(\)=>warmAdjacentPrimaryRoutes\("\/"\),"\/"\)/);
 assert.match(page,/if\(isHome\)document\.title=common\("seo\.home"\)/);
 assert.match(page,/<HeaderControls dark=\{!isHome\}/);
 assert.match(page,/\{isHome\?<[\s\S]*?<\/div>:<div className="vp-orb-stage"><VoicePortalOrb/);
 assert.match(page,/!isHome&&<div className="vp-launch-rail"/);assert.match(page,/showShorts=location\.pathname/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-orb>svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.match(css,/\.voice-portal\[data-home="true"\] \.vp-home-orb\{[^}]*width:clamp/);
 assert.match(css,/min-height:44px/);assert.match(css,/home-orb-breathe/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.voice-portal\[data-home="true"\] \.vp-home-orb\{animation:none\}\}/);
});

test("camera and polaroid code load after the home orb is activated",()=>{
 const page=read("web-spa/src/pages/VoicePortalPage.tsx"),photo=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.match(page,/const HomePhotoNote=lazy\(\(\)=>import\("\.\/PhotoNoteClass"\)/);
 assert.match(page,/captureMounted&&<Suspense fallback=\{null\}><HomePhotoNote/);
 assert.match(page,/setCaptureMounted\(true\);setCaptureRequest\(value=>value\+1\)/);
 assert.match(page,/motionEnabled=\{!paused&&visible\}/);
 assert.match(photo,/openRequest=0,motionEnabled=true/);assert.match(photo,/if\(openRequest>lastOpenRequest\.current\)/);
 assert.match(photo,/getUserMedia\(\{video:\{facingMode:\{ideal:facing\}/);
 assert.match(photo,/const stop=\(\)=>\{if\(stream\.current&&stream\.current!==shared\)\{stream\.current\.getTracks\(\)\.forEach\(track=>track\.stop\(\)\)/);
 assert.match(photo,/cameraError&&<div className="photo-note-class-fallback"/);assert.match(photo,/capture="environment"/);
 assert.match(photo,/saveShot\(\{owner,file:draft\.file,time:draft\.time,token:draft\.token\}\)/);
 assert.match(photo,/stageHomePhoto\(draft\.file/);assert.match(photo,/navigate\(HOME_PHOTO_ROUTE/);
 assert.match(photo,/localStorage\.setItem\(pendingKey,JSON\.stringify\(record\)\)/);
 assert.match(css,/photo-note-class-review-polaroid/);assert.match(css,/photo-note-class-stamp/);
 assert.match(css,/home-orb-open/);assert.match(css,/home-orb-close/);assert.match(css,/data-motion="off"/);
 assert.match(css,/photo-note-class-camera-controls \.photo-note-class-shutter\{width:72px;height:72px/);
 assert.match(css,/\.photo-note-class-camera svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
});

test("home photo copy is localized as strings in every UI locale",()=>{
 for(const locale of ["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-CN","zh-TW"]){
  const homePhoto=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/homePhoto.json`));
  for(const key of ["title","subtitle","openCamera","chat","learn"]){const value=homePhoto.homeOrb?.[key];assert.equal(typeof value,"string",`${locale}/${key}`);assert.ok(value.trim(),`${locale}/${key}`)}
 }
});
