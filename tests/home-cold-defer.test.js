const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("unseeded legacy home requests Shorts only for a shared post or legacy portal",()=>{
 const home=read("web-spa/src/pages/HomePage.tsx");
 assert.match(home,/readHomeDeepLink\(search\)\.short/);
 assert.match(home,/const shouldLoadShorts=!shortsFeed&&\(sharedShort\|\|renderLegacy\)/);
 assert.doesNotMatch(home,/shortsNear|shortsStatus|HomeShortsPreview/);
 assert.match(home,/if\(!shouldLoadShorts\)return;\s*const controller=new AbortController/);
 assert.match(home,/return\(\)=>controller\.abort\(\)/);
});

test("daily quote and chart initialization start once near the rendered card",()=>{
 const daily=read("web-spa/src/pages/DailyTopicCards.tsx");
 assert.match(daily,/ref=\{sectionRef\}/);
 assert.match(daily,/if\(!active\|\|started\)return;\s*started=true;\s*refresh\(\)/);
 assert.match(daily,/entries\.some\(entry=>entry\.isIntersecting\)/);
 assert.match(daily,/if\(observer&&element\)observer\.observe\(element\);else start\(\)/);
 assert.match(daily,/observer\?\.disconnect\(\);clearTimeout\(timer\)/);
});

test("home photo entry preserves the complete 3:4 example without affecting the existing photo handoff",()=>{
 const entry=read("web-spa/src/pages/HomePhotoEntry.tsx"),css=read("web-spa/src/pages/homePhotoEntry.css");
 assert.match(entry,/width="900" height="1200"/);
 assert.equal((entry.match(/\/features\/teacher\/shorts\/media\//g)||[]).length,3);
 assert.match(css,/\.home-photo-examples img\{[^}]*aspect-ratio:3\/4;object-fit:contain;object-position:center top/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.home-photo-entry button,\.home-photo-preview button\{min-height:44px/);
 assert.match(entry,/navigate\(HOME_PHOTO_ROUTE,\{state:\{homePhotoId:stageHomePhoto\(file\)\}\}\)/);
 assert.match(read("web-spa/src/pages/VoicePortalPage.tsx"),/\{isHome&&<HomePhotoEntry\/>\}/);
});
