const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const read=file=>fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");

test("section card arrows inherit the foreground without a circular background",()=>{
 const section=read("web-spa/src/pages/crewSections.css");
 const arrow=read("web-spa/src/components/Arrow.css");
 const component=read("web-spa/src/pages/MyAccountGroups.tsx");
 assert.match(section,/\.crew-section-arrow\{[^}]*color:inherit;/);
 assert.match(arrow,/\.crew-arrow\{[^}]*background:transparent;[^}]*color:inherit;/);
 assert.doesNotMatch(arrow,/border-radius:|box-shadow:|background:#/);
 assert.match(component,/<Arrow direction="chevron-right" size=\{16\}\/>/);
 assert.match(read("web-spa/src/pages/myAccountGroups.css"),/\.koolo-account-row>\.crew-arrow\{[^}]*color:var\(--muted\)/);
});

test("shared plain arrows keep a 20px centered glyph and stable card slots",()=>{
 const arrow=read("web-spa/src/components/Arrow.css");
 const home=read("web-spa/src/pages/home.css");
 const mobile=read("web-spa/src/pages/mobileHome.css");
 const world=read("web-spa/src/pages/homeWorld.css");
 assert.match(arrow,/\.crew-arrow\{display:inline-flex;align-items:center;justify-content:center;[^}]*width:20px;height:20px;[^}]*background:transparent;color:inherit;/);
 assert.match(arrow,/\.crew-arrow svg\{display:block;flex:none\}/);
 assert.match(home,/grid-template-columns:66px minmax\(0,1fr\) 32px/);
 assert.match(home,/grid-template-columns:56px minmax\(0,1fr\) 32px/);
 assert.match(mobile,/grid-template-columns:48px minmax\(0,1fr\) 32px/);
 assert.match(world,/\.crew-home-world \.crew-home-recent-arrow\{color:inherit\}/);
 assert.match(world,/\.crew-home-world \.crew-home-shorts-controls button\{[^}]*border-radius:50%/);
 assert.match(world,/\.crew-home-world \.crew-home-shorts-controls button\{width:44px;height:44px;min-height:44px\}/);
});

test("Explore destination cards remain accessible full-card links without decorative arrows or reserved space",()=>{
 const cards=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const css=read("web-spa/src/pages/crewExplore.css");
 assert.doesNotMatch(cards,/<Arrow\b|crew-explore-arrow/);
 assert.doesNotMatch(css,/crew-explore-arrow/);
 assert.equal((cards.match(/<Link[^>]*className="crew-explore-tile/g)||[]).length,2);
 assert.match(cards,/destinations\.map\(\(\{kind,to,detail\}\)=>\s*<Link[^>]*to=\{to\}/);
 assert.match(cards,/className="crew-explore-tile crew-explore-mirror"[^>]*to="\/explore\?mirror=1"/);
 assert.doesNotMatch(cards,/adminCanvas|dailyMirror|theater=1|topic=daily/);
 assert.doesNotMatch(cards,/to="\/souls"/);
 assert.doesNotMatch(cards,/to="\/explore\/translate"/);
 assert.match(css,/\.crew-explore-tile:focus-visible\{outline:3px/);
 assert.match(css,/\.crew-explore-text\{display:grid;align-content:start;gap:5px;padding:14px\}/);
 assert.doesNotMatch(css,/\.crew-explore-text\{[^}]*min-height:(?!0\b)/);
});

test("internal destination arrows elsewhere do not point up-right",()=>{
 for(const file of [
  "web-spa/src/games/CrewPlayHubPage.tsx",
  "web-spa/src/pages/DesktopHomePage.tsx",
  "web-spa/src/pages/HomePortal.tsx",
  "web-spa/src/pages/HomePage.tsx",
  "web-spa/src/teacher/ShortsPage.tsx",
  "web-spa/src/teacher/ShortsProfilePage.tsx",
  "web-spa/src/teacher/PracticePage.tsx",
  "web-spa/src/guides/GuideHub.tsx"
 ])assert.doesNotMatch(read(file),/<Arrow direction="up-right"/,file);
 assert.match(read("web-spa/src/briefing/BriefingPage.tsx"),/target="_blank" rel="noopener noreferrer">RSS 訂閱 <Arrow direction="up-right"\/>/);
});

test("specialized desktop and game card styles inherit color without a filled arrow",()=>{
 const desktop=read("web-spa/src/pages/desktopHome.css");
 const play=read("web-spa/src/games/crewPlay.css");
 assert.match(desktop,/\.kdh-feature \.crew-arrow\.kdh-feature-arrow\{[^}]*width:20px;height:20px;color:inherit/);
 assert.match(play,/\.crew-play-question-arrow\{flex:none;color:inherit\}/);
 assert.match(play,/\.crew-play-game-card \.crew-play-open\{[^}]*width:20px;height:20px;[^}]*color:inherit/);
});

test("settings chevrons, disabled arrows and accessible parent controls remain distinct",()=>{
 const source=read("web-spa/src/components/Arrow.tsx");
 const css=read("web-spa/src/components/Arrow.css");
 const settings=read("web-spa/src/pages/SettingsPage.tsx");
 const shorts=read("web-spa/src/teacher/HomeShortsPreview.tsx");
 assert.match(source,/size=20/);
 assert.match(source,/aria-hidden="true"/);
 assert.match(source,/focusable="false"/);
 assert.equal((settings.match(/<Arrow direction="chevron-right"\/>/g)||[]).length,3);
 assert.match(css,/\.crew-arrow\.is-disabled,[^}]*opacity:\.5/);
 assert.match(css,/a:focus-visible \.crew-arrow,button:focus-visible \.crew-arrow/);
 assert.match(shorts,/aria-label=\{en\?"Previous Shorts"/);
 assert.match(shorts,/aria-label=\{en\?"Next Shorts"/);
});
