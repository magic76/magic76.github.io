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
 const p=load("vocabularyProgress.ts","recordVocab,vocabProgress,vocabProgressSnapshot,dueVocabulary,matchesVocabularyReview",{learningStorageKey:(k,l)=>l==="en"?k:k+"_"+l,localStorage:storage});
 const bank=catalog.VOCABULARY_WORDS.slice(0,5);
 const make=()=>load("vocabularyQueue.ts","reviewVocabularyPool,chooseReviewVocabulary",{vocabularyCatalog:()=>bank,localizedVocabulary:()=>bank,hasLocalizedGloss:()=>true,vocabProgress:p.vocabProgress,vocabProgressSnapshot:p.vocabProgressSnapshot,dueVocabulary:p.dueVocabulary,matchesVocabularyReview:p.matchesVocabularyReview,placementState:()=>({}),nextBandFloor:()=>0});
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
 assert.ok(challenge.includes("function onPointerDown"));assert.ok(challenge.includes("rate(x>0,x,y,speed)"));
 assert.match(challenge,/onPointerCancel=\{e=>release\(e,true\)/);
 assert.match(challenge,/setFlipped\(v=>!v\)/);
 assert.doesNotMatch(challenge.slice(challenge.indexOf("function rate("),challenge.indexOf("undo.current=()=>")),/setFlipped/);
 assert.match(challenge,/cards.slice\(index,index\+3\)/);
 const exit=read("swipeEffects.ts");
 assert.match(exit,/animation.finished.then\(clear,clear\)/);
 assert.match(exit,/card.cloneNode\(true\)/);
 assert.match(challenge,/className="swipe-exits" inert/);
 assert.ok(challenge.indexOf("setIndex(index+1)")>0&&challenge.indexOf("setIndex(index+1)")<challenge.indexOf("exitCard("));
 assert.doesNotMatch(challenge,/animation.finished|setBusy/);
 assert.match(challenge,/playSwipe\(ctx,effect,power\)/);
 assert.ok(challenge.includes("recordPlacement(word,isKnown,language)"));assert.ok(challenge.includes("recordVocab(word[0],isKnown,language)"));assert.ok(challenge.includes("koolo-vocab-swipe.ogg"));
 assert.ok(styles.includes("prefers-reduced-motion"));
});

test("swipe cards are the default vocabulary practice and choice mode remains available",()=>{
 const page=read("VocabularyPage.tsx"),challenge=read("SwipeVocabularyChallenge.tsx");
 assert.ok(page.includes('params.get("mode")==="choice"'));
 assert.ok(page.includes('reviewMode={reviewMode}/>'));
 assert.ok(challenge.includes('reviewVocabularyPool(reviewMode,native,language)'));
 assert.ok(challenge.includes('chooseSwipeVocabularyRound(native,language,ROUND_SIZE,exclude)'));
 assert.ok(challenge.includes('todayVocabulary(language)'));
});

