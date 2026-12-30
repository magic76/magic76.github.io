import {lazy,Suspense,useEffect,useLayoutEffect,type ReactNode,useMemo,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type PointerEvent as ReactPointerEvent} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {chooseSwipeVocabularyRound,reviewVocabularyPool,type VocabularyReviewMode} from "./vocabularyQueue";
import {placementLabel,placementState,recordPlacement} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab,todayVocabulary} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {learningLanguageCode,type LearningLanguageCode} from "./learningLanguages";
import {queueReviewFocus} from "./learningReview";
import {useNavigate} from "react-router-dom";
import {playSwipe} from "./swipeSound";
import {choose,exitCard} from "./swipeEffects";
import {saveRating} from "./swipeMotion";
import {SaveStudyItem} from "./LearningStudyNav";
import {rateSavedCard,dueDeckItems} from "./learningDeck";
import {shuffle,roundQuestions,type StudyCard,type RoundQuestion} from "./studyRound";
export type {StudyCard} from "./studyRound";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {speakVocabularyText} from "./vocabularySpeech";
import {vocabularyIpa} from "./vocabularyIpa";
import "./swipeVocabulary.css";

const Recording=lazy(()=>import("./PhraseRecording").then(module=>({default:module.PhraseRecording})));
const ROUND_SIZE=10;
const AUTOPLAY_KEY="crew_vocab_swipe_autoplay_v1";
type Props={children:ReactNode;language:LearningLanguageCode;reviewMode?:VocabularyReviewMode;source?:"vocab"|"topic"|"phrase"|"saved";pool?:StudyCard[];dueOnly?:boolean};
function makeRound(native:ReturnType<typeof useTeacherStore.getState>["nativeLanguage"],language:LearningLanguageCode,reviewMode?:VocabularyReviewMode,exclude:ReadonlySet<string>=new Set()){
 if(reviewMode){
  const reviewPool=reviewVocabularyPool(reviewMode,native,language);
  const fresh=reviewPool.filter(word=>!exclude.has(word[0]));
  return (fresh.length?fresh:reviewPool).slice(0,ROUND_SIZE);
 }
 return chooseSwipeVocabularyRound(native,language,ROUND_SIZE,exclude);
}

