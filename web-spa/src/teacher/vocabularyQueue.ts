import{vocabProgress}from"./vocabularyProgress";import type{LearningLanguageCode}from"./learningLanguages";
import{vocabularyCatalog,type VocabularyWord}from"./vocabularyCatalog";import{localizedVocabulary,hasLocalizedGloss}from"./vocabularyContent";import type{NativeLanguage}from"./teacherLocale";
import{dueVocabulary,vocabProgressSnapshot}from"./vocabularyProgress";
import{placementState,nextBandFloor}from"./adaptivePlacement";
const shuffle=<T,>(items:T[])=>items.map(item=>({item,order:Math.random()})).sort((a,b)=>a.order-b.order).map(v=>v.item);
export function flowRecovery(){return placementState().recovery}
export function recordFlow(_correct:boolean){return placementState().recovery}
function select(pool:VocabularyWord[],score:number){return shuffle(pool).sort((a,b)=>Math.abs(a[5]-score)-Math.abs(b[5]-score))[0]}
/** Never start a native-language quiz with fewer than three distinct meanings.
 * The bundled zh-TW glosses are a usable offline fallback until translations arrive. */
export function nativeVocabularyChoicesReady(native:NativeLanguage,language:LearningLanguageCode="en"):boolean{
 if(native==="zh-TW")return true;
 const translated=localizedVocabulary(native,language).filter(w=>hasLocalizedGloss(native,w[0],language));
 return new Set(translated.map(w=>w[1].trim()).filter(Boolean)).size>=3;
}
function vocabularyPool(native:NativeLanguage,language:LearningLanguageCode="en"):VocabularyWord[]{
 return nativeVocabularyChoicesReady(native,language)
  ?localizedVocabulary(native,language).filter(w=>hasLocalizedGloss(native,w[0],language))
  :vocabularyCatalog(language);
}
export function chooseVocabulary(score:number,current:VocabularyWord|undefined,slot:number,native:NativeLanguage="zh-TW",language:LearningLanguageCode="en"){
 const available=vocabularyPool(native,language);
 const s=placementState(language),others=available.filter(w=>w[0]!==current?.[0]);
 // A pending next-band probe is tested right away, before revisits or easy questions.
 const stretch=others.filter(w=>w[5]>=nextBandFloor(score)&&w[5]<=Math.min(100,nextBandFloor(score)+14));
 const wantProbe=s.forceProbe||(s.calibrationRemaining>0&&slot%4===3)||(s.calibrationRemaining===0&&slot%7===5);
 if(s.recovery===0&&wantProbe&&stretch.length){
  const fresh=stretch.filter(w=>!seenRecently(w[0],language));
  return select(fresh.length?fresh:stretch,nextBandFloor(score));
 }
 // In calibration and after a miss, do not force overdue cards above current ability.
 if(s.recovery===0&&s.calibrationRemaining===0){
  const dueIds=new Set(dueVocabulary(others.map(w=>w[0]),language));
  const due=others.filter(w=>dueIds.has(w[0]));
  if(due.length)return select(due,score);
 }
 const floor=s.recovery>0?score-12:score-10,ceiling=s.recovery>0?score+3:score+9;
 let pool=others.filter(w=>w[5]>=floor&&w[5]<=ceiling);
 if(!pool.length)pool=others.filter(w=>Math.abs(w[5]-score)<=18);
 if(!pool.length)pool=others;
 const fresh=pool.filter(w=>!seenRecently(w[0],language));
 return select(fresh.length?fresh:pool,score)||vocabularyCatalog(language)[0];
}
function seenRecently(id:string,language:LearningLanguageCode){return Date.now()-vocabProgress(id,language).lastSeenAt<3600000}
export function vocabularyChoices(word:VocabularyWord,native:NativeLanguage="zh-TW",language:LearningLanguageCode="en"){
 const localized=vocabularyPool(native,language);
 // A question already on screen may still use bundled fallback meanings while
 // translated content is being loaded. Keep all options in that same language.
 const matchesLocalized=localized.some(w=>w[0]===word[0]&&w[1]===word[1]);
 const source=matchesLocalized?localized:vocabularyCatalog(language);
 const unique=new Map<string,VocabularyWord>();
 for(const w of source){
  const meaning=w[1].trim();
  if(w[0]!==word[0]&&meaning&&meaning!==word[1]&&!unique.has(meaning))unique.set(meaning,w);
 }
 const nearby=[...unique.values()].sort((a,b)=>Math.abs(a[5]-word[5])-Math.abs(b[5]-word[5]));
 const distractors=shuffle(nearby.slice(0,30)).slice(0,2).map(w=>w[1].trim());
 return shuffle([word[1],...distractors]);
}