test("swipe vocabulary rounds advance to unseen words and include next-band probes near band ceiling",()=>{
 const local=new Map(),storage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)};
 const ctx={learningStorageKey:(k,l)=>l==="en"?k:k+"_"+l,localStorage:storage};
 const p=load("vocabularyProgress.ts","recordVocab,vocabProgress,vocabProgressSnapshot,dueVocabulary,matchesVocabularyReview",ctx);
 const a=load("adaptivePlacement.ts","placementState,recordPlacement,nextBandFloor",ctx);
 const bank=catalog.VOCABULARY_WORDS;
 const q=load("vocabularyQueue.ts","chooseSwipeVocabularyRound",{vocabularyCatalog:()=>bank,localizedVocabulary:()=>bank,hasLocalizedGloss:()=>true,vocabProgress:p.vocabProgress,vocabProgressSnapshot:p.vocabProgressSnapshot,dueVocabulary:p.dueVocabulary,matchesVocabularyReview:p.matchesVocabularyReview,placementState:a.placementState,nextBandFloor:a.nextBandFloor});
 const round1=q.chooseSwipeVocabularyRound("zh-TW","en",10);
 assert.equal(round1.length,10);
 for(const w of round1){p.recordVocab(w[0],true,"en");a.recordPlacement(w,true,"en")}
 const round1Ids=new Set(round1.map(w=>w[0]));
 const round2=q.chooseSwipeVocabularyRound("zh-TW","en",10,round1Ids);
 assert.equal(round2.length,10);
 assert.equal(round2.filter(w=>round1Ids.has(w[0])).length,0,"next round should not repeat just-finished words");
 // Explicitly place learner at band ceiling (60) to verify deterministic next-band probes (>= 61).
 storage.setItem("crew_teacher_placement_v2",JSON.stringify({score:60,attempts:12,calibrationRemaining:0,probeWins:0,forceProbe:false,recovery:0}));
 const probeRound=q.chooseSwipeVocabularyRound("zh-TW","en",10,round1Ids);
 assert.ok(probeRound.some(w=>w[5]>=61),"near band ceiling, round should include next-band probe words");
});

test("exit follows release position in both directions and arcs off screen",()=>{
 const {swipeFrames}=load("swipeMotion.ts","swipeFrames");
 for(const dir of [-1,1]){
  const frames=swipeFrames(80*dir,10,dir,360,0);
  const coords=frames.map(f=>f.transform.match(/translate3d\(([-.\d]+)px,([-.\d]+)px/).slice(1).map(Number));
  assert.equal(coords[0][0],80*dir);assert.equal(coords[0][1],10);
  assert.ok(coords.every(([x],i)=>!i||dir*(x-coords[i-1][0])>=0));
  assert.ok(Math.abs(coords[1][1]-10)<1);
  assert.ok(coords[12][1]<-150&&coords.at(-1)[0]*dir>=360);
  assert.ok(Math.abs(coords.at(-1)[1]-10)<.01);
  assert.equal(frames.at(-1).opacity,0);
 }
});
test("undo restores the actual progress, legacy counter and placement and protects concurrent updates",()=>{
 const data=new Map(),ctx={localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},learningStorageKey:k=>k};
 const {saveRating}=load("swipeMotion.ts","saveRating",ctx);
 const p=load("vocabularyProgress.ts","incrementTodayVocabulary,recordVocab",ctx);
 const a=load("adaptivePlacement.ts","recordPlacement",ctx);
 const word=catalog.VOCABULARY_WORDS[0];
 const write=()=>{p.incrementTodayVocabulary("en");a.recordPlacement(word,false,"en");p.recordVocab(word[0],false,"en")};
 const undo=saveRating("en",write);assert.equal(data.size,5);assert.ok(undo());assert.equal(data.size,0);
 write();const before=new Map(data);assert.ok(saveRating("en",write)());assert.deepEqual(data,before);
 const stale=saveRating("en",write);write();assert.equal(stale(),false);assert.equal(data.get("crew_vocab_today"),"3");
});

test("all 24 swipe effects remain reachable without consecutive repeats",()=>{
 let step=0;
 const {choose}=load("swipeEffects.ts","choose",{Math:{min:Math.min,abs:Math.abs,random:()=>((step++*37)%1000)/1000}});
 const found=new Set();
 for(const speed of [0,1.5]){
  let previous;const bag=[],round=new Set();
  for(let i=0;i<2000;i++){
   const effect=choose(speed,previous,bag);
   round.add(effect);
   if(!bag.length){assert.equal(round.size,24);round.clear()}
   assert.notEqual(effect,previous);found.add(effect);previous=effect;
  }
 }
 assert.equal(found.size,24);
});

