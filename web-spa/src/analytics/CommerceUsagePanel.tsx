import {useState} from "react";
import {num} from "./usageExport";
export type CommerceTotal={event:string;mode:"bazi"|"tarot"|"vedic"|"voice";audience:"public"|"admin_test";count:number;browsers:number|null};
export type CommerceBillingStats={products:{mode:CommerceTotal["mode"];audience:CommerceTotal["audience"];buyers:number;repeatBuyers:number;paidOrders:number;amountTwd:number}[]|null;voiceWallet:{grantedSeconds:number;consumedSeconds:number;usingAccounts:number;firstUsingAccounts:number;lifetimeGrantedSeconds:number;lifetimeConsumedSeconds:number;hasAdjustments:boolean}|null};
const products=[["bazi","八字命書"],["tarot","塔羅命書"],["vedic","印度星盤命書"],["voice","語音額度"]] as const;
export function CommerceUsagePanel({totals,billing}:{totals?:CommerceTotal[]|null;billing?:CommerceBillingStats|null}){
 const [mode,setMode]=useState<CommerceTotal["mode"]>("voice");
 const [audience,setAudience]=useState<CommerceTotal["audience"]>("public");
 const product=billing?.products?.find(row=>row.mode===mode&&row.audience===audience);
 const wallet=billing?.voiceWallet;
 const rows=totals?.filter(row=>row.mode===mode&&row.audience===audience)??[];
 const stage=(event:string)=>rows.filter(row=>row.event===event).reduce((sum,row)=>sum+row.count,0);
 const prefix=mode==="voice"?"voice_paid_":"fortune_paid_";
 const stages=[["商品可見","commerce_offer_view"],["購買點擊","commerce_buy_click"],["建立訂單",prefix+"order_created"],["付款成功",prefix+"payment_success"],[mode==="voice"?"額度入帳":"命書完成",prefix+(mode==="voice"?"credit_granted":"generation_completed")]];
 const ratio=(a:number,b:number)=>b?(a/b*100).toFixed(1)+"%":"—";
 const max=Math.max(1,...stages.map(([,event])=>stage(event)));
 const browserCount=(event:string)=>rows.filter(row=>row.event===event).reduce((sum,row)=>sum+(row.browsers??0),0);
 return <section className="panel section" aria-labelledby="commerce-title">
  <div className="section-head"><h2 id="commerce-title">商業化分析</h2><small>正式／驗收分開 · 同期間事件，不是逐人漏斗</small></div>
  <div className="usage-toolbar">
   <label className="usage-category">商品 <select value={mode} onChange={e=>setMode(e.target.value as CommerceTotal["mode"])}>{products.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <button type="button" aria-pressed={audience==="public"} onClick={()=>setAudience("public")}>正式商品</button>
   <button type="button" aria-pressed={audience==="admin_test"} onClick={()=>setAudience("admin_test")}>管理員驗收</button>
  </div>
  {totals==null?<p role="status">付費彙總暫時無法讀取，不顯示假零值。</p>:<>
   <div className="usage-funnel">
    {stages.map(([label,event])=><div key={event} className="usage-funnel-step"><div><span>{label}</span><strong>{num(stage(event))} 次{event.startsWith("commerce_")?" · 約 "+num(browserCount(event))+" 個瀏覽器":""}</strong></div><div className="usage-funnel-track"><span style={{width:stage(event)/max*100+"%"}}/></div></div>)}
   </div>
   <p>同期間付款／訂單事件比值：<strong>{ratio(stage(prefix+"payment_success"),stage(prefix+"order_created"))}</strong> · 登入購買點擊 {num(stage("commerce_login_click"))} 次</p>
   {mode==="voice"&&audience==="public"&&<p>免費語音額度用完：約 {num(browserCount("commerce_free_exhausted"))} 個瀏覽器（已觀測到額度歸零）</p>}
   <p className="usage-explain">瀏覽器事件從新版部署後開始，不回填；曝光依實際可見區域，訂單與付款為後端事件。跨期付款、重試及分析抽樣可使事件比值超過 100%，不代表同一批訪客轉換率。管理員驗收不計入正式商品。</p>
  </>}
  <div className="usage-fortune-paid"><h3>D1 訂單帳務</h3>
   {product?<><p>已付款且目前未退款／拒付：<strong>{num(product.paidOrders)} 筆 · NT${num(product.amountTwd)}</strong></p><p>期間購買帳號 {num(product.buyers)} 個 · 重複購買帳號 {num(product.repeatBuyers)} 個（{ratio(product.repeatBuyers,product.buyers)}）</p><p className="usage-explain">重購以本期有付款、且同商品截至目前有至少兩筆仍為已付款的訂單為準。金額不是會計認列營收。</p></>:<p role="status">D1 訂單統計暫時無法讀取。</p>}
  </div>
  {mode==="voice"&&<div className="usage-fortune-paid"><h3>語音額度錢包（所有來源合計）</h3>
   {wallet?<><p>期間入帳 {num(wallet.grantedSeconds)} 秒 · 實際結算 {num(wallet.consumedSeconds)} 秒</p><p>使用帳號 {num(wallet.usingAccounts)} 個 · 首次扣秒帳號 {num(wallet.firstUsingAccounts)} 個</p><p>累計入帳額度已消耗比例：{wallet.hasAdjustments||wallet.lifetimeConsumedSeconds>wallet.lifetimeGrantedSeconds?"—":ratio(wallet.lifetimeConsumedSeconds,wallet.lifetimeGrantedSeconds)}</p><p className="usage-explain">錢包內秒數不能依購買訂單歸因，包含管理員驗收及其他來源，並非正式商品專屬；上述比例為累計已結算秒數／累計儲值秒數，非本期或個別購買批次。存在調整時不顯示比例。</p></>:<p role="status">D1 語音錢包統計暫時無法讀取。</p>}
  </div>}
 </section>;
}
