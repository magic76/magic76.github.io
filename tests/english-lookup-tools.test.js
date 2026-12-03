const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(p,"utf8"),toJs=p=>stripTypeScriptTypes(read("web-spa/src/teacher/"+p),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
const bank={};vm.runInNewContext(toJs("englishLookupTools.ts")+"\nObject.assign(bank,{ENGLISH_LOOKUP_ITEMS,ENGLISH_LOOKUP_GROUPS,searchEnglishLookup,questionsForEnglishLookup})",{bank});
const quiz={};vm.runInNewContext(toJs("selfStudyQuiz.ts")+"\nObject.assign(quiz,{validateQuiz,createQuizState,answerQuiz,advanceQuiz,quizResult})",{quiz});
test("EN-34 has three distinct curated lookup tools and no guessed free-text corrections",()=>{
 assert.equal(bank.ENGLISH_LOOKUP_ITEMS.length,30);
 assert.deepEqual(Array.from(bank.ENGLISH_LOOKUP_GROUPS),["prepositions","mistakes","collocations"]);
 const ids=new Set();for(const group of bank.ENGLISH_LOOKUP_GROUPS){const items=bank.searchEnglishLookup(group,""),q=bank.questionsForEnglishLookup(group);assert.equal(items.length,10);assert.equal(q.length,10);assert.ok(quiz.validateQuiz(q));
 let state=quiz.createQuizState();for(const item of items){assert.ok(!ids.has(item.id));ids.add(item.id);for(const k of ["titleZh","expression","ruleZh","ruleEn","exampleEn","exampleZh"])assert.ok(item[k].trim(),item.id+" "+k)}
 for(const item of q)state=quiz.advanceQuiz(quiz.answerQuiz(state,q,item.id,item.correctIndex),q,item.id);
 assert.equal(quiz.quizResult(state,q).correct,10);
 }
 assert.equal(ids.size,30);
 assert.equal(bank.searchEnglishLookup("prepositions","since").length,1);
 assert.equal(bank.searchEnglishLookup("mistakes","discuss").length,1);
 assert.equal(bank.searchEnglishLookup("collocations","deadline").length,1);
 assert.equal(bank.searchEnglishLookup("mistakes","unmatched-xyz").length,0);
});
test("EN-34 lookup is no-key/no-mic, optional speech and has GSC caveat",()=>{
 const app=read("web-spa/src/App.tsx"),hub=read("web-spa/src/pages/LearnHubExtras.tsx"),page=read("web-spa/src/teacher/EnglishLookupToolsPage.tsx");
 assert.match(app,/path="english-tools"/);assert.doesNotMatch(hub,/to="\/teacher\/english-tools"/);assert.match(read("web-spa/src/teacher/CoursePage.tsx"),/to="\/teacher\/english-tools\?group=prepositions"/);assert.match(read("web-spa/src/teacher/VocabularyPage.tsx"),/to="\/teacher\/english-tools\?group=collocations"/);
 assert.match(page,/not a free-text translator or grammar checker/);assert.match(page,/speakLearningText/);assert.match(page,/<SelfStudyQuiz/);
 assert.doesNotMatch(page,/CrewAI|useLiveSession|mediaDevices|getUserMedia|fetch\s*\(/);
 const evidence=read("docs/english-free-search-tools-evidence.md");
 assert.match(evidence,/132/);assert.match(evidence,/資料不足/);assert.match(evidence,/seo-report\/latest.json/);
});
