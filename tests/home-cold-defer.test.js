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

test("slim home photo entry has a single upload action and preserves the existing photo handoff",()=>{
 const entry=read("web-spa/src/pages/HomePhotoEntry.tsx");
 assert.doesNotMatch(entry,/home-photo-examples|homePhotoQuestions|\/features\/teacher\/shorts\/media\//);
 assert.match(entry,/<img src=\{zoePhoto\} alt="" width="48" height="48" loading="lazy" decoding="async"\/>/);
 assert.match(entry,/<h2 id=\{id\}>\{t\("photoEntry\.invitation",\{language\}\)\}<\/h2>/);
 assert.match(entry,/<button className="home-photo-upload" type="button" onClick=\{choose\}>/);
 assert.match(entry,/<p className="home-photo-mission">/);
 assert.doesNotMatch(entry,/<button className="home-photo-mission"/);
 assert.match(entry,/accept="image\/\*" hidden/);
 assert.match(entry,/if\(!file\|\|!file\.type\.startsWith\("image\/"\)\)return;/);
 assert.match(entry,/trackUsageEvent\("home_entry_click","friend"\);input\.current\?\.click\(\)/);
 assert.match(entry,/navigate\(HOME_PHOTO_ROUTE,\{state:\{homePhotoId:stageHomePhoto\(file\)\}\}\)/);
 const css=read("web-spa/src/pages/homePhotoEntry.css");
 assert.doesNotMatch(css,/\.home-photo-examples/);
 assert.match(css,/\.home-photo-invitation img\{[^}]*border-radius:50%/);
 assert.match(css,/\.home-photo-invitation h2\{[^}]*background:#fff/);
 assert.match(css,/\.home-photo-upload\{[^}]*width:100%;[^}]*min-height:76px;[^}]*border:1px dashed/);
 assert.match(css,/\.home-photo-preview button\{min-height:44px/);
 assert.match(css,/\.home-photo-entry button:focus-visible,\.home-photo-preview button:focus-visible\{outline:/);
 assert.match(css,/\.home-photo-preview img\{[^}]*object-fit:contain/);
 const handoff=read("web-spa/src/pages/homePhotoHandoff.ts");
 assert.match(handoff,/HOME_PHOTO_ROUTE="\/friend\/live\?id=zoe&from=home-photo"/);
 assert.match(handoff,/pending=\{id,file\}/);
 assert.doesNotMatch(handoff,/localStorage|sessionStorage|indexedDB|fetch\(/);
 const preview=read("web-spa/src/friends/FriendHomePhoto.tsx");
 assert.match(preview,/readHomePhoto\(id,enabled\)/);
 assert.match(preview,/\{preview&&<img src=\{preview\}/);
 assert.match(preview,/!confirmed&&<div className="home-photo-preview-actions">/);
 assert.match(preview,/!confirmed&&<button className="home-photo-cta"[^>]*onClick=\{\(\)=>\{confirm\(\);if\(geminiKey\(\)&&!live\.resumePending\)void live\.start\(\)\}\}/);
 assert.match(preview,/if\(!file\|\|!confirmed\|\|!ready\|\|failed\|\|sending\.current\)return/);
 assert.match(preview,/const send=live\.sendImageFile/);
 assert.match(preview,/URL\.revokeObjectURL\(url\)/);
 const call=read("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(call,/homePhoto\.file&&<FriendHomePhoto photo=\{homePhoto\} live=\{live\} language=\{language\}\/>/);
 assert.match(call,/!shortsPost&&!homeFirstAction&&\(!homePhoto\.file\|\|homePhoto\.confirmed\)\?voiceStart:null/);
 assert.match(call,/useFriendHomePhoto\(friend\.id==="zoe"&&params\.get\("from"\)==="home-photo"/);
 assert.equal((entry.match(/<button\b/g)||[]).length,1);
 for(const name of ["VoicePortalPage","MobileHomePage","DesktopHomePage","HomePage"])assert.match(read("web-spa/src/pages/"+name+".tsx"),/<HomePhotoEntry\/>/);
 assert.match(read("web-spa/src/pages/VoicePortalPage.tsx"),/\{isHome&&<HomePhotoEntry\/>\}/);
});
