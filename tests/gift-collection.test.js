const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const out=fs.mkdtempSync(path.join(os.tmpdir(),"koolo-gifts-"));
execFileSync(path.join(root,"node_modules/.bin/tsc"),["--target","ES2022","--module","commonjs","--skipLibCheck","--outDir",out,path.join(root,"web-spa/src/live/giftCollection.ts")]);
global.localStorage={data:new Map(),getItem(k){return this.data.get(k)||null},setItem(k,v){this.data.set(k,v)}};
const gift=require(path.join(out,"giftCollection.js"));
const exchange=[{input:"I ordered a latte.",output:"You ordered a latte."}];

test("gift data is local, tolerant, and contains the twelve approved creatures",()=>{
 assert.equal(gift.GIFT_STORAGE_KEY,"koolo-gifts");
 assert.equal(gift.GIFT_CREATURES.length,12);
 assert.deepEqual(gift.parseGiftState("not json","2026-12-18").pending,[]);
 assert.equal(gift.voiceExchange([{input:"hello"}]),false);
 assert.equal(gift.voiceExchange(exchange),true);
});

test("the first exchange gives one daily gift and crossing ten minutes gives one more",()=>{
 let n=0,state=gift.emptyGiftState("2026-12-18");
 let result=gift.completeGiftCall(state,exchange,8*60_000,"2026-12-18",()=>`box-${++n}`);state=result.state;
 assert.equal(result.added.length,1);assert.equal(state.dailyBoxes,1);
 result=gift.completeGiftCall(state,exchange,2*60_000,"2026-12-18",()=>`box-${++n}`);
 assert.equal(result.added.length,1);assert.equal(result.state.dailyBoxes,2);assert.equal(result.state.dailySeconds,600);
 result=gift.completeGiftCall(result.state,exchange,60_000,"2026-12-18",()=>`box-${++n}`);
 assert.equal(result.added.length,0);assert.equal(result.state.dailyBoxes,2);
});

test("relationship milestones count distinct active dates and welcome users after a break",()=>{
 let n=0,state=gift.emptyGiftState("2026-12-18");
 state=gift.completeGiftCall(state,exchange,30_000,"2026-12-18",()=>`box-${++n}`).state;
 let result=gift.completeGiftCall(state,exchange,30_000,"2026-12-19",()=>`box-${++n}`);
 assert.equal(result.milestone,2);assert.equal(result.cameBack,false);
 result=gift.completeGiftCall(result.state,exchange,30_000,"2026-12-22",()=>`box-${++n}`);
 assert.equal(result.milestone,undefined);assert.equal(result.cameBack,true);
 assert.equal(result.state.relationshipDates.length,3);
});

test("rarity odds, duplicates-to-stars, and unopened-box persistence are explicit",()=>{
 assert.equal(gift.rollGiftCreature(()=>0.1).rarity,"common");
 assert.equal(gift.rollGiftCreature(()=>0.7).rarity,"shiny");
 assert.equal(gift.rollGiftCreature(()=>0.9).rarity,"rare");
 assert.equal(gift.rollGiftCreature(()=>0.99).rarity,"legendary");
 const state={...gift.emptyGiftState("2026-12-18"),collection:{mochi:"2026-12-17"},pending:[{id:"gift-1",kind:"daily",createdAt:"2026-12-18"}]};
 const next=gift.openGiftBox(state,"gift-1",gift.GIFT_CREATURES.find(c=>c.id==="mochi"),"2026-12-18");
 assert.equal(next.stars,1);assert.equal(next.pending.length,0);assert.equal(next.collection.mochi,"2026-12-17");
 assert.equal(gift.evidencePraise("I like coffee.",1).text,"I like coffee.");
});

test("the return card and album keep the gift interaction accessible and reduced-motion aware",()=>{
 const call=fs.readFileSync(path.join(root,"web-spa/src/live/GuestTrialExperience.tsx"),"utf8");
 const album=fs.readFileSync(path.join(root,"web-spa/src/live/GiftCollection.tsx"),"utf8");
 const css=fs.readFileSync(path.join(root,"web-spa/src/live/giftCollection.css"),"utf8");
 const app=fs.readFileSync(path.join(root,"web-spa/src/App.tsx"),"utf8");
 assert.match(call,/completeGiftCall\(getGiftState\(\),turns/);assert.match(call,/voiceExchange\(turns\)/);
 assert.match(album,/aria-modal="true"/);assert.match(album,/state\.collection\[creature\.id\]/);
 assert.match(album,/isDuplicate\?t\("duplicateReveal"\):t\("revealTitle"\)/);
 assert.match(album,/t\("duplicateStars",\{count:STARS_BY_RARITY\[reward\.rarity\]\}\)/);
 assert.match(css,/\.gift-album-creature time,\.gift-album-creature small\{font-size:12px/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);assert.match(css,/min-height:44px/);
 assert.match(app,/path="\/me\/gifts"/);
});
