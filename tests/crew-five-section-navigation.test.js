const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const read=p=>readFileSync(path.resolve(__dirname,"..",p),"utf8");

test("bottom navigation is genuinely regrouped by intent, not merely a home card reorder",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const model=read("web-spa/src/pages/crewNavigation.ts");
 const app=read("web-spa/src/App.tsx");
 assert.deepEqual([...chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0].matchAll(/id:"([^"]+)"/g)].map(m=>m[1]),["home","notes","learn","me"]);
 assert.ok(model.includes('["home","notes","learn","me"]'));
 assert.match(chrome,/CREW_SECTIONS\.indexOf\(active\)/);
 for(const tab of ["home","notes","learn","me"]){
  assert.match(model,new RegExp('"'+tab+'"'));
  assert.match(chrome,new RegExp('id:"'+tab+'"'));
 }
 assert.doesNotMatch(chrome,/active==="story"/);
 assert.doesNotMatch(chrome,/active==="fortune"/);
 for(const route of ["/adventure","/chat","/explore","/notes","/learn","/me"]){
  assert.ok(app.includes('path="'+route+'"'),"Missing section "+route);
 }
});

test("legacy product routes and contextual bottom-nav selection remain reachable",()=>{
 const app=read("web-spa/src/App.tsx");
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const model=read("web-spa/src/pages/crewNavigation.ts");
 for(const route of ["/teacher","/story","/fortune","/timeline","/games","/settings"]){
  assert.ok(app.includes('path="'+route+'"'),route+" disappeared");
 }
 assert.match(app,/portalSectionForRoute\(pathname,search\)/);
 assert.doesNotMatch(model,/\/teacher\/roles/);
 assert.match(model,/\["learn","me"\]\.includes\(root\)/);
 assert.match(model,/root==="explore"\|\|root==="adventure"[^\n]*"me":"home"/);
 assert.doesNotMatch(chrome,/id:"explore"/);
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 const js=stripTypeScriptTypes(model,{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
 const routes=vm.runInNewContext(js+"\n({sectionForRoute,portalSectionForRoute})");
 for(const root of ["lab","town","magic","discover","orb","guides","fortune","timeline","story","research","briefing","circle","books","mate","souls"])assert.equal(routes.sectionForRoute("/"+root),"home",root);
 assert.equal(routes.sectionForRoute("/story/me"),"me");
 assert.equal(routes.sectionForRoute("/fortune/history"),"me");
 assert.equal(routes.sectionForRoute("/me"),"me");
 assert.equal(routes.sectionForRoute("/purchase-info"),"me");
 assert.equal(routes.portalSectionForRoute("/explore/translate"),"me");
 assert.equal(routes.sectionForRoute("/teacher/shorts"),"learn");
 assert.equal(routes.sectionForRoute("/teacher/friends"),"learn");
 assert.equal(routes.portalSectionForRoute("/teacher/shorts"),"home");
 assert.match(model,/\["settings","account","privacy","usage","feedback"\]/);
 assert.match(model,/pathname==="\/purchase-info"/);
});

test("new sections link to existing real screens and preserve the main Shorts feed",()=>{
 const hub=["Chat","Learn","Explore","Me"].map(name=>read("web-spa/src/pages/"+name+"SectionPage.tsx")).join("\n");
 const home=read("web-spa/src/pages/HomePage.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),app=read("web-spa/src/App.tsx");
 const learn=read("web-spa/src/pages/LearnSectionPage.tsx"),extras=read("web-spa/src/pages/LearnHubExtras.tsx"),dialog=read("web-spa/src/pages/LearnHubDialog.tsx");
 // Check the mounted learning child instead of reintroducing a Learn shortcut in My.
 assert.match(learn,/lazy\(\(\)=>import\("\.\/LearnHubDialog"\)\)/);
 assert.match(dialog,/<LearnHubExtras tools=/);
 for(const url of ["/teacher/shorts","/chat","/friend/live?id=",
                   "/fortune","/games","/teacher/textbook"]){
  assert.ok((hub+dialog).includes(url),"Missing existing route "+url);
 }
 const account=read("web-spa/src/pages/MyAccountGroups.tsx");
 assert.match(account,/to="\/settings"/);
 assert.match(read("web-spa/src/fortune/FortuneLayout.tsx"),/to="\/fortune\/purchases"/);
 assert.match(read("web-spa/src/story/StoryLayout.tsx"),/"\/story\/me"/);
 assert.match(app,/<Route path="\/story" element=\{<StoryLayout\/>\}/);
 assert.match(app,/<Route path="\/explore\/translate" element=\{<LiveTranslationPage\/>\}\/>/);
 assert.match(extras,/to="\/teacher\/phrasebook\?view=review&due=1"/);
 assert.match(chrome,/\{id:"learn",to:"\/learn",icon:"graduation"\}/);
 assert.match(app,/<Route path="\/learn" element=\{<AppChrome product="teacher"><LearnSectionPage languageGate=\{languageGate\}\/>/);
 assert.match(app,/<Route path="learn" element=\{<Navigate to="\/learn" replace\/>\}\/>/);
 assert.match(app,/<Route path="phrasebook" element=\{<LearningMaterialGate material="phrasebook"><PhrasebookPage\/>/);
 assert.match(app,/<Route path="shorts" element=\{<ShortsPage\/>\}/);
 assert.match(app,/<Route path="textbook" element=\{<TextbookPage\/>\}/);
 assert.doesNotMatch(hub+extras,/to:"\/timeline"/);
 assert.doesNotMatch(home,/<HomeShortsPreview\b/);
 assert.match(read("web-spa/src/pages/ChatSectionPage.tsx"),/<HomeShortsPreview\b/);
});

test("four global labels exist in both available interface languages",()=>{
 for(const language of ["en","zh-TW"]){
  const json=JSON.parse(read("web-spa/src/i18n/locales/"+language+"/common.json"));
  for(const tab of ["home","notes","notesTitle","chat","explore","learn","me","label"]){
   assert.equal(typeof json.nav[tab],"string");
   assert.ok(json.nav[tab].length>0);
  }
 }
});

test("shared nav and feature directory use semantic vector icons without changing routes",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const icons=read("web-spa/src/components/Icon.tsx");
 const trigger=read("web-spa/src/components/CrewFeatureMenu.tsx");
 const panel=read("web-spa/src/components/CrewFeatureMenuPanel.tsx");
 const mobile=read("web-spa/src/components/mobileNavigation.css");
 const desktop=read("web-spa/src/components/desktopNavigation.css");
 const menuCss=read("web-spa/src/components/crewFeatureMenu.css");
 assert.deepEqual([...chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0].matchAll(/icon:"([^"]+)"/g)].map(m=>m[1]),["nav-home","sticky-note","graduation","profile"]);
 for(const [,name] of (chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0]+panel).matchAll(/icon:"([a-z-]+)"/g))assert.ok(icons.includes('"'+name+'"'),name+" is registered");
 assert.ok(trigger.includes('<Icon name="grid"/>'));
 assert.ok(panel.includes("<Icon name={group.icon}/>"));
 assert.ok(panel.includes("<Icon name={item.icon}/>"));
 assert.ok(mobile.includes("width:24px;height:24px;"));
 assert.ok(mobile.includes("border-radius:999px"));
 assert.ok(mobile.includes("prefers-reduced-motion:reduce"));
 assert.ok(desktop.includes("border-radius:999px"));
 assert.ok(menuCss.includes("stroke:currentColor;fill:none;stroke-width:1.9"));
});

test("legacy learning records redirect to Learn while personal settings and history remain accessible",()=>{
 const app=read("web-spa/src/App.tsx"),mine=read("web-spa/src/pages/MeSectionPage.tsx"),learn=read("web-spa/src/pages/LearnSectionPage.tsx"),memory=read("web-spa/src/teacher/StudentMemoryPage.tsx");
 assert.ok(app.includes('path="me" element={<Navigate to="/learn" replace/>}'));
 assert.doesNotMatch(app,/import\("\.\/teacher\/MyPage"\)/);
 assert.doesNotMatch(mine,/\/teacher\/me"|查看完整學習紀錄/);
 const snapshot=read("web-spa/src/teacher/LearningSnapshot.tsx"),extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 assert.doesNotMatch(mine,/history\("teacher"\)|completedLessonsSummary|learningDeck|\/teacher\/reports|\/teacher\/phrasebook/);
 assert.match(snapshot,/history\("teacher"\)/);
 assert.match(snapshot,/completedLessons\(\)/);
 assert.match(snapshot,/learningDeck\(\)/);
 assert.match(extras,/to="\/teacher\/reports"/);
 assert.match(extras,/to="\/teacher\/phrasebook\?view=review&due=1"/);
 assert.match(read("web-spa/src/teacher/PhrasebookPage.tsx"),/to="\/teacher\/phrasebook\?view=review"/);
 assert.match(learn,/<LearningSnapshot compact\/>/);
 assert.match(memory,/to="\/settings#memory-settings"/);
 assert.match(memory,/to="\/me"/);
});


test("game routes remain reachable without an Explore tab",()=>{
 const model=read("web-spa/src/pages/crewNavigation.ts");
 assert.match(model,/if\(root==="games"\)return "home"/);
});

test("chat friend portraits and text use separate card regions on desktop and mobile",()=>{
 const css=read("web-spa/src/pages/crewSections.css");
 const chat=read("web-spa/src/pages/ChatSectionPage.tsx");
 const photo=[...css.matchAll(/\.crew-section-friend-photo\{([^}]+)\}/g)].map(match=>match[1]);
 const copy=[...css.matchAll(/\.crew-section-friend-copy\{([^}]+)\}/g)].map(match=>match[1]);
 assert.ok(photo.length>=2&&copy.length>=2);
 assert.match(photo[0],/position:relative;[^}]*overflow:hidden/);
 assert.match(photo[0],/aspect-ratio:1\/1/);
 assert.ok(photo.every(rule=>!/(?:position:absolute|inset:0)/.test(rule)));
 assert.ok(copy.every(rule=>!/(?:linear-gradient|position:absolute|z-index:)/.test(rule)));
 assert.match(copy[0],/color:var\(--text\);background:var\(--surface\)/);
 assert.match(photo[1],/flex:1 1 0;aspect-ratio:auto;min-height:0/);
 assert.match(copy[1],/flex:0 0 auto/);
 assert.match(css,/flex-basis:calc\(\(100% - 26px\)\/3\);[^}]*aspect-ratio:2\/3/);
 assert.match(chat,/<Link key=\{friend.id\} className="crew-section-friend" to=\{"\/friend\/live\?id="\+encodeURIComponent\(friend.id\)\}/);
 assert.ok(chat.indexOf('className="crew-section-friend-photo"')<chat.indexOf('className="crew-section-friend-copy"'));
 assert.match(css,/\.crew-section-friend-copy:has\(\.crew-section-friend-bio\) \.crew-section-friend-cta\{display:none\}/);
});

 test("adventure has its own direct-entry app shell while legacy chat remains free speaking",()=>{
 const model=read("web-spa/src/pages/crewNavigation.ts"),deploy=read("scripts/prepare-cloudflare.mjs"),adventure=read("web-spa/src/pages/AdventurePage.tsx"),extras=read("web-spa/src/pages/LearnHubExtras.tsx");
 assert.match(deploy,/"\/adventure":\["src\/pages\/AdventurePage.tsx"\]/);
 assert.match(deploy,/const privatePaths=\[[\s\S]*?"\/adventure"/);
 assert.match(model,/if\(root==="chat"\|\|root==="friend"\)return "learn"/);
 assert.match(read("web-spa/src/pages/ExploreSectionPage.tsx"),/\{kind:"friends",to:"\/chat",detail:"friend"\}/);assert.doesNotMatch(extras,/to="\/chat"|story=emperor/);
 assert.match(adventure,/CrewPlayHubPage as default/);
 assert.doesNotMatch(adventure,/story=emperor/);
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 for(const route of ["/games/nonsense","/games/crazy-court"])assert.ok(hub.includes(route));
 });
