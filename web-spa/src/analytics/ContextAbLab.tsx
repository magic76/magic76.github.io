import {useEffect,useRef,useState} from "react";
import {ensureLive,geminiKey} from "../lib/runtime";
import fixture from "./contextAbFixture.json";
import {compareContextArms,exportContextSummary,restoreContextReport,runContextArm,summarizeContextArm,type ContextRun,type ContextClip,type ContextReport} from "./contextAbRunner.mjs";

const reportKey="koolo-context-fixture-report-v1";
function loadReport(){try{return restoreContextReport(sessionStorage.getItem(reportKey))}catch{return null}}
function retainReport(report:ContextReport|null){try{if(report)sessionStorage.setItem(reportKey,JSON.stringify(report));else sessionStorage.removeItem(reportKey)}catch{/* Storage is optional and never delays a call. */}}
const armTitle={A:"A · Gemini 預設壓縮",B:"B · 9500 觸發 / 5500 保留",C:"C · B + 按需查本次對話"};
const moneyWarning="使用本機自備 Gemini Key；Google 可能依你的專案方案計費，不會使用 Koolo 免費或付費語音餘額。";
const labels={prompt:"輸入 Prompt",reply:"模型回覆",total:"總 Token",cached:"快取 Token",thoughts:"思考 Token",tools:"工具 Token"} as const;
const fmt=(x:number|null|undefined)=>x==null?"—":x.toLocaleString("zh-TW");
const status=(r:ContextRun)=>r.state==="complete"?"完成":r.state==="running"?"進行中":r.state==="stopped"?"已停止":"未完成（"+r.reason+"）";
async function loadClips(signal:AbortSignal,pilot:boolean,quickC:boolean):Promise<ContextClip[]>{
 const response=await fetch("/audio/context-ab-v1.mp3",{signal});
 if(!response.ok)throw Error("Fixture unavailable");
 const buffer=await new OfflineAudioContext(1,1,fixture.sampleRate).decodeAudioData(await response.arrayBuffer());
 if(signal.aborted)throw Error("Stopped");
 const pcm=buffer.getChannelData(0);
 if(buffer.sampleRate!==fixture.sampleRate||pcm.length<fixture.turns.at(-1)!.end)throw Error("Fixture invalid");
 return (quickC?[0,5,10,15,19].map(i=>fixture.turns[i]):pilot?[fixture.turns[0],fixture.turns[1],fixture.turns[2],fixture.turns[9]]:fixture.turns).map(t=>({pcm:pcm.slice(t.start,t.end),expected:t.expected}));
}
function RunResult({run}:{run:ContextRun}){
 const s=summarizeContextArm(run);
 return <section className="panel section">
  <h3>{armTitle[run.arm]}</h3>
  <p>{status(run)} · {s.completed} 輪 · {Math.round(run.elapsedMs/1000)} 秒 · 終點同框 usage {s.finalUsage}/{s.completed}</p>
  <div className="usage-cards">
   {Object.entries(labels).map(([key,label])=><div className="panel" key={key}><span>{label}</span><p><strong>{fmt(s[key as keyof typeof labels])}</strong></p></div>)}
   <div className="panel"><span>首音延遲中位數</span><p><strong>{fmt(s.medianAudioMs)} ms</strong></p></div>
   <div className="panel"><span>記憶關鍵詞</span><p><strong>{s.recallPassed}/{s.recallTotal}</strong></p></div>
  </div>
  {run.arm==="C"&&<p>查詢本次記憶：{s.memoryLookups} 次</p>}{s.intermediateUsageTotal>0&&<p>中間回報 Total：{fmt(s.intermediateUsageTotal)}（另列，不當作精確帳單）</p>}
  <details className="usage-fold"><summary>逐輪實際回覆與用量（{s.completed}）</summary>
   {run.rows.map(row=><div key={row.index} className="panel section"><strong>第 {row.index} 輪 · 首音 {row.firstAudioMs} ms</strong>
    <p>辨識：{row.input||"—"}</p><p>回覆：{row.output}</p>
    <p>Prompt {fmt(row.counts.prompt)} · Total {fmt(row.counts.total)} · Cached {fmt(row.counts.cached)}{!row.finalUsage&&" · 本輪最後觀測值"}</p>
    {row.memoryLookups&&<p>查回舊輪：{row.memoryLookups.map(ids=>ids.join("、")||"無符合").join(" / ")}</p>}
    {row.expected&&<p>預期關鍵詞：{row.expected.replaceAll("|","、")} · {row.recall?"符合":"未符合，請人工複核"}</p>}
   </div>)}
  </details>
 </section>;
}
export default function ContextAbLab(){
 const [restored]=useState(loadReport);
 const [pair,setPair]=useState<"AB"|"BC"|"C">("C"),[resultPair,setResultPair]=useState<"AB"|"BC"|"C">(restored?.pair??"C"),[pilot,setPilot]=useState(false),[running,setRunning]=useState(false),[phase,setPhase]=useState(""),[a,setA]=useState<ContextRun|null>(restored?.a??null),[b,setB]=useState<ContextRun|null>(restored?.b??null),[testedTurns,setTestedTurns]=useState(restored?.testedTurns??0),[notice,setNotice]=useState(restored?"已找回本分頁上一次紀錄；若測試中斷，不會自動重跑。":"");
 const controller=useRef<AbortController|null>(null),mounted=useRef(true);
 useEffect(()=>{
  mounted.current=true;
  const stop=()=>controller.current?.abort();
  const hidden=()=>{if(document.visibilityState==="hidden")stop()};
  document.addEventListener("visibilitychange",hidden);window.addEventListener("pagehide",stop);
  return()=>{mounted.current=false;stop();document.removeEventListener("visibilitychange",hidden);window.removeEventListener("pagehide",stop)};
 },[]);
 const begin=async()=>{
  if(controller.current)return;
  if(!geminiKey()){setNotice("請先在設定加入自己的 Gemini API Key，再回來驗證。");return}
  const ctl=new AbortController();controller.current=ctl;retainReport(null);setRunning(true);setNotice("");setA(null);setB(null);setResultPair(pair);setTestedTurns(0);setPhase("載入固定音訊…");
  try{
   const clips=await loadClips(ctl.signal,pilot,pair==="C");
   await ensureLive();
   if(ctl.signal.aborted||!mounted.current)return;
   const Session=window.CrewLive?.Session;if(!Session)throw Error("Unavailable");
   setTestedTurns(clips.length);
   const report:ContextReport={version:1,pair,testedTurns:clips.length,a:null,b:null};
   for(const [index,arm] of (pair==="C"?["C"] as const:pair==="AB"?["A","B"] as const:["B","C"] as const).entries()){
    if(ctl.signal.aborted||!mounted.current)break;
    const set=index===0?setA:setB;
    const save=(value:ContextRun)=>{if(index===0)report.a=value;else report.b=value;retainReport(report);set(value)};
    setPhase(arm+" · 建立全新連線");
    const result=await runContextArm({Session,arm,clips,signal:ctl.signal,gapMs:500,maxMs:pair==="C"||pilot?180000:600000,onProgress:(value,turn)=>{
      if(mounted.current){save(value);setPhase(arm+" · 第 "+turn+"/"+clips.length+" 輪")}
    }});
    if(!mounted.current)return;
    save(result);
    if(result.state!=="complete"){setNotice("本組未完成，已停止；不產生不對等的比較百分比。");break}
   }
  }catch{if(mounted.current&&!ctl.signal.aborted)setNotice("音訊或 Live 載入失敗，請確認網路與 Key。")}
  finally{if(controller.current===ctl)controller.current=null;if(mounted.current){setRunning(false);setPhase("")}}
 };
 const comparison=compareContextArms(a,b,testedTurns);
 async function copy(full=false){
  try{await navigator.clipboard.writeText(full?JSON.stringify({fixture:"context-ab-v1",model:"gemini-4-live",testedTurns,pair:resultPair,pacing:"reply-complete+500ms",[resultPair[0]]:a,...(resultPair==="C"?{}:{[resultPair[1]]:b}),comparison},null,2):JSON.stringify(exportContextSummary(a,b,testedTurns,resultPair)));setNotice(full?"已複製完整 JSON":"已複製精簡驗證結果，可直接貼到聊天")}catch{setNotice("無法使用剪貼簿，請展開逐輪紀錄查看。")}
 }
 return <section className="panel section" aria-label="Context A/B 驗證">
  <h2>Live Context A/B/C 驗證</h2>
  <p>兩個獨立 Gemini 4 Live 連線，使用同一組預生成英文 PCM、相同基礎老師提示及聲線。A 使用平台預設滑動視窗；B 使用 9,500 / 5,500；C 只多一個按需查詢本次已完成字幕的工具，最多回傳三段短摘錄，不使用預寫答案。不寫入個人記憶、無輔助連線；不開麥克風、不播放回覆。</p>
  <p>{moneyWarning}</p>
  <label>比較組別 <select value={pair} disabled={running} onChange={e=>setPair(e.target.value==="AB"?"AB":e.target.value==="BC"?"BC":"C")}><option value="C">C 單組快速記憶驗證（5 輪）</option><option value="AB">A/B 原始壓縮比較</option><option value="BC">B/C 記憶補強比較</option></select></label>
  {pair!=="C"&&<label><input type="checkbox" disabled={running} checked={pilot} onChange={e=>setPilot(e.target.checked)}/> 先跑快速驗證（4 輪／每組約 1–3 分鐘）</label>}
  <p className="meta">{pair==="C"?"單組五輪：原對話第 1、6、11、16、20 輪，最後問兩個日期。只驗證記憶查回與回答，不比較壓縮費用，約 1–2 分鐘（依實際回覆而定）。":pilot?"快速驗證包含一次記憶問題；不代表長通話效果。":"完整驗證：20 輪，每組最多 10 分鐘，依序執行，請保持頁面在前景。"} 回覆完整結束後等 0.5 秒接續，音訊維持原速。切離頁面或按停止會關閉連線。結果暫存在本分頁，重新整理可找回已完成的輪次，不儲存金鑰或個人通話。</p>
  <div className="usage-toolbar">{running?<button type="button" onClick={()=>controller.current?.abort()}>停止測試</button>:<button type="button" onClick={()=>void begin()}>開始 {pair==="C"?"C 快速驗證":pair==="AB"?"A/B":"B/C"}（使用我的 Key）</button>}{!running&&(a||b)&&<><button type="button" onClick={()=>void copy()}>複製精簡結果</button><button type="button" onClick={()=>void copy(true)}>複製完整 JSON</button><button type="button" onClick={()=>{retainReport(null);setA(null);setB(null);setTestedTurns(0);setNotice("已清除本分頁紀錄")}}>清除紀錄</button></>}</div>
  <p className="meta" role="status">{phase||notice||"等待開始"}</p>
  {comparison&&<section className="panel section"><h3>同輪數比較（{resultPair[1]} 相對 {resultPair[0]}）</h3><p>輸入 Prompt 減少：<strong>{comparison.promptSaving==null?"資料不足":comparison.promptSaving+"%"}</strong></p><p>總 Token 減少：<strong>{comparison.totalSaving==null?"資料不足":comparison.totalSaving+"%"}</strong> · 首音延遲差：{comparison.medianDeltaMs==null?"—":comparison.medianDeltaMs+" ms"}</p><p className="meta">只比較完整同輪數的供應商回報；負值代表增加。部分欄位若未回報即顯示 —。總量是每輪最後觀測值的合計，未必等同帳單，壓縮後不保證單輪 prompt 永遠小於 5,500。關鍵詞檢查非語意評分；輸入已帶答案的題目需人工複核。C 可能額外產生工具中間回報，另列供核對，不可當作精確成本。</p></section>}
  {resultPair==="C"&&a?.rows.some(r=>r.expected)&&<section className="panel section"><h3>最後記憶驗證</h3>{a.rows.filter(r=>r.expected).map(r=><div key={r.index}><p>回覆：{r.output}</p><p>預期：{r.expected?.replaceAll("|","、")} · {r.recall?"關鍵詞符合":"未符合"}</p><p>查回舊輪：{r.memoryLookups?.map(ids=>ids.join("、")||"無符合").join(" / ")||"未查詢"}</p></div>)}</section>}
  {a&&<RunResult run={a}/>} {b&&<RunResult run={b}/>}
 </section>;
}
