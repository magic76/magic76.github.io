const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=name=>fs.readFileSync(path.resolve(__dirname,"../web-spa/src/games",name),"utf8");

test("court and news share a compact cast strip with real friend portraits and accessible role labels",()=>{
 const ui=read("RoleScene.tsx"),css=read("roleScene.css");
 for(const page of ["CrazyCourtPage.tsx","NonsenseLiveNewsPage.tsx"]){
  assert.match(read(page),/crew-play-page role-scene-page/);
 }
 assert.match(ui,/<FriendAvatar friend=\{cast\[index\]\} className="role-scene-avatar" decorative/);
 assert.match(ui,/\["zoe","noah"\]:\["noah","max","zoe"\]/);
 assert.match(ui,/cast\[index\]\?\.voice\?\?role\.voice/);
 assert.match(ui,/<small>\{role.name\}<\/small>/);
 assert.doesNotMatch(ui,/◉|◆|▲|L\("角色","Cast"\)/);
 assert.match(css,/\.role-scene-actor\.is-speaking \.role-scene-avatar\{outline:3px/);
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

test("multi-role scenes show one compact deadline and distinguish paid wallet from scene limit",()=>{
 const ui=read("RoleScene.tsx"),css=read("roleScene.css");
 assert.match(ui,/if\(index!==0\)return openMeteredGuestSocket\(token\)/);
 assert.match(ui,/performance\.now\(\)\+Math\.max\(0,event\.deadlineMs-event\.serverNowMs\)/);
 assert.match(ui,/deadline:Math\.min\(localDeadline,serverDeadline\)/);
 assert.match(ui,/paidRemainingTime\(clock\.paidOutside,Math\.max\(0,Math\.ceil\(\(clock\.serverDeadline-now\)\/1000\)\)\)/);
 assert.match(ui,/formatCallClock\(left\)/);
 assert.match(ui,/formatCallClock\(paid\)/);
 assert.match(ui,/window\.clearInterval\(id\)/);
 assert.match(css,/\.role-scene-clock\{[^}]*font-size:11px/);
});
test("manual hangup preserves transcript and waits for relay settlement before replay",()=>{
 const ui=read("RoleScene.tsx"),starter=fs.readFileSync(path.resolve(__dirname,"../web-spa/src/labs/GuestDiscussionStarter.tsx"),"utf8");
 assert.match(ui,/run\.current=null;\s*if\(r\)\{r\.live\?\.stop\(\);release\(r\)\}/);
 assert.match(ui,/if\(event\.type==="settled"\)\{confirmed=true;finishSettlement\(true\)\}/);
 assert.match(ui,/socket\.addEventListener\("close",\(\)=>finishSettlement\(confirmed\),\{once:true\}\)/);
 assert.match(ui,/if\(settlement\.current!==current\)return/);
 assert.match(ui,/settlement\.current=null;setSettling\(false\);setSettlementUnconfirmed\(!confirmed\)/);
 assert.match(ui,/settling\?<p className="role-scene-notice" role="status">/);
 assert.match(ui,/disabled=\{sceneBusy\|\|settling\|\|startDisabled\}/);
 assert.match(starter,/access\.remaining===0&&\(balance\?\.reservedSeconds\?\?0\)>0/);
 for(const reason of ["service","capability","balance","reserved"])assert.match(starter,new RegExp(reason+":sceneZh"));
});