/** Short, self-rated vocabulary card round. Swipe direction is never an AI assessment. */
export function SwipeVocabularyChallenge({language,reviewMode,children,source="vocab",pool,dueOnly}:Props){
 const {i18n,t}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const labels=zh?{title:"單字練習",know:"知道",again:"還不熟",known:"已熟悉",missed:"待複習",retry:"重練還不熟的卡片",restart:"再練一輪",empty:"目前沒有足夠的單字可以開始。",listen:"播放發音",progress:"題目進度",result:"這輪完成！",today:"今日進度",listenSlow:"慢速發音"}:ja?{title:"単語練習",know:"わかる",again:"まだ",known:"覚えた単語",missed:"復習する単語",retry:"復習する単語に再挑戦",restart:"もう一度",empty:"開始できる単語がありません。",listen:"発音を聞く",progress:"進捗",result:"今回の練習が完了！",today:"今日の進捗",listenSlow:"ゆっくり聞く"}:{title:"Vocabulary practice",know:"I know it",again:"Not yet",known:"Known",missed:"To review",retry:"Retry missed cards",restart:"Play another round",empty:"There are not enough words to start.",listen:"Listen",progress:"Progress",result:"Round complete!",today:"Today",listenSlow:"Play slowly"};
 const native=useTeacherStore(s=>s.nativeLanguage);
 const local=(tw:string,jp:string,en:string)=>zh?tw:ja?jp:en;
 const title=source==="phrase"?local("片語學習","フレーズ","Phrases"):source==="saved"?local("收藏複習","保存・復習","Saved review"):labels.title;
 const initial=useMemo<StudyCard[]>(()=>pool?pool.slice(0,ROUND_SIZE):makeRound(native,language,reviewMode),[native,language,reviewMode,pool]);
 const cursor=useRef(initial.length);
 const [recording,setRecording]=useState(false);
 const [test,setTest]=useState<RoundQuestion[]|null>(null);
 const [cards,setCards]=useState(initial),[index,setIndex]=useState(0),[flipped,setFlipped]=useState(false);
 const [missed,setMissed]=useState<StudyCard[]>([]),[notice,setNotice]=useState("");
 const [options,setOptions]=useState(false);
 const [muted,setMuted]=useState(false);
 const [autoPlay,setAutoPlay]=useState(()=>{try{return localStorage.getItem(AUTOPLAY_KEY)==="1"}catch{return false}});
 const [dailyCount,setDailyCount]=useState(()=>todayVocabulary(language));
 const roundStartBand=useRef(source==="vocab"?placementLabel(placementState(language)):"");
 const dialog=useRef<HTMLDialogElement>(null),menu=useRef<HTMLDetailsElement>(null),deck=useRef<HTMLDivElement>(null);
 const sound=useRef<HTMLAudioElement>(null),exits=useRef<HTMLDivElement>(null);
 const audio=useRef<AudioContext|null>(null);
 const previous=useRef<ReturnType<typeof choose>|undefined>(undefined),bag=useRef<ReturnType<typeof choose>[]>([]);
 const gesture=useRef({id:-1,x:0,y:0,time:0,last:0,speed:0,moved:false,pressed:0,held:0,peak:0,lastTurn:0,turns:0});
 const lock=useRef(false),undo=useRef<null|(()=>void)>(null);
 const navigate=useNavigate(),word=cards[index];
 const ui=zh?["離開練習","更多練習","復原","點一下看意思","滑卡音效","進度已變更，無法復原","無法儲存進度"]:ja?["終了","その他","元に戻す","タップして意味を見る","効果音","進捗が変わりました","保存できません"]:["Exit practice","More practice","Undo","Tap for meaning","Swipe sound","Progress changed. Cannot undo.","Could not save progress"];
 useLayoutEffect(()=>{
  const el=dialog.current!;
  el.showModal();el.focus();
  return ()=>{el.close();void audio.current?.close();audio.current=null};
 },[]);
 useLayoutEffect(()=>{lock.current=false},[index,cards]);
 useEffect(()=>{
  if(!autoPlay||!word||recording||test)return;
  stopLearningSpeech();
  void speakVocabularyText(word[0],language,"normal").catch(()=>{});
 },[autoPlay,word,language,recording,test]);
 function pronounce(slow=false){
  setNotice("");
  stopLearningSpeech();
  void speakVocabularyText(word[0],language,slow?"slow":"normal").catch(()=>setNotice(t("vocabulary.speechFailed")));
 }
 function pronounceExample(text:string){
  setNotice("");
  void speakLearningText(text,language,{speed:"normal"}).catch(()=>setNotice(t("vocabulary.speechFailed")));
 }
 function nextRound(){
  if(!pool){reset(makeRound(native,language,reviewMode,new Set(cards.map(c=>c[0]))));return}
  if(source==="saved"&&dueOnly){
   const pending=new Set(dueDeckItems().map(x=>x.id));
   const due=pool.filter(x=>x.savedId&&pending.has(x.savedId));
   reset([...due.filter(x=>!cards.includes(x)),...due.filter(x=>cards.includes(x))].slice(0,ROUND_SIZE));return;
  }
  if(cursor.current>=pool.length)cursor.current=0;
  const batch=pool.slice(cursor.current,cursor.current+ROUND_SIZE);
  cursor.current+=batch.length;reset(batch);
 }
 function reset(next:StudyCard[]){
  setTest(null);setRecording(false);
  if(source==="vocab")roundStartBand.current=placementLabel(placementState(language));
  dialog.current?.focus();exits.current?.replaceChildren();undo.current=null;setCards(next);setIndex(0);setMissed([]);setFlipped(false);setNotice("");
 }
 function rate(isKnown:boolean,x=0,y=0,speed=0){
  const card=deck.current?.firstElementChild as HTMLElement|null;
  if(!card||lock.current||!word)return;
  lock.current=true;
  const direction=isKnown?1:-1;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  try{
   const restore=word.savedId?rateSavedCard(word.savedId,isKnown):source!=="vocab"?()=>true:saveRating(language,()=>{
    incrementTodayVocabulary(language);recordPlacement(word,isKnown,language);recordVocab(word[0],isKnown,language);
   });
   undo.current=()=>{
    if(lock.current)return;
    undo.current=null;
    try{if(!restore()){setNotice(ui[5]);return}}catch{setNotice(ui[6]);return}
    exits.current?.replaceChildren();dialog.current?.focus();setIndex(index);setMissed(missed);setFlipped(flipped);setDailyCount(todayVocabulary(language));setNotice("");
   };
  }catch{
   lock.current=false;
   card.style.transform="";delete card.dataset.side;setNotice(ui[6]);return;
  }
  // Commit the answer now. Only an inert visual copy waits for the animation.
  if(!isKnown)setMissed([...missed,word]);
  setDailyCount(todayVocabulary(language));setIndex(index+1);setFlipped(false);setNotice("");
  if(card.contains(document.activeElement))dialog.current?.focus();
  const {held,turns}=gesture.current;
  const power=speed+(x!==0&&held>=420 ? .85 : 0);
  const effect=choose(power,previous.current,bag.current);
  previous.current=effect;
  if(!reduced&&exits.current){
   try{
    exitCard(exits.current,card,effect,direction,x,y,power,x===0?0:turns);
    card.nextElementSibling?.animate?.([{transform:"translateY(18px) scale(.96)"},{transform:"none"}],{duration:145,easing:"ease-out"});
   }catch{exits.current.replaceChildren()}
  }
  if(!muted){
   try{
    const ctx=audio.current??=new AudioContext();
    if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
    playSwipe(ctx,effect,power);
   }catch{
    if(sound.current){sound.current.volume=.25;sound.current.currentTime=0;void sound.current.play().catch(()=>{})}
   }
   if(!reduced)navigator.vibrate?.(8);
  }
  if(source==="vocab")trackUsageEvent("vocabulary_practice");
 }
 function onPointerDown(e:ReactPointerEvent<HTMLDivElement>){
  if(lock.current||!e.isPrimary||e.button!==0||(e.target as Element).closest("button:not(.swipe-face)"))return;
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,last:0,speed:0,moved:false,pressed:e.timeStamp,held:0,peak:0,lastTurn:0,turns:0};
  e.currentTarget.getAnimations().forEach(a=>a.cancel());
 }
 function onPointerMove(e:ReactPointerEvent<HTMLDivElement>){
  const g=gesture.current;
  if(g.id!==e.pointerId||lock.current)return;
  const x=e.clientX-g.x,y=e.clientY-g.y,card=e.currentTarget;
  if(!g.moved){
   if(Math.abs(x)<6||Math.abs(x)<Math.abs(y))return;
   g.held=e.timeStamp-g.pressed;g.moved=true;card.setPointerCapture(e.pointerId);
  }
  // Count deliberate direction reversals, filtering small finger tremors.
  if(g.peak!==g.lastTurn&&Math.abs(x-g.peak)>22&&Math.sign(x-g.peak)!==Math.sign(g.peak-g.lastTurn)){
   g.lastTurn=g.peak;g.turns++;
  }
  if(Math.abs(x-g.lastTurn)>Math.abs(g.peak-g.lastTurn))g.peak=x;
  if(e.timeStamp>g.time)g.speed=.35*g.speed+.65*(x-g.last)/(e.timeStamp-g.time);
  g.time=e.timeStamp;g.last=x;
  card.style.transform=`translate3d(${x}px,${y}px,0) rotate(${x*.045}deg)`;
  card.dataset.side=Math.abs(x)<18?"":x>0?"right":"left";
 }
 function release(e:ReactPointerEvent<HTMLDivElement>,cancel=false){
  const g=gesture.current;
  if(g.id!==e.pointerId)return;
  g.id=-1;
  if(!g.moved||lock.current)return;
  const card=e.currentTarget,x=e.clientX-g.x,y=e.clientY-g.y;
  const speed=e.timeStamp-g.time<85?Math.max(0,g.speed*Math.sign(x)):0;
  if(!cancel&&Math.abs(x)>Math.abs(y)*1.05&&(Math.abs(x)>66||(Math.abs(x)>28&&speed>.55))){
   rate(x>0,x,y,speed);return;
  }
  delete card.dataset.side;
  if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)card.animate?.([{transform:card.style.transform},{transform:"none"}],{duration:195,easing:"ease-out"});
  card.style.transform="";
 }
 function onKeyDown(e:ReactKeyboardEvent<HTMLDialogElement>){
  if(e.repeat||!word||gesture.current.id!==-1)return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();rate(e.key==="ArrowRight")}
 }
 const tests=useMemo(()=>word?null:{
  choice:roundQuestions(cards,false),
  context:roundQuestions(cards,true)
 },[word,cards]);
 function onMiss(card:StudyCard){
  setMissed(previous=>previous.includes(card)?previous:[...previous,card]);
  try{
   if(card.savedId)rateSavedCard(card.savedId,false);
   else if(source==="vocab")recordVocab(card[0],false,language);
  }catch{setNotice(ui[6])}
 }
 function closePanel(){
  if(menu.current?.open)menu.current.open=false;
  else if(recording){setRecording(false);dialog.current?.focus()}
  else if(test){setTest(null);dialog.current?.focus()}
  else navigate("/learn");
 }
 // Show exactly what the learner can take into a call, without sharing notes or auto-starting the mic.
 const focus=!word?(missed[0]??cards[0])?.[0].trim().slice(0,180):"";
 function practiceWithTeacher(){
  const target=useTeacherStore.getState().targetLanguage;
  if(!focus||learningLanguageCode(target)!==language||!queueReviewFocus(target,focus)){
   setNotice(ui[6]);return;
  }
  stopLearningSpeech();
  navigate("/teacher/live?intent=review",{state:{confirmVoiceStart:true}});
 }
 const back=<button type="button" className="swipe-undo" disabled={!undo.current} onClick={()=>undo.current?.()} aria-label={ui[2]} title={ui[2]}>↶</button>;
 return <dialog ref={dialog} className="crew-vocab-swipe" aria-label={title}
  onKeyDown={e=>{if(!menu.current?.open&&!recording&&!test)onKeyDown(e)}} onCancel={e=>{e.preventDefault();closePanel()}}>
  <audio ref={sound} preload="none" src="/audio/koolo-vocab-swipe.ogg" aria-hidden="true"/>
  <div className="swipe-session">
   <header className="swipe-bar">
    <button type="button" onClick={closePanel} aria-label={recording||test?local("返回","戻る","Back"):ui[0]}>×</button>
    {test||recording?<strong>{recording?local("跟讀","音読","Speak along"):local("本輪測驗","今回のテスト","Round quiz")}</strong>:<>
    <progress aria-label={labels.progress} value={Math.min(index+1,cards.length)} max={cards.length||1}/>
    <span aria-live="polite">{Math.min(index+1,cards.length)} / {cards.length}<span className="swipe-sr">{word?.[0]}</span></span></>}
    <details ref={menu} onToggle={e=>setOptions(e.currentTarget.open)}>
     <summary aria-label={ui[1]}>•••</summary>
     <div className="swipe-options" onClick={e=>{if((e.target as Element).closest("a")&&menu.current)menu.current.open=false}}>
      <button type="button" className="study-close" onClick={closePanel}>{local("完成","閉じる","Done")}</button>
      <label><input type="checkbox" checked={!muted} onChange={e=>setMuted(!e.target.checked)}/> {ui[4]}</label>
      <label><input type="checkbox" checked={autoPlay} onChange={e=>{const next=e.target.checked;setAutoPlay(next);try{localStorage.setItem(AUTOPLAY_KEY,next?"1":"0")}catch{}}}/> {local("換卡自動發音","自動で発音","Auto-play audio")}</label>
      {options&&children}
     </div>
    </details>
   </header>
   {options&&<button className="swipe-shade" aria-label={ui[1]} onClick={()=>{if(menu.current)menu.current.open=false}}/>}
   {notice&&<p role="alert">{notice}</p>}
   {test?<RoundQuiz questions={test} local={local} onMiss={onMiss} onSpeak={text=>{stopLearningSpeech();void speakVocabularyText(text,language,"normal").catch(()=>{})}} onFinish={closePanel}/>:
    recording&&word?<div className="study-record"><h2 lang={language}>{word[0]}</h2>
     <Suspense fallback={<p role="status">…</p>}><Recording text={word[0]} language={language}/></Suspense>
     <button type="button" className="btn secondary" onClick={closePanel}>{local("回到卡片","カードに戻る","Back to card")}</button>
    </div>:!word?<div className="crew-vocab-swipe-result" inert={options} role="status">
    <span className="crew-vocab-swipe-confetti" aria-hidden="true">✦</span>
    <h2>{cards.length?labels.result:source==="saved"?(dueOnly?local("已完成到期複習","復習完了","All caught up"):local("還沒有收藏","保存項目なし","No saved cards yet")):labels.empty}</h2>
    {!cards.length&&<button type="button" className="btn primary" onClick={()=>navigate(source==="saved"&&dueOnly?"/teacher/phrasebook?view=review":"/teacher/vocabulary")}>{source==="saved"&&dueOnly?title:labels.title}</button>}
    {source==="vocab"&&(()=>{const p=placementState(language),band=placementLabel(p),up=roundStartBand.current&&roundStartBand.current!=="估算中"&&band!=="估算中"&&band!==roundStartBand.current;return <>
     <p>{labels.today} {dailyCount}/20 · <span className="swipe-level-pill">{band}</span></p>
     {up&&<p className="swipe-level-up">🎉 {local(`升級到 ${band}！`,`${band} にレベルアップ！`,`Leveled up to ${band}!`)}</p>}
    </>})()}
    {cards.length>0&&(()=>{const remaining=reviewMode?reviewVocabularyPool(reviewMode,native,language).length:0;return <>
     <p>{labels.known} {cards.length-missed.length}　·　{labels.missed} {missed.length}</p>
     {reviewMode&&remaining===0&&<p>{reviewMode==="weak"?local("不熟單字都清完了！","苦手な単語をすべて復習しました！","All tricky words cleared!"):local("到期複習都完成了！","復習対象をすべて完了しました！","All due reviews cleared!")}</p>}
     {missed.length>0&&<button type="button" className="btn primary crew-vocab-swipe-cta" onClick={()=>reset(shuffle(missed))}>{labels.retry} →</button>}
     {reviewMode?<>
      {remaining>0&&<button type="button" className={"btn crew-vocab-swipe-cta "+(missed.length?"secondary":"primary")} onClick={nextRound}>{reviewMode==="weak"?local(`繼續複習不熟單字（剩 ${remaining} 題）`,`苦手な単語を続ける（残り ${remaining} 問）`,`Review tricky words (${remaining} left)`):local(`繼續到期複習（剩 ${remaining} 題）`,`復習を続ける（残り ${remaining} 問）`,`Continue due review (${remaining} left)`)}</button>}
      <button type="button" className={"btn crew-vocab-swipe-cta "+(remaining===0&&!missed.length?"primary":"secondary")} onClick={()=>navigate("/teacher/vocabulary")}>{local("練一般 10 題單字","通常練習（10問）へ","Practice 10 regular words")}</button>
     </>:<button type="button" className={"btn crew-vocab-swipe-cta "+(missed.length?"secondary":"primary")} onClick={nextRound}>{labels.restart}</button>}
     {focus&&<button type="button" className="btn secondary crew-vocab-swipe-cta swipe-teacher" onClick={practiceWithTeacher}>
      <span lang={language} dir="auto">{focus}</span>{t("course.liveReview")}
     </button>}
     {tests&&tests.choice.length>0&&<button type="button" className="btn secondary crew-vocab-swipe-cta" onClick={()=>{undo.current=null;setTest(tests.choice)}}>{local("測驗這一輪","今回のテスト","Quiz this round")}</button>}
     {tests&&tests.context.length>0&&<button type="button" className="btn secondary crew-vocab-swipe-cta" onClick={()=>{undo.current=null;setTest(tests.context)}}>{cards[0]?.[4]==="dialogue"?local("情境接話","会話に挑戦","Complete the dialogue"):local("情境填空","穴埋め","Fill the gap")}</button>}
     {back}
    </>})()}
   </div>:<>
    <div className="swipe-deck" inert={options} ref={deck} aria-label={word[0]} role="group">
     {cards.slice(index,index+3).map((item,depth)=>
      <div key={index+depth} className="crew-vocab-swipe-card" inert={depth!==0} aria-hidden={depth!==0}
       onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)}>
       <strong className="swipe-stamp" aria-hidden="true" data-left={labels.again} data-right={labels.know}/>
       <button type="button" className="swipe-face" data-kind={item[4]} aria-pressed={!depth&&flipped}
        onClick={e=>{if(!lock.current&&(!e.detail||!gesture.current.moved))setFlipped(v=>!v)}}>
        {item[4]==="dialogue"&&<span className="crew-vocab-swipe-example" lang={language}>{item[2]}</span>}
        <span className="crew-vocab-swipe-word" data-long={item[0].length>14} lang={language}>{item[0]}</span>
        {!depth&&language==="en"&&vocabularyIpa(item[0])&&<span className="crew-vocab-swipe-ipa" lang="en" aria-label={local("國際音標","IPA","IPA")}>{vocabularyIpa(item[0])}</span>}
        {!depth&&flipped?<><span className="crew-vocab-swipe-meaning">{word[1]||word.notes||local("試著說一次","声に出してみよう","Say it aloud")}</span>
         {word[2]&&word[4]!=="dialogue"&&<span className="crew-vocab-swipe-example" lang={language}><Example card={word}/></span>}
         {word.exampleTranslation&&<span className="study-translation">{word.exampleTranslation}</span>}
         {word.notes&&word[1]&&<span className="study-translation">{word.notes}</span>}</>:
         <span className="crew-vocab-swipe-prompt">{ui[3]}</span>}
       </button>
       <div className="crew-vocab-swipe-save">
        {!depth&&<div className="swipe-saves">
         {source!=="saved"&&<SaveStudyItem key={word[0]} text={word[0]} translation={word[1]} language={language} category={source==="phrase"?"phrase":"vocab"}/>}
         {flipped&&word[2]&&source==="vocab"&&<SaveStudyItem key={word[0]+"-example"} text={word[2]} translation={word[1]} notes={t("vocabulary.fromWord",{word:word[0]})} language={language} category="phrase" label={t("vocabulary.saveExample")}/>}
         {flipped&&word[2]&&word[4]!=="dialogue"&&<button type="button" className="swipe-example-play" onClick={()=>pronounceExample(word[2])} aria-label={local("聽例句","例文を聞く","Listen to example")}>🔊 {local("例句","例文","Example")}</button>}
        </div>}
        <button type="button" className="swipe-mic" onClick={()=>setRecording(true)} aria-label={local("跟讀","音読","Speak along")}>🎙</button>
        <PronounceButton play={pronounce} label={labels.listen} slow={labels.listenSlow}
         hint={zh?"長按慢速播放":ja?"長押しでゆっくり再生":"Hold to play slowly"}/>
       </div>
      </div>)}
    </div>
    <footer className="swipe-actions" inert={options}>
     <button type="button" onClick={()=>rate(false)}>← {labels.again}</button>
     {back}
     <button type="button" onClick={()=>rate(true)}>{labels.know} →</button>
    </footer>
   </>}
  </div>
  <div ref={exits} className="swipe-exits" inert aria-hidden="true"/>
 </dialog>;
}

