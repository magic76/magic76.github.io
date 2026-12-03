const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const {stripTypeScriptTypes}=require("node:module");const read=p=>fs.readFileSync(p,"utf8");
function script(path){return stripTypeScriptTypes(read("web-spa/src/teacher/"+path),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"")}
function load(name,exports,dependencies={}){const api={};vm.runInNewContext(script(name)+"\nObject.assign(api,{"+exports+"})",{api,...dependencies});return api}
const words=load("confusingWords.ts","CONFUSING_WORDS_TOPICS");
const scenarios=load("englishScenarios.ts","ENGLISH_SCENARIOS");
const context=load("englishSelfStudyGames.ts","SPELLING_CHALLENGES,SENTENCE_CHALLENGES,scrambleWord,scrambledSentenceTiles,checkSpelling,checkSentenceOrder",{...words,...scenarios});
test("EN-33 spelling reuses original confusing words with distinct correct answers",()=>{
 const a=context.SPELLING_CHALLENGES;assert.ok(a.length>=20);assert.equal(new Set(a.map(x=>x.id)).size,a.length);
 for(const item of a){assert.ok(item.hintZh&&item.exampleZh);assert.ok(context.checkSpelling(item.word,item));assert.ok(context.checkSpelling(item.word.toUpperCase(),item));assert.ok(!context.checkSpelling(item.word+"x",item));assert.notEqual(context.scrambleWord(item.word),item.word)}
});
test("EN-33 sentence builder reuses original bilingual scenario lines and correct token order",()=>{
 const a=context.SENTENCE_CHALLENGES;assert.ok(a.length>=20);assert.equal(new Set(a.map(x=>x.id)).size,a.length);
 for(const item of a){assert.ok(item.chinese);assert.ok(item.tokens.length>=4);const correct=item.tokens.map((_,i)=>i);assert.ok(context.checkSentenceOrder(correct,item));assert.ok(!context.checkSentenceOrder([...correct].reverse(),item));const shuffled=context.scrambledSentenceTiles(item);assert.equal(shuffled.length,item.tokens.length);assert.notEqual(shuffled.map(x=>x.index).join(","),correct.join(","))}
});
test("EN-33 retired game URL redirects to vocabulary; legacy game logic remains offline",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read("web-spa/src/teacher/EnglishSelfStudyGamesPage.tsx");
 assert.match(app,/path="english-games" element=\{<Navigate to="\/teacher\/vocabulary" replace\/>\}/);assert.doesNotMatch(hub,/to="\/teacher\/english-games"/);assert.doesNotMatch(app,/import\("\.\/teacher\/EnglishSelfStudyGamesPage"\)/);
 assert.match(page,/aria-pressed=/);assert.match(page,/type="text"/);assert.match(page,/onClick=\{\(\)=>setSelected/);assert.match(page,/speakLearningText/);assert.match(page,/learningDeck/);
 assert.doesNotMatch(page,/CrewAI|useLiveSession|mediaDevices|getUserMedia|fetch\s*\(/);
});
