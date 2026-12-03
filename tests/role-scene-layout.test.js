const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=name=>fs.readFileSync(path.resolve(__dirname,"../web-spa/src/games",name),"utf8");

test("court and news share a compact cast strip and local semantic vector icons",()=>{
 const ui=read("RoleScene.tsx"),icons=read("SceneRoleIcon.tsx"),css=read("roleScene.css");
 for(const page of ["CrazyCourtPage.tsx","NonsenseLiveNewsPage.tsx"]){
  assert.match(read(page),/crew-play-page role-scene-page/);
 }
 assert.match(ui,/<SceneRoleIcon game=\{game\} index=\{index\}/);
 assert.doesNotMatch(ui,/◉|◆|▲|L\("角色","Cast"\)/);
 assert.match(icons,/<svg[^>]*aria-hidden="true"/);
 assert.match(icons,/game==="crazy-court"/);
 assert.match(css,/\.role-scene-actor\{[^}]*display:flex/);
 assert.match(css,/\.role-scene-lines\{flex:1 1 auto;min-height:112px;overflow:auto/);
 assert.match(css,/\.role-scene--stage\{[^}]*100dvh/);
 assert.match(css,/prefers-reduced-motion:reduce/);
});

test("active stage hides repeated help and keeps accessible transcript and action buttons",()=>{
 const ui=read("RoleScene.tsx"),css=read("roleScene.css");
 assert.match(ui,/status==="idle"&&<p>\{L\("旁聽或隨時插話/);
 assert.match(ui,/className="role-scene-lines" role="log" tabIndex=\{0\}/);
 assert.match(ui,/speaker===index&&\(status==="talking"\|\|status==="waiting"\)/);
 assert.match(ui,/className="role-scene-speaking" aria-label=/);
 assert.match(ui,/className="role-scene-fiction"/);
 assert.match(css,/\.role-scene-input,\.role-scene-controls\{[^}]*flex-shrink:0/);
 assert.match(ui,/submitInterruptionText/);
 assert.match(ui,/onClick=\{\(\)=>void record\(\)\}/);
 assert.match(ui,/onClick=\{backToSetup\}/);
});
