import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {normalizeUiLocale} from "../i18n/localeCatalog";

/** Public information, not a prerequisite for starting practice. */
export function HomeProductLinks(){
 const {t,i18n}=useTranslation("home");
 const locale=normalizeUiLocale(i18n.language)||"zh-TW";
 const guide="/guides/gemini-key-for-ai-practice/";
 const guideHref=(locale==="zh-TW"||locale==="zh-CN"?"":"/en")+guide;
 return <div className="crew-home-product-links">
  <Link to="/features/">{t("productInfo.about")} <span aria-hidden="true">↗</span></Link>
  <span className="crew-home-product-separator" aria-hidden="true">·</span>
  <a href={guideHref}>{t("productInfo.freeKey")} <span aria-hidden="true">↗</span></a>
 </div>;
}
