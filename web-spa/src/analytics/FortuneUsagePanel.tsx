import {num,total,type Row,type EventUsers,type PaidCommerceEvent} from "./usageExport";

const metrics=[
 {event:"fortune_calculated",label:"命盤計算成功",hint:"八字／塔羅／印度星盤"},
 {event:"fortune_ai_interpreted",label:"AI 命理解讀",hint:"既有命理解說功能"},
 {event:"fortune_price_view",label:"八字體驗區塊載入",hint:"歷史與現行方案混合"},
 {event:"fortune_price_interest",label:"歷史／體驗意願點擊",hint:"不是實際付款"},
 {event:"fortune_paid_order_created",label:"付費命書訂單",hint:"NT$99 正式／NT$10 管理員驗收"},
 {event:"fortune_paid_payment_success",label:"付費命書付款成功",hint:"以藍新簽章通知為準"},
 {event:"fortune_paid_generation_completed",label:"付費命書製作完成",hint:"全部章節驗收通過"},
 {event:"fortune_paid_pdf_downloaded",label:"命書列印／PDF",hint:"使用者點擊列印／儲存 PDF"}
] as const;
const modes=[["bazi","八字"],["tarot","塔羅生命靈數"],["vedic","印度星盤"]] as const;
const eventLabels:Record<string,string>={
 voice_paid_purchase_click:"建立訂單請求",voice_paid_order_created:"訂單建立",voice_paid_checkout_ready:"付款表單就緒",voice_paid_payment_success:"付款成功",voice_paid_credit_granted:"額度入帳",
 fortune_paid_entry_view:"入口曝光",fortune_paid_purchase_click:"購買點擊",
 fortune_paid_order_created:"訂單建立",fortune_paid_checkout_redirect:"前往藍新",
 fortune_paid_payment_success:"付款成功",fortune_paid_payment_failed:"付款失敗",
 fortune_paid_payment_canceled:"取消付款",fortune_paid_generation_started:"開始製作",
 fortune_paid_generation_completed:"製作完成",fortune_paid_generation_failed:"製作失敗",
 fortune_paid_reader_opened:"開啟閱讀",fortune_paid_pdf_downloaded:"列印／PDF"
};
const modeLabel=(mode:string)=>mode==="voice"?"語音額度":modes.find(([id])=>id===mode)?.[1]||mode;
const timeLabel=(value:string)=>{
 const date=new Date(value);
 return Number.isNaN(date.getTime())?value:date.toLocaleString("zh-TW",{timeZone:"Asia/Taipei",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
};

export type CommerceMember={id:string;name:string};
export type CommercePurchaseIntent={at:string;event:string;mode:string;audience:string;count:number;member:CommerceMember|null};
export type CommerceOrder={at:string;mode:string;audience:string;orderNo:string;member:CommerceMember;amountTwd:number;status:string};
const orderStatus:Record<string,string>={pending:"待付款",paid:"已付款",canceled:"已取消",refunded:"已退款",chargeback:"拒付"};
const intentLabels:Record<string,string>={commerce_buy_click:"購買點擊",commerce_login_click:"購買前登入",fortune_paid_purchase_click:"結帳請求",voice_paid_purchase_click:"結帳請求"};
function MemberCell({member}:{member:CommerceMember|null}){
 return member?<><strong>{member.name||"會員"}</strong><small style={{display:"block",overflowWrap:"anywhere"}}>{member.id}</small></>:<>無法辨識</>;
}
/** Uses the existing private aggregate report and its server-only paid event detail. */
export function FortuneUsagePanel({rows,eventUsers,paidEvents,purchaseIntents,commerceOrders}:{rows:Row[];eventUsers:EventUsers[];paidEvents?:PaidCommerceEvent[]|null;purchaseIntents?:CommercePurchaseIntent[]|null;commerceOrders?:CommerceOrder[]|null}){
 const views=total(rows,"fortune_price_view","bazi");
 const interest=total(rows,"fortune_price_interest","bazi");
 const ratio=views>0?(interest/views*100).toFixed(1)+"%":"—";
 const unique=(event:string)=>eventUsers.find(item=>item.event===event)?.users??0;
 const perMode=modes.map(([id,label])=>({id,label,count:total(rows,"fortune_calculated",id)}));
 const paidByMode=modes.map(([id,label])=>({
  id,label,orders:total(rows,"fortune_paid_order_created",id),
  paid:total(rows,"fortune_paid_payment_success",id),
  completed:total(rows,"fortune_paid_generation_completed",id),
  pdf:total(rows,"fortune_paid_pdf_downloaded",id)
 }));
 const unknown=Math.max(0,total(rows,"fortune_calculated")-perMode.reduce((sum,item)=>sum+item.count,0));
 const recent=paidEvents?.filter(item=>!item.event.endsWith("_purchase_click")&&item.event!=="fortune_paid_entry_view").slice(0,50)??[];
 return <section id="fortune-usage" className="panel section usage-fortune" aria-labelledby="fortune-usage-title">
  <div className="section-head">
   <h2 id="fortune-usage-title">命理歷史與付費事件明細</h2>
   <small>與上方期間切換同步 · 購買意願與正式訂單分開</small>
  </div>
  <div className="usage-fortune-grid" aria-label="歷史事件合計，含管理員驗收">
   {metrics.slice(4).map(metric=><article key={metric.event} className="usage-fortune-metric">
    <span>{metric.label}</span>
    <strong>{num(total(rows,metric.event))}<small> 次</small></strong>
    <small>{metric.hint}</small>
   </article>)}
  </div>
  <div className="usage-fortune-paid">
   <h3>付費命書各產品（歷史合計，含管理員驗收）</h3>
   <div className="usage-fortune-paid-grid">
    {paidByMode.map(item=><article key={item.id}>
     <strong>{item.label}</strong>
     <span>訂單 {num(item.orders)} · 付款 {num(item.paid)}</span>
     <span>製作完成 {num(item.completed)} · PDF {num(item.pdf)}</span>
    </article>)}
   </div>
  </div>
  <section className="usage-fortune-paid">
   <h3>購買意願（非訂單）</h3>
   <p className="usage-explain">購買點擊、登入意願與送達伺服器的結帳請求為不同階段，不可直接相加。已驗證登入的購買事件才顯示會員；歷史或無法確認的資料不猜測身分。最近 100 筆事件，沒有訂單編號。</p>
   {purchaseIntents==null?<p>購買意願暫時無法讀取。</p>:purchaseIntents.length?<div className="usage-fortune-paid-scroll"><table>
    <thead><tr><th>時間</th><th>會員</th><th>商品</th><th>行為</th><th>次數（約）</th><th>來源</th></tr></thead>
    <tbody>{purchaseIntents.map((item,index)=><tr key={item.at+item.event+index}><td>{timeLabel(item.at)}</td><td><MemberCell member={item.member}/></td><td>{modeLabel(item.mode)}</td><td>{intentLabels[item.event]||item.event}</td><td>{num(item.count)}</td><td>{item.audience==="admin_test"?"管理員驗收":"正式入口"}</td></tr>)}</tbody>
   </table></div>:<p>目前期間尚無購買意願。</p>}
  </section>
  <section className="usage-fortune-paid">
   <h3>正式訂單（D1 帳務）</h3>
   <p className="usage-explain">最近 100 筆實際建立的訂單，狀態以目前帳務資料為準；包含待付款，不以點擊或埋點推算。</p>
   {commerceOrders==null?<p>正式訂單暫時無法讀取。</p>:commerceOrders.length?<div className="usage-fortune-paid-scroll"><table>
    <thead><tr><th>建立時間</th><th>會員</th><th>商品</th><th>訂單編號</th><th>金額</th><th>狀態</th><th>來源</th></tr></thead>
    <tbody>{commerceOrders.map(item=><tr key={item.orderNo}><td>{timeLabel(item.at)}</td><td><MemberCell member={item.member}/></td><td>{modeLabel(item.mode)}</td><td>{item.orderNo}</td><td>{"NT$"+num(item.amountTwd)}</td><td>{orderStatus[item.status]||item.status}</td><td>{item.audience==="admin_test"?"管理員驗收":"正式入口"}</td></tr>)}</tbody>
   </table></div>:<p>目前期間尚無正式訂單。</p>}
  </section>
  <details className="usage-fold usage-inline-fold usage-fortune-paid-log">
   <summary>訂單後續事件明細{paidEvents==null?"":`（最近 ${num(recent.length)} 筆）`}</summary>
   {paidEvents==null?<p role="status" className="usage-explain">付費事件明細暫時無法讀取，其他使用統計仍可查看。</p>:recent.length?<div className="usage-fortune-paid-scroll"><table>
    <thead><tr><th>時間</th><th>產品／事件</th><th>金額</th><th>訂單編號</th><th>來源</th></tr></thead>
    <tbody>{recent.map((item,index)=><tr key={item.at+item.event+item.orderNo+index}>
     <td>{timeLabel(item.at)}</td>
     <td>{modeLabel(item.mode)} · {eventLabels[item.event]||item.event}</td>
     <td>{"NT$"+num(item.amountTwd)}</td>
     <td>{item.orderNo||"—"}</td>
     <td>{item.audience==="admin_test"?"管理員驗收":"正式入口"}</td>
    </tr>)}</tbody>
   </table></div>:<p className="usage-explain">目前期間尚無付費命書事件。</p>}
  </details>
  <details className="usage-fold usage-inline-fold"><summary>免費命理與歷史體驗意願</summary>
   <div className="usage-fortune-grid">
    {metrics.slice(0,4).map(metric=><article key={metric.event} className="usage-fortune-metric">
     <span>{metric.label}</span><strong>{num(total(rows,metric.event))}<small> 次</small></strong><small>{metric.hint}</small>
    </article>)}
   </div>
  <div className="usage-fortune-details">
   <div><strong>命理體驗意願事件比值：{ratio}</strong><span>意願點擊次數 ÷ 價格區塊載入次數（{num(interest)} ÷ {num(views)}）</span></div>
   <div><strong>計算命盤的去重瀏覽器：約 {num(unique("fortune_calculated"))} 個</strong><span>AI 解讀：約 {num(unique("fortune_ai_interpreted"))} 個</span></div>
  </div>
  <p className="usage-fortune-modes">命盤計算分類：{perMode.map(item=>item.label+" "+num(item.count)).join(" · ")}{unknown>0?" · 未分類 "+num(unknown):""}</p>
  </details>
  <p className="usage-explain">歷史體驗意願比值是事件次數比值，不是同一批訪客的轉換漏斗。購買意願與正式訂單的會員資訊僅供授權管理員查詢，不寫入一般匿名事件或匯出；不顯示生日、出生時間、地點或命盤內容。管理員驗收 NT$10 與正式 NT$99 在明細中分開標記；上方事件摘要仍包含兩種來源。付款成功只認藍新簽章通知；入口曝光及購買點擊不代表付款，金額欄是該事件的商品金額，不是營收加總。</p>
 </section>;
}