function PronounceButton({play,label,slow,hint}:{play:(slow:boolean)=>void;label:string;slow:string;hint:string}){
 const press=useRef({timer:0,x:0,y:0,skip:false});
 function clear(){window.clearTimeout(press.current.timer)}
 useLayoutEffect(()=>()=>window.clearTimeout(press.current.timer),[]);
 function cancel(){clear();press.current.skip=true}
 return <button type="button" className="swipe-speaker" aria-label={label} aria-description={hint}
  aria-keyshortcuts="Shift+Enter" title={label+" · "+hint+" · Shift+Enter "+slow}
  onPointerDown={e=>{
   if(!e.isPrimary||e.button!==0)return;
   clear();
   const state=press.current;
   state.x=e.clientX;state.y=e.clientY;state.skip=false;
   e.currentTarget.setPointerCapture(e.pointerId);
   state.timer=window.setTimeout(()=>{state.skip=true;play(true)},450);
  }}
  onPointerMove={e=>{if(e.buttons&&Math.hypot(e.clientX-press.current.x,e.clientY-press.current.y)>12)cancel()}}
  onPointerUp={clear} onPointerCancel={cancel} onLostPointerCapture={clear} onBlur={cancel}
  onContextMenu={e=>e.preventDefault()}
  onKeyDown={e=>{if(e.shiftKey&&e.key==="Enter"){e.preventDefault();if(!e.repeat)play(true)}}}
  onClick={e=>{if(!e.detail||!press.current.skip)play(false)}}>🔊</button>;
}

