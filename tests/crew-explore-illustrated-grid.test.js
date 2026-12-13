const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const read=filename=>readFileSync(path.resolve(__dirname,"..",filename),"utf8");

test("Explore presents friends, the full game catalog and Fortune in that order",()=>{
 const page=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const css=read("web-spa/src/pages/crewExplore.css");
 assert.match(page,/<SectionFrame section="explore">/);
 assert.match(page,/className="crew-explore-grid"/);
 const entries=[...page.matchAll(/\{kind:"([^"]+)",to:"([^"]+)",detail:"([^"]+)"\}/g)].map(m=>m.slice(1));
 assert.deepEqual(entries,[["friends","/chat","friend"],["games","/adventure","play"],["fortune","/fortune","fortune"]]);
 assert.match(page,/destinations\.map/);
 assert.match(page,/trackUsageEvent\("explore_entry_click",detail\)/);
 assert.doesNotMatch(page,/\/teacher\/shorts|\/circle|\/story|\/research|\/souls/);
 assert.match(page,/<ExploreArtwork kind=\{kind\}\/>/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.ok(css.includes('.crew-explore-tile[data-kind="friends"]{grid-column:span 2'));
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(read("web-spa/src/pages/MeSectionPage.tsx"),/className="crew-section-hero"/);
 assert.match(read("web-spa/src/pages/MeSectionPage.tsx"),/<MyAccountGroups items=\{items\}\/>/);
 assert.match(read("web-spa/src/pages/ChatSectionPage.tsx"),/className="crew-section-discover"/);
});
test("Explore copy is localized and includes all three destinations",()=>{
 for(const locale of ["zh-TW","zh-CN","en","ja","ko","de","fr","es","pt-BR","vi","th","id"]){
  const copy=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/home.json")).sectionExplore;
  assert.ok(copy.intro);
  for(const kind of ["friends","games","fortune"])assert.ok(copy[kind].title&&copy[kind].desc,locale+" "+kind);
 }
 assert.match(read("web-spa/src/i18n/locales/zh-TW/home.json"),/五子棋、益智遊戲與 AI 互動遊戲/);
});
test("Illustrations omit retired Timeline artwork and decorative network fonts",()=>{
 const art=read("web-spa/src/pages/ExploreArtwork.tsx");
 assert.doesNotMatch(art,/timeline/i);
 assert.doesNotMatch(art,/https?:\/\/|@import/);
 assert.match(art,/aria-hidden="true"/);
 const css=read("web-spa/src/pages/crewExplore.css");
 assert.match(css,/focus-visible/);
 assert.doesNotMatch(css,/crew-explore-life|data-kind="timeline"/);
});

test("Remaining cards use local 3:2 Explore illustrations",()=>{
 const page=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const art=read("web-spa/src/pages/ExploreArtwork.tsx");
 const css=read("web-spa/src/pages/crewExplore.css");
 const photoKinds=["friends","fortune","games","story","research","circle","mate","souls"];
 assert.match(art,/src=\{"\/assets\/explore\/"\+kind\+"\.webp"\}/);
 for(const kind of photoKinds){
  const url=`/assets/explore/${kind}.webp`;
  assert.equal("/assets/explore/"+kind+".webp",url);
  assert.ok(art.includes(`"${kind}"`),`missing kind for ${url}`);
  if(kind==="mate")assert.doesNotMatch(page,new RegExp(`data-kind="${kind}"`));
  else assert.match(page,/data-kind=\{kind\}/);
 }
 assert.doesNotMatch(page,/<ExploreArtwork kind="town"\/>/);
 assert.match(page,/<ExploreArtwork kind=\{kind\}\/>/);
 assert.doesNotMatch(page,/crew-explore-town-mini|crew-explore-magic-preview/);
 assert.match(art,/width=\{1200\} height=\{800\}/);
 assert.match(art,/loading=\{kind==="fortune"\?"eager":"lazy"\}/);
 assert.match(art,/fetchPriority:"high"/);
 assert.match(css,/aspect-ratio:3\/2/);
 assert.match(css,/object-fit:cover/);
 assert.match(css,/object-position:center/);
 assert.match(css,/crew-explore-art-arrive 440ms/);
 assert.match(css,/scale\(1\.03\)/);
 assert.doesNotMatch(css,/crew-explore-town-mini|crew-explore-magic-preview/);
});

test("Legacy Explore keeps Fortune without retired photos or moved translation",()=>{
 const page=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const grid=page.slice(page.indexOf('<section className="crew-explore-grid"'),page.indexOf('</section>',page.indexOf('<section className="crew-explore-grid"')));
 assert.match(grid,/data-kind=\{kind\}/);
 assert.doesNotMatch(grid,/data-kind="souls"|\/souls|\/explore\/translate/);
});

test("Friends use their own compressed local companionship illustration instead of an icon",()=>{
 const page=read("web-spa/src/pages/ExploreSectionPage.tsx");
 const art=read("web-spa/src/pages/ExploreArtwork.tsx");
 const css=read("web-spa/src/pages/crewExplore.css");
 assert.match(page,/<div className="crew-explore-art"><ExploreArtwork kind=\{kind\}\/><\/div>/);
 assert.match(art,/ExploreKind="friends"\|/);
 assert.match(art,/src=\{"\/assets\/explore\/"\+kind\+"\.webp"\}/);
 assert.doesNotMatch(art,/destination==="friends"/);
 assert.doesNotMatch(page,/crew-explore-friend-icon|chat-heart/);
 assert.doesNotMatch(css,/crew-explore-friend-icon/);
 const asset=readFileSync(path.resolve(__dirname,"../assets/explore/friends.webp"));
 assert.equal(asset.toString("ascii",0,4),"RIFF");
 assert.equal(asset.toString("ascii",8,12),"WEBP");
 assert.ok(asset.length<=60*1024,"Friends cover must stay below 60 KiB");
});
