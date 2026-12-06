import {useLayoutEffect} from "react";
import {Navigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {FortuneBaziWebsiteReading} from "./FortuneBaziWebsiteReading";
import {readCurrentFortuneReading} from "./premiumStore";
import "./fortunePremium.css";

export function FortunePremiumPage(){
 const {i18n}=useTranslation(),locale=i18n.resolvedLanguage||i18n.language;
 const [params]=useSearchParams(),id=params.get("history"),chapter=params.get("chapter"),reading=readCurrentFortuneReading(id);
 useLayoutEffect(()=>{
  window.scrollTo({top:0,behavior:"instant"});
  document.querySelector<HTMLElement>("[data-premium-focus]")?.focus({preventScroll:true});
 },[id,chapter]);
 if(reading?.mode==="bazi")return <FortuneBaziWebsiteReading reading={reading} locale={locale} chapter={chapter}/>;
 return <Navigate to="/fortune/reading?mode=bazi" replace/>;
}
