import {useEffect,useRef,useState,type KeyboardEvent,type MouseEvent,type PointerEvent} from "react";
import {useTranslation} from "react-i18next";
import {PhonemeEngine} from "../analytics/phonemeEngine";
import type {WordAlignment} from "../../../tools/phoneme-lab/alignment.mjs";
import {describeWholeWord,lookupWordPhones,type WordPhoneTile} from "../analytics/wordCoach.mjs";
import {inspectRecording,type RecordingQuality} from "../../../tools/phoneme-lab/recording-quality.mjs";
import {VOCABULARY_IPA} from "./vocabularyIpa";
import {stopLearningSpeech} from "./learningSpeech";
import {speakVocabularyText} from "./vocabularySpeech";
import {formatWordCoachCopy,wordCoachCopy,type WordCoachCopy} from "./wordPronunciationCopy";
import "./wordPronunciationCoach.css";

// Keep the on-device compact (123 MB) ONNX worker warm across vocabulary cards.
let sharedEngine:PhonemeEngine|null=null;
let modelLoaded=false;
function getSharedEngine(){return sharedEngine??(sharedEngine=new PhonemeEngine())}

async function decodeRecordingPcm(blob:Blob,copy:WordCoachCopy){
 if(blob.size>5_000_000)throw Error(copy.tooLarge);
 if(blob.size<400)throw Error(copy.durationRange);
 const buffer=await blob.arrayBuffer();
 const context=new AudioContext();
 try{
  let decoded:AudioBuffer;
  try{decoded=await context.decodeAudioData(buffer)}
  catch{throw Error(copy.durationRange)}
  if(decoded.duration<0.2||decoded.duration>4)throw Error(copy.durationRange);
  const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);
  const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
  const samples=(await offline.startRendering()).getChannelData(0);
  return Int16Array.from(samples,x=>Math.round(Math.max(-1,Math.min(1,x))*32767));
 }finally{await context.close()}
}

function tileLabel(t:WordPhoneTile,copy:WordCoachCopy){
 if(t.status==="good")return t.peak>=0.75?copy.excellent:copy.good;
 if(t.isMissing)return t.isFinal?copy.finalMissing:copy.missing;
 if(t.heard!==t.expected)return formatWordCoachCopy(copy.soundedLike,{heard:t.heard});
 return copy.weak;
}

export type WordPronunciationCoachProps={
 word:string;
 ipa?:string;
 meaning?:string;
 compact?:boolean;
 variant?:"sheet"|"inline";
 onClose?:()=>void;
};

