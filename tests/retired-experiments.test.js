const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("retired Town, Magic and Creature Lab are no longer exposed",()=>{
 const app=read("web-spa/src/App.tsx");
 assert.doesNotMatch(app,/import\("\.\/(?:magic|town)\//);
 assert.match(app,/<Route path="\/town" element={<Navigate to="\/explore" replace\/>}\/>/);
 for(const name of ["town","magic"])assert.equal(fs.existsSync(path.join(__dirname,"../web-spa/src",name)),false,name+" source removed");
 const pkg=JSON.parse(read("package.json")),lock=JSON.parse(read("package-lock.json"));
 for(const dep of ["three","@react-three/fiber","@react-three/drei","@types/three"]){
  assert.ok(!pkg.dependencies?.[dep]&&!pkg.devDependencies?.[dep]);
  assert.ok(!Object.keys(lock.packages).some(key=>key.endsWith("/node_modules/"+dep)||key==="node_modules/"+dep));
 }
 assert.ok(pkg.dependencies["pinyin-pro"],"Mandarin learning stays available");
 assert.match(app,/<Route path="\/magic" element={<Navigate to="\/explore" replace\/>}\/>/);
 for(const file of ["ChatSectionPage.tsx","LearnSectionPage.tsx","ExploreSectionPage.tsx","MeSectionPage.tsx","HomePage.tsx","DesktopHomePage.tsx","MobileHomePage.tsx"]){
  assert.doesNotMatch(read("web-spa/src/pages/"+file),/creatureLabHref|CreatureLabResume|creatureProgress|to="\/magic"|to:"\/magic"/);
 }
 assert.doesNotMatch(read("web-spa/src/components/CrewFeatureMenuPanel.tsx"),/to:"\/magic"/);
});

test("normal chats no longer award creature energy",()=>{
 for(const file of ["live/TextChatPanel.tsx","teacher/LivePage.tsx","friends/FriendLiveConversation.tsx"]){
  assert.doesNotMatch(read("web-spa/src/"+file),/awardCreatureChatEnergy|useCreatureVoiceBridge|CreatureVoicePanel/);
 }
});

test("build replaces Creature Lab with a legacy redirect",()=>{
 const config=read("vite.web.config.ts");
 assert.match(config,/rmSync\(retiredLab, \{ recursive: true, force: true \}\)/);
 assert.match(read("scripts/prepare-cloudflare.mjs"),/\/crew-creature-lab\/\* \/explore 301/);
});

test("retired 3D locale chunks and artwork are absent",()=>{
 const index=read("web-spa/src/i18n/index.ts");
 assert.doesNotMatch(index,/export type RouteNamespace=[^;]*"magic"/);
 assert.doesNotMatch(index,/voice,magic,fortuneReport/);
 for(const lang of fs.readdirSync(path.join(__dirname,"../web-spa/src/i18n/locales"))){
  assert.equal(fs.existsSync(path.join(__dirname,"../web-spa/src/i18n/locales",lang,"magic.json")),false);
 }
 for(const file of ["assets/explore/town.webp","assets/explore/magic.webp","assets/town/crew-town-art-kit.glb"]){
  assert.equal(fs.existsSync(path.join(__dirname,"..",file)),false,file);
 }
});

test("retired standalone apps retain redirects but no longer ship their source",()=>{
 for(const file of ["assets/js/classie.js","assets/js/custom.js","assets/js/modernizr.custom.js","assets/plugins/bootstrap.js","assets/plugins/jquery-1.10.2.js","assets/plugins/vegas/images/loading.html","assets/plugins/vegas/jquery.vegas.min.css","assets/plugins/vegas/jquery.vegas.min.js","web-spa/public/crew-creature-lab/creature-sfx.js","web-spa/public/crew-creature-lab/creature-v6.js","web-spa/public/crew-creature-lab/creature.css","web-spa/public/crew-creature-lab/creature.js","web-spa/public/crew-creature-lab/index.html","web-spa/public/crew-creature-lab/voice-bridge.js","web-spa/src/pages/CreatureLabResume.tsx","web-spa/src/pages/creatureLabProgress.ts"])assert.equal(fs.existsSync(path.join(__dirname,"..",file)),false,file);
 assert.equal(fs.existsSync(path.join(__dirname,"../web-spa/public/crew-creature-lab")),false);
 assert.match(read("temp.html"),/crew-app\/#\//);
 assert.match(read("legacy-connect4.html"),/crew-app\/#\/games\/connect4/);
 for(const file of ["temp.html","legacy-connect4.html"])assert.doesNotMatch(read(file),/<script[^>]+src=/);
 const deploy=read("scripts/prepare-cloudflare.mjs");
 assert.ok(deploy.includes("/temp.html / 301"));
 assert.ok(deploy.includes("/legacy-connect4.html /games/connect4 301"));
});
