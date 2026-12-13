import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {normalizeUiLocale} from "../i18n/localeCatalog";
import {trackUsageEvent} from "../analytics/usage";

export function freeKeyGuideHref(language:string){
 const locale=normalizeUiLocale(language)||"zh-TW";
 const guide="/guides/gemini-key-for-ai-practice/";
 return (locale==="zh-TW"||locale==="zh-CN"?"":"/en")+guide;
}

/** Public information, not a prerequisite for starting practice. */
export function HomeProductLinks(){
 const {t,i18n}=useTranslation("home");
 const guideHref=freeKeyGuideHref(i18n.language);
 return <div className="crew-home-product-links">
  <Link to="/features/">{t("productInfo.about")} <span aria-hidden="true">↗</span></Link>
  <span className="crew-home-product-separator" aria-hidden="true">·</span>
  <a href={guideHref}>{t("productInfo.freeKey")} <span aria-hidden="true">↗</span></a>
 </div>;
}

/** One sticker per active responsive layout; outside the mobile swipe track. */
export function HomeFreeKeyRibbon(){
 const {t,i18n}=useTranslation("home");
 return <a className="home-free-key-ribbon" href={freeKeyGuideHref(i18n.language)} onClick={()=>trackUsageEvent("home_entry_click","gemini-key-for-ai-practice")}>
  <strong>{t("productInfo.freeKeyRibbon")}</strong>
  <span>{t("productInfo.freeKeyRibbonSub")} <span aria-hidden="true">↗</span></span>
 </a>;
}