/** Reusable whole-word pronunciation coach. Lazy-loaded on demand; audio stays on device. */
export function WordPronunciationCoach({word,ipa,meaning,compact,variant="sheet",onClose}:WordPronunciationCoachProps){
 const {i18n}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||i18n.language||"zh-TW";
 const copy=wordCoachCopy(locale);
 const lookup=lookupWordPhones(word,VOCABULARY_IPA);
 const displayIpa=ipa||lookup?.ipa||"";
 const [ready,setReady]=useState(()=>modelLoaded);
 const [busy,setBusy]=useState(false);
 const [downloadPct,setDownloadPct]=useState<number|null>(null);
 const [recording,setRecording]=useState(false);
 const [playing,setPlaying]=useState(false);
 const [playingOwn,setPlayingOwn]=useState(false);
 const [tableOpen,setTableOpen]=useState(true);
 const [status,setStatus]=useState("");
 const [alignment,setAlignment]=useState<WordAlignment|null>(null);
 const [quality,setQuality]=useState<RecordingQuality|null>(null);
 const [audioUrl,setAudioUrl]=useState("");
 const mounted=useRef(true);
 const holding=useRef(false);
 const recorder=useRef<MediaRecorder|null>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const audioUrlRef=useRef("");
 const ownPlayer=useRef<HTMLAudioElement|null>(null);

 function clearPlayback(){
  ownPlayer.current?.pause();ownPlayer.current=null;setPlayingOwn(false);
  if(audioUrlRef.current){URL.revokeObjectURL(audioUrlRef.current);audioUrlRef.current=""}
  setAudioUrl("");
 }

 useEffect(()=>{
  mounted.current=true;
  return()=>{
   mounted.current=false;
   if(timer.current)clearTimeout(timer.current);
   if(recorder.current){
    recorder.current.onstop=null;
    recorder.current.stream.getTracks().forEach(t=>t.stop());
    recorder.current=null;
   }
   ownPlayer.current?.pause();ownPlayer.current=null;
   if(audioUrlRef.current){URL.revokeObjectURL(audioUrlRef.current);audioUrlRef.current=""}
  };
 },[]);

 useEffect(()=>{
  setAlignment(null);setQuality(null);setDownloadPct(null);clearPlayback();setStatus("");
 },[word]);

 async function loadModel(){
  setBusy(true);setDownloadPct(0);
  setStatus(copy.preparingCompact);
  try{
   await getSharedEngine().load("compact",p=>{
    if(!mounted.current)return;
    if(p.progress!==undefined&&p.total){
     const pct=Math.round(p.progress/p.total*100);
     setDownloadPct(pct);setStatus(copy.downloading);
    }else if(p.stage){
     setDownloadPct(null);setStatus(copy.initializing);
    }
   });
   if(!mounted.current)return false;
   modelLoaded=true;
   setReady(true);setDownloadPct(null);
   setStatus(formatWordCoachCopy(copy.readyToSpeak,{word}));
   return true;
  }catch(e){
   if(mounted.current){
    setReady(false);setDownloadPct(null);
    setStatus(e instanceof Error?e.message:copy.loadFailed);
   }
   return false;
  }finally{if(mounted.current)setBusy(false)}
 }

 async function listen(slow=false){
  ownPlayer.current?.pause();setPlayingOwn(false);
  stopLearningSpeech();
  setPlaying(true);
  try{await speakVocabularyText(word,"en",slow?"slow":"normal",slow?0.55:1)}
  catch{if(mounted.current)setStatus(copy.speechFailed)}
  finally{if(mounted.current)setPlaying(false)}
 }

 function toggleOwnAudio(){
  if(!audioUrl)return;
  if(playingOwn){ownPlayer.current?.pause();setPlayingOwn(false);return}
  stopLearningSpeech();
  const player=ownPlayer.current??new Audio(audioUrl);
  ownPlayer.current=player;
  player.currentTime=0;
  player.onended=()=>{if(mounted.current)setPlayingOwn(false)};
  player.onerror=()=>{if(mounted.current)setPlayingOwn(false)};
  setPlayingOwn(true);
  void player.play().catch(()=>{if(mounted.current)setPlayingOwn(false)});
 }

 async function evaluate(blob:Blob){
  if(!lookup)return;
  setBusy(true);setStatus(copy.analyzing);
  try{
   clearPlayback();
   audioUrlRef.current=URL.createObjectURL(blob);setAudioUrl(audioUrlRef.current);
   const pcm=await decodeRecordingPcm(blob,copy);
   if(!mounted.current)return;
   const q=inspectRecording(pcm);
   const result=await getSharedEngine().analyze("compact",pcm,lookup.word,false,lookup.phones);
   if(!mounted.current)return;
   setQuality(q);
   setAlignment(result.wordAlignment??null);
   setTableOpen(true);
   setStatus("");
  }catch(e){
   if(mounted.current){
    const msg=e instanceof Error?e.message:"";
    setStatus(msg===copy.tooLarge||msg===copy.durationRange?msg:copy.analyzeFailed);
   }
  }finally{if(mounted.current)setBusy(false)}
 }

 async function startHoldRecord(){
  if(busy||playing||recording)return;
  if(!ready||!modelLoaded){
   holding.current=false;
   await loadModel();
   return;
  }
  stopLearningSpeech();ownPlayer.current?.pause();setPlayingOwn(false);setBusy(true);
  let stream:MediaStream|undefined;
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:false,autoGainControl:false,echoCancellation:false}});
   if(!mounted.current||!holding.current){stream.getTracks().forEach(t=>t.stop());return}
   const instance=new MediaRecorder(stream),parts:Blob[]=[];
   recorder.current=instance;
   instance.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   instance.onstop=()=>{
    if(timer.current)clearTimeout(timer.current);
    instance.stream.getTracks().forEach(t=>t.stop());
    recorder.current=null;
    if(!mounted.current)return;
    setRecording(false);
    if(parts.length)void evaluate(new Blob(parts,{type:instance.mimeType||"audio/webm"}));
   };
   instance.start();
   setRecording(true);
   setStatus(copy.recordingHint);
   timer.current=setTimeout(()=>{if(instance.state==="recording")instance.stop()},3800);
  }catch{
   stream?.getTracks().forEach(t=>t.stop());
   recorder.current=null;
   if(mounted.current)setStatus(copy.micDenied);
  }finally{if(mounted.current)setBusy(false)}
 }

 function stopHoldRecord(){
  holding.current=false;
  if(recorder.current?.state==="recording")recorder.current.stop();
 }

 const micHandlers={
  onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>{
   if(e.button!==0||busy||playing)return;
   e.preventDefault();
   if(!ready||!modelLoaded){void loadModel();return}
   try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* ignore */}
   holding.current=true;
   void startHoldRecord();
  },
  onPointerUp:()=>stopHoldRecord(),
  onPointerCancel:()=>stopHoldRecord(),
  onLostPointerCapture:()=>stopHoldRecord(),
  onContextMenu:(e:MouseEvent)=>e.preventDefault(),
  onKeyDown:(e:KeyboardEvent)=>{
   if((e.key===" "||e.key==="Enter")&&!e.repeat){
    e.preventDefault();
    if(!ready||!modelLoaded){void loadModel();return}
    holding.current=true;void startHoldRecord();
   }
  },
  onKeyUp:(e:KeyboardEvent)=>{
   if(e.key===" "||e.key==="Enter"){e.preventDefault();stopHoldRecord()}
  }
 };

 const feedback=alignment&&lookup?describeWholeWord(lookup.word,alignment,locale):null;
 const defaultPrompt=modelLoaded?copy.tapToRecord:copy.tapToEnable;
 const visibleStatus=status||(!feedback?defaultPrompt:"");
 const audioHint=quality&&(quality.clippingPercent>1||quality.peakDbfs>=-0.5?copy.tooLoud:quality.rmsDbfs<-40?copy.tooQuiet:"");
 const pct=feedback&&feedback.totalCount>0?feedback.score:null;
 const scoreTone=pct===null?"neutral":pct>=80?"high":pct>=55?"mid":"low";

 if(!lookup)return null;

 const micSvg=<svg width={variant==="inline"?20:26} height={variant==="inline"?20:26} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm5-3a1 1 0 1 0-2 0 3 3 0 1 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11Z"/></svg>;

 if(variant==="inline"){
  return <section className="wc-inline" aria-label={copy.coachLabel}>
   {!feedback?<div className="wc-inline-bar">
    <div className="wc-inline-info">
     <span className="wc-eyebrow">{copy.eyebrow}</span>
     {visibleStatus&&<small className="wc-inline-status" role="status">{visibleStatus}</small>}
     {downloadPct!==null&&<div className="wc-progress"><div style={{width:downloadPct+"%"}}/></div>}
    </div>
    <div className="wc-inline-controls">
     <button type="button" className={"wc-mic-fab wc-mic-sm"+(recording?" is-recording":!busy&&!playing?" has-ripple":"")} disabled={busy||playing} {...micHandlers} aria-label={recording?copy.stopRecord:copy.startRecord}>
      {micSvg}
     </button>
    </div>
   </div>:<div className="wc-inline-result" aria-live="polite">
    <div className="wc-score-bar">
     {audioUrl?<button type="button" className={"wc-own-pill"+(playingOwn?" is-playing":"")} onClick={toggleOwnAudio} aria-label={copy.ownAudio}>
      <span className="wc-avatar" aria-hidden="true">{copy.you}</span>
      <span>{playingOwn?copy.playing:copy.ownAudio}</span>
      <span aria-hidden="true">🔊</span>
     </button>:<span/>}
     <div className="wc-inline-right">
      {pct!==null&&<div className="wc-score-wrap" data-score={scoreTone}>
       <strong className="wc-score wc-score-sm">{pct}%</strong>
       <small>{formatWordCoachCopy(copy.clearCount,{good:feedback.goodCount,total:feedback.totalCount})}</small>
      </div>}
      <button type="button" className={"wc-mic-fab wc-mic-sm"+(recording?" is-recording":!busy&&!playing?" has-ripple":"")} disabled={busy||playing} {...micHandlers} aria-label={recording?copy.stopRecord:copy.startRecord}>
       {micSvg}
      </button>
     </div>
    </div>
    {visibleStatus&&<small className="wc-inline-status" role="status">{visibleStatus}</small>}
    {feedback.tiles.length>0&&<div className="wc-breakdown">
     <button type="button" className="wc-breakdown-toggle" aria-expanded={tableOpen} onClick={()=>setTableOpen(v=>!v)}>
      <span className="wc-eyebrow">{copy.breakdownLabel}</span>
      <span aria-hidden="true">{tableOpen?"▴":"▾"}</span>
     </button>
     {tableOpen&&<div className="wc-table" role="table" aria-label={copy.breakdownLabel}>
      <div className="wc-table-head" role="row">
       <span role="columnheader">{copy.phoneCol}</span>
       <span role="columnheader">{copy.feedbackCol}</span>
      </div>
      {feedback.tiles.map((t,i)=><div key={i} className="wc-table-row" role="row" data-status={t.status}>
       <span className="wc-col-phone" role="cell">/{t.expected}/</span>
       <span className="wc-col-fb" role="cell">{tileLabel(t,copy)}</span>
      </div>)}
     </div>}
    </div>}
    <div className="wc-tip">
     <small>{feedback.focus?formatWordCoachCopy(copy.focusTitle,{phone:feedback.focus.expected}):copy.keepGoingTitle}</small>
     <p>{feedback.tip}</p>
     {audioHint&&<small className="wc-audio-hint">{audioHint}</small>}
    </div>
   </div>}
  </section>;
 }

 return <section className={"wc-card"+(compact?" wc-compact":"")} aria-label={copy.coachLabel}>
  {onClose&&<button type="button" className="wc-close" onClick={onClose} aria-label={copy.close}>✕</button>}

  <header className="wc-hero">
   <div className="wc-hero-text">
    <span className="wc-eyebrow">{copy.eyebrow}</span>
    <strong className="wc-word" lang="en">{word}</strong>
    {displayIpa&&<span className="wc-ipa" lang="en">{displayIpa}</span>}
    {meaning&&<p className="wc-meaning">{meaning}</p>}
   </div>
  </header>

  {feedback&&<div className="wc-result" aria-live="polite">
   <div className="wc-score-bar">
    {audioUrl?<button type="button" className={"wc-own-pill"+(playingOwn?" is-playing":"")} onClick={toggleOwnAudio} aria-label={copy.ownAudio}>
     <span className="wc-avatar" aria-hidden="true">{copy.you}</span>
     <span>{playingOwn?copy.playing:copy.ownAudio}</span>
     <span aria-hidden="true">🔊</span>
    </button>:<span/>}
    {pct!==null&&<div className="wc-score-wrap" data-score={scoreTone}>
     <strong className="wc-score">{pct}%</strong>
     <small>{formatWordCoachCopy(copy.clearCount,{good:feedback.goodCount,total:feedback.totalCount})}</small>
    </div>}
   </div>

   {feedback.tiles.length>0&&<div className="wc-breakdown">
    <button type="button" className="wc-breakdown-toggle" aria-expanded={tableOpen} onClick={()=>setTableOpen(v=>!v)}>
     <strong lang="en">{word}</strong>
     <span aria-hidden="true">{tableOpen?"▴":"▾"}</span>
    </button>
    {tableOpen&&<div className="wc-table" role="table" aria-label={copy.breakdownLabel}>
     <div className="wc-table-head" role="row">
      <span role="columnheader">{copy.phoneCol}</span>
      <span role="columnheader">{copy.feedbackCol}</span>
     </div>
     {feedback.tiles.map((t,i)=><div key={i} className="wc-table-row" role="row" data-status={t.status}>
      <span className="wc-col-phone" role="cell">/{t.expected}/</span>
      <span className="wc-col-fb" role="cell">{tileLabel(t,copy)}</span>
     </div>)}
    </div>}
   </div>}

   <div className="wc-tip">
    <small>{feedback.focus?formatWordCoachCopy(copy.focusTitle,{phone:feedback.focus.expected}):copy.keepGoingTitle}</small>
    <p>{feedback.tip}</p>
    {audioHint&&<small className="wc-audio-hint">{audioHint}</small>}
   </div>
  </div>}

  <footer className="wc-dock">
   <div className="wc-dock-row">
    <div className="wc-dock-listen">
     <button type="button" className="wc-icon-btn" disabled={busy||recording||playing} onClick={()=>void listen(false)} aria-label={copy.listen} title={copy.listen}>🔊</button>
     <button type="button" className="wc-icon-btn" disabled={busy||recording||playing} onClick={()=>void listen(true)} aria-label={copy.slow} title={copy.slow}>🐢</button>
    </div>
    <button type="button" className={"wc-mic-fab"+(recording?" is-recording":!busy&&!playing?" has-ripple":"")} disabled={busy||playing} {...micHandlers} aria-label={recording?copy.stopRecord:copy.startRecord}>
     {micSvg}
    </button>
   </div>
   {downloadPct!==null&&<div className="wc-progress"><div style={{width:downloadPct+"%"}}/></div>}
   {visibleStatus&&<small className="wc-status" role="status">{visibleStatus}</small>}
  </footer>
 </section>;
}
