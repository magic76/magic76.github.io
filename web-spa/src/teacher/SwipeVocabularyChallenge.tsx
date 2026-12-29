import {useLayoutEffect,type ReactNode,useMemo,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type PointerEvent as ReactPointerEvent} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {localizedVocabulary,hasLocalizedGloss} from "./vocabularyContent";
import {vocabularyCatalog,type VocabularyWord} from "./vocabularyCatalog";
import {nativeVocabularyChoicesReady,reviewVocabularyPool,type VocabularyReviewMode} from "./vocabularyQueue";
import {placementState,recordPlacement} from "./adaptivePlacement";
import {incrementTodayVocabulary,recordVocab,todayVocabulary} from "./vocabularyProgress";
import {trackUsageEvent} from "../analytics/usage";
import {type LearningLanguageCode} from "./learningLanguages";
import {useNavigate} from "react-router-dom";
import {burst} from "./swipeEffects";
import {swipeFrames,saveRating} from "./swipeMotion";
import {SaveStudyItem} from "./LearningStudyNav";
import {speakLearningText} from "./learningSpeech";
import "./swipeVocabulary.css";

const ROUND_SIZE=10;
type Props={children:ReactNode;language:LearningLanguageCode;reviewMode?:VocabularyReviewMode};
function shuffle<T,>(source:T[]){const items=[...source];for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}return items}
function makeRound(native:ReturnType<typeof useTeacherStore.getState>["nativeLanguage"],language:LearningLanguageCode,reviewMode?:VocabularyReviewMode){
 if(reviewMode)return reviewVocabularyPool(reviewMode,native,language);
 const translated=localizedVocabulary(native,language).filter(word=>hasLocalizedGloss(native,word[0],language));
 const pool=nativeVocabularyChoicesReady(native,language)?translated:vocabularyCatalog(language);
 const score=placementState(language).score;
 const shuffled=shuffle(pool).sort((a,b)=>Math.abs(a[5]-score)-Math.abs(b[5]-score));
 return shuffled.slice(0,Math.min(ROUND_SIZE,shuffled.length));
}