test("each normal deck cycle includes every exit and its audio, with no hidden tier",()=>{
 const {choose}=load("swipeEffects.ts","choose");
 const bag=[],sounds=read("swipeSound.ts"),names=new Set();
 let previous;
 for(let i=0;i<24;i++){
  previous=choose(i%2?0:2,previous,bag);
  names.add(previous);
  assert.equal(bag.length,23-i);
  if(previous!=="arc")assert.ok(sounds.includes('case "'+previous+'"'),previous);
 }
 assert.deepEqual([...names].sort(),"arc blinds bolt bounce crumple domino duck dust fire glass glitch ice jelly laser leaf petals plane portal sand spin tear tiles vortex water".split(" "));
});

test("pronunciation buttons share the bottom save row with optional saves",()=>{
 const source=read("SwipeVocabularyChallenge.tsx");
 assert.equal((source.match(/<PronounceButton /g)||[]).length,1);
 assert.doesNotMatch(source,/swipe-tools/);
 assert.match(source,/className="crew-vocab-swipe-save">\s*\{!depth&&[\s\S]*?<SaveStudyItem[\s\S]*?className="swipe-mic"[\s\S]*?<PronounceButton/);
 assert.match(source,/state.skip=true;play\(true\)/);
 assert.match(source,/!press.current.skip\)play\(false\)/);
 assert.match(source,/onPointerCancel=\{cancel\}/);
 assert.match(source,/className="swipe-example-play"/);
 assert.match(source,/crew_vocab_swipe_autoplay_v1/);
 assert.match(source,/swipe-level-pill/);
 assert.match(source,/onSpeak\(card\[0\]\)/);
 assert.match(source,/<SaveStudyItem key=\{word\[0\]\+"-example"\} text=\{word\[2\]\} translation=\{word\[1\]\}/);
 assert.match(source,/ui\.practiceRegular/);
 assert.match(source,/ui\.reviewWeakLeft/);
 const swipeCopy=read("swipeVocabularyCopy.ts");
 assert.match(swipeCopy,/Practice 10 regular words/);
 assert.match(swipeCopy,/Review tricky words/);
 assert.match(read("VocabularyPage.tsx"),/<SaveStudyItem key=\{word\[0\]\+"-example"\} text=\{word\[2\]\} translation=\{word\[1\]\}/);
 assert.match(read("phraseSwipePractice.tsx"),/byExample\.get\(item\.originalText\.trim\(\)\.toLowerCase\(\)\)/);
});

test("daily dialogue prompts stay paired with all 100 rotating English replies",()=>{
 const {dialogueLeads}=load("phraseSwipeDialogues.ts","dialogueLeads");
 const {dailyPhrases}=load("dailyPhrases.ts","dailyPhrases",{learningLanguageCode:x=>x});
 const {roundQuestions,gap}=load("studyRound.ts","roundQuestions,gap");
 const day=new Date(2026,11,30);
 const daily=dailyPhrases("en",day,100);
 assert.equal(new Set(daily.map(x=>x.text)).size,100);
 assert.deepEqual(daily.slice(0,10),dailyPhrases("en",day));
 const cards=daily.map(({text,translation})=>{
  const pair=dialogueLeads[text];
  assert.ok(pair?.[0].trim()&&pair[1].trim(),text);
  return [text,translation,pair[0],"","dialogue",0];
 });
 for(let i=0;i<100;i+=10){
  const batch=cards.slice(i,i+10);
  for(const context of [false,true]){
   const questions=roundQuestions(batch,context);
   assert.equal(questions.length,10);
   for(const q of questions){
    assert.ok(batch.includes(q.card));
    assert.equal(q.prompt,q.card[context?2:0]);
    assert.equal(new Set(q.options).size,q.options.length);
    assert.ok(q.options.includes(q.answer)&&q.options.every(v=>batch.some(card=>card[context?0:1]===v)));
   }
  }
 }
 assert.equal(gap(["art","","A cart of art."]),"A cart of _____.");
 assert.equal(gap(["car","","A cart."]),"");
 assert.equal(roundQuestions(cards.slice(0,1),true).length,0);
});
test("saved ratings advance known cards only and undo preserves unrelated saves",()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(_,v)=>{raw=v}};
 const d=load("learningDeck.ts","addDeckItem,rateSavedCard,dueDeckItems,readLearningDeck",{localStorage:storage});
 const [first]=d.addDeckItem({originalText:"Thanks!",category:"phrase",notes:"",translation:"謝謝"});
 const undo=d.rateSavedCard(first.id,true);
 assert.equal(d.dueDeckItems().length,0);
 d.addDeckItem({originalText:"Cheers!",category:"phrase",notes:"",translation:"乾杯"});
 assert.ok(undo());assert.equal(d.dueDeckItems().length,2);
 const stale=d.rateSavedCard(first.id,true);
 d.rateSavedCard(first.id,false);
 assert.equal(d.dueDeckItems().length,2);
 assert.equal(stale(),false);
 assert.equal(d.readLearningDeck()[1].reviewCount,1);
});

