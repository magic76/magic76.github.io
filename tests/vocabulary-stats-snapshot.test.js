const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports,ctx={}){
 const js=stripTypeScriptTypes(read(name).replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+(?=(?:function|const|type)\b)/g,""),{mode:"strip"});
 return vm.runInNewContext("(function("+Object.keys(ctx).join(",")+"){"+js+"\nreturn {"+exports+"};})")(...Object.values(ctx));
}
const seed=load("androidVocabularySeed.ts","ANDROID_VOCABULARY_SEED");
const catalog=load("vocabularyCatalog.ts","VOCABULARY_WORDS",seed);

test("536-word statistics preserve previous totals with one storage read instead of 536",()=>{
 const ids=catalog.VOCABULARY_WORDS.map(word=>word[0]);
 assert.equal(ids.length,536);
 const now=Date.now(),progress={};
 for(let i=0;i<ids.length;i++){
  if(i%4===0)continue; // never practiced
  const streak=i%4===1?1:i%4===2?3:5;
  progress[ids[i]]={
   seen:streak,correct:streak,correctStreak:streak,
   lastSeenAt:now-86400000,
   nextReviewAt:i%2===0?now-86400000:now+86400000
  };
 }
 const local=new Map([["crew_teacher_vocab_progress_v1",JSON.stringify(progress)]]);
 let reads=0;
 const storage={
  getItem:key=>{reads++;return local.get(key)||null},
  setItem:(key,value)=>local.set(key,value)
 };
 const p=load("vocabularyProgress.ts","vocabProgress,vocabStats",{
  learningStorageKey:(key,language)=>language==="en"?key:key+"_"+language,
  localStorage:storage
 });
 const oldStats=()=>{
  const now=Date.now();let due=0,newCount=0,learning=0,mastered=0;
  ids.forEach(id=>{
   const word=p.vocabProgress(id,"en");
   if(!word.seen)newCount++;
   else{
    if(word.correctStreak>=3)mastered++;else learning++;
    if(word.nextReviewAt<=now)due++;
   }
  });
  return{total:ids.length,due,newCount,learning,mastered};
 };
 reads=0;const baseline=oldStats();
 assert.equal(reads,536,"old per-word lookup reads and parses 536 times");
 reads=0;const actual=p.vocabStats(ids,"en");
 assert.equal(reads,1,"one snapshot read for 536 words");
 assert.deepEqual(JSON.parse(JSON.stringify(actual)),baseline);
 // Missing and corrupt storage preserve previous default semantics.
 local.clear();reads=0;
 assert.deepEqual(JSON.parse(JSON.stringify(p.vocabStats(ids,"en"))),{
  total:536,due:0,newCount:536,learning:0,mastered:0
 });
 assert.equal(reads,1);
 local.set("crew_teacher_vocab_progress_v1","not-json");reads=0;
 assert.equal(p.vocabStats(ids,"en").newCount,536);
 assert.equal(reads,1);
});

test("vocabulary stats memo depends on the current language and answer progress",()=>{
 const page=read("VocabularyPage.tsx");
 assert.match(page,/useMemo\(\(\)=>\(\{\.\.\.vocabStats\(/);
 assert.match(page,/\}\),\[native,language,done\]\)/);
 assert.match(page,/progressStats",\{done:stats\.done/);
 assert.match(page,/recordVocab\(word\[0\],correct,language\)/);
 assert.match(page,/setDone\(nextDone\)/);
});
