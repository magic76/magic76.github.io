import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {checkAdminLiveAccess} from '../live/adminLiveModel';
import {judge,pairs} from '../../../tools/phoneme-lab/phones.mjs';
import {PhonemeEngine,type PhonemeModel,type PhonemeResult} from './phonemeEngine';
import {describePhonemeResult} from './phonemeFeedback.mjs';
import './usage-dashboard.css';
import './phonemeLab.css';

type Row=PhonemeResult&{target:string;decision:string;model:PhonemeModel};
const alignmentReasons={
 evidence:'兩個目標音素序列中有較明確的相對證據。',
 close:'兩個候選詞的聲學機率接近。',
 poorFit:'兩個候選詞與整段錄音都不夠吻合。',
 otherWord:'自由辨識為另一個已知單字，不強制評成題目的兩個候選詞。',
 weakPhone:'某些對齊音素的證據不足。',
 noSpeech:'沒有清楚辨識到語音。',
 invalid:'無法完成可靠的逐音對齊。',
 unsupported:'目前只實驗五組對比詞。'
};
function AlignmentResult({row}:{row:Row}){
 const a=row.alignment;
 if(!a)return null;
 const headline=a.decision==='match'?'較接近 '+row.target:a.decision==='contrast'?'較接近 '+a.alternate:a.decision==='unsupported'?'此單字未支援':'證據仍不足';
 return <section className="phoneme-result-practice phoneme-alignment" aria-label="逐音對齊實驗">
  <strong>新版：逐音對齊（實驗）</strong>
  <p>{headline} · {alignmentReasons[a.reason]}</p>
  <small>只比較這兩個候選詞，不是已校準的發音分數或通關。額外計算 {row.alignmentMs??'—'} ms。</small>
  {a.aligned?.length?<details className="phoneme-result-details">
   <summary>各音素對齊證據</summary>
   <ul>{a.aligned.map((phone,i)=><li key={i}>/{phone.expected}/ → /{phone.heard}/ · 峰值 {phone.peak.toFixed(2)} · 約 {phone.startMs}–{phone.endMs} ms</li>)}</ul>
   <p>目標與對比詞對數機率差 {a.margin?.toFixed(2)}；與自由辨識差距 {a.fitGap?.toFixed(2)}。</p>
   <small>正差偏向目標，負差偏向對比詞；時段與峰值僅供研究。</small>
  </details>:null}
 </section>;
}

