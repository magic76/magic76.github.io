import {WordRevealText} from "../live/WordRevealText";
import type {PronunciationFinding} from "../teacher/pronunciationFeedback";
import {LearningFeedbackCard} from "../live/LearningFeedbackCard";
import type {LearningFeedbackByTurn} from "../live/learningFeedback.mjs";
import {Fragment,useEffect,useRef,useState,type MouseEvent,type ReactNode} from "react";
import {useTranslation} from "react-i18next";
import type {SuggestedReply} from "../live/suggestReplies";
import type {TurnAssist} from "../live/useSuggestedReplies";
import {formatCaptionMarkdown} from "../live/CaptionMarkdown";
import {saveCaptionWord} from "../teacher/captionWordDeck";
import {normalizeLearningLanguage,speakLearningText} from "../teacher/learningSpeech";
import "./friendCallBubbles.css";
function tokenizeCaption(text:string){return text.split(/([\p{Script=Latin}]+(?:[’'-][\p{Script=Latin}]+)*)/gu).filter(Boolean)}

type Turn={id?:string;input?:string;output?:string;photo?:string};
type TranslationRow={kind:string;value:string};
type Props={photo?:string;recognizingPending?:boolean;learnerDraft?:string;inlineLearning?:boolean;learningFeedback?:LearningFeedbackByTurn;learningLanguage?:string;name:string;turns:ReadonlyArray<Turn>;input:string;output:string;source:string;nativeLanguage:string;translationRows:TranslationRow[];historicalTranslations:ReadonlyMap<string,TranslationRow[]>;completedAssists?:ReadonlyMap<string,TurnAssist>;suggestions:SuggestedReply[];suggestionsEnabled:boolean;translationEnabled:boolean;needTranslation:boolean;speaking:boolean;speakerAvatar?:ReactNode;compactSpeaker?:boolean;waitingText:string;youLabel:string;recognizingLabel:string;recognizedLabel:string;translateStatus:(value:string)=>string;headerAccessory?:ReactNode;replyExtra?:ReactNode;visualReply?:{keys:ReadonlyArray<number|"stream">;arrivalKeys?:ReadonlyArray<string>;standalone?:ReadonlyArray<{id:number;before:number;content:ReactNode}>;revision:string;focusKey:string;passive?:boolean;learnerPronunciation?:(key:number)=>PronunciationFinding|null;renderCaption?:(text:string,language:string,key?:number|"stream",renderText?:(text:string)=>ReactNode)=>ReactNode;kind?:(key:number|"stream")=>string;render:(key:number|"stream")=>ReactNode}};
export function FriendCallBubbleList({inlineLearning=false,photo,recognizingPending=false,learnerDraft,name,turns,learningFeedback={},learningLanguage,input,output,source,nativeLanguage,translationRows,historicalTranslations,completedAssists,suggestions,suggestionsEnabled,translationEnabled,needTranslation,speaking,speakerAvatar,compactSpeaker=false,waitingText,youLabel,recognizingLabel,recognizedLabel,translateStatus,headerAccessory,replyExtra,visualReply}:Props){
 const {t}=useTranslation("voice");
 const formattedSpeaker=compactSpeaker||Boolean(speakerAvatar);
 const [openTranslation,setOpenTranslation]=useState<number|null>(null),[openHints,setOpenHints]=useState<number|null>(null);
 const [playingHint,setPlayingHint]=useState<string|null>(null);
 const [selectedWord,setSelectedWord]=useState<{turnIndex:number;word:string;sentence:string;language:string;left:number;top:number;status:"idle"|"saved"|"full"|"error"}|null>(null);
 const [focusView,setFocusView]=useState(false);
 const previewSpeech=(key:string,text:string)=>{if(speaking||playingHint)return;setPlayingHint(key);void speakLearningText(text,learningLanguage||source,{speed:"slow"}).catch(()=>{}).finally(()=>setPlayingHint(cur=>cur===key?null:cur))};
 const saveSelectedWord=()=>{if(!selectedWord)return;try{const status=saveCaptionWord(selectedWord.word,selectedWord.sentence,selectedWord.language);setSelectedWord(cur=>cur?{...cur,status}:null)}catch{setSelectedWord(cur=>cur?{...cur,status:"error"}:null)}};
 const collectLanguage=normalizeLearningLanguage(learningLanguage||source),collectEnglish=/^en(?:-|$)/i.test(collectLanguage);
 function captionWords(turnIndex:number,sentence:string){
  if(!collectEnglish&&!(focusView&&!visualReply&&activeSpeakerKey!==turnIndex&&latestAiKey===turnIndex))return undefined;
  return (text:string)=>tokenizeCaption(text).map((token,index)=>/^[\p{Script=Latin}]+(?:[’'-][\p{Script=Latin}]+)*$/u.test(token)?<button type="button" key={index} className={"live-caption-word"+(selectedWord?.turnIndex===turnIndex&&selectedWord.word===token?" is-selected":"")} onClick={e=>{
   e.stopPropagation();
   if(window.getSelection?.()?.toString())return;
   const bubble=e.currentTarget.closest(".friend-bubble"),rect=e.currentTarget.getBoundingClientRect(),bounds=bubble?.getBoundingClientRect();
   if(!bounds)return;
   const pane=scrollRef.current?.getBoundingClientRect();
   const top=pane&&rect.bottom+48>pane.bottom?rect.top-bounds.top-44:rect.bottom-bounds.top+2;
   const left=pane?Math.max(pane.left+4,Math.min(rect.left,pane.right-224))-bounds.left:4;
   // Keep the original utterance with the saved word, without attaching other turns.
   followRef.current=false;
   const plain=sentence.replace(/\*\*/g,""),selected=plain.split(/(?<=[.!?])\s+|\n/).find(part=>tokenizeCaption(part).includes(token))||plain;
   const offset=Math.max(0,selected.indexOf(token)-200);
   setSelectedWord({turnIndex,word:token,sentence:selected.slice(offset,offset+500),language:collectEnglish?"en":collectLanguage,left,top,status:"idle"});
  }}>{token}</button>:<Fragment key={index}>{token}</Fragment>);
 }
 useEffect(()=>{if(selectedWord?.status!=="saved")return;const timer=setTimeout(()=>setSelectedWord(cur=>cur?.status==="saved"?null:cur),900);return()=>clearTimeout(timer)},[selectedWord?.status]);
 useEffect(()=>{
  if(!selectedWord)return;
  const close=(event:PointerEvent)=>{if(!(event.target as HTMLElement)?.closest(".live-caption-word,.live-word-pill"))setSelectedWord(null)};
  const key=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelectedWord(null)};
  document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key)};
 },[selectedWord]);
 const scrollRef=useRef<HTMLDivElement>(null),followRef=useRef(true);
 const hasVisual=(key:number|"stream")=>visualReply?.keys.includes(key)??false;
 const autoTop=useRef<number|null>(null),lastTop=useRef(0),touchStart=useRef<number|null>(null);
 const lastInput=[...turns].reverse().find(turn=>turn.input?.trim())?.input?.trim()||"";
 const lastOutput=[...turns].reverse().find(turn=>turn.output?.trim())?.output?.trim()||"";
 const completed=turns.map((turn,index)=>({...turn,index})).filter(turn=>turn.input?.trim()||turn.output?.trim()||hasVisual(turn.index));
 const standalone=visualReply?.standalone||[];
 const renderStandalone=(after:number,through:number)=>standalone.filter(entry=>entry.before>after&&entry.before<=through).map(entry=><section className="friend-bubble friend-bubble-ai has-visual-reply" key={"visual-"+entry.id} data-reply-key={"visual-"+entry.id} data-reply-template="material" aria-label={name}>{renderSpeaker()}{entry.content}</section>);
 const currentOutput=output.trim();
 const currentInput=(learnerDraft??input).trim();
 const lastCompletedOutput=completed.filter(turn=>turn.output?.trim()).at(-1)?.output?.trim()||"";
 const showCurrentOutput=!!currentOutput&&currentOutput!==lastCompletedOutput;
 const showCurrentInput=!!currentInput&&(learnerDraft!==undefined||currentInput!==lastInput);
 const latestAiKey=showCurrentOutput?"stream":completed.filter(turn=>turn.output?.trim()).at(-1)?.index;
 const renderStreamText=()=>{
  if(visualReply?.renderCaption)return visualReply.renderCaption(currentOutput,source,"stream");
  const markdown=formatCaptionMarkdown(currentOutput,source);
  if(markdown&&formattedSpeaker)return markdown;
  return <p lang={source}>{markdown?currentOutput:<WordRevealText text={currentOutput} language={source}/>}</p>;
 };
 const activeSpeakerKey=speaking?(showCurrentOutput||hasVisual("stream")?"stream":latestAiKey):undefined;
 const renderSpeaker=(active=false)=>speakerAvatar?<div className="friend-caption-speaker"><span className="friend-caption-avatar teacher-call-caption-avatar" data-speaking={active||undefined}>{speakerAvatar}</span><small>{name}</small></div>:<small>{name}</small>;
 const latestHintKey=latestAiKey===undefined?null:latestAiKey==="stream"?turns.length:latestAiKey;
 useEffect(()=>{if(speaking&&!inlineLearning)setOpenHints(null)},[speaking,latestHintKey,inlineLearning]);
 const requestedAssist=useRef<"translation"|"hints"|null>(null);
 const toggleTranslation=(index:number)=>{requestedAssist.current="translation";setOpenTranslation(current=>current===index?null:index)};
 const toggleHints=(index:number)=>{requestedAssist.current="hints";setOpenHints(current=>current===index?null:index)};
 // Explicit assistance should be visible after its expanded layout has committed.
 useEffect(()=>{
  const kind=requestedAssist.current;requestedAssist.current=null;
  const pane=scrollRef.current;
  if(!kind||!pane)return;
  const index=kind==="translation"?openTranslation:openHints;
  if(index===null||touchStart.current!==null)return;
  if(index===latestHintKey){
   followRef.current=true;pane.scrollTop=pane.scrollHeight;
  }else{
   const target=pane.querySelector<HTMLElement>('[data-assist-kind="'+kind+'"][data-assist-index="'+index+'"]');
   if(!target)return;
   const bounds=pane.getBoundingClientRect(),rect=target.getBoundingClientRect();
   followRef.current=false;
   if(rect.height>pane.clientHeight||rect.top<bounds.top)pane.scrollTop+=rect.top-bounds.top;
   else if(rect.bottom>bounds.bottom)pane.scrollTop+=rect.bottom-bounds.bottom;
  }
  autoTop.current=lastTop.current=pane.scrollTop;
 },[openTranslation,openHints,latestHintKey]);
 const onBubbleClick=(e:MouseEvent,index:number,hasRows:boolean)=>{
  if(!hasRows)return;
  if(window.getSelection?.()?.toString())return;
  if((e.target as HTMLElement|null)?.closest("button,a,input,textarea,summary,details"))return;
  toggleTranslation(index);
 };
 const translationRowsFor=(latest:boolean,turnId?:string)=>!translationEnabled||!needTranslation?[]:turnId?historicalTranslations.get(turnId)||[]:latest?translationRows:[];
 const renderFloatingSuggestions=(key:number|"stream"|undefined)=>{
  if(key===undefined)return null;
  const replies=completedAssists?(key==="stream"?[]:completedAssists.get(turns[key]?.id||"")?.replies||[]):suggestions;
  if(!(suggestionsEnabled&&latestAiKey===key&&(completedAssists||visualReply?.kind?.(key)!=="missing")&&replies.length>0))return null;
  const hintKey=key==="stream"?turns.length:key;
  const hintsOpen=openHints===hintKey;
  return <div className={inlineLearning?"teacher-inline-hints":"friend-floating-hints"} data-expanded={hintsOpen} data-assist-kind="hints" data-assist-index={hintKey}>
   {hintsOpen&&<div className={inlineLearning?"friend-bubble-suggestions":"friend-bubble-suggestions friend-floating-hints-panel"} aria-label={t("suggestReplies.label")}>{replies.slice(0,3).map((item,index)=>{const audioKey=hintKey+"-"+index;return <div className="friend-bubble-suggestion" key={index}><span className="friend-hint-index">{index===0?"⚡":index+1}</span><div className="friend-hint-copy"><strong lang={source}>{item.text}</strong>{item.translation?<small lang={nativeLanguage}>{item.translation}</small>:null}</div><button type="button" className={"friend-hint-speak"+(playingHint===audioKey?" is-playing":"")} disabled={speaking||!!playingHint} aria-label={t("callCaptions.listenSlow")} onClick={e=>{e.stopPropagation();previewSpeech(audioKey,item.text)}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg></button></div>})}</div>}
   <button type="button" className="friend-bubble-assist-toggle" data-assist="hints" aria-label={t("suggestReplies.label")} title={t("suggestReplies.label")} aria-expanded={hintsOpen} onClick={()=>toggleHints(hintKey)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z"/></svg>{!inlineLearning&&<span>{t("suggestReplies.label")}</span>}</button>
  </div>;
 };
 const renderTranslation=(_key:string,latest:boolean,turnId?:string,index=turns.length)=>{
  if(!translationEnabled||!needTranslation)return null;
  const rows=turnId?historicalTranslations.get(turnId)||[]:latest?translationRows:[];
  const expanded=openTranslation===index;
  return rows.length?<div className="friend-bubble-assist is-translation" data-expanded={expanded} data-latest={latest||undefined} data-assist-kind="translation" data-assist-index={index}>
   {expanded&&<div className="friend-bubble-translation" lang={nativeLanguage}>{rows.map((row,i)=><span key={i}>{row.kind==="text"?row.value:translateStatus(row.value)}</span>)}</div>}
   <button type="button" className="friend-bubble-assist-toggle" data-assist="translation" aria-label={t(expanded?"callCaptions.hideTranslation":"callCaptions.showTranslation")} title={t(expanded?"callCaptions.hideTranslation":"callCaptions.showTranslation")} aria-expanded={expanded} onClick={()=>toggleTranslation(index)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/></svg>{!inlineLearning&&<span>{t(expanded?"callCaptions.hideTranslation":"callCaptions.showTranslation")}</span>}</button>
  </div>:null;
 };
 // A new visible message resumes follow; subsequent chunks of the same message
 // respect manual reading. Defer the jump if a finger is still on the transcript.
 // A newly delivered card can arrive inside an already visible AI bubble.
 const visualArrivals=[...(visualReply?.arrivalKeys||[]),...(visualReply?.keys||[]).filter(key=>!["text","missing"].includes(visualReply?.kind?.(key)||"")).map(key=>"template:"+key+":"+visualReply?.kind?.(key)),...standalone.map(entry=>"standalone:"+entry.id)];
 const messageKey=JSON.stringify([turns.length,showCurrentInput||recognizingPending,showCurrentOutput||hasVisual("stream"),visualArrivals]);
 const previousMessageKey=useRef(messageKey);
 useEffect(()=>{
  if(previousMessageKey.current===messageKey)return;
  const [count,user,ai,arrivals]=JSON.parse(messageKey) as [number,boolean,boolean,string[]];
  const [oldCount,oldUser,oldAi,oldArrivals]=JSON.parse(previousMessageKey.current) as [number,boolean,boolean,string[]];
  previousMessageKey.current=messageKey;
  if(count>oldCount||user&&!oldUser||ai&&!oldAi||arrivals.some(key=>!oldArrivals.includes(key))){
   pendingCompletionScroll.current=true;settleCompletionScroll();
  }
 },[messageKey]);
 // Follow a completed reply once, after speech finishes, even if streaming follow was paused.
 const lastCompletedReply=completed.filter(turn=>turn.output?.trim()).at(-1);
 const completionKey=lastCompletedReply?JSON.stringify([lastCompletedReply.index,lastCompletedReply.output?.trim()]):"";
 const settledCompletion=useRef(completionKey),pendingCompletionScroll=useRef(false);
 function settleCompletionScroll(){
  const pane=scrollRef.current;
  if(!pendingCompletionScroll.current||!pane||touchStart.current!==null)return;
  pendingCompletionScroll.current=false;
  followRef.current=true;
  pane.scrollTop=pane.scrollHeight;
  autoTop.current=lastTop.current=pane.scrollTop;
 }
 useEffect(()=>{
  if(!completionKey){settledCompletion.current="";pendingCompletionScroll.current=false;return}
  if(speaking||settledCompletion.current===completionKey)return;
  settledCompletion.current=completionKey;
  pendingCompletionScroll.current=true;
  settleCompletionScroll();
 },[completionKey,speaking]);
 // Compare visible content, not newly allocated arrays or unrelated Live state.
 const contentKey=JSON.stringify([
  completed.map(turn=>[turn.input?.trim()||"",turn.output?.trim()||"",completedAssists?.get(turn.id||""),translationEnabled&&needTranslation?historicalTranslations.get(turn.id||"caption:"+turn.index)?.filter(row=>row.kind==="text"):undefined]),
  showCurrentInput?currentInput:"",showCurrentOutput?currentOutput:"",learningFeedback,recognizingPending,
  translationEnabled&&needTranslation?translationRows.filter(row=>row.kind==="text").map(row=>row.value):[],
  suggestionsEnabled?suggestions.slice(0,3).map(item=>[item.text,item.translation]):[],visualReply?.revision||""
 ]);
 useEffect(()=>{
  const pane=scrollRef.current;if(!pane)return;
  if(!followRef.current)return;
  // A streaming caption must never compete with a finger on the transcript.
  if(touchStart.current!==null)return;
  const top=Math.max(0,pane.scrollHeight-pane.clientHeight);
  if(Math.abs(pane.scrollTop-top)<=1)return;
  pane.scrollTop=pane.scrollHeight;
  autoTop.current=lastTop.current=pane.scrollTop;
 },[contentKey]);
 // A caption box that resizes (portrait toggle, immersive growth, keyboard) stays pinned while following.
 useEffect(()=>{
  const pane=scrollRef.current;if(!pane||typeof ResizeObserver==="undefined")return;
  const observer=new ResizeObserver(()=>{if(!followRef.current||touchStart.current!==null)return;pane.scrollTop=pane.scrollHeight;autoTop.current=lastTop.current=pane.scrollTop});
  observer.observe(pane);return()=>observer.disconnect();
 },[]);
 function onScroll(pane:HTMLDivElement){
  const top=pane.scrollTop,previous=lastTop.current;
  lastTop.current=top;
  if(autoTop.current!==null){
   const automatic=Math.abs(top-autoTop.current)<=2;
   autoTop.current=null;
   if(automatic)return;
  }
  // Do not re-enable follow on upward motion, even within the bottom threshold.
  if(top<previous)followRef.current=false;
  else if(top>previous)followRef.current=pane.scrollHeight-pane.clientHeight-pane.scrollTop<=48;
 }
 function finishTouch(){touchStart.current=null;settleCompletionScroll()}
 return <div ref={scrollRef} data-inline-learning={inlineLearning||undefined} data-focus-view={focusView?"true":undefined} onClickCapture={e=>{if(inlineLearning&&(e.target as HTMLElement).closest("button,summary")&&!(e.target as HTMLElement).closest("[data-assist]"))followRef.current=false}} onWheel={e=>{
  if(e.deltaY<0)followRef.current=false;
  else if(e.deltaY>0&&e.currentTarget.scrollHeight-e.currentTarget.clientHeight-e.currentTarget.scrollTop<=48)followRef.current=true;
 }} onTouchStart={e=>{touchStart.current=e.touches[0]?.clientY??null}} onTouchMove={e=>{
  const y=e.touches[0]?.clientY;
  if(y!==undefined&&touchStart.current!==null&&y>touchStart.current)followRef.current=false;
  touchStart.current=y??touchStart.current;
 }} onTouchEnd={finishTouch} onTouchCancel={finishTouch} onScroll={event=>onScroll(event.currentTarget)} className="friend-phone-captions friend-chat-bubbles" aria-label={name}>
  {headerAccessory}
  {completed.length>1&&<div className="live-call-topbar">
   <button type="button" className="live-focus-toggle" aria-pressed={focusView} onClick={()=>setFocusView(v=>!v)}>{t("callCaptions.focusView")}</button>
  </div>}
  {completed.map((turn,index)=><Fragment key={turn.index}>{renderStandalone(completed[index-1]?.index??-1,turn.index)}<div className="friend-bubble-turn">
   {turn.input?.trim()?<section className="friend-bubble friend-bubble-user" aria-label={youLabel}>{!formattedSpeaker&&<small>{youLabel}</small>}{learningFeedback[turn.index]?<LearningFeedbackCard inline={inlineLearning} feedback={learningFeedback[turn.index]} language={learningLanguage||source} transcript={turn.input.trim()} transcriptLanguage={source}/>:<p lang={source}>{turn.input.trim()}</p>}{inlineLearning&&(()=>{const finding=visualReply?.learnerPronunciation?.(turn.index);return finding?<details className="teacher-inline-pronunciation"><summary><span>{t("lesson:pronunciation.title",{defaultValue:"Pronunciation"})}</span><strong lang={source}>{finding.word} · {finding.ipa}</strong></summary><p lang={nativeLanguage}>{finding.guidance}</p></details>:null})()}</section>:null}
   {turn.output?.trim()||hasVisual(turn.index)?(()=>{const hasTr=translationRowsFor(!showCurrentOutput&&latestAiKey===turn.index,turn.id||"caption:"+turn.index).length>0;return <section className={"friend-bubble friend-bubble-ai"+(hasVisual(turn.index)?" has-visual-reply":"")} data-latest-ai={latestAiKey===turn.index||undefined} data-word-selected={selectedWord?.turnIndex===turn.index||undefined} data-reply-key={visualReply?turn.index:undefined} data-reply-template={visualReply?.kind?.(turn.index)} data-has-translation={hasTr||undefined} onClick={e=>onBubbleClick(e,turn.index,hasTr)} aria-label={name}>
    {renderSpeaker(activeSpeakerKey===turn.index)}{visualReply?.passive&&visualReply.render(turn.index)}{turn.output?.trim()&&(()=>{
      const sentence=turn.output.trim(),render=captionWords(turn.index,sentence);
      return visualReply?.renderCaption?visualReply.renderCaption(sentence,source,turn.index,render):(formattedSpeaker&&formatCaptionMarkdown(sentence,source,render)||(render?<p lang={source}>{render(sentence)}</p>:<p lang={source}>{turn.output.trim()}</p>));
    })()}{selectedWord?.turnIndex===turn.index&&<div className="live-word-pill" style={{left:selectedWord.left,top:selectedWord.top}} onClick={e=>e.stopPropagation()}><strong lang={selectedWord.language}>{selectedWord.word}</strong><button type="button" disabled={selectedWord.status==="saved"||selectedWord.status==="full"} onClick={saveSelectedWord}>{selectedWord.status==="saved"?"✓ "+t("learningFeedback.saved"):"+ "+t("callCaptions.saveWord")}</button><button type="button" className="live-word-pill-close" aria-label={t("callCaptions.closeWord")} onClick={()=>setSelectedWord(null)}>×</button>{(selectedWord.status==="full"||selectedWord.status==="error")&&<small role="status">{t(selectedWord.status==="full"?"callCaptions.wordCollectionFull":"learningFeedback.failed")}</small>}</div>}
    {inlineLearning&&!visualReply?.passive&&visualReply?.render(turn.index)}
    <div className={inlineLearning?"teacher-inline-assists":"friend-bubble-assist-group"}>
     {renderTranslation(turn.output?.trim()||"",!showCurrentOutput&&latestAiKey===turn.index,turn.id||"caption:"+turn.index,turn.index)}
     {inlineLearning&&renderFloatingSuggestions(turn.index)}
    </div>
    {!inlineLearning&&!visualReply?.passive&&visualReply?.render(turn.index)}
   </section>})():null}
  </div></Fragment>)}
  {renderStandalone(completed.at(-1)?.index??-1,Infinity)}
  {showCurrentInput||recognizingPending?<section className="friend-bubble friend-bubble-user" data-recognizing={recognizingLabel&&(!formattedSpeaker||!showCurrentInput)&&(showCurrentInput||recognizingPending)?"true":undefined} aria-label={youLabel}>{!formattedSpeaker&&<small>{youLabel}{recognizingLabel&&(showCurrentInput||recognizingPending)?" · "+recognizingLabel:""}</small>}{showCurrentInput?<p lang={source}>{currentInput}</p>:recognizingPending?<p role="status" className="friend-caption-pending">{recognizingLabel}…</p>:null}</section>:null}
  {showCurrentOutput||hasVisual("stream")?(()=>{const hasTr=showCurrentOutput&&translationRowsFor(true).length>0;return <section className={"friend-bubble friend-bubble-ai"+(hasVisual("stream")?" has-visual-reply":"")} data-reply-key={visualReply?"stream":undefined} data-reply-template={visualReply?.kind?.("stream")} data-has-translation={hasTr||undefined} onClick={e=>onBubbleClick(e,turns.length,hasTr)} aria-label={name}>
   {renderSpeaker(activeSpeakerKey==="stream")}
   {visualReply?.passive&&visualReply.render("stream")}
   {showCurrentOutput&&<>{renderStreamText()}{replyExtra}</>}
   {inlineLearning&&!visualReply?.passive&&visualReply?.render("stream")}
   <div className={inlineLearning?"teacher-inline-assists":"friend-bubble-assist-group"}>
    {showCurrentOutput&&renderTranslation(currentOutput,true)}
    {inlineLearning&&renderFloatingSuggestions("stream")}
   </div>
   {!inlineLearning&&!visualReply?.passive&&visualReply?.render("stream")}
  </section>})():null}
  {!completed.length&&!showCurrentOutput&&!showCurrentInput&&!photo&&!recognizingPending&&!hasVisual("stream")&&!standalone.length?<section className="friend-bubble friend-bubble-ai" aria-label={name}>{renderSpeaker()}<p>{waitingText}</p></section>:null}
  {!inlineLearning&&renderFloatingSuggestions(latestAiKey)}
 </div>;
}
