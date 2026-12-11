const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Fortune SEO assets remain intact while homepage uses the new banners",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 assert.equal((home.match(/className="fortune-home-mode /g)||[]).length,3);
 assert.equal((home.match(/className="fortune-mode-banner"/g)||[]).length,3);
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
 assert.match(home,/src="\/fortune\/banners\/banner-bazi.webp"/);
});

test("mode cards use the approved three colors, full links and readable names",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx"),css=read("web-spa/src/fortune/unifiedHome.css");
 for(const [mode,fg] of [["bazi","#C77725"],["tarot","#2BA471"],["vedic","#3F78D7"]]){
  assert.ok(home.includes('t("home.'+mode+'")'));
  assert.ok(home.includes('t("home.'+mode+'Desc")'));
  assert.ok(home.includes('className="fortune-home-mode '+mode+'" to="/fortune/reading?mode='+mode+'"'));
  assert.ok(css.includes(".fortune-home-mode."+mode+" .fortune-mode-go{color:"+fg+"}"));
 }
 assert.match(css,/\.fortune-home-mode\{[^}]*flex-direction:column;align-items:stretch/);
 assert.match(css,/\.fortune-mode-copy p\{font-size:15px/);
 assert.match(css,/\.fortune-mode-banner\{[^}]*aspect-ratio:16\/9/);
 for(const mode of ["bazi","tarot","vedic"]){
  assert.ok(home.includes('src="/fortune/banners/banner-'+mode+'.webp" alt={t("homeV2.banner.'+mode+'")} loading="lazy"'));
 }
});
test("static identity examples use three model archetypes and no calculation",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx"),css=read("web-spa/src/fortune/unifiedHome.css");
 assert.match(home,/\["illuminator","anchor","explorer"\]\.map/);
 assert.match(home,/t\("homeV2.example"\)/);
 assert.match(css,/\.fortune-example-grid\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 const identity=read("web-spa/src/fortune/identity.ts");
 for(const locale of ["zh-TW","zh-CN","en"]){
  const copy=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/fortune.json")).homeV2;
  assert.equal(Object.keys(copy.roles).length,3);
  for(const role of Object.values(copy.roles)){
   assert.ok(role.title&&role.core);
   if(locale!=="zh-CN"){assert.ok(identity.includes(role.title));assert.ok(identity.includes(role.core));}
  }
 }
 assert.doesNotMatch(home,/localStorage|CrewFortuneProfile|\.calculate\(/);
});

test("new banner assets are present and are WebP",()=>{
 for(const mode of ["bazi","tarot","vedic"]){const asset=path.join(root,"web-spa/public/fortune/banners","banner-"+mode+".webp");assert.ok(fs.existsSync(asset),"served banner asset exists: "+mode);const data=fs.readFileSync(asset);assert.equal(data.toString("ascii",0,4),"RIFF");assert.equal(data.toString("ascii",8,12),"WEBP");}
});