/** Short, self-rated vocabulary card round. Swipe direction is never an AI assessment. */
export function SwipeVocabularyChallenge({language,reviewMode,children}:Props){
 const {i18n,t}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const labels=zh?{title:"單字練習",know:"知道",again:"還不熟",known:"已熟悉",missed:"待複習",retry:"再挑戰待複習單字",restart:"再練一輪",empty:"目前沒有足夠的單字可以開始。",listen:"播放發音",progress:"題目進度",result:"這輪完成！",today:"今日進度",listenSlow:"慢速發音"}:ja?{title:"単語練習",know:"わかる",again:"まだ",known:"覚えた単語",missed:"復習する単語",retry:"復習する単語に再挑戦",restart:"もう一度",empty:"開始できる単語がありません。",listen:"発音を聞く",progress:"進捗",result:"今回の練習が完了！",today:"今日の進捗",listenSlow:"ゆっくり聞く"}:{title:"Vocabulary practice",know:"I know it",again:"Not yet",known:"Known",missed:"To review",retry:"Retry words to review",restart:"Play another round",empty:"There are not enough words to start.",listen:"Listen",progress:"Progress",result:"Round complete!",today:"Today",listenSlow:"Play slowly"};
 const native=useTeacherStore(s=>s.nativeLanguage);
 const initial=useMemo(()=>makeRound(native,language,reviewMode),[native,language,reviewMode]);
 const [cards,setCards]=useState(initial),[index,setIndex]=useState(0),[flipped,setFlipped]=useState(false);
 const [missed,setMissed]=useState<VocabularyWord[]>([]),[notice,setNotice]=useState("");
 const [options,setOptions]=useState(false);
 const [muted,setMuted]=useState(false),[busy,setBusy]=useState(false);
 const [dailyCount,setDailyCount]=useState(()=>todayVocabulary(language));
 const dialog=useRef<HTMLDialogElement>(null),menu=useRef<HTMLDetailsElement>(null),deck=useRef<HTMLDivElement>(null);
 const sound=useRef<HTMLAudioElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const gesture=useRef({id:-1,x:0,y:0,time:0,last:0,speed:0,moved:false});
 const lock=useRef(false),undo=useRef<null|(()=>void)>(null);
 const navigate=useNavigate(),word=cards[index];
 const ui=zh?["離開練習","更多練習","復原","點一下看意思","滑卡音效","進度已變更，無法復原","無法儲存進度"]:ja?["終了","その他","元に戻す","タップして意味を見る","効果音","進捗が変わりました","保存できません"]:["Exit practice","More practice","Undo","Tap for meaning","Swipe sound","Progress changed. Cannot undo.","Could not save progress"];
 useLayoutEffect(()=>{
  const el=dialog.current!;
  el.showModal();el.focus();
  return ()=>el.close();
 },[]);
 function pronounce(slow=false){
  setNotice("");
  void speakLearningText(word[0],language,{speed:slow?"slow":"normal"}).catch(()=>setNotice(t("vocabulary.speechFailed")));
 }
 function reset(next:VocabularyWord[]){
  undo.current=null;setCards(next);setIndex(0);setMissed([]);setFlipped(false);setNotice("");
 }
 function rate(isKnown:boolean,x=0,y=0,speed=0){
  const card=deck.current?.firstElementChild as HTMLElement|null;
  if(!card||lock.current||!word)return;
  lock.current=true;
  const direction=isKnown?1:-1;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duration=reduced?0:Math.max(260,420-speed*110);
  const frames=swipeFrames(x,y,direction,card.offsetWidth,Math.max(-.7,Math.min(.7,y/(Math.abs(x)||1))));
  card.dataset.side=isKnown?"right":"left";
  const animation=duration?card.animate?.(frames,{duration,fill:"forwards"}):undefined;
  const next=card.nextElementSibling;
  if(duration&&next)next.animate?.([{transform:"translateY(18px) scale(.96)"},{transform:"none"}],{duration,fill:"forwards",easing:"ease-out"});
  try{
   const restore=saveRating(language,()=>{
    incrementTodayVocabulary(language);recordPlacement(word,isKnown,language);recordVocab(word[0],isKnown,language);
   });
   undo.current=()=>{
    if(lock.current)return;
    undo.current=null;
    if(!restore()){setNotice(ui[5]);return}
    dialog.current?.focus();setIndex(index);setMissed(missed);setFlipped(flipped);setDailyCount(todayVocabulary(language));setNotice("");
   };
  }catch{
   animation?.cancel();next?.getAnimations().forEach(a=>a.cancel());lock.current=false;
   card.style.transform="";delete card.dataset.side;setNotice(ui[6]);return;
  }
  setBusy(true);
  function advance(){
   if(!card?.isConnected)return;
   next?.getAnimations().forEach(a=>a.cancel());
   if(!isKnown)setMissed([...missed,word]);
   setDailyCount(todayVocabulary(language));setIndex(index+1);setFlipped(false);setNotice("");
   setBusy(false);lock.current=false;
   if(card.contains(document.activeElement))dialog.current?.focus();
  }
  if(animation)void animation.finished.then(advance,advance);
  else advance();
  trackUsageEvent("vocabulary_practice");
  if(!reduced&&canvas.current)burst(canvas.current,direction,speed,index+1);
  if(!muted&&sound.current){
   const audio=sound.current;
   audio.volume=.28;audio.currentTime=0;audio.preservesPitch=false;audio.playbackRate=.86+Math.random()*.35;
   void audio.play().catch(()=>{});
   if(!reduced)navigator.vibrate?.(8);
  }
 }
 function onPointerDown(e:ReactPointerEvent<HTMLDivElement>){
  if(lock.current||!e.isPrimary||e.button!==0||(e.target as Element).closest("button:not(.swipe-face)"))return;
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,last:0,speed:0,moved:false};
  e.currentTarget.getAnimations().forEach(a=>a.cancel());
 }
 function onPointerMove(e:ReactPointerEvent<HTMLDivElement>){
  const g=gesture.current;
  if(g.id!==e.pointerId||lock.current)return;
  const x=e.clientX-g.x,y=e.clientY-g.y,card=e.currentTarget;
  if(!g.moved){
   if(Math.abs(x)<6||Math.abs(x)<Math.abs(y))return;
   g.moved=true;card.setPointerCapture(e.pointerId);
  }
  if(e.timeStamp>g.time)g.speed=(x-g.last)/(e.timeStamp-g.time);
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
 const back=<button type="button" className="swipe-undo" disabled={!undo.current||busy} onClick={()=>undo.current?.()} aria-label={ui[2]} title={ui[2]}>↶</button>;
 return <dialog ref={dialog} className="crew-vocab-swipe" aria-label={labels.title}
  onKeyDown={e=>{if(!menu.current?.open)onKeyDown(e)}} onCancel={e=>{e.preventDefault();if(menu.current?.open)menu.current.open=false;else navigate("/learn")}}>
  <audio ref={sound} preload="auto" src="/audio/koolo-vocab-swipe.ogg" aria-hidden="true"/>
  <div className="swipe-session">
   <header className="swipe-bar">
    <button type="button" onClick={()=>navigate("/learn")} aria-label={ui[0]}>×</button>
    <progress aria-label={labels.progress} value={Math.min(index+1,cards.length)} max={cards.length||1}/>
    <span aria-live="polite">{Math.min(index+1,cards.length)} / {cards.length}<span className="swipe-sr">{word?.[0]}</span></span>
    <details ref={menu} onToggle={e=>setOptions(e.currentTarget.open)}>
     <summary aria-label={ui[1]}>•••</summary>
     <div className="swipe-options" onClick={e=>{if((e.target as Element).closest("a")&&menu.current)menu.current.open=false}}>
      <label><input type="checkbox" checked={!muted} onChange={e=>setMuted(!e.target.checked)}/> {ui[4]}</label>
      {options&&children}
     </div>
    </details>
   </header>
   {options&&<button className="swipe-shade" aria-label={ui[1]} onClick={()=>{if(menu.current)menu.current.open=false}}/>}
   {notice&&<p role="alert">{notice}</p>}
   {!word?<div className="crew-vocab-swipe-result" role="status">
    <span className="crew-vocab-swipe-confetti" aria-hidden="true">✦</span>
    <h2>{cards.length?labels.result:labels.empty}</h2>
    <p>{labels.today} {dailyCount}/20</p>
    {cards.length>0&&<>
     <p>{labels.known} {cards.length-missed.length}　·　{labels.missed} {missed.length}</p>
     {missed.length>0&&<button type="button" className="btn primary crew-vocab-swipe-cta" onClick={()=>reset(shuffle(missed))}>{labels.retry} →</button>}
     <button type="button" className="btn secondary crew-vocab-swipe-cta" onClick={()=>reset(makeRound(native,language,reviewMode))}>{labels.restart}</button>
     {back}
    </>}
   </div>:<>
    <div className="swipe-deck" ref={deck} aria-label={word[0]} role="group">
     {cards.slice(index,index+3).map((item,depth)=>
      <div key={index+depth} className="crew-vocab-swipe-card" inert={depth!==0} aria-hidden={depth!==0}
       onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)}>
       <div className="swipe-tools">
        <button type="button" onClick={()=>pronounce()} aria-label={labels.listen}>🔊</button>
        <button type="button" onClick={()=>pronounce(true)} aria-label={labels.listenSlow}>🐢</button>
       </div>
       <strong className="swipe-stamp" aria-hidden="true" data-left={labels.again} data-right={labels.know}/>
       <button type="button" className="swipe-face" aria-pressed={!depth&&flipped}
        onClick={e=>{if(!lock.current&&(!e.detail||!gesture.current.moved))setFlipped(v=>!v)}}>
        <span className="crew-vocab-swipe-word" lang={language}>{item[0]}</span>
        {!depth&&flipped?<><span className="crew-vocab-swipe-meaning">{word[1]}</span>
         {word[2]&&<span className="crew-vocab-swipe-example" lang={language}>{word[2]}</span>}</>:
         <span className="crew-vocab-swipe-prompt">{ui[3]}</span>}
       </button>
       {!depth&&flipped&&<div className="crew-vocab-swipe-save">
        <SaveStudyItem key={word[0]} text={word[0]} translation={word[1]} language={language} category="vocab"/>
        {word[2]&&<SaveStudyItem key={word[0]+"-example"} text={word[2]} notes={t("vocabulary.fromWord",{word:word[0]})} language={language} category="phrase" label={t("vocabulary.saveExample")}/>}
       </div>}
      </div>)}
    </div>
    <footer className="swipe-actions">
     <button type="button" disabled={busy} onClick={()=>rate(false)}>← {labels.again}</button>
     {back}
     <button type="button" disabled={busy} onClick={()=>rate(true)}>{labels.know} →</button>
    </footer>
   </>}
  </div>
  <canvas ref={canvas} aria-hidden="true"/>
 </dialog>;
}
