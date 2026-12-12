const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=name=>fs.readFileSync(path.resolve(__dirname,"../web-spa/src/games",name),"utf8");

test("court and news share an accessible role-labelled text transcript",()=>{
 const ui=read("RoleScene.tsx"),css=read("roleScene.css");
 for(const page of ["CrazyCourtPage.tsx","NonsenseLiveNewsPage.tsx"])assert.match(read(page),/crew-play-page role-scene-page/);
 assert.match(ui,/role="log"/);
 assert.match(ui,/<strong>\{line\.speaker\}<\/strong>/);
 assert.match(css,/\.role-scene-lines\{flex:1 1 auto;min-height:112px;overflow:auto/);
 assert.match(css,/\.role-scene--stage\{[^}]*100dvh/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("active stage supports reading, continuing and optional typed contributions",()=>{
 const ui=read("RoleScene.tsx"),css=read("roleScene.css");
 assert.match(ui,/role="log" tabIndex=\{0\}/);
 assert.match(ui,/className="role-scene-fiction"/);
 assert.match(ui,/maxLength=\{500\}/);
 assert.match(ui,/disabled=\{busy\|\|index===0\|\|!answer\.trim\(\)\}/);
 assert.match(ui,/advance\(index,lines,answer\)/);
 assert.match(ui,/advance\(index,lines,""\)/);
 assert.match(css,/\.role-scene-input,\.role-scene-controls\{[^}]*flex-shrink:0/);
});

test("court and news use the page width without a redundant outer card at any viewport",()=>{
 const css=read("roleScene.css");
 const outer=css.match(/\.role-scene\{([^}]+)\}/g);
 assert.equal(outer.length,1,"no mobile outer card override");
 assert.match(outer[0],/width:100%;margin:0;padding:0;/);
 assert.doesNotMatch(outer[0],/[;{](?:background(?:-color)?|border(?:-radius)?|box-shadow|max-width):/);
 assert.match(css,/\.crew-play-page\.role-scene-page\{padding-inline:8px\}/);
 assert.match(css,/\.role-scene-page:has\(\.role-scene--stage\) \.crew-play-game-header\{[^}]*margin:0 0 4px;/);
 assert.match(css,/\.role-scene-preview\{[^}]*background:/);
 assert.match(css,/\.role-scene-lines\{[^}]*overflow:auto/);
});

test("role scene follows website theme for readable setup and stage surfaces",()=>{
 const css=read("roleScene.css");
 assert.doesNotMatch(css,/color-scheme:dark|color:#(?:f6f5fa|c0c1cc|d5d5df)|background:#(?:252731|0c0e13)/);
 for(const selector of [".role-scene-setup label",".role-scene-preview",".role-scene-lines",".role-scene-language"]){
  const rule=css.split(selector+"{")[1]?.split("}")[0];assert.ok(rule&&/var\(--(?:text|surface|muted)\)/.test(rule),selector);
 }
 assert.match(css,/\.role-scene \.role-scene-primary\{[^}]*color:#fff/);
});

test("Text scenes use personal Gemini keys without voice metering",()=>{
 const ui=read("RoleScene.tsx");
 assert.match(ui,/geminiKey\(\)/);
 assert.match(ui,/preferLive:false,strictModels:true/);
 assert.doesNotMatch(ui,/openMeteredGuestSocket|paidRemainingTime|GuestDiscussionStarter|formatCallClock/);
});

test("Ending a scene invalidates pending responses and prevents duplicate steps",()=>{
 const ui=read("RoleScene.tsx");
 assert.match(ui,/epoch\.current\+=1;pending\.current=false/);
 assert.match(ui,/if\(epoch\.current!==generation\)return/);
 assert.match(ui,/if\(pending\.current\|\|!hasKey/);
 assert.match(ui,/if\(step\+1===spec\.scene\.steps\.length\)/);
 assert.match(ui,/onClick=\{reset\}/);
});

