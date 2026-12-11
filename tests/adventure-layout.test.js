const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("adventure hero is not a three-column navigation card and uses explicit vector sizing",()=>{
 const page=read("web-spa/src/pages/AdventurePage.tsx"),css=read("web-spa/src/pages/adventurePage.css");
 const hero=page.slice(page.indexOf('<section className="crew-adventure-hero"'),page.indexOf('</section>'));
 assert.ok(hero.startsWith('<section className="crew-adventure-hero"'));
 assert.doesNotMatch(hero,/crew-section-card|style=\{/);
 assert.match(hero,/<h2 id="crew-adventure-emperor-title"/);
 assert.match(hero,/<p>/);
 assert.match(hero,/to="\/teacher\/scenarios\?story=emperor"/);
 assert.match(hero,/to="\/learn"/);
 assert.match(css,/\.crew-adventure-hero\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.crew-adventure-icon svg\{[^}]*width:18px;height:18px;fill:none;stroke:currentColor/);
 assert.match(css,/\.crew-adventure-hero h2\{[^}]*overflow-wrap:anywhere/);
 assert.match(css,/\.crew-adventure-hero \.crew-adventure-start\{[^}]*min-height:44px/);
 assert.match(css,/\.crew-section-adventure \.crew-section-discover \.crew-section-card\{grid-template-columns:40px minmax\(0,1fr\)/);
});
