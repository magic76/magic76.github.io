import {useEffect,useMemo,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {VoiceCreditAdminPanel} from "./VoiceCreditAdminPanel";
import {AccountStatsPanel} from "./AccountStatsPanel";
import {FreeQuotaPanel} from "./FreeQuotaPanel";
import {UsageOverviewCards} from "./UsageOverviewCards";
import {FortuneUsagePanel,type CommercePurchaseIntent,type CommerceOrder} from "./FortuneUsagePanel";
import {CommerceUsagePanel,type CommerceTotal,type CommerceBillingStats} from "./CommerceUsagePanel";
import {PlatformUsagePanel,type PlatformUsage} from "./PlatformUsagePanel";
import "./usage-dashboard.css";
import {UsageJourneySection,type JourneyCounts} from "./UsageJourneySection";
import {RetentionUsagePanel,type RetentionSummary} from "./RetentionUsagePanel";
import {SoulsUsagePanel} from "./SoulsUsagePanel";
import {names,categories,games,eventRatio,chatStart,chatSpeech,chatReply,chatEffective,type Category} from "./usageDashboardDefinitions";
import {UsageExportControls} from "./UsageExportControls";
import {num,total,totalMany,type Row,type EventUsers,type PaidCommerceEvent} from "./usageExport";

type Report={
 days:number;activeUsers:number;chatUsers:number;platformBreakdown?:PlatformUsage[];
 previousActiveUsers:number;previousChatUsers:number;
 eventUsers:EventUsers[];rows:Row[];generatedAt:string;paidEvents?:PaidCommerceEvent[]|null;commerceTotals?:CommerceTotal[]|null;billingStats?:CommerceBillingStats|null;purchaseIntents?:CommercePurchaseIntent[]|null;commerceOrders?:CommerceOrder[]|null;
 journey?:JourneyCounts;retention?:RetentionSummary;
 voiceFrequency?:number[]|null;
 legacyVoiceFrequency?:{teacherFriend:number[]|null;guestVoice:number[]|null};
 wal?:{start:string;end:string;users:number}|null
};
type LiveTokenRow={source:string;channel:string;count:number|string;known:number|string;inputKnown:number|string;outputKnown:number|string;inputTokens:number|string;outputTokens:number|string;thoughtTokens:number|string;cachedTokens:number|string;toolTokens:number|string};
function LiveTokenPanel({days}:{days:1|7|30}){
 const [rows,setRows]=useState<LiveTokenRow[]|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();setRows(null);setFailed(false);
  void fetch("/api/usage/report?view=live-tokens&days="+days,{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async reply=>{if(!reply.ok)throw Error("Unavailable");const result=await reply.json() as {rows?:LiveTokenRow[]};if(!Array.isArray(result.rows))throw Error("Invalid report");if(!controller.signal.aborted)setRows(result.rows)})
   .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return()=>controller.abort();
 },[days]);
 return <section className="panel section" aria-label="Live 模型 Token">
  <div className="section-head"><h2>Live 模型 Token</h2><small>所選期間 · Google 回傳的完成輪次</small></div>
  {failed?<p role="alert">Token 統計暫時無法讀取。</p>:rows===null?<p role="status">讀取中…</p>:!rows.length?<p>暫無觀測資料（不代表零費用）。</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"right",whiteSpace:"nowrap"}}>
   <thead><tr><th scope="col">來源</th><th scope="col">通道</th><th scope="col">完成輪次</th><th scope="col">輸入（有資料輪次）</th><th scope="col">輸出（有資料輪次）</th><th scope="col">思考</th><th scope="col">快取</th><th scope="col">工具輸入</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.source+":"+row.channel}><th scope="row">{row.source==="paid"?"付費":"免費"}</th><td>{row.channel==="aux"?"Aux":row.channel==="partner"?"對話夥伴":"主 Live"}</td><td>{num(Number(row.count))}</td><td>{num(Number(row.inputTokens))}（{num(Number(row.inputKnown))}）</td><td>{num(Number(row.outputTokens))}（{num(Number(row.outputKnown))}）</td><td>{num(Number(row.thoughtTokens))}</td><td>{num(Number(row.cachedTokens))}</td><td>{num(Number(row.toolTokens))}</td></tr>)}</tbody>
  </table></div>}
  <p className="usage-explain">伺服器轉送的免費／付費語音，包含管理員測試；不含 BYOK 直連、未完成輪次或缺少最終用量的費用。快取與工具等可能和輸入重疊，不可直接加總。Analytics Engine 可能抽樣；非 Google 帳單，不變更分鐘扣款。</p>
 </section>;
}
function VoiceFrequencyDistribution({buckets}:{buckets?:number[]|null}){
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
const views=[
 ["overview","總覽"],["voice","語音"],["features","功能分析"],["paid","付費"],["manage","管理"],["voice-credits","會員額度"]
] as const;
type View=typeof views[number][0];
function usageView(hash:string):View{
 const id=hash.slice(1);
 if(id==="legacy-voice-depth"||id==="usage-chat"||id==="free-quota")return "manage";
 if(id==="usage-learning"||id==="usage-ranking"||id==="usage-journey"||id==="souls-usage")return "features";
 if(id==="fortune-usage")return "paid";
 if(id==="guest-trial-stats")return "voice";
 return views.find(([key])=>key===id)?.[0]??"overview";
}
export function UsageDashboardPage(){
 const {hash}=useLocation(),view=usageView(hash);
 const[days,setDays]=useState<1|7|30>(7),[category,setCategory]=useState<Category>("chat");
 const[data,setData]=useState<Report|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 useEffect(()=>{
let cancelled=false;setLoading(true);setError("");setData(null);
void fetch("/api/usage/report?days="+days,{credentials:"same-origin",cache:"no-store"})
 .then(async reply=>{
  if(!reply.ok)throw new Error(reply.status===403?"尚未通過 Cloudflare Access 驗證，或管理員身分設定不完整。":"查詢失敗（HTTP "+reply.status+"）");
  const result=await reply.json() as Report;
  if(!Array.isArray(result.rows)||!Array.isArray(result.eventUsers))throw new Error("報表格式尚未更新，請重新部署 Cloudflare Pages。");
  return result;
 })
 .then(value=>{if(!cancelled)setData(value)})
 .catch(e=>{if(!cancelled)setError(e instanceof Error?e.message:"無法查詢使用統計")})
 .finally(()=>{if(!cancelled)setLoading(false)});
return()=>{cancelled=true};
 },[days]);
 useEffect(()=>{
  const id=hash.slice(1);
  if(id&&!views.some(([key])=>key===id)){
   const target=document.getElementById(id);
   const disclosure=target?.closest("details");
   if(disclosure)disclosure.open=true;
   target?.scrollIntoView({block:"start"});
  }
 },[hash,loading]);
 const rows=data?.rows||[];
 const unique=(event:string)=>data?.eventUsers.find(item=>item.event===event)?.users||0;
 const selected=categories.find(item=>item.id===category)||categories[0];
 const bars=useMemo(()=>{
const today=new Date((data?.generatedAt?Date.parse(data.generatedAt):Date.now())+8*3600000);
return Array.from({length:days+1},(_,i)=>{
 const date=new Date(today);date.setUTCDate(date.getUTCDate()-(days-i));
 const day=date.toISOString().slice(0,10);
 return{day,count:(data?.rows||[]).filter(row=>row.day===day&&selected.events.includes(row.event)).reduce((n,row)=>n+row.count,0)};
});
 },[data,days,selected.events]);
 const max=Math.max(1,...bars.map(item=>item.count));
 const stats=[
{name:"老師",start:"teacher_conversation_start",spoke:"teacher_user_spoke",reply:"teacher_ai_replied",success:"teacher_conversation"},
{name:"朋友",start:"friend_conversation_start",spoke:"friend_user_spoke",reply:"friend_ai_replied",success:"friend_conversation"}
 ];
 return <main className="usage-dashboard">
<section className="hero">
 <h1>Koolo 管理後台</h1>
 <nav className="usage-admin-nav" aria-label="後台分頁">{views.map(([key,label])=><Link key={key} to={"#"+key} aria-current={view===key?"page":undefined}>{label}</Link>)}</nav>
 <div className="usage-toolbar" role="group" aria-label="統計期間">
  <button type="button" aria-pressed={days===1} onClick={()=>setDays(1)}>最近 24 小時</button>
  <button type="button" aria-pressed={days===7} onClick={()=>setDays(7)}>最近 7 天</button>
  <button type="button" aria-pressed={days===30} onClick={()=>setDays(30)}>最近 30 天</button>
  <details className="usage-export-menu"><summary>匯出</summary><UsageExportControls data={data} days={days} category={selected} bars={bars} categoryEventTotal={totalMany(rows,selected.events)} disabled={loading||!!error||!data||data.days!==days}/></details>
  <span className="usage-source">資料來源：Cloudflare Web 事件（Android Firebase 另計）</span>
 </div>
</section>
 {view==="voice-credits"&&<VoiceCreditAdminPanel/>}
 {view==="manage"&&<>
 <FreeQuotaPanel/>
 <section className="panel section"><div className="section-head"><h2>意見回饋</h2></div><div className="usage-toolbar"><a href="/usage/feedback" className="usage-jump">意見回饋管理</a></div></section>
  <details className="usage-fold panel section">
  <summary>進階開發工具</summary>
  <div className="usage-toolbar" aria-label="開發工具">
   {data&&<a href="/sandbox-lab" className="usage-jump">即時互動沙盒</a>}
   {data&&<a href="/usage/prompts" className="usage-jump">Prompt Inspector</a>}
    {data&&<a href="/usage/voices" className="usage-jump">角色音色管理</a>}
  </div>
 </details>

 </>}
{loading?<section className="panel section" role="status">正在讀取匿名使用事件…</section>:
 error?<section className="panel section" role="alert"><strong>無法讀取使用資料</strong><p>{error}</p><p className="meta">請確認 Cloudflare Access、Analytics Engine Binding 與唯讀 Token，參考 docs/CREW_USAGE.md。</p></section>:
 data&&<>
  {view==="overview"&&<>
  <UsageOverviewCards data={data}/>
  <p className="usage-explain">AI 語音主指標只計新版統一事件，完成語音輸入與 AI 回應才計入；舊資料不回填。</p>
  <section className="panel section">
   <div className="section-head"><h2>每日事件趨勢</h2><small>台灣日期 · 首尾可能不足一日 · 事件次數</small></div>
   <label className="usage-category">事件分類 <select value={category} onChange={e=>setCategory(e.target.value as Category)}>{categories.map(group=><option key={group.id} value={group.id}>{group.id==="all"?"全部代表事件（可能重複）":group.label}</option>)}</select></label>
   <div className="usage-bars" role="img" aria-label={selected.label+"每日事件次數"}>
    {bars.map(item=><div key={item.day} className="usage-bar-column" title={item.day+"："+num(item.count)}>
     <div className="usage-bar-value">{item.count?num(item.count):""}</div>
     <div className="usage-bar-track"><div className="usage-bar" style={{height:item.count/max*100+"%"}}/></div>
     {days!==30&&<small>{item.day.slice(5)}</small>}
    </div>)}
   </div>
   <p className="usage-explain">目前篩選：{selected.label} · {num(totalMany(rows,selected.events))} 次事件。同一對話可能同時產生一般與入口診斷事件；此處只計事件數，不是去重對話或使用者數。</p>
  </section>

  <div className="usage-admin-grid">
  <AccountStatsPanel/>
  <RetentionUsagePanel retention={data.retention} returned={data.journey?.returned||0} engagedReturned={unique("user_returned_engaged")} days={days}/>

  </div>
  </>}
  {view==="voice"&&<>
  <LiveTokenPanel days={days}/>
  <section className="panel section" aria-label="每日語音來源">
   <div className="section-head"><h2>每日有效語音來源</h2><small>台灣日期 · 各來源去重瀏覽器</small></div>
   <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"right",whiteSpace:"nowrap"}}>
    <thead><tr><th scope="col" style={{textAlign:"left"}}>日期</th><th scope="col">免費</th><th scope="col">自備 Key</th><th scope="col">付費</th><th scope="col">未知</th></tr></thead>
    <tbody>{[...bars].reverse().map(({day})=>{
     const voiceRows=rows.filter(row=>row.day===day&&row.event==="ai_voice_exchange");
     const count=(detail:string)=>num(voiceRows.find(row=>row.detail===detail)?.users||0);
     return <tr key={day}><th scope="row" style={{textAlign:"left"}}>{day.slice(5)}</th><td>{count("free")}</td><td>{count("byok")}</td><td>{count("paid")}</td><td>{count("")}</td></tr>;
    })}</tbody>
   </table></div>
   <p className="usage-explain">有效語音依實際通話憑證來源分類；舊事件沒有來源，列為未知，不回填。同一瀏覽器當日混用來源會分別計入，不可加總為總人數；跨日亦不可加總為期間去重人數。首尾可能不足一日，包含未關閉追蹤的管理員測試，資料可能抽樣。</p>
  </section>
  <section className="panel section" aria-label="語音使用深度">
   <div className="section-head"><h2>語音使用深度</h2><small>所選期間 · 每個瀏覽器的有效通話次數</small></div>
   <VoiceFrequencyDistribution buckets={data.voiceFrequency}/>
   <p className="usage-explain">每次通話最多計一次有效語音互動；只計新版事件，Cloudflare 抽樣可能造成近似值。不含僅連線、鍵盤輸入或舊資料。</p>
  </section>
  <section id="guest-trial-stats" className="panel section">
   <div className="section-head"><h2>免費語音體驗</h2><small>匿名語音事件 · 老師／朋友</small></div>
   <div className="usage-guest-overview" aria-label="免費試用成效摘要">
    {[
     {label:"看到可用入口",event:"guest_trial_entry_view",hint:"約 "+num(unique("guest_trial_entry_view"))+" 個瀏覽器"},
     {label:"按下開始",event:"guest_trial_start_click",hint:"相對入口曝光 "+eventRatio(total(rows,"guest_trial_start_click"),total(rows,"guest_trial_entry_view"))},
     {label:"取得語音憑證",event:"guest_trial_token_issued",hint:"相對開始次數 "+eventRatio(total(rows,"guest_trial_token_issued"),total(rows,"guest_trial_start_click"))},
     {label:"成功語音連線",event:"guest_trial_connected",hint:"相對發證次數 "+eventRatio(total(rows,"guest_trial_connected"),total(rows,"guest_trial_token_issued"))}
    ].map(x=><article key={x.event} className="usage-guest-metric"><small>{x.label}</small><strong>{num(total(rows,x.event))}</strong><span>{x.hint}</span></article>)}
   </div>
   <p className="usage-explain">以上百分比只比較事件總次數，不是同一批訪客的精準轉換率；瀏覽器停用統計、重試或遺失事件都會影響結果。</p>
   <div className="usage-guest-overview" aria-label="新版純語音體驗">
    {["guest_trial_voice_ready","guest_trial_voice_audio","guest_trial_voice_spoke","guest_trial_voice_exchange"].map((event,i)=><article key={event} className="usage-guest-metric"><small>{["語音已就緒","AI 開始播放","使用者語音已辨識","有效雙向回合"][i]}</small><strong>{num(total(rows,event))}</strong><span>新版純語音事件</span></article>)}
   </div>
   <p className="usage-explain">新版階段只計語音、不含文字，每次工作階段各計一次；不是逐人漏斗，無歷史回填。AI 播放開始不保證裝置有聲，朗讀等模式也不必先由 AI 開口。</p>
   <details className="usage-fold usage-inline-fold"><summary>角色、失敗原因與對話時長</summary>
   <div className="usage-feature-list">
    {(["teacher","friend"] as const).map(role=><div className="usage-feature" key={role}>
     <span>{role==="teacher"?"AI 老師":"AI 朋友"}</span>
     <strong>曝光 {num(total(rows,"guest_trial_entry_view",role))} · 點擊 {num(total(rows,"guest_trial_start_click",role))} · 發證 {num(total(rows,"guest_trial_token_issued",role))} · 連線 {num(total(rows,"guest_trial_connected",role))}</strong>
    </div>)}
    <div className="usage-feature"><span>試用入口不可用</span><strong>{num(total(rows,"guest_trial_unavailable"))} 次</strong></div>
    <div className="usage-feature"><span>憑證失敗</span><strong>{num(total(rows,"guest_trial_token_failed"))} 次</strong></div>
    <div className="usage-feature"><span>連線失敗</span><strong>{num(total(rows,"guest_trial_connect_failed"))} 次</strong></div>
    <div className="usage-feature"><span>麥克風未授權</span><strong>{num(total(rows,"guest_trial_mic_denied"))} 次</strong></div>
    <div className="usage-feature"><span>其他準備失敗</span><strong>{num(total(rows,"guest_trial_setup_failed"))} 次</strong></div>
    <div className="usage-feature"><span>階段診斷（新版埋點；非歷史回填）</span><strong>{num(total(rows,"guest_trial_diagnostic"))} 次</strong></div>
    {Object.entries({"guest_config_unavailable":"設定不可用","guest_login_required":"需登入","guest_quota_exhausted":"個人額度用完","guest_capacity_limited":"服務限流／容量","guest_verification_error":"人機驗證錯誤（舊版）","guest_verification_script_error":"驗證程式載入失敗","guest_verification_render_error":"驗證元件初始化失敗","guest_verification_challenge_error":"人機驗證失敗","guest_verification_timeout":"人機驗證等待逾時","guest_verification_expired":"人機驗證過期","guest_ticket_rejected":"會員票券拒絕","guest_ticket_request_failed":"票券請求失敗","guest_token_rejected":"語音憑證拒絕","guest_token_request_failed":"憑證請求失敗","guest_runtime_failed":"語音程式載入失敗","guest_mic_failed":"麥克風準備失敗","guest_session_failed":"已發證後工作階段失敗","guest_voice_start":"語音試用開始","guest_text_start":"文字試用開始"}).map(([detail,label])=><div className="usage-feature" key={detail}><span>{label}</span><strong>{num(total(rows,"guest_trial_diagnostic",detail))} 次</strong></div>)}
    <div className="usage-feature"><span>對話結束</span><strong>{num(total(rows,"guest_trial_ended"))} 次</strong></div>
    <div className="usage-feature"><span>實際對話時長</span>
     <strong>不到 15 秒 {num(total(rows,"guest_trial_ended","under_15s"))} · 15–45 秒 {num(total(rows,"guest_trial_ended","from_15_to_45s"))} · 45–60 秒 {num(total(rows,"guest_trial_ended","from_45_to_60s"))} · 1–2 分鐘 {num(total(rows,"guest_trial_ended","from_60_to_120s"))} · 2–3 分鐘 {num(total(rows,"guest_trial_ended","from_120_to_180s"))} · 3–5 分鐘 {num(total(rows,"guest_trial_ended","from_180_to_300s"))}</strong>
    </div>
   </div>
   </details>
   <p className="usage-explain">這是尊重隱私設定的瀏覽器端事件，並非 Worker 實際發證總數。若停用統計、頁面突然關閉或多次重試，前後階段數量可能不一致；無法拿來限制每位使用者的試用次數。現行額度以免費額度管理的伺服器資料為準。</p>
  </section>

  </>}
  {view==="features"&&<>
  <section className="panel section" id="usage-ranking">
   <div className="section-head"><h2>功能使用排行榜</h2><small>依代表性事件次數排序</small></div>
   <div className="usage-feature-list">
    {[
     ["AI 老師","有效對話","teacher_conversation"],["AI 朋友","有效對話","friend_conversation"],
     ["朗讀糾音","雙向回合","pronunciation_exchange"],["AI 雙人對談","互答","ai_talk_exchange"],["免費自學","測驗完成","self_study_completed"],
      ["語言學習","單字作答","vocabulary_practice"],["教材","語音開始","textbook_study"],
     ["命理","命盤計算","fortune_calculated"],["遊戲","完成局數","game_completed"],
     ["故事","閱讀","story_reading"],
     ["Shorts","有效聊天","shorts_conversation"],["Souls","有效對話","souls_conversation"],
     ["研究情報","文章開啟","research_article_open"],
     ["Mate","完成任務","mate_handoff_completed"]
    ].map(([label,metric,event])=>({label,metric,event,count:total(rows,event)})).sort((a,b)=>b.count-a.count).map(item=><div className="usage-feature" key={item.event}><span>{item.label}<small>{item.metric} · 約 {num(unique(item.event))} 個瀏覽器</small></span><strong>{num(item.count)} 次</strong></div>)}
   </div>
   <p className="usage-explain">不同功能的代表事件不等價，僅供使用頻率參考；不是獨立使用者排名或完整的功能互動總數。</p>
  </section>
  <section className="panel section" aria-label="每週有效學習瀏覽器">
   <div className="section-head"><h2>每週有效學習瀏覽器（WAL）</h2><small>最近 7 個完整台灣日期 · 不受上方期間切換影響</small></div>
   <p><strong>{data.wal?num(data.wal.users):"暫無資料"}</strong>{data.wal?` · ${data.wal.start} ～ ${data.wal.end}`:""}</p>
   <p className="usage-explain">老師雙向對話、單字作答及指定英文測驗完成的跨日去重瀏覽器數；不等同真人數或學習成果，未涵蓋所有教材及文字對話。</p>
  </section>
  <section id="usage-learning" className="panel section">
   <div className="section-head"><h2>語言學習</h2><small>已追蹤的學習事件</small></div>
   <div className="usage-feature-list">
    {[
     ["老師有效對話","teacher_conversation"],["單字作答","vocabulary_practice"],
     ["教材陪讀開啟","textbook_open"],["教材語音開始","textbook_study"],
     ["SEO 教材完成","seo_quiz_completed"],
      ["朗讀開始","pronunciation_started"],["朗讀雙向回合","pronunciation_exchange"],["朗讀失敗","pronunciation_failed"],
      ["雙 AI 開始","ai_talk_started"],["雙 AI 互答","ai_talk_exchange"],["使用者加入對談","ai_talk_learner_joined"],
      ["自學開始","self_study_started"],["自學測驗完成","self_study_completed"],["教材手動完成","self_study_marked"]
    ].map(([label,event])=><div className="usage-feature" key={event}><span>{label}<small>{num(unique(event))} 個瀏覽器</small></span><strong>{num(total(rows,event))} 次</strong></div>)}
   </div>
   <p className="usage-explain">新版核心學習事件自部署後計算，歷史缺失不回填。朗讀雙向回合表示收到 AI 回應，不代表已驗證糾音品質；手動完成不是測驗評分。</p>
  </section>
   <PlatformUsagePanel rows={data.platformBreakdown}/>
  <details className="usage-fold panel section"><summary>進階分析（旅程、遊戲與入口）</summary>
   <UsageJourneySection days={days} journey={data.journey} rows={rows}/>
   <SoulsUsagePanel rows={rows} unique={unique}/>
   <section className="panel section">
    <div className="section-head"><h2>Shorts 聊天轉換</h2></div>
    <div className="usage-feature-list">
     {[
      ["瀏覽 Shorts","shorts_view"],["點擊聊天入口","shorts_chat_click"],["有效聊天","shorts_conversation"]
     ].map(([label,event])=><div className="usage-feature" key={event}><span>{label}</span><strong>{num(total(rows,event))} 次</strong></div>)}
    </div>
    <p className="usage-explain">各階段事件總數，非逐人轉換率。</p>
   </section>
   <section className="panel section">
    <div className="section-head"><h2>首頁與探索入口</h2><small>入口點擊，不等於有效使用</small></div>
    <div className="usage-feature-list">
     {["learn","story","fortune","play","briefing","souls","shorts"].map(detail=><div className="usage-feature" key={detail}><span>{detail}</span><strong>首頁 {num(total(rows,"home_entry_click",detail))} · 探索 {num(total(rows,"explore_entry_click",detail))}</strong></div>)}
    </div>
   </section>
   <section className="panel section">
    <div className="section-head"><h2>遊戲明細</h2><small>依完成局數排序</small></div>
    <div className="usage-feature-list">
     {[...games].sort((a,b)=>total(rows,"game_completed",b.id)-total(rows,"game_completed",a.id)).map(item=><div className="usage-feature" key={item.id}><span>{item.label}</span><strong>開啟 {num(total(rows,"game_open",item.id))} · 開始 {num(total(rows,"game_started",item.id))} · 完成 {num(total(rows,"game_completed",item.id))}</strong></div>)}
    </div>
   </section>
  </details>

  </>}
  {view==="paid"&&<CommerceUsagePanel totals={data.commerceTotals} billing={data.billingStats}/>}
   {view==="paid"&&<FortuneUsagePanel rows={rows} eventUsers={data.eventUsers} paidEvents={data.paidEvents} purchaseIntents={data.purchaseIntents} commerceOrders={data.commerceOrders}/>}
  {view==="manage"&&<>
  <details id="legacy-voice-depth" className="usage-fold panel section"><summary>舊資料：通話次數分布</summary>
   <div className="section-head"><h2>歷史通話統計</h2><small>所選期間 · 僅 2026/12/05 12:31（台灣時間）以前</small></div>
   <h3>AI 老師＋AI 朋友（舊口徑）</h3>
   <VoiceFrequencyDistribution buckets={data.legacyVoiceFrequency?.teacherFriend}/>
   <h3>免費語音體驗（純語音舊事件）</h3>
   <VoiceFrequencyDistribution buckets={data.legacyVoiceFrequency?.guestVoice}/>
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
  </>}
  <p className="usage-note">這是匿名瀏覽器統計，不是可識別的真人數，也不包含 Android Firebase 的原生事件。無法區分同一人在不同裝置的瀏覽器，亦不會記錄已選擇退出或使用 GPC／DNT 的訪客。Cloudflare Analytics Engine 可能抽樣，去重數為近似值。過去缺失的事件不會回填；資料最長保留約三個月。更新：{new Date(data.generatedAt).toLocaleString("zh-TW")}。</p>
 </>}
 {view==="paid"&&<section className="panel section"><div className="section-head"><h2>付費驗收工具</h2></div><div className="usage-toolbar" aria-label="付費驗收工具">
   <a href="/fortune/report-lab" className="usage-jump usage-report-lab-link" aria-label="開啟專屬命書私人驗收台">專屬命書驗收</a>
   <a href="https://koolo.app/admin/payment-test" className="usage-jump">正式金流驗證</a>
  </div></section>}
 </main>;
}
