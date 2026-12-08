import{useEffect,useRef,useState}from"react";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import type{FortuneMode}from"./types";
import{buildPaidBookFacts}from"./paidBookFacts";
import"./paidBookEntry.css";
import {trackUsageEvent} from "../analytics/usage";
import {useCommerceOffer,type CommerceOffer} from "../analytics/useCommerceOffer";

type Config={enabled:boolean;loggedIn:boolean;adminTest?:boolean;adminFree?:boolean};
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
 const [creating,setCreating]=useState(false);
 const freeRequest=useRef<{signature:string;id:string}|null>(null);
 const freeBusy=useRef(false);
 const createFree=async()=>{
  if(!config?.adminFree||!config.loggedIn||freeBusy.current)return;
  setError("");
  const facts=buildPaidBookFacts(mode,result);
  if(!facts){setError(copy("命盤資料不完整，請重新計算後再試。","The chart data is incomplete. Recalculate and try again."));return}
  const signature=JSON.stringify({mode,facts});
  if(freeRequest.current?.signature!==signature)freeRequest.current={signature,id:crypto.randomUUID()};
  const requestId=freeRequest.current.id;
  freeBusy.current=true;setCreating(true);
  try{
   const response=await fetch("/api/fortune/report-lab",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId,mode,facts,pipeline:"book28"})});
   const data=await response.json();
   if(response.status===429){freeRequest.current=null;throw Error(copy("今日免費命書驗收額度已用完（每日 3 份）。","Daily acceptance limit reached (3 books)."))}
   if(!response.ok)throw Error(copy("免費製作暫時無法完成，請重試或查看管理員命書紀錄。","Unable to create the free book. Retry or check the admin book history."));
   if(typeof data.report?.id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.report.id))throw Error(copy("無法確認製作紀錄，請重試。","Could not confirm the book record. Please retry."));
   window.location.assign("/fortune/report-lab#id="+encodeURIComponent(data.report.id));
  }catch(e){setError(e instanceof Error?e.message:copy("製作失敗，請重試。","Creation failed. Please retry."));freeBusy.current=false;setCreating(false)}
 };
 const offer:CommerceOffer=config?.adminTest?`${mode}_admin`:mode;
 const offerRef=useCommerceOffer(Boolean(config?.enabled),offer);
 const purchase=()=>{
  if(!config?.enabled||!config.loggedIn)return;
  trackUsageEvent("commerce_buy_click",offer);
  setError("");
  const facts=buildPaidBookFacts(mode,result);
  if(!facts){setError(copy("命盤資料不完整，請重新計算後再試。","The chart data is incomplete. Recalculate and try again."));return}
  const form=document.createElement("form");
  form.method="POST";form.action=config.adminTest?"/api/fortune/newebpay/product-checkout":"/api/fortune/book-checkout";form.acceptCharset="UTF-8";
  const fields:[string,string][]=[["mode",mode],["id",crypto.randomUUID()],["facts",JSON.stringify(facts)],["locale",i18n.resolvedLanguage||i18n.language||"zh-TW"]];
  if(config.adminTest)fields.push(["action","create"],["confirm","yes"]);
  for(const [name,value] of fields){const input=document.createElement("input");input.type="hidden";input.name=name;input.value=value;form.appendChild(input)}
  document.body.appendChild(form);form.submit();
 };
 if(!config?.enabled&&!config?.adminFree)return null;
 const [title,english]=labels[mode];
 return <section ref={offerRef} className="fortune-paid-book-entry" aria-label={copy(title,english)}>
  <div className="fortune-paid-book-entry-copy">
   <div className={"fortune-paid-book-cover "+mode} aria-hidden="true"><small>KOOLO</small><strong>{mode==="tarot"?"◇":mode==="vedic"?"✺":"✦"}</strong></div>
   <div><h3>{copy(title,english)}</h3>
   <p>{copy("25 章個人化解讀 · PDF 命書","25 personalized chapters · PDF book")}</p>
   {config.adminTest&&<p>{copy("僅管理員可見，NT$10 為真實付款驗收。","Admin only · NT$10 is a real payment test.")}</p>}</div>
  </div>
  {config.enabled&&(config.loggedIn?
   <button type="button" className="btn" onClick={purchase}>{config.adminTest?copy("製作命書 NT$10","Create book · NT$10"):copy("購買命書 NT$99","Buy book · NT$99")}</button>:
   <Link className="btn secondary" to="/account" onClick={()=>trackUsageEvent("commerce_login_click",offer)}>{copy("登入後購買 NT$99","Sign in to buy · NT$99")}</Link>)}
  {config.adminFree&&config.loggedIn&&<><button type="button" className="btn secondary" disabled={creating} onClick={()=>void createFree()}>{creating?copy("正在建立命書…","Creating book…"):copy("管理員免費取得","Admin · Get free")}</button><p>{copy("不需付款，存於管理員驗收紀錄。","No payment. Saved in admin acceptance history.")} <a href="/fortune/report-lab">{copy("查看紀錄","View history")}</a></p></>}
  {error&&<p className="fortune-paid-book-entry-error" role="alert">{error}</p>}
 </section>;
}
