import{useEffect,useState}from"react";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import type{FortuneMode}from"./types";
import{buildPaidBookFacts}from"./paidBookFacts";
import"./paidBookEntry.css";

type Config={enabled:boolean;loggedIn:boolean;adminTest?:boolean};
const labels:Record<FortuneMode,[string,string]>={bazi:["八字專屬一生命書","BaZi life book"],tarot:["塔羅生命靈數命書","Tarot life-path book"],vedic:["印度星盤命書","Vedic chart book"]};

export function PaidBookEntry({mode,result}:{mode:FortuneMode;result:any}){
 const{i18n}=useTranslation("fortune"),zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(a:string,b:string)=>zh?a:b;
 const[config,setConfig]=useState<Config|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/fortune/book-checkout?mode="+encodeURIComponent(mode),{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async response=>{
    if(!response.ok)throw Error("unavailable");
    const data=await response.json() as Config;
    if(!controller.signal.aborted)setConfig(data);
   }).catch(()=>{if(!controller.signal.aborted)setConfig(null)});
  return()=>controller.abort();
 },[mode]);
 const purchase=()=>{
  if(!config?.enabled||!config.loggedIn)return;
  setError("");
  const facts=buildPaidBookFacts(mode,result);
  if(!facts){setError(copy("命盤資料不完整，請重新計算後再試。","The chart data is incomplete. Recalculate and try again."));return}
  const form=document.createElement("form");
  form.method="POST";form.action=config.adminTest?"/api/fortune/newebpay/product-checkout":"/api/fortune/book-checkout";form.acceptCharset="UTF-8";
  const fields:[string,string][]=[["mode",mode],["id",crypto.randomUUID()],["facts",JSON.stringify(facts)]];
  if(config.adminTest)fields.push(["action","create"],["confirm","yes"]);
  for(const [name,value] of fields){const input=document.createElement("input");input.type="hidden";input.name=name;input.value=value;form.appendChild(input)}
  document.body.appendChild(form);form.submit();
 };
 if(!config?.enabled)return null;
 const [title,english]=labels[mode];
 return <section className="fortune-paid-book-entry" aria-label={copy(title,english)}>
  <div className="fortune-paid-book-entry-copy">
   <span className="kicker">{config.adminTest?copy("管理員驗收","ADMIN ACCEPTANCE"):copy("專屬電子命書","PERSONAL FORTUNE BOOK")}</span>
   <h3>{copy(title,english)}</h3>
   <p>{copy("付款後在背景製作，完成後可閱讀及儲存 PDF。","Generated in the background after payment. Read or save as PDF when ready.")}</p>
   {config.adminTest&&<p>{copy("僅管理員可見，驗收需實際付款 NT$10。","Admin only. Acceptance requires a real NT$10 payment.")}</p>}
  </div>
  {config.loggedIn?
   <button type="button" className="btn" onClick={purchase}>{config.adminTest?copy("建立驗收訂單 NT$10","Create test order · NT$10"):copy("購買命書 NT$99","Buy book · NT$99")}</button>:
   <Link className="btn secondary" to="/account">{copy("登入後購買 NT$99","Sign in to buy · NT$99")}</Link>}
  {error&&<p className="fortune-paid-book-entry-error" role="alert">{error}</p>}
 </section>;
}