function Example({card}:{card:StudyCard}){
 const text=card[2],i=text.toLowerCase().indexOf(card[0].toLowerCase());
 if(i<0)return <>{text}</>;
 const j=i+card[0].length;
 return <>{text.slice(0,i)}<mark>{text.slice(i,j)}</mark>{text.slice(j)}</>;
}

function RoundQuiz({questions,local,onMiss,onSpeak,onFinish}:{questions:RoundQuestion[];local:(tw:string,jp:string,en:string)=>string;onMiss:(card:StudyCard)=>void;onSpeak:(text:string)=>void;onFinish:()=>void}){
 const [step,setStep]=useState(0),[pick,setPick]=useState(""),[score,setScore]=useState(0);
 const current=questions[step];
 if(!current)return <div className="study-record" role="status"><h2>{local("答對","正解","Correct")} {score} / {questions.length}</h2>
  <button className="btn primary" onClick={onFinish}>{local("回到本輪結果","結果に戻る","Review round")}</button></div>;
 const {card,prompt,options,answer}=current;
 return <section className="study-record">
  <progress max={questions.length} value={step+1} aria-label={local("進度","進捗","Progress")}/>
  <p>{step+1} / {questions.length}</p>
  <h2>{prompt}</h2>
  {prompt!==card[0]&&<p>{card[1]}</p>}
  {options.map(value=><button key={value} className="round-option" disabled={!!pick} data-grade={!pick?"":value===answer?"yes":value===pick?"no":""} onClick={()=>{
   if(pick)return;
   setPick(value);
   onSpeak(card[0]);
   if(value===answer)setScore(score+1);else onMiss(card);
  }}>{value}</button>)}
  {pick&&<><p role="status">{pick===answer?"✓":"✕"} {card[0]} · {card[1]}</p>
   <button className="btn primary" onClick={()=>{setPick("");setStep(step+1)}}>{step+1===questions.length?local("看結果","結果","Results"):local("下一題","次へ","Next")}</button></>}
 </section>;
}
