import {useState} from "react";
import {num} from "./usageExport";
export type CommerceTotal={event:string;mode:"bazi"|"tarot"|"vedic"|"voice";audience:"public"|"admin_test";count:number;browsers:number|null};
const products=[["bazi","八字命書"],["tarot","塔羅命書"],["vedic","印度星盤命書"],["voice","語音額度"]] as const;
export function CommerceUsagePanel({totals}:{totals?:CommerceTotal[]|null}){
 const [mode,setMode]=useState<CommerceTotal["mode"]>("voice");
 const [audience,setAudience]=useState<CommerceTotal["audience"]>("public");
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
 </section>;
}
