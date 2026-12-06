const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const read=path=>readFileSync(resolve(path),"utf8");

test("Koolo desktop home preserves shared product entry points alongside the mobile BaZi carousel",()=>{
 const home=read("web-spa/src/pages/HomePage.tsx");
 const desktop=read("web-spa/src/pages/DesktopHomePage.tsx");
 const css=read("web-spa/src/pages/desktopHome.css");
 const mobile=read("web-spa/src/pages/MobileHomePage.tsx");
 assert.match(home,/<DesktopHomePage recents=\{recents\}/);
 assert.match(home,/className="crew-home-legacy" aria-hidden="true" inert/);
 assert.match(css,/\.koolo-desktop-home\{display:none\}/);
 assert.match(css,/@media\(min-width:768px\)/);
 assert.match(css,/\.crew-home-legacy\{display:none!important\}/);
 assert.match(mobile,/const SLIDES=\["learn","pronunciation","zoe","friends","fortune"\]/);
 assert.match(mobile,/const CAROUSEL_INTERVAL_MS=5000;/);
 assert.match(mobile,/setActiveSlide\(previous=>\(previous\+1\)%SLIDES\.length\)/);
 const pronunciation=mobile.match(/<section className="cmh-slide cmh-slide-pronunciation"[\s\S]*?<\/section>/)?.[0];
 assert.ok(pronunciation,"mobile pronunciation slide remains present");
 assert.match(pronunciation,/data-active=\{activeSlide===1\} aria-hidden=\{activeSlide!==1\}/);
 assert.match(pronunciation,/<Link to="\/teacher\/pronunciation" tabIndex=\{activeSlide===1\?0:-1\}/);
 const fortune=mobile.match(/<section className="cmh-slide cmh-slide-fortune"[\s\S]*?<\/section>/)?.[0];
 assert.ok(fortune,"mobile BaZi slide remains present");
 assert.match(fortune,/data-active=\{activeSlide===4\} aria-hidden=\{activeSlide!==4\}/);
 assert.match(fortune,/<Link to="\/fortune\/reading\?mode=bazi" tabIndex=\{activeSlide===4\?0:-1\} className="cmh-zoe-primary" onClick=\{\(\)=>track\("fortune"\)\}/);
 assert.equal((fortune.match(/<Link /g)||[]).length,1);
 assert.doesNotMatch(mobile,/cmh-slide-game|cmh-game-board|todayLink/);
 assert.match(desktop,/featuredGame:"1a2b"\|"connect4"\|"reversi"/);
 assert.match(desktop,/<Link to=\{"\/games\/"\+featuredGame\} className="kdh-feature kdh-feature-game" onClick=\{\(\)=>track\("play"\)\}/);
 assert.match(home,/const DAILY_GAMES=\["1a2b","connect4","reversi"\] as const;/);
 for(const route of ["/chat","/learn","/chat","/games","/fortune","/teacher/shorts","/teacher/course"]){
  assert.ok(read("web-spa/src/pages/homeShortcuts.ts").includes('to:"'+route+'"'),"missing existing destination "+route);
 }
 assert.match(desktop,/className="kdh-stage"/);
 assert.match(desktop,/className="kdh-hero"/);
 const hero=desktop.slice(desktop.indexOf('className="kdh-hero"'),desktop.indexOf('className="kdh-feature-column"'));
 assert.match(hero,/<h2>\{title\}<\/h2>/);
 assert.match(hero,/to="\/teacher\/live"/);
 assert.match(hero,/openTeacherPicker:true/);
 assert.match(hero,/<TeacherAvatar className="kdh-hero-portrait"/);
 assert.doesNotMatch(hero,/voiceTo|beginHomeFriendJourney/);
 assert.match(desktop,/<Link to=\{voiceTo\} className="kdh-feature kdh-feature-zoe"/);
 assert.match(desktop,/className="kdh-feature-column"/);
 assert.match(desktop,/className="kdh-shortcuts"/);
 assert.match(desktop,/HomeShortsPreview maxPosts=\{10\} sharedFeed=\{shortsFeed\} sharedStatus=\{shortsStatus\}/);
 assert.match(mobile,/HomeShortsPreview maxPosts=\{6\} sharedFeed=\{shortsFeed\}/);
 assert.match(desktop,/className="kdh-moments"/);
 assert.match(desktop,/<DailyTopicCards variant="desktop"\/>/);
 assert.match(desktop,/<GuideHub\/>/);
 assert.match(desktop,/readLatestFriendActivity\(\)/);
 assert.doesNotMatch(desktop,/PREVIEW_HIDDEN_KEY|formatResumePreview|activity\?\.resume/);
 assert.doesNotMatch(desktop,/HomeChatChoices/);
 assert.match(desktop,/className="kdh-primary"/);
 assert.match(desktop,/to=\{voiceTo\}/);
 const apps=read("web-spa/src/pages/homeShortcuts.ts");
 assert.equal((apps.match(/\{id:"/g)||[]).length,6);
 assert.match(desktop,/DESKTOP_HOME_SHORTCUTS as SHORTCUTS/);
 assert.match(apps,/\[HOME_SHORTCUTS\[1\],HOME_SHORTCUTS\[0\],\.\.\.HOME_SHORTCUTS\.slice\(2\)\]/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});

test("Desktop top navigation reuses the five existing routes and leaves phone dock rules intact",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const css=read("web-spa/src/components/desktopNavigation.css");
 const phone=read("web-spa/src/components/mobileNavigation.css");
 assert.match(chrome,/import "\.\/desktopNavigation\.css"/);
 for(const route of ["/","/chat","/explore","/learn","/me"])assert.ok(chrome.includes('to:"'+route+'"'));
 assert.match(css,/@media\(min-width:768px\)/);
 assert.match(css,/@media\(min-width:1100px\)/);
 assert.match(css,/\.global-nav,body:has\(\.crew-home-legacy\) \.global-nav/);
 assert.match(css,/top:0;left:50%!important/);
 assert.match(phone,/@media\(max-width:767px\)/);
 assert.match(phone,/\.global-nav\{display:none!important\}/);
});

test("Desktop Shorts strip scrolls within its grid item without stretching the viewport",()=>{
 const css=read("web-spa/src/pages/desktopHome.css");
 const shorts=read("web-spa/src/teacher/homeShorts.css");
 const desktop=css.slice(css.indexOf("@media(min-width:768px){"),css.indexOf("@media(min-width:768px) and (max-width:1099px)"));
 assert.match(desktop,/\.koolo-desktop-home\{[^}]*grid-template-columns:minmax\(0,1fr\)[^}]*width:100%;max-width:100%/);
 assert.match(desktop,/\.kdh-moments\{min-width:0;max-width:100%\}/);
 assert.match(desktop,/\.kdh-moments \.crew-home-shorts-grid,\.kdh-moments \.crew-home-shorts-loading\{max-width:100%\}/);
 assert.match(shorts,/\.crew-home-shorts-grid,\.crew-home-shorts-loading\{[^}]*overflow-x:auto/);
});

test("desktop read-aloud banner links directly to existing practice",()=>{
 const desktop=read("web-spa/src/pages/DesktopHomePage.tsx");
 assert.match(desktop,/<Link className="kdh-pronunciation-banner" to="\/teacher\/pronunciation"/);
 assert.match(read("web-spa/src/pages/desktopHome.css"),/\.kdh-pronunciation-banner\{/);
});
