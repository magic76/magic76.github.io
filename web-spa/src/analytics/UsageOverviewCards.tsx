import {num,total,totalMany,comparison,type Row} from "./usageExport";
import {chatAllEffective} from "./usageDashboardDefinitions";
export function UsageOverviewCards({data,rows}:{data:{activeUsers:number;previousActiveUsers:number;chatUsers:number;previousChatUsers:number;journey?:{opened:number}};rows:Row[]}){
 return <>
  <section className="usage-cards" aria-label="主要指標">
   <article className="panel"><small>開啟網站的瀏覽器</small><strong>{data.journey?num(data.journey.opened):"—"}</strong><span>期間內記錄網站開啟的匿名瀏覽器（去重）</span></article>
   <article className="panel"><small>有效使用瀏覽器</small><strong>{num(data.activeUsers)}</strong><span>{comparison(data.activeUsers,data.previousActiveUsers)}</span></article>
   <article className="panel"><small>真的聊過天的瀏覽器</small><strong>{num(data.chatUsers)}</strong><span>{comparison(data.chatUsers,data.previousChatUsers)} · 含朗讀雙向回合</span></article>
   <article className="panel"><small>有效對話次數</small><strong>{num(totalMany(rows,chatAllEffective))}</strong><span>一般語音與文字雙向對話；朗讀及入口診斷不另加總</span></article>
   <article className="panel"><small>網站開啟次數</small><strong>{num(total(rows,"app_opened"))}</strong><span>每分頁工作階段最多一次，不是獨立人數</span></article>
  </section>
 </>;
}
