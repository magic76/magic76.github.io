const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("Fortune explainer links keep their SEO destinations without orphan arrows",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 const css=read("web-spa/src/fortune/unifiedHome.css");
 const faq=home.indexOf('className="fortune-home-section fortune-home-faq"');
 const guides=home.indexOf('<nav className="fortune-home-guide-links"');
 assert.ok(faq>=0&&guides>faq,"SEO guides stay below the new FAQ section");
 const end=home.indexOf("</nav>",guides);
 assert.ok(end>guides,"guide navigation is complete");
 const nav=home.slice(guides,end);
 for(const [route,mode] of [["bazi","bazi"],["numerology","tarot"]]){
  assert.ok(nav.includes('<a href="/fortune/'+route+'/">{t("home.'+mode+'")} <Arrow/></a>'),route+" keeps its canonical guide destination and paired arrow");
 }
 assert.match(nav,/to="\/fortune\/purchases"/,"paid library remains discoverable");
 const links=[...nav.matchAll(/<(?:a|Link)\b/g)];
 const arrows=[...nav.matchAll(/<Arrow\/>/g)];
 assert.equal(links.length,3,"each guide/library link has one destination");
 assert.equal(arrows.length,links.length,"no decorative arrow is left without a link");
 assert.doesNotMatch(home,/fortune-journey-guides|fortune-journey-other|<DailyProfileManager\/>/,"retired homepage details and profile manager stay removed");
 assert.doesNotMatch(home,/<a className="text-button" href="\/fortune\/(?:bazi|numerology)\//);
 assert.match(css,/\.fortune-home-guide-links a\{[^}]*display:inline-flex;align-items:center;gap:4px;min-height:44px/);
 assert.match(css,/\.fortune-home-guide-links\{display:flex;flex-wrap:wrap/);
});

test("Fortune home removes duplicate continuation card while retaining paid library navigation",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 const css=read("web-spa/src/fortune/unifiedHome.css");
 assert.doesNotMatch(home,/fortune-journey-primary|fortune-journey-latest|fortune-journey-actions|landing\.continue/);
 assert.doesNotMatch(css,/fortune-journey-primary|fortune-journey-latest|fortune-journey-actions/);
 assert.doesNotMatch(home,/fortune-history-row|\/fortune\/history/);
 assert.match(read("web-spa/src/fortune/FortuneLayout.tsx"),/to="\/fortune\/purchases"/);
});

test("Fortune arrow fixes are local and require no new translated labels",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 const css=read("web-spa/src/fortune/unifiedHome.css");
 assert.ok(Buffer.byteLength(home)<26000);
 assert.match(css,/\.fortune-home-guide-links a\{[^}]*font-size:13px;color:#554575/);
 assert.match(css,/\.fortune-journey-home a:focus-visible/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
