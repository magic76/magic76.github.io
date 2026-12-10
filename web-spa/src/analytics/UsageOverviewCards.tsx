import {num,comparison,browserUsageRate} from "./usageExport";
export function UsageOverviewCards({data}:{data:{activeUsers:number;previousActiveUsers:number;chatUsers:number;previousChatUsers:number;journey?:{opened:number}}}){
 const rate=browserUsageRate(data.chatUsers,data.journey?.opened);
 return <section className="usage-cards" aria-label="主要指標">
  <article className="panel"><small>網站訪客瀏覽器</small><strong>{data.journey?num(data.journey.opened):"—"}</strong><span>期間內記錄網站開啟的匿名瀏覽器（去重）</span></article>
  <article className="panel"><small>有效使用瀏覽器</small><strong>{num(data.activeUsers)}</strong><span>{comparison(data.activeUsers,data.previousActiveUsers)}</span><span>有效使用率：<b>{browserUsageRate(data.activeUsers,data.journey?.opened)}</b>（同期間比例）</span></article>
  <article className="panel"><small>AI 語音使用瀏覽器</small><strong>{num(data.chatUsers)}</strong><span>{comparison(data.chatUsers,data.previousChatUsers)} · 實際語音輸入及 AI 完成回應；不回填舊資料</span></article>
  <article className="panel"><small>AI 語音轉換率</small><strong>{rate}</strong><span>語音使用 ÷ 網站訪客（同期間比例，非逐人漏斗）</span></article>
 </section>;
}
