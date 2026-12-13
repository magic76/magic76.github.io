const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.resolve(__dirname,"../",p),"utf8");
function load(p,names){
 const source=read(p).replace(/^import .+$/gm,"");
 const js=stripTypeScriptTypes(source).replace(/^export (const|function)/gm,"$1");
 const moduleRef={exports:{}};
 new Function("module","exports",js+"\nObject.assign(exports,{"+names.join(",")+"});")(moduleRef,moduleRef.exports);
 return moduleRef.exports;
}
test("Chinese Taboo has genuine Chinese prompts, words, and forbidden terms",()=>{
 const s=read("web-spa/src/games/chineseTaboo.ts");
 const cards=load("web-spa/src/games/chineseTaboo.ts",["CHINESE_TABOO_CARDS","drawChineseTabooDeck"]);
 assert.ok(cards.CHINESE_TABOO_CARDS.length>=12);
 for(const card of cards.CHINESE_TABOO_CARDS){
  assert.match(card.word,/^[\u3400-\u9fff]+$/);
  assert.equal(card.zh,card.word);
  assert.ok(card.banned.every(term=>/^[\u3400-\u9fff]+$/.test(term)));
  assert.ok(!card.clues.some(clue=>[card.word,...card.banned].some(bad=>clue.includes(bad))),"clue must not reveal forbidden words: "+card.word);
 }
 for(const level of ["easy","medium"]){
  const draw=cards.drawChineseTabooDeck(level,()=>0.42);
  assert.equal(draw.length,5);
  assert.equal(new Set(draw.map(c=>c.word)).size,5);
 }
 assert.equal(fs.existsSync(path.resolve(__dirname,"../web-spa/src/games/TabooGamePage.tsx")),false,"retired UI stays removed while pure card validation remains covered");
 assert.match(read("web-spa/src/games/tabooEngine.ts"),/Traditional Chinese noun/);
});