test("resume uses one progress snapshot, separates material languages and links only owned photo notes",()=>{
 const local=new Map(),reads=[];
 const localStorage={getItem:key=>{reads.push(key);return local.get(key)??null},setItem:(key,value)=>local.set(key,value)};
 const targets=load("targetLanguages.ts","TARGET_LANGUAGES");
 const languages=load("learningLanguages.ts","learningLanguageCode,learningMaterialAvailable,learningStorageKey",targets);
 const vocab=load("vocabularyProgress.ts","recordVocab,vocabProgressSnapshot,matchesVocabularyReview",{...languages,localStorage});
 const deck=load("learningDeck.ts","addDeckItem,dueDeckItems,learningDeck,reviewDeckItem",{localStorage});
 const notes=load("../pages/voiceNoteStore.ts","readNotes,changeNote",{localStorage});
 const {practiceResume}=load("practiceResume.ts","practiceResume",{
  ...languages,...vocab,...deck,...notes,localStorage,isPhotoNoteId:(owner,id)=>id.startsWith("learn-photo:"+encodeURIComponent(owner)+":")
 });
 assert.equal(practiceResume("英文",null).length,0);
 vocab.recordVocab("gate",false);
 const progressKey="crew_teacher_vocab_progress_v1";
 const progress=JSON.parse(local.get(progressKey));
 progress.gate.nextReviewAt=1;
 progress.train={seen:1,correct:1,correctStreak:1,nextReviewAt:1,lastSeenAt:1};
 local.set(progressKey,JSON.stringify(progress));
 const [saved]=deck.addDeckItem({originalText:"Which gate?",category:"correction",language:"en"});
 deck.addDeckItem({originalText:"予約",category:"vocab",language:"ja"});
 const note={id:"learn-photo:member:12:token",text:"Private note",target:"en-US",spoken:"zh-TW",createdAt:12};
 for(const item of [note,{...note,id:"learn-photo:other:10:x"},{...note,id:"plain-note"},{...note,id:"learn-photo:member:13:y",target:"ja-JP"}])notes.changeNote("member",item);
 reads.length=0;
 const rows=practiceResume("英文","member");
 assert.equal(reads.filter(k=>k===progressKey).length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(rows)),[
  {kind:"weak",to:"/teacher/vocabulary?review=weak",count:1},
  {kind:"saved",to:"/teacher/phrasebook?view=review&due=1",count:1},
  {kind:"photo",to:"/notes",state:{previewPhotoId:note.id},count:1}
 ]);
 assert.equal(practiceResume("日文","member")[0].state.previewPhotoId,"learn-photo:member:13:y");
 assert.equal(practiceResume("日文","other").length,0);
 assert.equal(practiceResume("英文",null).length,2);
 vocab.recordVocab("gate",true);
 deck.reviewDeckItem(saved.id);
 local.set("crew_home_hide_message_preview_v1","1");
 const due=practiceResume("英文","member");
 assert.equal(due.length,1);assert.equal(due[0].to,"/teacher/vocabulary?review=due");
 local.clear();
 local.set("koolo_voice_notes_v1:member","bad json");
 assert.equal(practiceResume("英文","member").length,0);
 assert.doesNotMatch(read("practiceResume.ts"),/vocabularyCatalog|dailyPhrases|readPhotos|fetch\(/);
});

