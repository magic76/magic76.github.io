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

test("compact home teacher photo entry has one upload action and preserves confirmation and handoff",()=>{
 const entry=read("web-spa/src/pages/HomePhotoEntry.tsx");
 assert.doesNotMatch(entry,/home-photo-examples|homePhotoQuestions|\/features\/teacher\/shorts\/media\//);
 assert.doesNotMatch(entry,/zoePhoto|home-photo-invitation|home-photo-mission/);
 assert.match(entry,/<Icon name="image"\/>/);
 assert.match(entry,/<button className="home-photo-upload" type="button" aria-label=\{t\("photoEntry\.teacherCta"\)\} onClick=\{choose\}>/);
 assert.match(entry,/t\("photoEntry\.teacherCta"\)/);
 assert.doesNotMatch(entry,/<button className="home-photo-mission"/);
 assert.match(entry,/accept="image\/\*" hidden/);
 assert.match(entry,/if\(!file\|\|!file\.type\.startsWith\("image\/"\)\)return;/);
 assert.match(entry,/trackUsageEvent\("home_entry_click","learn"\);input\.current\?\.click\(\)/);
 assert.match(entry,/navigate\(HOME_PHOTO_ROUTE,\{state:\{homePhotoId:stageHomePhoto\(file\),portalMode:"free"\}\}\)/);
 const css=read("web-spa/src/pages/homePhotoEntry.css");
 assert.doesNotMatch(css,/\.home-photo-examples/);
 assert.match(css,/\.home-photo-icon svg\{[^}]*fill:none;stroke:currentColor;stroke-width:1\.8;stroke-linecap:round;stroke-linejoin:round/);
 assert.match(css,/\.home-photo-icon\{[^}]*width:48px;height:48px;[^}]*border-radius:50%/);
 assert.match(css,/\.vp-teacher-anchor \.home-photo-entry\{[^}]*position:absolute;bottom:calc\(100% - 16px\);left:-22px;[^}]*pointer-events:auto/);
 assert.match(css,/\.home-photo-upload\{[^}]*min-width:48px;min-height:48px;[^}]*cursor:pointer/);
 assert.match(css,/\.home-photo-preview button\{min-height:44px/);
 assert.match(css,/\.home-photo-entry button:focus-visible,\.home-photo-preview button:focus-visible\{outline:/);
 assert.match(css,/\.home-photo-preview img\{[^}]*object-fit:contain/);
 const handoff=read("web-spa/src/pages/homePhotoHandoff.ts");
 assert.match(handoff,/HOME_PHOTO_ROUTE="\/teacher\/live\?intent=continue&from=home-photo"/);
 assert.match(handoff,/pending=\{id,file,note\}/);
 assert.doesNotMatch(handoff,/localStorage|sessionStorage|indexedDB|fetch\(/);
 const preview=read("web-spa/src/friends/FriendHomePhoto.tsx");
 assert.match(preview,/readHomePhoto\(id,enabled,getAssessmentMemberId\(\)\)/);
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
 for(const name of ["MobileHomePage","DesktopHomePage","HomePage"])assert.match(read("web-spa/src/pages/"+name+".tsx"),/<HomePhotoEntry\/>/);
 const portal=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.doesNotMatch(portal,/HomePhotoEntry|stageHomePhoto/);
 assert.doesNotMatch(portal,/vp-camera-companion/);
 assert.equal((portal.match(/<HomeNoteEntry\/>/g)||[]).length,1);
 assert.match(read("web-spa/src/pages/homeNoteEntry.css"),/\.home-note-row\{[^}]*min-height:54px/);
 const teacher=read("web-spa/src/teacher/LivePage.tsx");
 assert.match(teacher,/useFriendHomePhoto\(p\.get\("from"\)==="home-photo"&&p\.get\("intent"\)==="continue"/);
 assert.match(teacher,/const photoPrecall=Boolean\(homePhoto\.file&&!homePhoto\.confirmed\)/);
 assert.match(teacher,/homePhoto\.file&&<FriendHomePhoto photo=\{homePhoto\} live=\{live\} language=\{s\.targetLanguage\} teacher\/>/);
 assert.match(teacher,/!photoPrecall&&<ResumeGate live=\{live\}/);
 assert.match(teacher,/openingPrompt:homePhoto\.file\?"":opening,languageDirective/);
 assert.match(teacher,/recoveryCaptionScope:homePhoto\.enteredWithPhoto\?"":JSON\.stringify/);
 assert.match(teacher,/useVoiceEntryStart\(live,!confirmStart&&!homePhoto\.enteredWithPhoto&&!room&&!sp\.available\)/);
 assert.match(teacher,/GuestLiveStarter role="teacher" allowPaid/);
 assert.match(teacher,/keyboard=\{homePhoto\.file\?composerDock\.button:inputDock\(/);
 assert.match(preview,/const prompt=teacher\?"You are the selected language teacher/);
 assert.match(preview,/t\(teacher\?"photoEntry\.teacherStart":"photoEntry\.start"\)/);
});

test("home note preview restores the account session immediately after a full page reload",()=>{
 const entry=read("web-spa/src/pages/HomeNoteEntry.tsx");
 assert.match(entry,/void observe\\(\\)\\.catch/);assert.match(entry,/fetchAccountSession\\(\\)\\.catch/);assert.match(entry,/subscribeAssessmentMember\\(refresh\\)/);
 assert.doesNotMatch(entry,/setTimeout\\(\\(\\)=>void observe/);
});
