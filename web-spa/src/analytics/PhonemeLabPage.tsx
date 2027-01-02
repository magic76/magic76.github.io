import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {checkAdminLiveAccess} from '../live/adminLiveModel';
import {judge,pairs,practicePairs} from '../../../tools/phoneme-lab/phones.mjs';
import {encodePcmWav,readExactPcmWav,pcmSha256} from '../../../tools/phoneme-lab/pcm-wav.mjs';
import {prepareRecording,type RecordingPreparation,type RecordingQuality} from '../../../tools/phoneme-lab/recording-quality.mjs';
import {PhonemeEngine,type PhonemeModel,type PhonemeResult} from './phonemeEngine';
import {describePhonemeResult,describeTargetPractice,practiceTarget,practiceCoachCopy,createPronunciationRound,addPronunciationAttempt,advancePronunciationRound} from './phonemeFeedback.mjs';
import {lookupWordPhones,describeWholeWord,type WordPhoneTile} from './wordCoach.mjs';
import {VOCABULARY_IPA} from '../teacher/vocabularyIpa';
import {selectLocalEnglishVoice,readSpeechPreferences} from '../teacher/vocabularySpeech';
import './usage-dashboard.css';
import './phonemeLab.css';

type SampleSource='recording'|'file'|'reference:think'|'reference:sink';
type Arm='A'|'B'|'C';
type CaptureSettings={preset:'default'|'raw';noiseSuppression?:boolean;autoGainControl?:boolean;echoCancellation?:boolean|string;sampleRate?:number;channelCount?:number};
type PrepInfo=Omit<RecordingPreparation,'pcm'|'stats'>;
type Sample={id:string;source:SampleSource;target:string;blob:Blob;carrier:boolean;capture?:CaptureSettings;pcm?:Int16Array;sha?:string;quality?:RecordingQuality;processed?:Int16Array;processedSha?:string;preprocessing?:PrepInfo};
type Row=PhonemeResult&{target:string;decision:string;model:PhonemeModel;sampleId:string;source:SampleSource;pcmSha256:string;originalPcmSha256:string;arm:Arm;quality?:RecordingQuality;capture?:CaptureSettings;preprocessing?:PrepInfo;focus?:ReturnType<typeof describeTargetPractice>};
const referenceFiles={think:new URL('./phonemeLabReferences/think.wav',import.meta.url).href,sink:new URL('./phonemeLabReferences/sink.wav',import.meta.url).href};
const ANY_WORD_SAMPLES=['actually','available','comfortable','hospital','vegetable','restaurant','think','vest','right','water'] as const;
const modelLabel=(model:PhonemeModel)=>model==='compact'?'精簡版':'大型版';
function WordPhoneStrip({tiles}:{tiles:WordPhoneTile[]}){
 if(!tiles.length)return null;
 return <div className="phoneme-phone-strip" aria-label="整字逐音檢視">
  {tiles.map((t,i)=><div key={i} data-tone={t.status==='good'?'match':t.status==='mismatch'?'contrast':'uncertain'}>
   <strong>/{t.expected}/</strong>
   <small>{t.status==='good'?'✓':t.isMissing?'漏音':t.heard!==t.expected?'→/'+t.heard+'/':'偏弱'}</small>
  </div>)}
 </div>;
}
function saveFile(blob:Blob,name:string){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function originalExtension(blob:Blob){
 const mime=blob.type.split(';')[0];
 return mime==='audio/wav'||mime==='audio/wave'||mime==='audio/x-wav'?'wav':mime==='audio/ogg'?'ogg':mime==='audio/mp4'?'m4a':mime==='audio/webm'?'webm':mime==='audio/mpeg'?'mp3':'bin';
}
const alignmentReasons={
 evidence:'兩個目標音素序列中有較明確的相對證據。',
 close:'兩個候選詞的聲學機率接近。',
 poorFit:'兩個候選詞與整段錄音都不夠吻合。',
 otherWord:'自由辨識為另一個已知單字，不強制評成題目的兩個候選詞。',
 weakPhone:'某些對齊音素的證據不足。',
 carrierMissing:'前後固定短句的音素證據不足，無法定位中間單字。',
 noSpeech:'沒有清楚辨識到語音。',
 invalid:'無法完成可靠的逐音對齊。',
 unsupported:'此模式尚未支援該對比詞。'
};
function AlignmentResult({row}:{row:Row}){
 const a=row.alignment;
 if(!a)return null;
 const headline=a.decision==='match'?'較接近 '+row.target:a.decision==='contrast'?'較接近 '+a.alternate:a.decision==='unsupported'?'此單字未支援':'證據仍不足';
 return <section className="phoneme-result-practice phoneme-alignment" aria-label="逐音對齊實驗">
  <strong>{row.arm==='C'?'句中目標音素對齊（實驗）':'新版：逐音對齊（實驗）'}</strong>
  <p>{headline} · {alignmentReasons[a.reason]}</p>
  <small>只比較這兩個候選詞，不是已校準的發音分數或通關。額外計算 {row.alignmentMs??'—'} ms。</small>
  {a.aligned?.length?<details className="phoneme-result-details">
   <summary>各音素對齊證據</summary>
   <ul>{a.aligned.map((phone,i)=><li key={i}>/{phone.expected}/ → /{phone.heard}/ · 峰值 {phone.peak.toFixed(2)} · 約 {phone.startMs}–{phone.endMs} ms</li>)}</ul>
   <p>目標與對比詞對數機率差 {a.margin?.toFixed(2)}；與自由辨識差距 {a.fitGap?.toFixed(2)}。</p>
   {a.contextAligned?.length?<p>短句前後定位：{a.contextAligned.map(p=>p.expected+' '+p.peak.toFixed(2)).join(' · ')}</p>:null}
   <small>正差偏向目標，負差偏向對比詞；時段與峰值僅供研究。</small>
  </details>:null}
 </section>;
}

function PhonemeResultCard({row}:{row:Row}){
 const feedback=describePhonemeResult(row),carrier=row.arm==='C';
 return <article className="phoneme-result" data-tone={carrier?'uncertain':feedback.tone}>
  <header className="phoneme-result-heading"><strong>{row.arm} · {carrier?'Say '+row.target+' again.':row.target||'未輸入目標'}</strong><span className="phoneme-result-status">{carrier?'句中對齊實驗':feedback.title}</span></header>
  <small>{modelLabel(row.model)} · {row.source.startsWith('reference:')?'標準音檔 '+row.source.slice(10):'自備音檔'} · 同原音 {row.originalPcmSha256.slice(0,12)}</small>
  {row.arm==='B'&&<small>{row.preprocessing?.applied?'輕度前處理':'原音保留，沒有把弱音強行去掉'} · 輸入雜湊 {row.pcmSha256.slice(0,12)} · 前/後各裁 {row.preprocessing?.removedLeadingMs??0}/{row.preprocessing?.removedTrailingMs??0} ms</small>}
  {!carrier&&<>
   <dl className="phoneme-result-comparison">
    <div><dt>目標音</dt><dd>{feedback.expected}</dd></div>
    <div><dt>聽到的音</dt><dd>{feedback.heard}</dd></div>
    <div><dt>整字音素比對</dt><dd>{feedback.wordCheck}</dd></div>
   </dl>
   <p className="phoneme-result-issue">{feedback.issue}</p>
  </>}
  {carrier&&<p>比較完整短句的兩種音素序列，只取中間目標詞的對齊證據，不拿全句第一個音做整字判斷。</p>}
  <AlignmentResult row={row}/>
  {row.focus&&<details className="phoneme-result-details"><summary>本題教練回饋證據</summary><p>{row.focus.title} · {row.focus.message}</p><p>{row.focus.tip}</p>{row.focus.otherSounds.length>0&&<p>其他音（不影響本題）：{row.focus.otherSounds.map(p=>'/'+p.expected+'/ → /'+p.heard+'/').join('、')}</p>}</details>}
  {!carrier&&<div className="phoneme-result-practice"><strong>怎麼再練</strong><p>{feedback.practice}</p></div>}
  <details className="phoneme-result-details">
   <summary>詳細辨音資料</summary>
   <p>{row.model==='compact'?'精簡模型':'大型模型'} · {row.ms} ms</p>
   <p>原始音素：/{row.phones.join(' ')}/</p>
   <p>各音素模型峰值：{row.confidence.map((value,index)=>row.phones[index]+' '+value.toFixed(2)).join(' · ')||'—'}</p>
   <small>模型峰值不是發音分數，結果只作研究。</small>
  </details>
 </article>;
}
function RecordingDiagnostics({sample}:{sample:Sample}){
 const q=sample.quality,c=sample.capture,p=sample.preprocessing;
 if(!q)return null;
 const level=(n:number|null)=>n===null?'未可靠估得':n.toFixed(1)+' dBFS';
 const toggle=(v:boolean|string|undefined)=>v===undefined?'裝置未回報':typeof v==='string'?v:v?'開':'關';
 return <section className="phoneme-audio-evidence" aria-label="錄音品質診斷">
  <strong>錄音品質（原始 PCM）</strong>
  <dl className="phoneme-result-comparison">
   <div><dt>平均音量 / 峰值</dt><dd>{level(q.rmsDbfs)} / {level(q.peakDbfs)}</dd></div>
   <div><dt>背景噪音估計</dt><dd>{level(q.noiseDbfs)}</dd></div>
   <div><dt>估計訊噪差</dt><dd>{q.estimatedSnrDb===null?'未可靠估得':q.estimatedSnrDb+' dB'}</dd></div>
   <div><dt>接近滿幅樣本</dt><dd>{q.clippingPercent}%</dd></div>
  </dl>
  {c?<small>瀏覽器實際回報：降噪 {toggle(c.noiseSuppression)}、自動增益 {toggle(c.autoGainControl)}、回音消除 {toggle(c.echoCancellation)}；取樣 {c.sampleRate??'未知'} Hz、聲道 {c.channelCount??'未知'}。要求 {c.preset==='raw'?'關閉處理':'預設收音'}。</small>:<small>匯入或公開音檔：無麥克風設定紀錄。</small>}
  {p&&<small>B：{p.reason==='softSpectral'?'保守頻域降噪（最多約 6 dB）':p.reason==='trimOnly'?'只裁前後安靜區':p.reason==='clipping'?'爆音，不進一步降噪':'沒有足夠可靠的背景噪音區，保留音訊'}；保護區前後各 250 ms，實際裁掉 {p.removedLeadingMs}/{p.removedTrailingMs} ms。</small>}
  <small>數值是數位音量，不是實際環境分貝；背景估計有不確定性，不會以固定分貝刪除 th。</small>
 </section>;
}
async function pcmFromBlob(blob:Blob){
 if(blob.size>5_000_000)throw Error('音檔請小於 5 MB');
 const buffer=await blob.arrayBuffer(),exact=readExactPcmWav(buffer);
 if(exact)return exact;
 const context=new AudioContext();
 try{
  const decoded=await context.decodeAudioData(buffer);
  if(decoded.duration<0.2||decoded.duration>4)throw Error('請錄製 0.2 至 4 秒');
  const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);
  const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
  const samples=(await offline.startRendering()).getChannelData(0);
  return Int16Array.from(samples,x=>Math.round(Math.max(-1,Math.min(1,x))*32767));
 }finally{await context.close()}
}
export default function PhonemeLabPage(){
 const [access,setAccess]=useState<'checking'|'allowed'|'denied'>('checking');
 const [model,setModel]=useState<PhonemeModel>('compact'),[target,setTarget]=useState('think');
 const [mode,setMode]=useState<'practice'|'anyword'|'carrier'|'word'>('practice'),[preset,setPreset]=useState<'default'|'raw'>('raw');
 const guided=mode==='practice',anyword=mode==='anyword',carrier=mode==='carrier';
 const [round,setRound]=useState(()=>createPronunciationRound());
 const [practiceStage,setPracticeStage]=useState<'listen'|'repeat'|'feedback'>('listen');
 const currentWord=round.queue[round.index],lastAttempt=round.attempts.at(-1);
 const supportedTarget=pairs.some(([a,b])=>[a,b].includes(target.trim().toLowerCase()));
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[recording,setRecording]=useState(false);
 const [status,setStatus]=useState('模型尚未載入'),[rows,setRows]=useState<Row[]>([]),[audio,setAudio]=useState('');
 const [sample,setSample]=useState<Sample|null>(null);
 const [exampleError,setExampleError]=useState('');
 const exampleAudio=useRef<HTMLAudioElement|null>(null),ownAudio=useRef<HTMLAudioElement|null>(null);
 const exampleCancel=useRef<(()=>void)|null>(null);
 const exampleSequence=useRef(0),exampleTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [playingExample,setPlayingExample]=useState(false);
 const mounted=useRef(true),sequence=useRef(0);
 const engine=useRef<PhonemeEngine|null>(null),recorder=useRef<MediaRecorder|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),audioRef=useRef('');
 useEffect(()=>{mounted.current=true;const controller=new AbortController();void checkAdminLiveAccess(controller.signal).then(ok=>{if(!controller.signal.aborted)setAccess(ok?'allowed':'denied')});return()=>{mounted.current=false;controller.abort();if(timer.current)clearTimeout(timer.current);if(recorder.current){recorder.current.onstop=null;recorder.current.stream.getTracks().forEach(track=>track.stop())}engine.current?.dispose();engine.current=null;if(audioRef.current)URL.revokeObjectURL(audioRef.current);if(exampleTimer.current)clearTimeout(exampleTimer.current);exampleAudio.current?.pause();exampleCancel.current?.();window.speechSynthesis?.cancel()}},[]);
 function getEngine(){return engine.current??(engine.current=new PhonemeEngine())}
 async function prepareModel(value:PhonemeModel){
  if(!mounted.current)return;
  if(value!==model){engine.current?.dispose();engine.current=null}
  setModel(value);setReady(false);setStatus('正在準備'+modelLabel(value));
  const r=await getEngine().load(value,p=>{if(!mounted.current)return;if(p.progress!==undefined&&p.total)setStatus(modelLabel(value)+' 下載 '+Math.round(p.progress/p.total*100)+'%');else if(p.stage)setStatus('正在初始化'+modelLabel(value))});
  if(!mounted.current)return;
  setReady(true);setStatus(`已載入 · ${r.source==='memory'?'已在記憶體':r.source==='cache'?'裝置快取':r.source==='network-session-only'?'僅本次使用，無法快取':'下載完成'} · ${r.ms} ms`);
 }
 async function load(){setBusy(true);try{await prepareModel(model)}catch(e){if(mounted.current){setReady(false);setStatus(e instanceof Error?e.message:'載入失敗')}}finally{if(mounted.current)setBusy(false)}}
 async function analyzeSample(clip:Sample,value:PhonemeModel,arm:Arm=clip.carrier?'C':'A'){
  if(!clip.pcm||!clip.sha)throw Error('音檔尚未解碼');
  const pcm=arm==='B'?clip.processed:clip.pcm,sha=arm==='B'?clip.processedSha:clip.sha;
  if(!pcm||!sha)throw Error('音檔尚未準備');
  setStatus('正在辨音 · '+arm+' · '+modelLabel(value));
  const lookup=arm==='C'?null:lookupWordPhones(clip.target,VOCABULARY_IPA);
  const result=await getEngine().analyze(value,pcm,clip.target,arm==='C',lookup?.phones);
  if(!mounted.current)return;
  const row:Row={...result,target:clip.target,model:value,decision:arm==='C'?'uncertain':judge(result,clip.target),sampleId:clip.id,source:clip.source,pcmSha256:sha,originalPcmSha256:clip.sha!,arm,quality:clip.quality,capture:clip.capture,preprocessing:arm==='B'?clip.preprocessing:undefined};
  if(guided&&arm==='A')row.focus=describeTargetPractice(row);
  setRows(old=>[row,...old]);return row;
 }
 async function evaluate(blob:Blob,source:SampleSource,word=target.trim().toLowerCase(),phrase=carrier,capture?:CaptureSettings){
  setBusy(true);setStatus('正在解碼音檔');
  const clip:Sample={id:Date.now()+'-'+(++sequence.current),source,target:word,blob,carrier:phrase,capture};
  const trackAttempt=guided&&!phrase&&(source==='recording'||source==='file')&&word===currentWord;
  try{
   if(blob.size>5_000_000)throw Error('音檔請小於 5 MB');
   if(audioRef.current)URL.revokeObjectURL(audioRef.current);
   audioRef.current=URL.createObjectURL(blob);setAudio(audioRef.current);setSample(clip);
   const pcm=await pcmFromBlob(blob),sha=await pcmSha256(pcm);
   if(!mounted.current)return;
   const {pcm:processed,stats:quality,...preprocessing}=prepareRecording(pcm);
   const processedSha=await pcmSha256(processed);
   if(!mounted.current)return;
   const decoded={...clip,pcm,sha,quality,processed,processedSha,preprocessing};setSample(decoded);
   const row=await analyzeSample(decoded,model);
   if(mounted.current){if(trackAttempt&&row){setRound(old=>addPronunciationAttempt(old,{sampleId:clip.id,model,tone:(row.focus??describeTargetPractice(row)).tone}));setPracticeStage('feedback')}setStatus('辨音完成，可下載原音或比較另一個模型')}
  }catch(e){if(mounted.current){const error=e instanceof Error?e.message:'辨音失敗';setStatus(error);if(trackAttempt){setRound(old=>addPronunciationAttempt(old,{sampleId:clip.id,model,tone:'uncertain',error}));setPracticeStage('feedback')}}}
  finally{if(mounted.current)setBusy(false)}
 }
 function hasResult(clip:Sample,value:PhonemeModel,arm:Arm){return rows.some(row=>row.sampleId===clip.id&&row.model===value&&row.arm===arm)}
 async function runComparison(arms:Arm[],models:PhonemeModel[],completeMessage:string){
  const clip=sample;if(!clip?.pcm||!clip.sha)return;
  setBusy(true);
  const errors:string[]=[];
  try{
   for(const value of models){
    if(!mounted.current)return;
    const missing=arms.filter(arm=>!hasResult(clip,value,arm));
    if(!missing.length)continue;
    try{
     if(value!==model||!ready)await prepareModel(value);
     if(!mounted.current)return;
    }catch(e){errors.push(modelLabel(value)+'：'+(e instanceof Error?e.message:'載入失敗'));continue}
    for(const arm of missing){
     if(!mounted.current)return;
     try{await analyzeSample(clip,value,arm)}catch(e){errors.push(arm+' · '+modelLabel(value)+'：'+(e instanceof Error?e.message:'辨音失敗'))}
    }
   }
   if(mounted.current)setStatus(errors.length?errors.join('；'):completeMessage);
  }finally{if(mounted.current)setBusy(false)}
 }
 async function compareReference(word:'think'|'sink'){
  setBusy(true);setStatus('載入公開對照音檔');
  try{
   const response=await fetch(referenceFiles[word]);if(!response.ok)throw Error('標準音檔載入失敗');
   const blob=await response.blob();if(!mounted.current)return;
   setTarget('think');setMode('word');await evaluate(blob,'reference:'+word as SampleSource,'think',false);
  }catch(e){if(mounted.current)setStatus(e instanceof Error?e.message:'標準音檔載入失敗')}
  finally{if(mounted.current)setBusy(false)}
 }
 function downloadAudio(kind:'original'|'pcm'|'processed'){
  if(!sample)return;
  const prefix='koolo-'+sample.target.replace(/[^a-z0-9-]/g,'_').slice(0,30)+'-'+sample.id;
  if(kind==='pcm'&&sample.pcm)saveFile(new Blob([encodePcmWav(sample.pcm)],{type:'audio/wav'}),prefix+'-pcm16.wav');
  else if(kind==='processed'&&sample.processed)saveFile(new Blob([encodePcmWav(sample.processed)],{type:'audio/wav'}),prefix+'-B-pcm16.wav');
  else if(kind==='original')saveFile(sample.blob,prefix+'-original.'+originalExtension(sample.blob));
 }
 function clearAudio(){
  ownAudio.current?.pause();
  if(audioRef.current)URL.revokeObjectURL(audioRef.current);
  audioRef.current='';setAudio('');setSample(null);
 }
 async function toggleRecord(){
  if(recording){recorder.current?.stop();return}
  stopExample();ownAudio.current?.pause();setBusy(true);
  let stream:MediaStream|undefined;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:preset==='raw'?{noiseSuppression:false,autoGainControl:false,echoCancellation:false}:true});if(!mounted.current){stream.getTracks().forEach(track=>track.stop());return}const settings=stream.getAudioTracks()[0]?.getSettings(),capture:CaptureSettings={preset,noiseSuppression:settings?.noiseSuppression,autoGainControl:settings?.autoGainControl,echoCancellation:settings?.echoCancellation,sampleRate:settings?.sampleRate,channelCount:settings?.channelCount};const instance=new MediaRecorder(stream),parts:Blob[]=[];recorder.current=instance;
   instance.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   instance.onstop=()=>{if(timer.current)clearTimeout(timer.current);instance.stream.getTracks().forEach(t=>t.stop());recorder.current=null;setRecording(false);void evaluate(new Blob(parts,{type:instance.mimeType}),'recording',target.trim().toLowerCase(),carrier,capture)};
   instance.start();setRecording(true);setStatus(carrier?'錄音中，請唸 Say '+target+' again.':'錄音中，請唸一個單字');timer.current=setTimeout(()=>{if(instance.state==='recording')instance.stop()},3800);
  }catch{stream?.getTracks().forEach(track=>track.stop());recorder.current=null;setStatus('無法使用麥克風，請確認權限或選取錄音檔')}
  finally{setBusy(false)}
 }
 function stopExample(){
  exampleSequence.current++;if(exampleTimer.current)clearTimeout(exampleTimer.current);exampleAudio.current?.pause();exampleAudio.current=null;exampleCancel.current?.();exampleCancel.current=null;window.speechSynthesis?.cancel();setPlayingExample(false);
 }
 async function playExample(word:string,advance=false,cue?:string){
  stopExample();ownAudio.current?.pause();setExampleError('');setPlayingExample(true);const id=exampleSequence.current;
  const synth=window.speechSynthesis;
  const cueVoice=cue?synth?.getVoices().find(v=>v.localService&&/^zh[-_](TW|Hant)/i.test(v.lang)):undefined;
  exampleTimer.current=setTimeout(()=>{if(mounted.current&&id===exampleSequence.current){stopExample();setExampleError('示範音播放逾時，可按跟念繼續。');if(advance)setPracticeStage('repeat')}},cueVoice?14000:6000);
  try{
   if(cueVoice&&cue){const instruction=new SpeechSynthesisUtterance(cue);instruction.lang=cueVoice.lang;instruction.voice=cueVoice;instruction.rate=.95;await new Promise<void>(resolve=>{exampleCancel.current=resolve;instruction.onend=()=>resolve();instruction.onerror=()=>resolve();synth.speak(instruction)});if(!mounted.current||id!==exampleSequence.current)return;}
   if(word==='think'||word==='sink'){const player=new Audio(referenceFiles[word]);exampleAudio.current=player;await new Promise<void>((resolve,reject)=>{exampleCancel.current=resolve;player.onended=()=>resolve();player.onerror=()=>reject(Error('示範音未能播放'));void player.play().catch(reject)});}else{const synth=window.speechSynthesis,utterance=new SpeechSynthesisUtterance(word);utterance.lang='en-US';utterance.rate=.8;const voice=selectLocalEnglishVoice(synth.getVoices(),readSpeechPreferences().voice);if(voice)utterance.voice=voice;await new Promise<void>((resolve,reject)=>{exampleCancel.current=resolve;utterance.onend=()=>resolve();utterance.onerror=()=>reject(Error('示範音未能播放'));synth.speak(utterance)});}
  }catch{if(mounted.current&&id===exampleSequence.current)setExampleError('示範音無法播放，可先看發音說明。')}
  finally{if(mounted.current&&id===exampleSequence.current){if(exampleTimer.current)clearTimeout(exampleTimer.current);setPlayingExample(false);exampleAudio.current=null;exampleCancel.current=null;if(advance)setPracticeStage('repeat')}}
 }
 function resetRound(queue?:string[],review?:string[]){
  stopExample();clearAudio();setExampleError('');setPracticeStage('listen');const next=createPronunciationRound(queue,review);setRound(next);setTarget(next.queue[0]??'think');
 }
 function nextPractice(){
  const next=advancePronunciationRound(round);stopExample();clearAudio();setExampleError('');setPracticeStage('listen');setRound(next);if(next.queue[next.index])setTarget(next.queue[next.index]);
 }
 function changeMode(value:typeof mode){
  stopExample();setMode(value);
  if(value==='practice')resetRound();
  else if(value==='anyword'&&!lookupWordPhones(target,VOCABULARY_IPA))setTarget('actually');
 }
 function changeModel(value:PhonemeModel){engine.current?.dispose();engine.current=null;setModel(value);setReady(false);setStatus('請載入選定模型')}
 async function clear(){setBusy(true);try{await getEngine().clear();engine.current=null;setReady(false);setStatus('已清除模型快取')}catch(e){setStatus(e instanceof Error?e.message:'清除失敗')}finally{setBusy(false)}}
 const practiceRow=lastAttempt&&rows.find(row=>row.sampleId===lastAttempt.sampleId&&row.model===lastAttempt.model&&row.arm==='A');
 const practiceFeedback=practiceRow&&(practiceRow.focus??describeTargetPractice(practiceRow));
 const practiceLookup=lookupWordPhones(currentWord??'',VOCABULARY_IPA);
 const practiceWhole=practiceRow?.wordAlignment&&practiceLookup?describeWholeWord(practiceLookup.word,practiceRow.wordAlignment):null;
 const anyLookup=lookupWordPhones(target,VOCABULARY_IPA);
 const anyRow=anyword&&sample?rows.find(row=>row.sampleId===sample.id&&row.model===model&&row.arm==='A'):undefined;
 const anyFeedback=anyRow?.wordAlignment&&anyLookup?describeWholeWord(anyLookup.word,anyRow.wordAlignment):null;
 const activeQuality=anyword?anyRow?.quality:practiceRow?.quality;
 const audioHint=activeQuality&&(activeQuality.clippingPercent>1||activeQuality.peakDbfs>=-0.5?'收音有點太近或偏大聲，手機稍微拿遠一點再念。':activeQuality.rmsDbfs<-40?'聲音有點小，可以稍微靠近一點、開口前停半秒再念。':'');
 const targetSound=practiceTarget(currentWord??'');
 const coach=practiceCoachCopy(currentWord??'',practiceFeedback||undefined);
 const completed=lastAttempt?.tone==='match',canAdvance=!busy&&!recording&&!playingExample;
 const practicePair=practicePairs.find(([a,b])=>a===currentWord||b===currentWord);
 const otherWord=practicePair?.[currentWord===practicePair?.[0]?1:0];
 function download(){saveFile(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),'koolo-phoneme-results.json')}
 if(access==='checking')return <main className="shell"><p role="status">確認管理員權限中…</p></main>;
 if(access==='denied')return <main className="shell"><p role="alert">僅限管理員使用。</p><Link to="/me">返回我的頁面</Link></main>;
 return <main className="shell phoneme-lab" style={{display:'grid',gap:guided?10:16,paddingBottom:32,gridTemplateColumns:'minmax(0,1fr)'}}>
  <Link to="/usage">← 返回管理後台</Link><h1>{guided?'跟我練發音':anyword?'任意單字發音教練':'發音辨識實驗室'}</h1>
  <label>練習方式 <select value={mode} disabled={!canAdvance} onChange={e=>changeMode(e.target.value as typeof mode)}><option value="practice">發音刷題 · 單字目標音</option><option value="anyword">任意單字 · 整字逐音教練（多音節）</option><option value="word">A / B · 單字原音與輕度處理</option><option value="carrier">C · 固定短句句中定位</option></select></label>
  {anyword&&<section className="panel section phoneme-practice-flow" aria-label="任意單字發音教練">
   <header><h2>任意單字 · 整字逐音</h2><label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:'.82rem'}}>模型 <select value={model} disabled={!canAdvance} onChange={e=>changeModel(e.target.value as PhonemeModel)}><option value="compact">精簡 123MB</option><option value="large">大型 318MB</option></select></label></header>
   <div className="phoneme-word-input-row">
    <input value={target} maxLength={40} disabled={busy||recording} placeholder="輸入英文單字（如 actually, available）" onChange={e=>setTarget(e.target.value)} />
   </div>
   <div className="phoneme-word-chips" aria-label="快速試測單字">
    {ANY_WORD_SAMPLES.map(w=><button key={w} type="button" aria-pressed={target.trim().toLowerCase()===w} disabled={busy||recording} onClick={()=>{stopExample();setTarget(w)}}>{w}</button>)}
   </div>
   <div className="phoneme-practice-prompt">
    <p className="phoneme-coach-word">{target.trim()||'—'}</p>
    {anyLookup?<small>{anyLookup.ipa} · 共 {anyLookup.phones.length} 個音素</small>:<small>目前內建字典尚未收錄此字，請先試上方單字或常用 540 字。</small>}
   </div>
   <div className="phoneme-coach-action" aria-live="polite">
    <div className="phoneme-coach-secondary">
     <button type="button" disabled={busy||recording||!target.trim()} onClick={()=>playingExample?stopExample():void playExample(target.trim().toLowerCase())}>{playingExample?'停止示範':'▶ 聽示範'}</button>
     <button className="phoneme-practice-action" type="button" disabled={busy||playingExample||!anyLookup} onClick={()=>ready?void toggleRecord():void load()}>{recording?'結束錄音':busy?'處理中…':!ready?'準備辨音模型':'🎙 開始錄音'}</button>
    </div>
    {(!ready||busy||recording||status.startsWith('無法使用'))&&<small role="status">{status}</small>}
   </div>
   {anyFeedback&&<article className="phoneme-coach-action phoneme-practice-feedback" data-tone={anyFeedback.tone==='match'?'match':'uncertain'} aria-live="polite">
    <h3>{anyFeedback.headline}</h3>
    <WordPhoneStrip tiles={anyFeedback.tiles}/>
    <div className="phoneme-coach-tip"><small>{anyFeedback.focus?'這次優先調整 /'+anyFeedback.focus.expected+'/':'保持表現'}</small><p>{anyFeedback.tip}</p>{audioHint&&<small>{audioHint}</small>}</div>
    {audio&&sample?.id===anyRow?.sampleId&&<details className="phoneme-coach-replay"><summary>聽自己的錄音</summary><audio ref={ownAudio} controls src={audio} onPlay={stopExample}/></details>}
   </article>}
   {exampleError&&<small role="alert">{exampleError}</small>}
  </section>}
  {guided&&<section className="panel section phoneme-practice-flow" aria-label="發音刷題">
   <header><h2>發音刷題</h2><small>{!currentWord?'本輪結束':'第 '+(round.index+1)+' / '+round.queue.length+' 題'} · 待複習 {round.review.length}</small></header>
   {!currentWord?<div className="phoneme-result-practice"><strong>完成本輪練習，不必每題都過關</strong><p>{round.review.length?'待複習：'+round.review.join('、'):'本輪每個目標音都有匹配證據。'}</p><div className="usage-toolbar">{round.review.length>0&&<button type="button" onClick={()=>resetRound(round.review,round.review)}>再練待複習</button>}<button type="button" onClick={()=>resetRound()}>重新開始</button></div></div>:<>
    <ol className="phoneme-coach-steps" aria-label="練習步驟">
     {([['listen','1 聽示範'],['repeat','2 跟著念'],['feedback','3 調整']] as const).map(([step,label])=><li key={step} aria-current={practiceStage===step?'step':undefined}>{label}</li>)}
    </ol>
    <div className="phoneme-practice-prompt">
     <small>{practiceStage==='listen'?'注意彩色的開頭音':practiceStage==='repeat'?'輪到你了，只念這個單字':'本題只練這個開頭音'}</small>
     <p className="phoneme-coach-word"><strong>{coach.part}</strong>{currentWord.slice(coach.part.length)}</p>
     <small>/{targetSound.phone}/ · {targetSound.label}</small>
    </div>
    {practiceStage==='listen'?<div className="phoneme-coach-action" aria-live="polite">
     <h3>先聽我念一次。</h3><p>{coach.cue}</p>
     <button className="phoneme-practice-action" type="button" disabled={busy||recording} onClick={()=>playingExample?stopExample():void playExample(currentWord,true,coach.cue)}>{playingExample?'停止示範':'▶ 聽示範'}</button>
     <div className="phoneme-coach-secondary"><button type="button" disabled={!canAdvance} onClick={()=>setPracticeStage('repeat')}>直接跟念</button><button type="button" disabled={!canAdvance} onClick={nextPractice}>跳過</button></div>
    </div>:practiceStage==='repeat'?<div className="phoneme-coach-action" aria-live="polite">
     <h3>{recording?'正在聽你說…':busy?'等一下，我正在準備或辨音。':'現在換你念 '+currentWord+'。'}</h3><p>{recording?'念完就按結束錄音。':coach.cue}</p>
     <button className="phoneme-practice-action" type="button" disabled={busy||playingExample} onClick={()=>ready?void toggleRecord():void load()}>{recording?'結束錄音':busy?'處理中…':!ready?'準備辨音模型':'🎙 開始錄音'}</button>
     {(!ready||busy||status.startsWith('無法使用'))&&<small role="status">{status}{!ready&&!busy?'（首次需下載，建議使用 Wi-Fi）':''}</small>}
     <div className="phoneme-coach-secondary"><button type="button" disabled={busy||recording} onClick={()=>playingExample?stopExample():void playExample(currentWord)}>{playingExample?'停止示範':'再聽一次'}</button><button type="button" disabled={!canAdvance} onClick={nextPractice}>跳過</button></div>
    </div>:<article className="phoneme-coach-action phoneme-practice-feedback" data-tone={lastAttempt?.tone??'uncertain'} aria-live="polite">
     <h3>{practiceFeedback?coach.heading:lastAttempt?.error??'這次沒有聽清楚，我們再試一次。'}</h3>
     {practiceWhole&&<WordPhoneStrip tiles={practiceWhole.tiles}/>}
     {completed?<p>保留剛才的發音，接著練下一個單字。</p>:<div className="phoneme-coach-tip"><small>這次只做一個調整</small><p>{coach.cue}</p>{audioHint&&<small>{audioHint}</small>}</div>}
     {completed||round.attempts.length>=2?<button className="phoneme-practice-action" type="button" disabled={!canAdvance} onClick={nextPractice}>{completed?'下一題 →':'先練下一題 →'}</button>:<button className="phoneme-practice-action" type="button" disabled={busy||recording} onClick={()=>playingExample?stopExample():void playExample(currentWord,true,coach.cue)}>{playingExample?'停止示範':'▶ 跟我再念一次'}</button>}
     {!completed&&round.attempts.length>=2&&<small>這個音已練兩次，先放到待複習也可以。</small>}
     <div className="phoneme-coach-secondary">
      <button type="button" disabled={!canAdvance} onClick={()=>setPracticeStage('repeat')}>直接再念</button>
      {otherWord&&<button type="button" disabled={busy||recording} onClick={()=>playingExample?stopExample():void playExample(otherWord)}>{playingExample?'停止示範':'聽對比 '+otherWord}</button>}
      {!completed&&round.attempts.length<2&&<button type="button" disabled={!canAdvance} onClick={nextPractice}>跳過</button>}
     </div>
     {audio&&sample?.id===lastAttempt?.sampleId&&<details className="phoneme-coach-replay"><summary>聽自己的錄音</summary><audio ref={ownAudio} controls src={audio} onPlay={stopExample}/></details>}
    </article>}
    {exampleError&&<small role="alert">{exampleError}</small>}
    <small className="phoneme-coach-disclaimer">示範：{currentWord==='think'||currentWord==='sink'?'標準公開錄音':'裝置合成語音'}。辨音是練習提示，不是整字評分。</small>
   </>}
  </section>}
  <details className="phoneme-research" open={!guided&&!anyword}>
   <summary>研究診斷、模型設定與匯出</summary>
  <section className="panel section"><p>語音在裝置上分析，不會上傳。首次使用需下載模型，建議使用 Wi-Fi。</p>
   <label>模型 <select value={model} disabled={!canAdvance} onChange={e=>changeModel(e.target.value as PhonemeModel)}><option value="compact">精簡版 · 123 MB</option><option value="large">大型版 · 318 MB</option></select></label>
   <div className="usage-toolbar"><button type="button" disabled={busy||recording} onClick={()=>void load()}>載入模型</button><button type="button" disabled={busy||recording} onClick={()=>void clear()}>清除模型快取</button></div>
   <p role="status">{status}</p><small>快取可能被瀏覽器清除。模型下載來源為 Hugging Face，運算使用 WASM。精簡模型採 AGPL 授權，商用整合需另行確認。</small>
  </section>
  <section className="panel section">{guided?<h2>錄音與研究診斷</h2>:<label>目標單字或句子 <input value={target} maxLength={100} disabled={busy||recording} onChange={e=>setTarget(e.target.value)} /></label>}
   <div className="phoneme-audio-evidence">
    {!guided&&carrier&&<p><strong>請念：Say {target.trim().toLowerCase()} again.</strong> {supportedTarget?'請完整念出前後單字。':'請選五組對比詞之一。'}</p>}
    <label>收音方式 <select value={preset} disabled={busy||recording} onChange={e=>setPreset(e.target.value==='raw'?'raw':'default')}><option value="default">瀏覽器預設收音</option><option value="raw">要求關閉降噪、增益與回音消除</option></select></label>
    <small>以裝置實際回報為準。關閉處理也不保證取得未經硬體處理的聲音。</small>
   </div>
   <p>支援對比判斷 {(carrier?pairs:practicePairs).map(p=>p.slice(0,2).join(' / ')).join('、')}。其他內容只顯示辨識音素。下方會同時列出原判定與新版逐音對齊研究結果。</p>
   {!guided&&<div className="usage-toolbar"><button type="button" disabled={!ready||busy||(!recording&&carrier&&!supportedTarget)} onClick={()=>void toggleRecord()}>{recording?'結束錄音':'開始錄音'}</button>
   <label>選擇音檔 <input type="file" accept="audio/*" disabled={!ready||busy||recording||(carrier&&!supportedTarget)} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void evaluate(file,'file')}} /></label></div>}
   {guided&&<label>匯入錄音（選填） <input type="file" accept="audio/*" disabled={!ready||!canAdvance} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file){ownAudio.current?.pause();void evaluate(file,'file')}}} /></label>}
   <small>錄音最長 4 秒。結果只作研究，不作為通關依據。</small>
   {sample&&<div className="phoneme-audio-evidence">
    <strong>目前音檔：{sample.source.startsWith('reference:')?'標準 '+sample.source.slice(10):'自己的錄音'} · 目標 {sample.carrier?'Say '+sample.target+' again.':sample.target||'未指定'}</strong>
    {audio&&!recording&&!busy&&(!guided||practiceStage!=='feedback'||sample.id!==lastAttempt?.sampleId)&&<audio ref={ownAudio} controls src={audio} onPlay={stopExample}/>}
    <div className="usage-toolbar"><button type="button" disabled={busy||recording} onClick={()=>downloadAudio('original')}>下載原始音檔</button><button type="button" disabled={!sample.pcm||busy||recording} onClick={()=>downloadAudio('pcm')}>下載比對 WAV</button><button type="button" disabled={busy||recording} onClick={clearAudio}>清除音檔</button></div>
    {sample.sha&&<small>16 kHz mono PCM16 · {sample.pcm!.length/16000} 秒 · SHA-256 {sample.sha}</small>}
    <RecordingDiagnostics sample={sample}/>
    {!sample.carrier&&<div className="usage-toolbar">
     <button type="button" disabled={!sample.pcm||busy||recording||(['A','B'] as const).every(arm=>hasResult(sample,model,arm))} onClick={()=>void runComparison(['A','B'],[model],'A/B 同一份音檔比對完成')}>比較 A/B（同一原音）</button>
     <button type="button" disabled={!sample.processed||busy||recording} onClick={()=>downloadAudio('processed')}>下載 B 處理後 WAV</button>
    </div>}
    <button type="button" disabled={!sample.pcm||busy||recording||(['compact','large'] as const).every(value=>hasResult(sample,value,sample.carrier?'C':'A'))} onClick={()=>void runComparison([sample.carrier?'C':'A'],[model,model==='compact'?'large':'compact'],'同一份 PCM 的兩個模型結果已完成')}>用同一音檔比較兩個模型</button>
    <small>兩個模型依序載入，不重新錄音。需要 OpenPronounce B 時，可分享「比對 WAV」離線測試。音檔只保留本頁，測試新音檔前請先下載需要的錄音。</small>
   </div>}
   <div className="phoneme-audio-evidence"><strong>{guided?'公開標準音檔來源':'公開錄音對照（目標固定為 think）'}</strong>
    {!guided&&<div className="usage-toolbar"><button type="button" disabled={!ready||busy||recording} onClick={()=>void compareReference('think')}>標準 think</button><button type="button" disabled={!ready||busy||recording} onClick={()=>void compareReference('sink')}>標準 sink（反例）</button></div>}
    <small>美式發音：Dvortygirl，<a href="https://commons.wikimedia.org/wiki/File:En-us-think.ogg">think</a> / <a href="https://commons.wikimedia.org/wiki/File:En-us-sink.ogg">sink</a>，<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>，轉為 16 kHz WAV。單一參考者，不代表所有正確口音。</small>
   </div>
  </section>
  <section className="panel section"><h2>辨音結果</h2><button type="button" disabled={!rows.length} onClick={download}>匯出 JSON</button>
   {guided?<details className="phoneme-result-details"><summary>完整研究比較（非本題通過條件）</summary>{rows.map((r,i)=><PhonemeResultCard key={rows.length-i} row={r}/>)}</details>:rows.map((r,i)=><PhonemeResultCard key={rows.length-i} row={r}/>)}
  </section>
  </details>
 </main>;
}
