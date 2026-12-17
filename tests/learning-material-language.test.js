const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");
function load(name,args={},names=[]){
 const js=stripTypeScriptTypes(read(name).replace(/\bimport[^;\n]*(?:;|\n)/g,"").replace(/\bexport\s+(?=(?:function|const|type)\b)/g,""),{mode:"strip"});
 return vm.runInNewContext("(function("+Object.keys(args).join(",")+"){"+js+"\nreturn {"+names.join(",")+"};})")(...Object.values(args));
}
const targets=load("teacher/targetLanguages.ts",{},["TARGET_LANGUAGES"]);
const api=load("teacher/learningLanguages.ts",targets,["learningLanguageCode","learningMaterialAvailable","learningStorageKey","learningRouteAvailable"]);
test("English-only materials do not restrict conversation languages",()=>{
 for(const lang of targets.TARGET_LANGUAGES){
  assert.equal(api.learningLanguageCode(lang.value),lang.code);
  for(const material of ["vocabulary","phrasebook"])assert.equal(api.learningMaterialAvailable(material,lang.value),lang.code==="en");
 }
 assert.equal(api.learningMaterialAvailable("phrasebook","unknown"),false);
 assert.equal(api.learningMaterialAvailable("vocabulary","en-GB"),true);
 assert.equal(api.learningRouteAvailable("/teacher/live","ja"),true);
});
test("existing English keys remain compatible and progress is language scoped",()=>{
 const data=new Map(),localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const progress=load("teacher/vocabularyProgress.ts",{learningStorageKey:api.learningStorageKey,localStorage},["recordVocab","vocabProgress","incrementTodayVocabulary","todayVocabulary"]);
 progress.recordVocab("same",true,"en");progress.recordVocab("same",false,"ja");
 assert.equal(progress.vocabProgress("same").correct,1);
 assert.equal(progress.vocabProgress("same","ja").correct,0);
 assert.ok(data.has("crew_teacher_vocab_progress_v1"));
 assert.ok(data.has("crew_teacher_vocab_progress_v1_ja"));
 progress.incrementTodayVocabulary("ja");
 assert.equal(progress.todayVocabulary(),0);
 assert.equal(progress.todayVocabulary("ja"),1);
});
test("direct routes and hub share the availability gate; saved phrases are filtered without deleting",()=>{
 assert.match(read("App.tsx"),/LearningMaterialGate material="vocabulary"/);
 assert.match(read("App.tsx"),/LearningMaterialGate material="phrasebook"/);
 assert.match(read("pages/LearnSectionPage.tsx"),/shownTarget=clientReady\?targetLanguage:"英文"/);
 assert.match(read("pages/LearnHubDialog.tsx"),/target==="英文"\?\[\{to:"\/teacher\/vocabulary"/);
 assert.match(read("teacher/PhrasebookPage.tsx"),/readLearningDeck\(\)\.filter/);
 assert.match(read("teacher/dailyPhrases.ts"),/if\(!items.length\)return \[\]/);
});

test("English phrasebook provides 100 unique translated expressions over ten local days",()=>{
 const {dailyPhrases}=load("teacher/dailyPhrases.ts",{learningLanguageCode:api.learningLanguageCode},["dailyPhrases"]);
 const seen=new Set();
 for(let day=1;day<=10;day++){
  const date=new Date(2026,10,day),batch=dailyPhrases("en",date);
  assert.equal(batch.length,10);
  assert.equal(JSON.stringify(batch),JSON.stringify(dailyPhrases("en-GB",date)));
  assert.equal(JSON.stringify(batch),JSON.stringify(dailyPhrases("en",new Date(2026,10,day,23,59))));
  for(const phrase of batch){
   assert.ok(phrase.text.trim()&&phrase.translation.trim());
   const key=phrase.text.trim().toLowerCase();
   assert.ok(!seen.has(key),"duplicate: "+key);
   seen.add(key);
  }
 }
 assert.equal(seen.size,100);
 assert.ok(seen.has("sounds good to me."));
 assert.ok(seen.has("i'll get back to you later."));
 assert.equal(dailyPhrases("en",new Date(2026,10,1),1000).length,100);
 assert.equal(dailyPhrases("en",new Date(2026,10,1),3).length,3);
 assert.equal(dailyPhrases("unknown",new Date(2026,10,1)).length,0);
 // Existing non-English catalogs and default selection sizes are unchanged.
 for(const code of ["es","fr","de","it","pt","ja","ko","zh","vi","th","id"]){
  if(api.learningLanguageCode(code)===undefined)continue;
  const date=new Date(2026,10,1);
  assert.equal(dailyPhrases(code,date).length,5,code);
  assert.equal(dailyPhrases(code,date,100).length,8,code);
 }
});
