const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/games/"+name,"utf8");
function load(name,exports,ctx={}){
 const js=stripTypeScriptTypes(read(name).replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+/g,""),{mode:"strip"});
 return vm.runInNewContext("(function("+Object.keys(ctx).join(",")+"){"+js+"\nreturn {"+exports+"};})")(...Object.values(ctx));
}
const taboo=load("tabooEngine.ts","TABOO_CARDS,tabooViolation,parseTabooLiveGuess,matchTabooGuess");
const quick=load("quickTaboo.ts","QUICK_TABOO_SECONDS,quickTabooDeck,judgeQuickTaboo,quickTabooSecondsLeft",taboo);
test("quick taboo has a single 120-second clock and a shuffled deck larger than five cards",()=>{
 assert.equal(quick.QUICK_TABOO_SECONDS,120);
 assert.equal(quick.quickTabooSecondsLeft(121000,1000),120);
 assert.equal(quick.quickTabooSecondsLeft(121000,121001),0);
 for(const level of ["easy","medium"]){
  const deck=quick.quickTabooDeck(level,()=>0.5);
  assert.ok(deck.length>5);assert.equal(new Set(deck.map(c=>c.word)).size,deck.length);
  assert.ok(deck.every(c=>c.level===level));
 }
});
test("only a genuine unambiguous model guess scores, and forbidden words take precedence",()=>{
 const card=taboo.TABOO_CARDS.find(c=>c.word==="apple");
 assert.equal(quick.judgeQuickTaboo(card,"A crunchy snack","Could it be an apple?").outcome,"correct");
 assert.equal(quick.judgeQuickTaboo(card,"It is red","Could it be an apple?").outcome,"violation");
 assert.equal(quick.judgeQuickTaboo(card,"Apple","Could it be an apple?").outcome,"violation");
 assert.equal(quick.judgeQuickTaboo(card,"A crunchy snack","Apple or pear?").outcome,"retry");
 assert.equal(quick.judgeQuickTaboo(card,"A crunchy snack","Could it be a pear?").outcome,"retry");
 assert.equal(quick.judgeQuickTaboo(card,"","Apple").outcome,"retry");
});
test("retired Taboo modes cannot mount a Live session, including legacy quick bookmarks",()=>{
 const app=fs.readFileSync("web-spa/src/App.tsx","utf8"),hub=read("CrewPlayHubPage.tsx"),shell=read("MiniGameFrame.tsx");
 for(const name of ["QuickTabooChallenge.tsx","TabooGamePage.tsx","quickTaboo.css"])assert.equal(fs.existsSync("web-spa/src/games/"+name),false,name);
 assert.match(app,/<Route path="\/games\/taboo" element=\{<Navigate to="\/games" replace\/>\}\/>/);
 assert.doesNotMatch(app,/QuickTabooChallenge|TabooGamePage/);
 assert.doesNotMatch(hub,/id:"taboo"|\/games\/taboo/);
 assert.doesNotMatch(shell,/MiniGameVoice|useLiveSession|GameVoiceDock/);
 assert.match(read("NumberGamePage.tsx"),/<MiniShell>/);
 assert.doesNotMatch(read("NumberGamePage.tsx"),/QuickTabooChallenge|MiniFriend|useLiveSession/);
});
