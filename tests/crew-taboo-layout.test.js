const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("classic and quick Taboo no longer have playable layouts or entries",()=>{
 for(const file of ["TabooGamePage.tsx","QuickTabooChallenge.tsx","quickTaboo.css"])assert.equal(fs.existsSync(path.join(root,"web-spa/src/games",file)),false,file);
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 assert.match(app,/<Route path="\/games\/taboo" element=\{<Navigate to="\/games" replace\/>\}\/>/);
 assert.doesNotMatch(hub,/id:"taboo"|\/games\/taboo/);
 assert.doesNotMatch(app,/TabooGamePage|QuickTabooChallenge/);
});
test("retiring Taboo keeps the shared mini-game shell and number input accessible",()=>{
 const page=read("web-spa/src/games/NumberGamePage.tsx"),shell=read("web-spa/src/games/MiniGameFrame.tsx");
 assert.match(page,/<MiniShell>/);
 assert.match(page,/<label[^>]*htmlFor="crew-number"/);
 assert.match(page,/id="crew-number"[^>]*inputMode="numeric"/);
 assert.match(page,/<form onSubmit=/);
 assert.match(page,/<progress[^>]*aria-label=/);
 assert.match(shell,/<Link to="\/games"/);
 assert.doesNotMatch(page+shell,/MiniGameVoice|QuickTabooChallenge|useLiveSession/);
});
