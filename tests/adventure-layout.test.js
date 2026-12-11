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
