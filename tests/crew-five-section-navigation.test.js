const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const read=p=>readFileSync(path.resolve(__dirname,"..",p),"utf8");

test("bottom navigation is genuinely regrouped by intent, not merely a home card reorder",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const model=read("web-spa/src/pages/crewNavigation.ts");
 const app=read("web-spa/src/App.tsx");
 assert.deepEqual([...chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0].matchAll(/id:"([^"]+)"/g)].map(m=>m[1]),["home","learn","explore","chat","me"]);
 assert.ok(model.includes('["home","learn","explore","chat","me"]'));
 assert.match(chrome,/CREW_SECTIONS\.indexOf\(active\)/);
 for(const tab of ["home","chat","explore","learn","me"]){
  assert.match(model,new RegExp('"'+tab+'"'));
  assert.match(chrome,new RegExp('id:"'+tab+'"'));
 }
 assert.doesNotMatch(chrome,/active==="story"/);
 assert.doesNotMatch(chrome,/active==="fortune"/);
 for(const route of ["/chat","/explore","/learn","/me"]){
  assert.ok(app.includes('path="'+route+'"'),"Missing section "+route);
 }
});

test("legacy product routes and contextual bottom-nav selection remain reachable",()=>{
 const app=read("web-spa/src/App.tsx");
 const model=read("web-spa/src/pages/crewNavigation.ts");
 for(const route of ["/teacher","/story","/fortune","/timeline","/games","/settings"]){
  assert.ok(app.includes('path="'+route+'"'),route+" disappeared");
 }
 assert.match(app,/sectionForRoute\(pathname,search\)/);
 assert.match(model,/pathname\.startsWith\("\/teacher\/shorts"\)/);
 assert.doesNotMatch(model,/\/teacher\/roles/);
 assert.match(model,/\["chat","explore","learn","me"\]\.includes\(root\)/);
 assert.match(model,/\["fortune","timeline","games","story","research"/);
 assert.match(model,/\["settings","account","privacy","usage","feedback"\]/);
});

test("new sections link to existing real screens and preserve the main Shorts feed",()=>{
 const hub=["Chat","Learn","Explore","Me"].map(name=>read("web-spa/src/pages/"+name+"SectionPage.tsx")).join("\n");
 const home=read("web-spa/src/pages/HomePage.tsx");
 for(const url of ["/teacher/shorts","/chat","/friend/live?id=",
                   "/fortune","/games","/story",
                   "/learn","/teacher/learn","/teacher/textbook",
                   "/teacher/phrasebook","/fortune/history","/story/me","/settings"]){
  assert.ok(hub.includes(url),"Missing existing route "+url);
 }
 assert.doesNotMatch(hub,/to:"\/timeline"/);
 assert.match(home,/<HomeShortsPreview\b/);
});

test("five global labels exist in both available interface languages",()=>{
 for(const language of ["en","zh-TW"]){
  const json=JSON.parse(read("web-spa/src/i18n/locales/"+language+"/common.json"));
  for(const tab of ["home","chat","explore","learn","me","label"]){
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
 assert.deepEqual([...chrome.split("const NAV_SECTIONS=[")[1].split("] as const")[0].matchAll(/icon:"([^"]+)"/g)].map(m=>m[1]),["nav-home","graduation","sparkles","chat-heart","profile"]);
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

test("legacy learning records redirect to one My hub while existing data and history stay accessible",()=>{
 const app=read("web-spa/src/App.tsx"),mine=read("web-spa/src/pages/MeSectionPage.tsx"),learn=read("web-spa/src/pages/LearnSectionPage.tsx"),memory=read("web-spa/src/teacher/StudentMemoryPage.tsx");
 assert.ok(app.includes('path="me" element={<Navigate to="/me" replace/>}'));
 assert.doesNotMatch(app,/import\("\.\/teacher\/MyPage"\)/);
 assert.doesNotMatch(mine,/\/teacher\/me"|查看完整學習紀錄/);
 assert.match(mine,/history\("teacher"\)/);
 assert.match(mine,/completedLessonsSummary\(\)/);
 assert.match(mine,/learningDeck\(\)/);
 assert.match(mine,/Boolean\(meStats\?\.reports\).*to="\/teacher\/reports"/);
 assert.match(mine,/to="\/teacher\/phrasebook\?view=review"/);
 assert.match(learn,/<LearningSnapshot compact\/>/);
 assert.match(memory,/to="\/settings#memory-settings"/);
 assert.match(memory,/to="\/me"/);
});


test("game routes follow their learning or companion intent",()=>{
 const model=read("web-spa/src/pages/crewNavigation.ts");
 assert.match(model,/if\(gameRequiresVoice\(id\)\)return "learn"/);
 assert.match(model,/if\(companionGameIds\.has\(id\)\)return "chat"/);
});
