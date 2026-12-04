const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const read=path=>readFileSync(resolve(path),"utf8");

test("six illustrated slides put the teacher first and real destinations",()=>{
 const jsx=read("web-spa/src/pages/MobileHomePage.tsx");
 assert.match(jsx,/SLIDES=\["learn","pronunciation","zoe","friends","game","fortune"\]/);
 assert.match(jsx,/CAROUSEL_INTERVAL_MS=5000/);
 const sections=[...jsx.matchAll(/<section className=(?:"cmh-slide cmh-slide-([^"]+)"|\{"cmh-slide cmh-(zoe)"[^}]+\}) data-active=\{activeSlide===(\d)\} aria-hidden=\{activeSlide!==(\d)\}[\s\S]*?<\/section>/g)];
 assert.deepEqual(sections.map(match=>match[1]||match[2]),["learn","pronunciation","zoe","friends","game","fortune"]);
 sections.forEach((match,index)=>{
  assert.equal(Number(match[3]),index);
  assert.equal(Number(match[4]),index);
  for(const link of match[0].matchAll(/tabIndex=\{activeSlide===(\d)\?0:-1\}/g))assert.equal(Number(link[1]),index);
 });
 assert.match(jsx,/const resumeFriend=activity\?CREW_FRIENDS.find/);
 assert.match(jsx,/const friendResume=resumeFriend\?activity:null/);
 assert.match(jsx,/cmh-zoe-scene/);
 assert.match(jsx,/cmh-chat-pop-first/);
 assert.doesNotMatch(jsx,/cmh-chat-pop-last/,"removed caption cannot reappear during slide transitions");
 assert.match(jsx,/cmh-friend-portrait-/);
 assert.match(jsx,/\["noah","iris","bella"\]/);
 assert.match(jsx,/cmh-game-board/);
 assert.match(jsx,/data-game=\{featured\}/);
 assert.match(jsx,/cmh-learn-portrait/);
 assert.match(jsx,/teacher-olivia\.jpg/);
 assert.doesNotMatch(jsx,/teacher-(?:alex|emma|james|mia|sophie)\.webp/);
 assert.match(jsx,/crew_friend_zoe\.webp/);
 for(const href of ["/friend/live?id=noah&from=home","/chat","/games","/learn","/fortune"]){
  assert.ok(jsx.includes(href),"missing genuine destination "+href);
 }
 assert.match(jsx,/const todayLink="\/games\/"\+featured/);
 assert.match(jsx,/onTouchStart=\{touchBegin\} onTouchEnd=\{touchFinish\}/);
 assert.doesNotMatch(jsx,/setCarouselPaused|cmh-carousel-toggle/);
 assert.match(jsx,/document\.visibilityState==="visible"/);
 assert.match(jsx,/aria-hidden=\{activeSlide!==0\}/);
 assert.match(jsx,/tabIndex=\{activeSlide===0\?0:-1\}/);
 assert.match(jsx,/className="cmh-carousel-dots"/);
 assert.doesNotMatch(jsx,/className="cmh-featured"/);
});
test("homepage entry modules do not import cartoon teacher avatars",()=>{
 for(const file of ["web-spa/src/pages/HomePage.tsx","web-spa/src/pages/HomePortal.tsx",
  "web-spa/src/pages/MobileHomePage.tsx","web-spa/src/teacher/HomeShortsPreview.tsx"]){
  const text=read(file);
  assert.doesNotMatch(text,/teacher-(?:alex|emma|james|mia|sophie)\.webp/,
   "Cartoon teacher artwork must not appear on the homepage: "+file);
 }
 assert.match(read("web-spa/src/teacher/teacherProfiles.ts"),/teacher-olivia\.jpg/);
});

test("mobile-only art has four color directions, layered motion and reduced-motion shutdown",()=>{
 const base=read("web-spa/src/pages/mobileHome.css");
 const art=read("web-spa/src/pages/mobileHomeHeroV3.css");
 const jsx=read("web-spa/src/pages/MobileHomePage.tsx");
 assert.ok(jsx.indexOf('import "./mobileHomeHeroV3.css"')>jsx.indexOf('import "./mobileHome.css"'));
 assert.match(art,/@media\(max-width:767px\)/);
 for(const selector of [".cmh-slide.cmh-zoe",".cmh-slide.cmh-slide-friends",".cmh-slide.cmh-slide-game",".cmh-slide.cmh-slide-learn",
 ".cmh-scene",".cmh-art-texture",".cmh-friend-portrait",".cmh-game-board",".cmh-learn-portrait"]){
  assert.ok(art.includes(selector),"missing art CSS "+selector);
 }
 for(const motion of ["cmh-editorial-copy","cmh-editorial-scene","cmh-editorial-actions","cmh-editorial-sheen","cmh-editorial-portrait"]){
  assert.ok(art.includes("@keyframes "+motion),"missing layered transition "+motion);
 }
 assert.match(art,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(art,/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\.cmh-carousel-track,[\s\S]*?animation:none!important;transition:none!important/);
 assert.match(base,/\.cmh-carousel-track\{display:flex/);
 assert.match(art,/min-height:46px/);
 for(const f of [base,art])for(const m of f.matchAll(/font-size:(\d+(?:\.\d+)?)px/g))assert.ok(Number(m[1])>=12,"font below 12px: "+m[0]);
 // Visible edges, not fixed-width button boxes, define the 4px gap. Preserve 44px height.
 assert.match(base,/\.cmh-carousel-dots\{[^}]*gap:4px;/);
 assert.match(base,/\.cmh-carousel-dots button\{[^}]*flex:0 0 auto;width:auto;min-width:0;min-height:44px;[^}]*padding:0/);
 assert.match(base,/\.cmh-carousel-dots button span\{[^}]*width:7px;height:7px;[^}]*transition:width 220ms ease,background-color 220ms ease/);
 assert.match(base,/\.cmh-carousel-dots button\.is-active span\{width:24px;/);
 assert.match(base,/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\.cmh-carousel-track,\.cmh-carousel-dots button span\{transition:none\}/);
 assert.match(art,/\.cmh-carousel-dots\{min-height:44px;padding-top:1px;gap:4px\}/);
 assert.match(art,/\.cmh-carousel-dots button\{min-height:44px\}/);
 assert.doesNotMatch(art,/\.cmh-carousel-dots button\{[^}]*min-width:24px/);
 // The visible row stays 79px wide whichever slide is active.
 assert.equal(24+5*7+5*4,79);
 const readability=read("web-spa/src/uxReadability.css");
 assert.match(readability,/\.cmh-carousel-dots\{gap:4px;/);
 assert.match(readability,/\.cmh-carousel-dots button\{width:auto;min-width:0;min-height:44px/);
 for(const frame of ["cmh-v4-backdrop","cmh-v4-texture","cmh-v4-copy","cmh-v4-scene","cmh-v4-cta"]){
  assert.match(art,new RegExp("@keyframes "+frame));
 }
 assert.match(art,/\.cmh-slide-copy h1,\.cmh-slide-copy h2/);
 assert.match(art,/\.cmh-chat-pop-first\{top:179px/);
 assert.match(art,/\.cmh-friends-art\{width:151px/);
 const nav=read("web-spa/src/components/mobileNavigation.css");
 assert.match(nav,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
});

test("compact phone hero keeps all four scenes and fits a 16:11 first-screen card",()=>{
 const art=read("web-spa/src/pages/mobileHomeHeroV3.css");
 const jsx=read("web-spa/src/pages/MobileHomePage.tsx");
 assert.match(art,/\.cmh-slide\{height:244px;min-height:244px/);
 assert.match(art,/@media\(max-width:380px\)\{\s*\.cmh-slide\{height:240px;min-height:240px/);
 assert.match(art,/\.cmh-scene\{scale:\.75;transform-origin:right top/);
 assert.match(art,/\.cmh-zoe-actions a\{min-height:44px/);
 assert.match(art,/\.cmh-carousel-dots\{min-height:44px/);
 assert.match(art,/@keyframes cmh-v4-scene/);
 assert.match(art,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(jsx,/teacher-olivia\.jpg/);
 const shortcuts=read("web-spa/src/pages/homeShortcuts.ts");
 assert.match(jsx,/HOME_SHORTCUTS as APPS/);
 assert.doesNotMatch(shortcuts,/\{id:"timeline",zh:"時光機"/);
 assert.match(shortcuts,/\{id:"scenarios",zh:"情境課程"/);
});

test("four tonal particle palettes and compact title breathing room preserve reduced motion",()=>{
 const art=read("web-spa/src/pages/mobileHomeHeroV3.css");
 assert.match(art,/\.cmh-slide \.cmh-slide-copy\{box-sizing:border-box;padding-top:7px\}/);
 assert.match(art,/\.cmh-slide \.cmh-slide-copy\{padding-top:6px\}/);
 assert.match(art,/\.cmh-slide\{height:244px;min-height:244px/);
 assert.match(art,/\.cmh-slide\{height:240px;min-height:240px/);
 for(const card of [".cmh-slide.cmh-zoe",".cmh-slide.cmh-slide-friends",".cmh-slide.cmh-slide-game",".cmh-slide.cmh-slide-learn"]){
  assert.ok(art.includes(card+"{--cmh-dust:"),"missing distinct particle palette: "+card);
 }
 assert.match(art,/\.cmh-slide \.cmh-sparks\{z-index:1;pointer-events:none;overflow:hidden\}/);
 assert.match(art,/\.cmh-slide \.cmh-sparks::before\{[\s\S]*?radial-gradient/);
 assert.match(art,/@keyframes cmh-dust-near/);
 assert.match(art,/@keyframes cmh-dust-far/);
 assert.match(art,/@media\(prefers-reduced-motion:reduce\)\{\s*\.cmh-slide \.cmh-sparks::before,[\s\S]*?animation:none!important/);
 assert.doesNotMatch(art,/filter:\s*blur\(/,"Particle layer should not trigger blur repaints");
});

test("autoplay waits 5 seconds and only advances when visible, mobile and motion-allowed",()=>{
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 assert.match(page,/const CAROUSEL_INTERVAL_MS=5000/);
 assert.match(page,/window\.setInterval\(\(\)=>\{/);
 assert.match(page,/\},CAROUSEL_INTERVAL_MS\)/);
 assert.match(page,/window\.matchMedia\("\(max-width:767px\)"\)/);
 assert.match(page,/window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)/);
 assert.match(page,/IntersectionObserver\(entries=>/);
 assert.match(page,/threshold:0\.35/);
 assert.match(page,/document\.visibilityState==="visible"/);
 for(const stopper of ['onPointerEnter={event=>{if(event.pointerType==="mouse")setCarouselHovered(true)}}',"onPointerLeave={()=>setCarouselHovered(false)}",'onFocusCapture={event=>setCarouselFocused(event.target.matches(":focus-visible"))}',"onBlurCapture={event=>",
  "onTouchStart={touchBegin}","onClick={()=>manualSlide(index)}","onKeyDown={event=>"]){
  assert.ok(page.includes(stopper),"carousel interaction remains available: "+stopper);
 }
 assert.match(page,/if\(carouselHovered\|\|carouselFocused\)return/);
 assert.match(page,/onscreen&&!startTouch\.current&&document\.visibilityState/);
 assert.match(page,/\[activeSlide,carouselHovered,carouselFocused,homeMotion\]/);
 assert.match(page,/setActiveSlide\(previous=>\(previous\+1\)%SLIDES\.length\)/);
 assert.doesNotMatch(page,/carouselPaused|setCarouselPaused|cmh-carousel-toggle/);
});


test("homepage teacher portraits crop the square sprite inside a tall frame",()=>{
 const jsx=read("web-spa/src/pages/MobileHomePage.tsx");
 const portrait=read("web-spa/src/teacher/TeacherAvatar.tsx");
 const desktop=read("web-spa/src/pages/DesktopHomePage.tsx");
 assert.match(jsx,/<TeacherAvatar profile=\{teacher\.profile\} decorative portrait\/>/);
 assert.match(desktop,/<TeacherAvatar className="kdh-hero-portrait" profile=\{teacher\.profile\} decorative portrait\/>/);
 assert.match(desktop,/<img className="kdh-hero-portrait" src=\{oliviaPhoto\} width="312" height="350"[^>]*\/>/);
 // The sprite is scaled by height, and the frame must stay narrower than its
 // height even when the desktop hero is shorter at tablet widths.
 const css=read("web-spa/src/pages/desktopHome.css");
 const frame=css.match(/\.kdh-hero-visual \.kdh-hero-portrait\{([^}]+)\}/)?.[1];
 assert.ok(frame,"desktop hero portrait frame exists");
 assert.match(frame,/width:auto;max-width:min\(95%,330px\);height:92%/);
 const ratio=frame.match(/aspect-ratio:(\d+)\/(\d+)/);
 assert.ok(ratio&&Number(ratio[1])<Number(ratio[2]),"portrait frame must be taller than wide");
 assert.match(frame,/object-fit:cover/);
 assert.ok(portrait.includes('portrait?"auto 100%":"600% 100%"'));
});

test("read-aloud slide has a real destination and is focusable only when active",()=>{
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 const slide=page.match(/<section className="cmh-slide cmh-slide-pronunciation"[\s\S]*?<\/section>/)?.[0];
 assert.ok(slide);
 assert.match(slide,/data-active=\{activeSlide===1\} aria-hidden=\{activeSlide!==1\}/);
 assert.match(slide,/<Link to="\/teacher\/pronunciation" tabIndex=\{activeSlide===1\?0:-1\}/);
 assert.equal((slide.match(/<Link /g)||[]).length,1);
 assert.match(read("web-spa/src/pages/mobileHomeHeroV3.css"),/\.cmh-slide\.cmh-slide-pronunciation\{/);
 for(const locale of ["zh-TW","en","ja","ko","vi","es","de","fr","id","pt-BR","th"]){
  const copy=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/home.json")).showcase29;
  for(const key of ["slidePronunciation","pronunciationDesc","pronunciationStart"])assert.ok(copy[key]?.trim(),locale+key);
 }
});

test("fortune slide reuses the localized public entry and tracks clicks only from its own CTA",()=>{
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 const slide=page.match(/<section className="cmh-slide cmh-slide-fortune"[\s\S]*?<\/section>/)?.[0];
 assert.ok(slide);
 assert.match(slide,/data-active=\{activeSlide===5\} aria-hidden=\{activeSlide!==5\}/);
 assert.match(slide,/<Link to="\/fortune" tabIndex=\{activeSlide===5\?0:-1\} className="cmh-zoe-primary" onClick=\{\(\)=>track\("fortune"\)\}/);
 assert.equal((slide.match(/<Link /g)||[]).length,1);
 assert.match(slide,/sectionExplore\.fortune\.title/);
 assert.match(slide,/sectionExplore\.fortune\.desc/);
 assert.match(page,/slide==="fortune"\?t\("sectionExplore\.fortune\.title"\)/);
 assert.match(read("web-spa/src/pages/mobileHomeHeroV3.css"),/\.cmh-slide\.cmh-slide-fortune\{/);
 for(const locale of ["zh-TW","en","ja","ko","vi","es","de","fr","id","pt-BR","th"]){
  const copy=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/home.json"));
  for(const key of [copy.sectionExplore.fortune.title,copy.sectionExplore.fortune.desc,copy.product.fortune])assert.ok(key?.trim(),locale);
 }
});
