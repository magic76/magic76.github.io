const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("game tab reuses the complete catalog rather than duplicating game lists",()=>{
 const page=read("web-spa/src/pages/AdventurePage.tsx"),hub=read("web-spa/src/games/CrewPlayHubPage.tsx"),css=read("web-spa/src/games/crewPlay.css");
 assert.match(page,/export \{CrewPlayHubPage as default\} from "\.\.\/games\/CrewPlayHubPage"/);
 assert.doesNotMatch(page,/emperor|crew-adventure-hero/);
 assert.match(hub,/crewGames\.map\(/);
 assert.match(hub,/to="\/games\/nonsense"/);assert.match(hub,/to="\/games\/crazy-court"/);
 assert.match(hub,/crew-play-category-heading[^\n]*playHub\.discovery\.independent/);
 assert.match(hub,/crew-play-category-heading[^\n]*playHub\.discovery\.speaking/);
 assert.match(css,/\.crew-play-category-heading\{grid-column:1\/-1/);
 assert.match(css,/\.crew-play-category-heading\[hidden\]\{display:none\}/);
});

test("all six game cards have distinct lightweight decorative WebP artwork",()=>{
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx"),css=read("web-spa/src/games/crewPlay.css");
 assert.ok(hub.includes('data-game={game.id} aria-hidden="true"'));
 for(const id of ["friend-gomoku","connect4","reversi","1a2b","nonsense","crazy-court"]){
  const file="assets/koolo-artwork/"+id+".webp",bytes=fs.readFileSync(file);
  assert.ok(css.includes('[data-game="'+id+'"]{background-image:url("/'+file+'")}'));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.toString("ascii",8,12),"WEBP");assert.ok(bytes.length<=100*1024);
 }
});

test("game lobby presents AI cards first and uses responsive cover cards with whole-link navigation",()=>{
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx"),css=read("web-spa/src/games/crewPlay.css");
 const catalog=hub.slice(hub.indexOf('className="crew-play-catalog"'));
 assert.ok(catalog.indexOf('playHub.discovery.speaking')<catalog.indexOf('playHub.discovery.independent'));
 assert.doesNotMatch(hub,/crew-play-search-row|crew-play-result-count|type="search"/);
 assert.ok(hub.indexOf('className="crew-play-filters"')<hub.indexOf('className="crew-play-catalog"'));
 assert.match(css,/\.crew-play-catalog\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:800px\)\{\.crew-play-catalog\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.crew-play-game-art\{grid-column:1\/-1;aspect-ratio:3\/2/);
 assert.match(css,/\.crew-play-game-card:focus-visible\{outline:3px/);
 assert.doesNotMatch(catalog,/<button/);
});
