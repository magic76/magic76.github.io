const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/teacher/"+name,"utf8");
function load(name,exports,ctx={}){
 const js=stripTypeScriptTypes(read(name).replace(/import\s*(?:type\s+)?(?:\{[^}]*\}|\w+)\s*from\s*["\x27][^"\x27]*["\x27]\s*;?/g,"").replace(/\bexport\s+(?=(?:function|const|type)\b)/g,""),{mode:"strip"});
 return vm.runInNewContext("(function("+Object.keys(ctx).join(",")+"){"+js+"\nreturn {"+exports+"};})")(...Object.values(ctx));
}
const seed=load("androidVocabularySeed.ts","ANDROID_VOCABULARY_SEED");
const catalog=load("vocabularyCatalog.ts","VOCABULARY_WORDS,vocabularyCatalog",seed);
test("existing seed and vocabulary identities are preserved with 360 original example-backed words",()=>{
 const words=catalog.VOCABULARY_WORDS,examples=words.filter(row=>row[2].trim());
 assert.equal(seed.ANDROID_VOCABULARY_SEED.length,520);
 assert.equal(words.length,536);
 assert.equal(new Set(words.map(row=>row[0].toLowerCase())).size,536);
 assert.equal(examples.length,360);
 assert.equal(new Set(examples.map(row=>row[2].toLowerCase())).size,360);
 for(const row of examples){assert.ok(row[0].trim()&&row[1].trim()&&row[2].split(/\s+/).length>=4);assert.ok(row[3]&&row[4]&&Number.isFinite(row[5]));}
 const levels=Object.fromEntries(["Pre-A1","A2","B1","B2","C1"].map(level=>[level,examples.filter(row=>row[3]===level).length]));
 assert.deepEqual(levels,{"Pre-A1":217,A2:118,B1:9,B2:8,C1:8});
 for(const row of seed.ANDROID_VOCABULARY_SEED){const found=words.find(w=>w[0].toLowerCase()===row[0].toLowerCase());assert.ok(found,row[0]);}
 const phrases=load("dailyPhrases.ts","dailyPhrases",{learningLanguageCode:v=>v});
 assert.equal(phrases.dailyPhrases("en",new Date(2026,10,30),1000).length,100);
});
test("due and weak queues use existing persisted vocabulary progress and exclude already reviewed IDs",()=>{
 const local=new Map(),storage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)};
 const p=load("vocabularyProgress.ts","recordVocab,vocabProgress,vocabProgressSnapshot,dueVocabulary",{learningStorageKey:(k,l)=>l==="en"?k:k+"_"+l,localStorage:storage});
 const bank=catalog.VOCABULARY_WORDS.slice(0,5);
 const make=()=>load("vocabularyQueue.ts","reviewVocabularyPool,chooseReviewVocabulary",{vocabularyCatalog:()=>bank,localizedVocabulary:()=>bank,hasLocalizedGloss:()=>true,vocabProgress:p.vocabProgress,vocabProgressSnapshot:p.vocabProgressSnapshot,dueVocabulary:p.dueVocabulary,placementState:()=>({}),nextBandFloor:()=>0});
 p.recordVocab(bank[0][0],false);p.recordVocab(bank[1][0],true);
 let queue=make();
 assert.equal(queue.reviewVocabularyPool("weak").length,1);
 assert.equal(queue.chooseReviewVocabulary("weak")[0],bank[0][0]);
 assert.equal(queue.chooseReviewVocabulary("weak","zh-TW","en",new Set([bank[0][0]])),undefined);
 assert.equal(queue.reviewVocabularyPool("due","zh-TW","en",Date.now()+2*86400000).length,1);
 p.recordVocab(bank[0][0],true);
 queue=make();assert.equal(queue.reviewVocabularyPool("weak").length,0);
 assert.ok(local.has("crew_teacher_vocab_progress_v1"));
});
test("review uses existing route and safe collection, without new AI or analytics events",()=>{
 const page=read("VocabularyPage.tsx");
 assert.match(page,/review=due/);assert.match(page,/review=weak/);assert.match(page,/chooseReviewVocabulary\(reviewMode,native,language,reviewed.current\)/);
 assert.match(page,/<SaveStudyItem key=\{word\[0\]\+"-example"\}/);
 assert.doesNotMatch(page,/addDeckItem\(|CrewAI|ensureVocabularyContent|getUserMedia/);
 assert.equal((page.match(/trackUsageEvent\(/g)||[]).length,1);
});

test("swipe vocabulary mode supports immediate directional rating and retains the meaning reveal",()=>{
 const page=read("VocabularyPage.tsx"),challenge=read("SwipeVocabularyChallenge.tsx"),styles=read("swipeVocabulary.css");
 assert.ok(page.includes("mode=swipe"));assert.ok(page.includes("<SwipeVocabularyChallenge key={language+"));
 assert.ok(challenge.includes("function onPointerDown"));assert.ok(challenge.includes("rate(x>0)"));assert.ok(challenge.includes("setFlipped(!isKnown)"));assert.ok(challenge.includes("Math.sin(angle)"));assert.ok(challenge.includes("animation.finished.then"));
 assert.ok(challenge.includes("recordPlacement(word,isKnown,language)"));assert.ok(challenge.includes("recordVocab(word[0],isKnown,language)"));assert.ok(challenge.includes("koolo-vocab-swipe.ogg"));
 assert.ok(styles.includes("prefers-reduced-motion"));
});

test("swipe cards are the default vocabulary practice and choice mode remains available",()=>{
 const page=read("VocabularyPage.tsx"),challenge=read("SwipeVocabularyChallenge.tsx");
 assert.ok(page.includes('params.get("mode")==="choice"'));
 assert.ok(page.includes('reviewMode={reviewMode}/>'));
 assert.ok(challenge.includes('reviewVocabularyPool(reviewMode,native,language)'));
 assert.ok(challenge.includes('todayVocabulary(language)'));
});
