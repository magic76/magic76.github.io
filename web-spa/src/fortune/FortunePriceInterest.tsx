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
  <div className="fortune-price-interest-heading"><div><span className="fortune-price-interest-eyebrow">{copy("八字命盤","BaZi chart")}</span>
   <h3>{copy("更深入認識自己","Explore your life in more depth")}</h3></div>
  </div>
  <p>{copy("從性格到未來五年，探索你的完整人生解析。","Explore your personality and the next five years.")}</p>
  <div className="fortune-product-options">
   <article className="fortune-product-option fortune-product-premium">
    <span className="fortune-price-interest-eyebrow">{copy("你的專屬命理空間","Your personal reading space")}</span>
    <div className="fortune-product-title"><h4>{copy("完整人生解析","Full life reading")}</h4>{unlocked&&<div className="fortune-trial-price"><strong>{copy("已保存","Saved")}</strong></div>}</div>
    <p>{copy("依你的個人命盤整理 8 大主題、24 個解析細項，包含未來五年逐年解讀。","8 topics, 24 insights and five individual years based on your chart.")}</p>
    <div className="fortune-trial-topics">{[["性格天賦","Personality"],["事業發展","Career"],["財富格局","Resources"],["愛情伴侶","Love"],["人際家庭","People"],["人生階段","Life stages"],["未來五年","Five years"],["行動建議","Action guide"]].map(([z,e])=><span key={z}>{copy(z,e)}</span>)}</div>
    {unlocked?<Link className="fortune-price-interest-button fortune-price-interest-link" to={premiumHref(readingId)}>{copy("進入我的人生解析","Open my life reading")} <span aria-hidden="true">→</span></Link>:<button type="button" className="fortune-price-interest-button" onClick={()=>{
     if(!unlockPremiumTrial(readingId)){setUnlockError(true);return}
     if(!savedInterest()&&!interestRecordedThisSession){interestRecordedThisSession=true;try{localStorage.setItem(INTEREST_KEY,"yes")}catch{}trackUsageEvent("fortune_price_interest","bazi")}
     navigate(premiumHref(readingId),{state:{justUnlocked:true}});
    }}>{copy("閱讀我的完整解析","Read my full life reading")} <span aria-hidden="true">→</span></button>}
    {unlockError&&<p role="alert">{copy("無法保存這筆命盤的閱讀紀錄，請確認瀏覽器允許本機儲存後重試。","Unable to save this reading. Allow browser storage and try again.")}</p>}
    <small>{copy("閱讀紀錄保存在這個瀏覽器。","Reading history is saved in this browser.")}</small>
   </article>
  </div>
 </section>;
}
