const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Fortune SEO assets remain intact while homepage uses approved pictograms",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 assert.equal((home.match(/className="fortune-home-mode /g)||[]).length,3);
 assert.equal((home.match(/className="mode-icon" aria-hidden="true"/g)||[]).length,3);
 for(const mode of ["bazi","tarot","vedic"]){
  const name="fortune-"+mode+"-cover.webp";
  const asset=path.join(root,"web-spa/public/fortune/modes",name);
  assert.ok(fs.existsSync(asset),name+" must ship in Vite public assets");
  const data=fs.readFileSync(asset);
  assert.ok(data.length>10000&&data.length<600000,"WebP should be nontrivial but optimized: "+name);
  assert.equal(data.toString("ascii",0,4),"RIFF");
  assert.equal(data.toString("ascii",8,12),"WEBP");
  assert.equal(data.toString("ascii",12,16),"VP8 ");
  assert.equal(data.readUInt16LE(26)&0x3fff,1536,"Cover width");
  assert.equal(data.readUInt16LE(28)&0x3fff,864,"Cover height");
  assert.ok(home.includes('to="/fortune/reading?mode='+mode+'"'));
  assert.ok(!home.includes('src="/fortune/modes/'+name+'"'),"homepage no longer mounts cover artwork");
 }
 assert.ok(home.includes('to="/fortune/reading?mode=bazi"'));
 assert.match(home,/<span className="mode-icon" aria-hidden="true">八<\/span>/);
});

test("mode cards use the approved three colors, full links and readable names",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx"),css=read("web-spa/src/fortune/unifiedHome.css");
 for(const [mode,bg,fg] of [["bazi","#FFF3E8","#C77725"],["tarot","#EAF7F0","#2BA471"],["vedic","#EAF2FF","#3F78D7"]]){
  assert.ok(home.includes('t("home.'+mode+'")'));
  assert.ok(home.includes('t("home.'+mode+'Desc")'));
  assert.ok(home.includes('className="fortune-home-mode '+mode+'" to="/fortune/reading?mode='+mode+'"'));
  assert.ok(css.includes(".fortune-home-mode."+mode+" .mode-icon{background:"+bg+";color:"+fg+"}"));
 }
 assert.match(css,/\.fortune-home-mode\{[^}]*flex-direction:row;align-items:flex-start/);
 assert.match(css,/\.fortune-mode-copy p\{font-size:15px/);
 assert.match(css,/\.mode-icon\{width:48px;height:48px;flex:none/);
 assert.doesNotMatch(home,/fortune-mode-cover-image|<img/);
});
test("sample pillars are fixed examples, with four equal columns and a highlighted day master",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx"),css=read("web-spa/src/fortune/unifiedHome.css");
 assert.match(home,/範例命盤 · SAMPLE/);
 assert.match(home,/samplePillars\.map/);
 assert.match(home,/index===2\?" day":""/);
 assert.match(css,/\.fortune-sample-pillars\{[^}]*repeat\(4,minmax\(0,1fr\)\)/);
 assert.match(css,/\.fortune-sample-pillar\.day\{background:rgba\(255,255,255,.13\)/);
 assert.doesNotMatch(home,/localStorage|CrewFortuneProfile|\.calculate\(/);
});
