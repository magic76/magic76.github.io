import{useEffect,useRef,useState}from"react";
import{useTranslation}from"react-i18next";
import{Link,useNavigate}from"react-router-dom";
import{trackUsageEvent}from"../analytics/usage";
import"./fortunePriceInterest.css";
import{hasPremiumTrial,unlockPremiumTrial,premiumHref}from"./premiumStore";
const INTEREST_KEY="koolo_fortune_bazi_interest_v1";
const viewed=new Set<string>();
let interestRecordedThisSession=false;
function savedInterest(){try{return localStorage.getItem(INTEREST_KEY)==="yes"}catch{return false}}
export function FortunePriceInterest({readingId}:{readingId:string}){
 const{i18n}=useTranslation();
 const zh=/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language);
 const copy=(z:string,e:string)=>zh?z:e;
 const navigate=useNavigate();
 const unlocked=hasPremiumTrial(readingId);
 const[unlockError,setUnlockError]=useState(false);
 const seen=useRef(new Set<string>());
 useEffect(()=>{
  if(seen.current.has(readingId)||viewed.has(readingId))return;
  seen.current.add(readingId);viewed.add(readingId);
  trackUsageEvent("fortune_price_view","bazi");
 },[readingId]);
 return <section className="fortune-price-interest" aria-label={copy("完整人生解析","Full life reading")}>
    {unlocked?<Link className="fortune-price-interest-button fortune-price-interest-link" to={premiumHref(readingId)}>{copy("閱讀已保存的人生解析（免費）","Read saved life reading (free)")} <span aria-hidden="true">→</span></Link>:<button type="button" className="fortune-price-interest-button" onClick={()=>{
     if(!unlockPremiumTrial(readingId)){setUnlockError(true);return}
     if(!savedInterest()&&!interestRecordedThisSession){interestRecordedThisSession=true;try{localStorage.setItem(INTEREST_KEY,"yes")}catch{}trackUsageEvent("fortune_price_interest","bazi")}
     navigate(premiumHref(readingId),{state:{justUnlocked:true}});
    }}>{copy("閱讀我的完整解析（免費）","Read my full life reading (free)")} <span aria-hidden="true">→</span></button>}
    {unlockError&&<p role="alert">{copy("無法保存這筆命盤的閱讀紀錄，請確認瀏覽器允許本機儲存後重試。","Unable to save this reading. Allow browser storage and try again.")}</p>}
  <small>{copy("8 大主題、24 個解析細項；閱讀紀錄保存在此瀏覽器。","8 topics, 24 insights; reading history is saved on this device.")}</small>
 </section>;
}
