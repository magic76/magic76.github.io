import {lazy,Suspense} from "react";
import {useTranslation} from "react-i18next";
import {Link} from "react-router-dom";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {CrewFeatureMenu} from "./CrewFeatureMenu";
import {Icon} from "./Icon";
import "./headerControls.css";

const PageShareButton=lazy(()=>import("./PageShareButton").then(module=>({default:module.PageShareButton})));

function languageName(code:string,fallback:string,locale:string){
 try{return new Intl.DisplayNames([locale],{type:"language"}).of(code)||fallback}catch{return fallback}
}
type MotionControl={paused:boolean;onToggle:()=>void;enableLabel:string;disableLabel:string};
/** The same learning-language control and settings disclosure for every normal
 * header. UI locale stays independent of the shared teacher/friend preference. */
export function HeaderControls({dark=false,disabled=false,motion}:{dark?:boolean;disabled?:boolean;motion?:MotionControl}){
 const {i18n,t:common}=useTranslation("common"),{t}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||i18n.language,ready=useClientReady();
 const savedTarget=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage);
 const selected=TARGET_LANGUAGES.find(lang=>lang.value===(ready?savedTarget:"英文"))||TARGET_LANGUAGES[0];
 return <div className="crew-header-controls" data-surface={dark?"dark":"light"}>
  <label className="crew-header-target">
   <svg className="crew-header-language-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 8 6 6m-7 0 6-6 2-3M2 5h12M7 2h1m14 20-5-10-5 10m2-4h6"/></svg>
   <span className="crew-header-target-code" aria-hidden="true">{selected.code.toUpperCase()}</span>
   <svg className="crew-header-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m7 10 5 5 5-5"/></svg>
   <select aria-label={t("learn.targetLabel")} title={t("learn.targetLabel")} value={selected.value} disabled={disabled} onChange={event=>setTarget(event.currentTarget.value)}>{TARGET_LANGUAGES.map(lang=><option key={lang.code} value={lang.value}>{languageName(lang.code,lang.spoken,locale)}</option>)}</select>
  </label>
  <Suspense fallback={null}><PageShareButton key={locale} disabled={disabled}/></Suspense>
  <details className="crew-header-settings">
   <summary aria-label={common("nav.settings")}><Icon name="settings"/></summary>
   <div className="crew-header-settings-panel">
    <LanguageSwitcher/>
    <Link className="crew-header-settings-link" to="/settings">{common("nav.settings")}</Link>
    {motion&&<button type="button" className="crew-header-motion" aria-pressed={motion.paused} onClick={motion.onToggle}>{motion.paused?motion.enableLabel:motion.disableLabel}</button>}
    <div className="crew-header-desktop-features"><CrewFeatureMenu/></div>
   </div>
  </details>
 </div>;
}
