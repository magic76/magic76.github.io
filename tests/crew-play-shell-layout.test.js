const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const game=name=>fs.readFileSync(path.join(__dirname,"../web-spa/src/games",name),"utf8");

test("shared game panel provides portal, dialog semantics, focus trapping and Escape",()=>{
 const panel=game("GamePanel.tsx");
 assert.match(panel,/createPortal\(/);
 assert.match(panel,/aria-modal="true"/);
 assert.match(panel,/aria-labelledby=\{titleId\}/);
 assert.match(panel,/event\.key==="Escape"/);
 assert.match(panel,/event\.key!=="Tab"/);
 assert.match(panel,/triggerRef\.current\?\.focus\(\)/);
 assert.match(panel,/document\.body\.style\.overflow=previousOverflow/);
});
test("Number game keeps its history and destructive-change confirmation",()=>{
 const number=game("NumberGamePage.tsx");
 assert.match(number,/history\.slice\(-3\)/);
 assert.match(number,/<GamePanel label=\{t\("playHub\.number\.fullLog"\)\}/);
 assert.match(number,/window\.confirm/);
 assert.doesNotMatch(game("MiniGameFrame.tsx"),/MiniGameVoice|GameVoiceDock/);
});

test("Local game pages no longer render a fixed voice dock",()=>{
 for(const name of ["MiniGameFrame.tsx","CrewPlayGamePage.tsx","FriendGomokuPage.tsx"])assert.doesNotMatch(game(name),/GameVoiceDock|game-voice-dock/);
});

test("narrow-screen voice dock collapses but keeps status and controls on screen",()=>{
 const dock=game("GameVoiceDock.tsx");
 const css=game("gameVoiceDock.css");
 assert.match(dock,/aria-expanded=\{!collapsed\}/);
 assert.match(dock,/className="game-voice-dock-toggle"/);
 assert.match(css,/@media ?\(max-width:620px\)/);
 assert.match(css,/\.game-voice-dock\.is-collapsed\{display:flex/);
 assert.doesNotMatch(css,/\.game-voice-dock(?:\.is-collapsed)?\{[^}]*display:none/);
 assert.doesNotMatch(css,/visibility:hidden|opacity:0[;}]/);
 assert.match(game("FriendGomokuPage.tsx"),/<Link to="\/games" className="friend-gomoku-back"/);
});
