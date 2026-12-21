import {names,chatStart,chatSpeech,chatReply,chatEffective,eventRatio} from "./usageDashboardDefinitions";
import {num,total,totalMany,type Row,type EventUsers} from "./usageExport";

export function VoiceFrequencyDistribution({buckets}:{buckets?:number[]|null}){
 if(buckets?.length!==5)return <p role="status">暫無完整的通話次數分布。</p>;
 const browsers=buckets.reduce((sum,count)=>sum+count,0);
 return <>
  <p>有效使用：<strong>{num(browsers)} 個瀏覽器</strong> · 重複通話比例：<strong>{browsers?eventRatio(browsers-buckets[0],browsers):"—"}</strong>（至少 2 次）</p>
  <div className="usage-funnel">
   {buckets.map((count,i)=><div className="usage-funnel-step" key={i}>
    <div><span>{["1 次","2 次","3–5 次","6–10 次","11 次以上"][i]}</span><strong>{num(count)} 個瀏覽器</strong></div>
    <div className="usage-funnel-track"><span style={{width:count/Math.max(1,browsers)*100+"%"}}/></div>
   </div>)}
  </div>
 </>;
}
export function UsageHistoryDiagnostics({rows,eventUsers,legacyVoiceFrequency}:{rows:Row[];eventUsers:EventUsers[];legacyVoiceFrequency?:{teacherFriend:number[]|null;guestVoice:number[]|null}}){
 const unique=(event:string)=>eventUsers.find(item=>item.event===event)?.users||0;
 const stats=[
{name:"老師",start:"teacher_conversation_start",spoke:"teacher_user_spoke",reply:"teacher_ai_replied",success:"teacher_conversation"},
{name:"朋友",start:"friend_conversation_start",spoke:"friend_user_spoke",reply:"friend_ai_replied",success:"friend_conversation"}
 ];
 return <>
  <details id="legacy-voice-depth" className="usage-fold panel section"><summary>舊資料：通話次數分布</summary>
   <div className="section-head"><h2>歷史通話統計</h2><small>所選期間 · 僅 2026/12/05 12:31（台灣時間）以前</small></div>
   <h3>AI 老師＋AI 朋友（舊口徑）</h3>
   <VoiceFrequencyDistribution buckets={legacyVoiceFrequency?.teacherFriend}/>
   <h3>免費語音體驗（純語音舊事件）</h3>
   <VoiceFrequencyDistribution buckets={legacyVoiceFrequency?.guestVoice}/>
   <p className="usage-explain">獨立歷史統計，不計入新版語音指標。老師／朋友事件可能包含鍵盤輸入，且與免費語音事件重疊；兩組不可相加。截止於新版事件合併時間，之後的舊事件不納入。Cloudflare 抽樣可能造成近似值。</p>
  </details>
  <details id="usage-chat" className="usage-fold panel section">
   <summary>歷史資料與聊天診斷</summary>
   <p className="usage-explain">舊口徑事件及持續收集的功能診斷，依上方期間查看；不參與新版 AI 語音指標，不是凍結的歷史快照。</p>
   <div className="usage-feature-list">
    {["teacher_conversation","friend_conversation","souls_conversation","pronunciation_exchange","guest_trial_voice_exchange","shorts_conversation","text_chat_exchange"].map(event=><div className="usage-feature" key={event}><span>{names[event]}<small>{num(unique(event))} 個瀏覽器（單事件去重）</small></span><strong>{num(total(rows,event))} 次</strong></div>)}
   </div>
   <div className="section-head"><h2>聊天階段診斷</h2><small>事件次數 · 非同一批人的精準轉換率</small></div>
   <div className="usage-funnel">
    {[
     {label:"成功建立語音連線",events:chatStart},
     {label:"使用者真正發話",events:chatSpeech},
     {label:"AI 在發話後回覆",events:chatReply},
     {label:"完成有效雙向對話",events:chatEffective}
    ].map((stage,i)=>{
     const value=totalMany(rows,stage.events);
     const denominator=Math.max(1,totalMany(rows,chatStart));
     return <div key={stage.label} className="usage-funnel-step">
      <div><span>{i+1}. {stage.label}</span><strong>{num(value)} 次</strong></div>
      <div className="usage-funnel-track"><span style={{width:Math.min(100,value/denominator*100)+"%"}}/></div>
     </div>;
    })}
   </div>
   <p className="usage-explain">漏斗並非使用者追蹤：分開統計事件，再比較數量；不同日期、重連或多角色可能影響前後段關係。這是舊口徑的 Live 診斷，可能含鍵盤輸入，不是新版 AI 語音漏斗。</p>
   <div className="usage-feature"><span>文字有效雙向對話（新版）<small>{num(unique("text_chat_exchange"))} 個瀏覽器</small></span><strong>{num(total(rows,"text_chat_exchange"))} 次</strong></div>
   <div className="usage-feature-list usage-role-list">
    {stats.map(item=><div className="usage-feature" key={item.name}><span><strong>{item.name}</strong><small>有效對話去重瀏覽器 {num(unique(item.success))}</small></span>
     <span>連線 {num(total(rows,item.start))} · 發話 {num(total(rows,item.spoke))} · 回覆 {num(total(rows,item.reply))} · <b>有效 {num(total(rows,item.success))}</b></span></div>)}
   </div>
  </details>

  <details className="usage-fold panel section"><summary>自備金鑰診斷</summary>
   <section className="panel section">
    <div className="section-head"><h2>Gemini 自備 Key</h2></div>
    <div className="usage-feature-list">
     <div className="usage-feature"><span>缺少 Key</span><strong>{num(total(rows,"gemini_key_missing"))} 次</strong></div>
     <div className="usage-feature"><span>Key 驗證成功</span><strong>{num(total(rows,"gemini_key_verified"))} 次</strong></div>
    </div>
    <p className="usage-explain">驗證事件不是 BYOK 使用者占比；缺少 Key 不代表聊天失敗。</p>
   </section>

  </details>
 </>;
}