export type VocabularyReviewMode="due"|"weak";
export function reviewVocabularyPool(mode:VocabularyReviewMode,native:NativeLanguage="zh-TW",language:LearningLanguageCode="en",now=Date.now()):VocabularyWord[]{
 const snapshot=vocabProgressSnapshot(language);
 return vocabularyPool(native,language).flatMap(word=>{
  const p=Object.hasOwn(snapshot,word[0])?snapshot[word[0]]:undefined;
  return p&&(mode==="due"?p.seen>0&&p.nextReviewAt<=now:p.seen>p.correct&&p.correctStreak===0)?[{word,progress:p}]:[];
 }).sort((a,b)=>mode==="due"?a.progress.nextReviewAt-b.progress.nextReviewAt:b.progress.lastSeenAt-a.progress.lastSeenAt).map(item=>item.word);
}
export function chooseReviewVocabulary(mode:VocabularyReviewMode,native:NativeLanguage="zh-TW",language:LearningLanguageCode="en",excluded:ReadonlySet<string>=new Set()){
 return reviewVocabularyPool(mode,native,language).find(word=>!excluded.has(word[0]));
}

export function chooseSwipeVocabularyRound(native:NativeLanguage="zh-TW",language:LearningLanguageCode="en",size=10,excluded:ReadonlySet<string>=new Set(),now=Date.now()):VocabularyWord[]{
 const available=vocabularyPool(native,language);
 if(available.length<=size)return shuffle(available);
 const s=placementState(language),score=s.score,snapshot=vocabProgressSnapshot(language);
 const progressOf=(w:VocabularyWord)=>Object.hasOwn(snapshot,w[0])?snapshot[w[0]]:undefined;
 const isDue=(w:VocabularyWord)=>{const p=progressOf(w);return Boolean(p&&p.seen>0&&p.nextReviewAt<=now)};
 const isWeak=(w:VocabularyWord)=>{const p=progressOf(w);return Boolean(p&&p.seen>p.correct&&p.correctStreak===0)};
 const isUnseen=(w:VocabularyWord)=>{const p=progressOf(w);return !p||!p.seen};
 const candidates=available.filter(w=>!excluded.has(w[0]));
 const picked:VocabularyWord[]=[],pickedIds=new Set<string>();
 const take=(items:VocabularyWord[],limit:number,randomize=true)=>{
  const list=randomize?shuffle(items):items;
  for(const w of list){
   if(picked.length>=size||limit<=0)break;
   if(pickedIds.has(w[0]))continue;
   picked.push(w);pickedIds.add(w[0]);limit--;
  }
 };
 // 1. Include up to 2 next-band probe words when ready to advance past the current band.
 const nextFloor=nextBandFloor(score);
 if(s.recovery===0&&nextFloor>score&&(s.forceProbe||score>=nextFloor-5)){
  const probes=candidates.filter(w=>w[5]>=nextFloor&&w[5]<=Math.min(100,nextFloor+14)&&!((progressOf(w)?.correctStreak||0)>0&&(progressOf(w)?.nextReviewAt||0)>now));
  take(probes,2);
 }
 // 2. Mix in up to 3 due/weak review words (oldest first) so the round stays fresh.
 const reviewQuota=Math.min(3,Math.floor(size/3));
 const dueAndWeak=candidates.filter(w=>isDue(w)||isWeak(w)).sort((a,b)=>{
  const pa=progressOf(a)!,pb=progressOf(b)!;
  const da=pa.nextReviewAt<=now?0:1,db=pb.nextReviewAt<=now?0:1;
  return da!==db?da-db:(da===0?pa.nextReviewAt-pb.nextReviewAt:pa.lastSeenAt-pb.lastSeenAt);
 });
 take(dueAndWeak,reviewQuota,false);
 // 3. Fill with unseen words near the current level, expanding outward as needed.
 const unseen=candidates.filter(isUnseen);
 take(unseen.filter(w=>Math.abs(w[5]-score)<=12),size-picked.length);
 take(unseen.filter(w=>Math.abs(w[5]-score)<=24),size-picked.length);
 take([...unseen].sort((a,b)=>Math.abs(a[5]-score)-Math.abs(b[5]-score)),size-picked.length,false);
 // 4. Fallback if unseen words are exhausted: remaining due/weak, then least-recently-seen words, then excluded.
 take(dueAndWeak,size-picked.length,false);
 const oldestSeen=[...candidates].sort((a,b)=>(progressOf(a)?.lastSeenAt||0)-(progressOf(b)?.lastSeenAt||0));
 take(oldestSeen,size-picked.length,false);
 take(available,size-picked.length);
 return shuffle(picked);
}