test("the swipe handoff only queues the chosen expression once, in the current language, with voice confirmation",()=>{
 const tab=new Map();
 const sessionStorage={getItem:key=>tab.get(key),setItem:(key,value)=>tab.set(key,value),removeItem:key=>tab.delete(key)};
 const {queueReviewFocus,consumeReviewFocus}=load("learningReview.ts","queueReviewFocus,consumeReviewFocus",{
  sessionStorage,normalizeLearningLanguage:x=>x,studentMemories:()=>[]
 });
 assert.equal(queueReviewFocus("英文","  Which gate? "),true);
 assert.equal(consumeReviewFocus("英文"),"Which gate?");
 assert.equal(consumeReviewFocus("英文"),"");
 assert.equal(queueReviewFocus("英文","gate"),true);
 assert.equal(consumeReviewFocus("日文"),"");
 assert.equal(queueReviewFocus("英文","  "),false);
 sessionStorage.setItem=()=>{throw Error("blocked")};
 assert.equal(queueReviewFocus("英文","gate"),false);
 const page=read("SwipeVocabularyChallenge.tsx");
 assert.match(page,/missed\[0\]\?\?cards\[0\]/);
 assert.match(page,/onClick=\{practiceWithTeacher\}/);
 assert.match(page,/!queueReviewFocus\(target,focus\)[\s\S]*?return;[\s\S]*?navigate\("\/teacher\/live\?intent=review",\{state:\{confirmVoiceStart:true\}\}\)/);
});


test("swipe vocabulary cards show local US IPA for catalog entries",()=>{
 const source=read("SwipeVocabularyChallenge.tsx");
 const ipa=read("vocabularyIpa.ts");
 assert.match(source,/vocabularyIpa\(item\[0\]\)/);
 assert.match(source,/language===\"en\"/);
 assert.match(ipa,/\"borrow\":\"\/ˈbɑ/);
 assert.match(ipa,/export function vocabularyIpa\(word:string\)/);
});

test("caption collection saves unknown words and context without replacing reviews or evicting a full deck",()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}};
 const core=load("learningDeck.ts","readLearningDeck,reviewDeckItem,addDeckItem",{localStorage:storage});
 const deck={...core,...load("captionWordDeck.ts","saveCaptionWord,fillSavedWordGloss",core)};
 assert.equal(deck.saveCaptionWord("serendipitous","It was a serendipitous encounter.","en"),"saved");
 const [item]=deck.readLearningDeck();
 assert.equal(item.originalText,"serendipitous");assert.equal(item.notes,"It was a serendipitous encounter.");assert.equal(item.translation,"");
 assert.equal(deck.fillSavedWordGloss(item.id,"意外而幸運的"),true);
 deck.reviewDeckItem(item.id);
 const before=raw;
 assert.equal(deck.saveCaptionWord("Serendipitous","A different sentence.","en"),"saved");
 assert.equal(raw,before,"duplicate tap keeps context, meaning and schedule intact");
 assert.equal(deck.fillSavedWordGloss(item.id,"not overwrite"),false);assert.equal(raw,before);
 for(let index=1;index<200;index++)deck.addDeckItem({category:"vocab",originalText:"word"+index,translation:"",notes:"",language:"en"});
 const full=raw;assert.equal(deck.saveCaptionWord("newword","A newword.","en"),"full");assert.equal(raw,full);
 assert.equal(deck.saveCaptionWord("serendipitous","Another sentence.","en"),"saved");assert.equal(raw,full);
});
