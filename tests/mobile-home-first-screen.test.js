const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const read=path=>readFileSync(resolve(__dirname,"..",path),"utf8");

test("mobile first screen prioritizes carousel and six shortcuts without daily fortune",()=>{
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 const carousel=page.indexOf('className="cmh-carousel"');
 const apps=page.indexOf('<section className="cmh-apps"');
 assert.doesNotMatch(page,/<DailyTopicCards\b/);
 assert.ok(carousel>=0&&carousel<apps,
  "Zoe carousel precedes the six app shortcuts");
 assert.doesNotMatch(page,/HomeShortsPreview|cmh-shorts/,"retired homepage Shorts preview must not be mounted");
 const items=read("web-spa/src/pages/homeShortcuts.ts");
 assert.match(page,/HOME_SHORTCUTS as APPS/);
 assert.match(items,/id:"fortune"[^}]*to:"\/fortune"/);
 assert.match(items,/id:"shorts"[^}]*to:"\/teacher\/shorts"/);
 assert.match(items,/id:"friends"[^}]*to:"\/chat"/);
 assert.equal((items.match(/\{id:"/g)||[]).length,6);
 assert.match(page,/className="cmh-app-grid">\{APPS.map/);
});

test("compact phone hero and 3x2 touch-safe app grid preserve navigation",()=>{
 const base=read("web-spa/src/pages/mobileHome.css");
 const hero=read("web-spa/src/pages/mobileHomeHeroV3.css");
 assert.match(base,/\.cmh-app-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(base,/\.cmh-app\{min-height:76px;gap:4px;padding:6px 3px\}/);
 assert.match(base,/\.cmh-app-icon\{width:35px;height:35px/);
 assert.match(hero,/\.cmh-slide\{height:180px;min-height:180px/);
 assert.match(hero,/@media\(max-width:380px\)\{\s*\.cmh-slide\{height:176px;min-height:176px/);
 assert.doesNotMatch(hero,/\.cmh-resume-preview-row\{/);
 assert.match(hero,/\.cmh-zoe-actions a\{min-height:44px/);
 assert.doesNotMatch(read("web-spa/src/pages/MobileHomePage.tsx"),/cmh-preview-eye|cmh-resume-preview-row/);
});

test("all five mobile banner actions are compact, content-sized and touch-safe",()=>{
 const hero=read("web-spa/src/pages/mobileHomeHeroV3.css");
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 const slides=[...page.matchAll(/<section className=(?:"cmh-slide cmh-slide-([^"]+)"|\{"cmh-slide cmh-(zoe)"[^}]+\}) data-active=\{activeSlide===(\d)\} aria-hidden=\{activeSlide!==(\d)\}[\s\S]*?<\/section>/g)];
 assert.deepEqual(slides.map(slide=>slide[1]||slide[2]),["learn","pronunciation","zoe","friends","fortune"]);
 assert.equal((page.match(/className="cmh-zoe-actions"/g)||[]).length,5);
 slides.forEach((slide,index)=>{
  assert.equal(Number(slide[3]),index);
  assert.equal(Number(slide[4]),index);
  assert.equal((slide[0].match(/className="cmh-zoe-actions"/g)||[]).length,1);
  const links=[...slide[0].matchAll(/<Link\s+[^\n]+/g)];
  assert.ok(links.length>=1,"every banner needs a real action");
  for(const link of links)assert.ok(link[0].includes("tabIndex={activeSlide==="+index+"?0:-1}"),"inactive banner actions must not be focusable");
 });
 assert.match(hero,/\.cmh-zoe-actions\{[^}]*gap:8px;justify-content:flex-start;flex-wrap:wrap/);
 assert.match(hero,/\.cmh-zoe-primary\{flex:0 1 auto;/);
 assert.match(hero,/\.cmh-zoe-secondary\{flex:0 1 auto;min-width:44px;[^}]*background:rgba\(24,24,44,\.32\)/);
 assert.match(hero,/\.cmh-zoe-actions a\{min-height:44px;padding:6px 12px;font-size:var\(--koolo-text-body\);line-height:1\.25;border-radius:var\(--koolo-radius-sm\)/);
 assert.match(hero,/box-sizing:border-box;max-width:100%;white-space:normal;overflow-wrap:anywhere/);
 assert.doesNotMatch(hero,/\.cmh-zoe-(?:primary|secondary)\{flex:(?:1\.35|\.8) 1 0/);
});
