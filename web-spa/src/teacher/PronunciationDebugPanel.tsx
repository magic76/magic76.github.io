import {useEffect,useState} from "react";
import type {PronunciationDebug} from "./pronunciationDebug";
import {currentBuild} from "../runtime/buildUpdates";

function download(blob:Blob,name:string){
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
type Label=(zh:string,ja:string,en:string)=>string;
export function PronunciationDebugPanel({debug,active,label,context,canAsk,onAsk}:{debug:PronunciationDebug;active:boolean;label:Label;context:()=>Record<string,unknown>;canAsk:boolean;onAsk:()=>boolean}){
 const [,refresh]=useState(0),[status,setStatus]=useState("");
 useEffect(()=>{if(!active)return;const timer=setInterval(()=>refresh(n=>n+1),1000);return()=>clearInterval(timer)},[active]);
 const state=debug.summary(),seconds=(ms:number)=>(ms/1000).toFixed(1)+"s";
 const json=()=>JSON.stringify(debug.report({...context(),build:currentBuild.buildId,commit:currentBuild.commit}),null,2);
 async function copy(){
  try{await navigator.clipboard.writeText(json());setStatus(label("已複製","コピーしました","Copied"))}
  catch{setStatus(label("無法複製，請下載 JSON","JSONをダウンロードしてください","Copy unavailable; download JSON"))}
 }
 function saveAudio(){const wav=debug.wav();if(wav)download(new Blob([wav],{type:"audio/wav"}),"koolo-pronunciation-sent.wav")}
 return <section className="section pronunciation-debug-panel" data-testid="pronunciation-debug">
  <h2>Pronunciation Debug</h2>
  <div className="pronunciation-debug-actions" data-testid="pronunciation-debug-actions">
   <button type="button" onClick={()=>void copy()}>{label("複製診斷","診断をコピー","Copy report")}</button>
   <button type="button" onClick={()=>download(new Blob([json()],{type:"application/json"}),"koolo-pronunciation-debug.json")}>{label("下載 JSON","JSONを保存","Download JSON")}</button>
   <button type="button" disabled={!state.consent||!state.audioMs} onClick={saveAudio}>{label("下載 WAV","WAVを保存","Download WAV")}</button>
  </div>
  <button type="button" className="btn secondary" style={{width:"100%",marginTop:8}} disabled={!canAsk} onClick={()=>setStatus(onAsk()?label("診斷請求已送出","診断リクエストを送信しました","Diagnostic request sent"):label("未送出，請在老師聆聽時重試","講師が聞いているときに再試行してください","Not sent; retry when the teacher is listening"))}>{label("請老師分析上一回合","前のターンを講師に分析してもらう","Ask teacher to analyze last turn")}</button>
  <p className="meta">{label("也可直接問老師：剛才聽到什麼？哪些發音沒把握？這個按鈕會把上一回合字幕、文章、回饋與本地音訊統計送給目前的 Live 模型，不重傳錄音。","講師に音声で質問できます。ボタンは前の字幕・文章・指導・ローカル音声統計を同じLiveモデルに送り、録音は再送しません。","Ask by voice what the teacher heard or could not assess. The button sends the last transcript, passage, feedback and local audio statistics to the same Live model, without resending audio.")}</p>
  {status&&<p role="status">{status}</p>}
  <label className="pronunciation-debug-consent"><input type="checkbox" checked={state.consent} onChange={e=>{debug.setConsent(e.target.checked);refresh(n=>n+1)}}/> {label("同意暫存送出音訊（最多 5 分鐘，取消勾選即清除）","送信音声の一時保存に同意（最大5分、解除で消去）","Allow temporary sent-audio recording (up to 5 min; uncheck to erase)")}</label>
  <p className="meta">{label("錄音暫存","一時録音","Recorded audio")}: {seconds(state.audioMs)}{state.audioCapped?" · 5 min cap":""} · {label("只暫存在本頁，不自動上傳","ページ内のみ保存・自動送信なし","In memory only; no automatic upload")}</p>
  <details>
   <summary>{label("診斷詳細資訊","診断の詳細","Diagnostic details")} · {state.transcribedTurns} {label("語音回合","音声ターン","transcribed turns")}</summary>
  <p className="meta">{label("真實通話診斷；報告含文章、字幕、老師回覆和工具內容。只保留在此頁記憶體，不自動上傳。請在離開頁面前匯出。","実通話の診断。文章・字幕・応答を含み、ページ内メモリにのみ保持します。離れる前に保存してください。","Real call diagnostics include passage, transcripts and replies. In-memory only, never uploaded automatically. Export before leaving.")}</p>
  <p>{label("收音／已送出／有聲估計","収音／送信／発声推定","Capture / sent / estimated voiced")}: {seconds(state.capturedMs)} / {seconds(state.sentMs)} / {seconds(state.voicedMs)}</p>
  <p>{label("本地停頓／伺服器回合","ローカル休止／サーバーターン","Local pauses / server turns")}: {state.localPauses} / {state.serverTurns}</p>
  <p>{label("工具顯示成功／呼叫","ツール表示成功／呼び出し","Displayed / tool calls")}: {state.acceptedTools} / {state.toolCalls}</p>
  <p className="meta">{label("音訊只包含送進 WebSocket 的 PCM，不含老師語音或被阻擋的收音。","WebSocketに送ったPCMのみ。講師の音声は含みません。","WAV contains only PCM handed to WebSocket, not teacher audio or blocked mic frames.")} {seconds(state.audioMs)}{state.audioCapped?" · 5 min cap":""}</p>
  </details>
 </section>;
}
