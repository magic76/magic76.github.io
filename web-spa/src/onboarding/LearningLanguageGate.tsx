import {Arrow} from "../components/Arrow";
import {useEffect,useState} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {getLearningLanguageCopy} from "./learningLanguageCopy";
import {isLearningLanguageEntry,markLearningLanguageConfirmed,needsLearningLanguageConfirmation} from "./learningLanguagePreference";
import "./onboarding.css";
import "./learningLanguage.css";

/** One-time Learn entry hint, separate from the home welcome wizard and live share links.
 *  Non-blocking (DemoLab batch 2, 2026-12-25): content stays visible and usable;
 *  the default language already applies, this only offers a one-tap change. */
export function LearningLanguageGate({pathname}:{pathname:string}){
 const {t,i18n}=useTranslation("friends");
 const copy=getLearningLanguageCopy(i18n.language);
 const [open,setOpen]=useState(false);
 const [draft,setDraft]=useState("英文");
 const target=useTeacherStore(s=>s.targetLanguage);
 const setTargetLanguage=useTeacherStore(s=>s.setTargetLanguage);

 useEffect(()=>{
  if(!isLearningLanguageEntry(pathname)){setOpen(false);return;}
  if(!needsLearningLanguageConfirmation(localStorage))return;
  setDraft(useTeacherStore.getState().targetLanguage);
  setOpen(true);
 },[pathname]);

 function finish(applySelection:boolean){
  if(applySelection&&draft!==target)setTargetLanguage(draft);
  markLearningLanguageConfirmed(localStorage);
  setOpen(false);
 }

 if(!open)return null;
 return <section className="crew-learning-language-banner" aria-labelledby="crew-learning-language-title">
  <div className="crew-learning-language-copy">
   <h2 id="crew-learning-language-title">{copy.title}</h2>
   <p>{copy.intro}</p>
  </div>
  <div className="crew-learning-language-actions">
   <label className="crew-learning-language-field">
    <span className="sr-only">{copy.language}</span>
    <select value={draft} onChange={event=>setDraft(event.target.value)}>
     {TARGET_LANGUAGES.map(language=><option key={language.code} value={language.value}>
      {t("languages."+language.value,{defaultValue:language.spoken})}
     </option>)}
    </select>
   </label>
   <button type="button" className="crew-onboarding-primary crew-learning-language-start" onClick={()=>finish(true)}>{copy.start} · {t("languages."+draft,{defaultValue:draft})}<Arrow/></button>
   <button type="button" className="btn secondary small crew-learning-language-close" aria-label={copy.skip} onClick={()=>finish(false)}>×</button>
  </div>
 </section>;
}