function PhonemeResultCard({row}:{row:Row}){
 const feedback=describePhonemeResult(row);
 return <article className="phoneme-result" data-tone={feedback.tone}>
  <header className="phoneme-result-heading"><strong>{row.target||'未輸入目標'}</strong><span className="phoneme-result-status">{feedback.title}</span></header>
  <dl className="phoneme-result-comparison">
   <div><dt>目標音</dt><dd>{feedback.expected}</dd></div>
   <div><dt>聽到的音</dt><dd>{feedback.heard}</dd></div>
   <div><dt>整字音素比對</dt><dd>{feedback.wordCheck}</dd></div>
  </dl>
  <p className="phoneme-result-issue">{feedback.issue}</p>
  <AlignmentResult row={row}/>
  <div className="phoneme-result-practice"><strong>怎麼再練</strong><p>{feedback.practice}</p></div>
  <details className="phoneme-result-details">
   <summary>詳細辨音資料</summary>
   <p>{row.model==='compact'?'精簡模型':'大型模型'} · {row.ms} ms</p>
   <p>原始音素：/{row.phones.join(' ')}/</p>
   <p>各音素模型峰值：{row.confidence.map((value,index)=>row.phones[index]+' '+value.toFixed(2)).join(' · ')||'—'}</p>
   <small>模型峰值不是發音分數，結果只作研究。</small>
  </details>
 </article>;
}
async function pcmFromBlob(blob:Blob){
 if(blob.size>5_000_000)throw Error('音檔請小於 5 MB');
 const context=new AudioContext();
 try{
  const decoded=await context.decodeAudioData(await blob.arrayBuffer());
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
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[recording,setRecording]=useState(false);
 const [status,setStatus]=useState('模型尚未載入'),[rows,setRows]=useState<Row[]>([]),[audio,setAudio]=useState('');
 const mounted=useRef(true),loading=useRef(false);
 const engine=useRef<PhonemeEngine|null>(null),recorder=useRef<MediaRecorder|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),audioRef=useRef('');
 useEffect(()=>{mounted.current=true;const controller=new AbortController();void checkAdminLiveAccess(controller.signal).then(ok=>{if(!controller.signal.aborted)setAccess(ok?'allowed':'denied')});return()=>{mounted.current=false;controller.abort();if(timer.current)clearTimeout(timer.current);if(recorder.current){recorder.current.onstop=null;recorder.current.stream.getTracks().forEach(track=>track.stop())}if(!loading.current)engine.current?.dispose();if(audioRef.current)URL.revokeObjectURL(audioRef.current)}},[]);
 function getEngine(){return engine.current??(engine.current=new PhonemeEngine())}
 async function load(){loading.current=true;setBusy(true);setStatus('正在準備模型');try{const r=await getEngine().load(model,p=>{if(p.progress!==undefined&&p.total)setStatus(`下載模型 ${Math.round(p.progress/p.total*100)}%`);else if(p.stage)setStatus('正在初始化模型')});setReady(true);setStatus(`已載入 · ${r.source==='memory'?'已在記憶體':r.source==='cache'?'裝置快取':r.source==='network-session-only'?'僅本次使用，無法快取':'下載完成'} · ${r.ms} ms`)}catch(e){setReady(false);setStatus(e instanceof Error?e.message:'載入失敗')}finally{loading.current=false;if(!mounted.current){engine.current?.dispose();engine.current=null}else setBusy(false)}}
 async function evaluate(blob:Blob){setBusy(true);setStatus('正在辨音');try{const pcm=await pcmFromBlob(blob);if(!mounted.current)return;const word=target.trim().toLowerCase(),result=await getEngine().analyze(model,pcm,word);if(!mounted.current)return;setRows(old=>[{...result,target:word,model,decision:judge(result,word)},...old]);if(audioRef.current)URL.revokeObjectURL(audioRef.current);audioRef.current=URL.createObjectURL(blob);setAudio(audioRef.current);setStatus('辨音完成')}catch(e){setStatus(e instanceof Error?e.message:'辨音失敗')}finally{setBusy(false)}}
 async function toggleRecord(){
  if(recording){recorder.current?.stop();return}
  setBusy(true);
  let stream:MediaStream|undefined;
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(!mounted.current){stream.getTracks().forEach(track=>track.stop());return}const instance=new MediaRecorder(stream),parts:Blob[]=[];recorder.current=instance;
   instance.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   instance.onstop=()=>{if(timer.current)clearTimeout(timer.current);instance.stream.getTracks().forEach(t=>t.stop());recorder.current=null;setRecording(false);void evaluate(new Blob(parts,{type:instance.mimeType}))};
   instance.start();setRecording(true);setStatus('錄音中，請唸一個單字');timer.current=setTimeout(()=>{if(instance.state==='recording')instance.stop()},3800);
  }catch{stream?.getTracks().forEach(track=>track.stop());recorder.current=null;setStatus('無法使用麥克風，請確認權限或選取錄音檔')}
  finally{setBusy(false)}
 }
 function changeModel(value:PhonemeModel){engine.current?.dispose();engine.current=null;setModel(value);setReady(false);setStatus('請載入選定模型')}
 async function clear(){setBusy(true);try{await getEngine().clear();engine.current=null;setReady(false);setStatus('已清除模型快取')}catch(e){setStatus(e instanceof Error?e.message:'清除失敗')}finally{setBusy(false)}}
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='koolo-phoneme-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 if(access==='checking')return <main className="shell"><p role="status">確認管理員權限中…</p></main>;
 if(access==='denied')return <main className="shell"><p role="alert">僅限管理員使用。</p><Link to="/me">返回我的頁面</Link></main>;
 return <main className="shell phoneme-lab" style={{display:'grid',gap:16,paddingBottom:32,gridTemplateColumns:'minmax(0,1fr)'}}>
  <Link to="/usage">← 返回管理後台</Link><h1>發音辨識實驗室</h1>
  <section className="panel section"><p>語音在裝置上分析，不會上傳。首次使用需下載模型，建議使用 Wi-Fi。</p>
   <label>模型 <select value={model} disabled={busy||recording} onChange={e=>changeModel(e.target.value as PhonemeModel)}><option value="compact">精簡版 · 123 MB</option><option value="large">大型版 · 318 MB</option></select></label>
   <div className="usage-toolbar"><button type="button" disabled={busy||recording} onClick={()=>void load()}>載入模型</button><button type="button" disabled={busy||recording} onClick={()=>void clear()}>清除模型快取</button></div>
   <p role="status">{status}</p><small>快取可能被瀏覽器清除。模型下載來源為 Hugging Face，運算使用 WASM。精簡模型採 AGPL 授權，商用整合需另行確認。</small>
  </section>
  <section className="panel section"><label>目標單字或句子 <input value={target} maxLength={100} disabled={busy||recording} onChange={e=>setTarget(e.target.value)} /></label>
   <p>支援對比判斷 {pairs.map(p=>p.slice(0,2).join(' / ')).join('、')}。其他內容只顯示辨識音素。下方會同時列出原判定與新版逐音對齊研究結果。</p>
   <div className="usage-toolbar"><button type="button" disabled={!ready||busy} onClick={()=>void toggleRecord()}>{recording?'結束錄音':'開始錄音'}</button>
   <label>選擇音檔 <input type="file" accept="audio/*" disabled={!ready||busy||recording} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void evaluate(file)}} /></label></div>
   <small>錄音最長 4 秒。結果只作研究，不作為通關依據。</small>{audio&&<audio controls src={audio} />}
  </section>
  <section className="panel section"><h2>辨音結果</h2><button type="button" disabled={!rows.length} onClick={download}>匯出 JSON</button>
   {rows.map((r,i)=><PhonemeResultCard key={rows.length-i} row={r}/>)}
  </section>
 </main>;
}
