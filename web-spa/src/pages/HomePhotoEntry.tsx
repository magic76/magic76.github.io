import {useId,useRef} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {trackUsageEvent} from "../analytics/usage";
import {HOME_PHOTO_ROUTE,homePhotoMission,stageHomePhoto} from "./homePhotoHandoff";
import {HOME_PHOTO_QUESTIONS,homePhotoQuestionLocale} from "./homePhotoQuestions";
import "./homePhotoEntry.css";

const EXAMPLES=[
 {key:"lunch",image:"/features/teacher/shorts/media/1f8f60c0768f579594ae2908.webp"},
 {key:"pet",image:"/features/teacher/shorts/media/965ee4a9e9155c88f8757e87.webp"},
 {key:"view",image:"/features/teacher/shorts/media/a5b9ff5ed8159126020aca0a.webp"}
] as const;

export function HomePhotoEntry(){
 const {t,i18n}=useTranslation("homePhoto");
 const navigate=useNavigate(),id=useId(),input=useRef<HTMLInputElement>(null);
 const ready=useClientReady(),savedTarget=useTeacherStore(s=>s.targetLanguage);
 const target=TARGET_LANGUAGES.find(item=>item.value===(ready?savedTarget:"英文"))||TARGET_LANGUAGES[0];
 const ui=i18n.resolvedLanguage||i18n.language;
 const questionLocale=homePhotoQuestionLocale(target.code,ui);
 const questions=HOME_PHOTO_QUESTIONS[questionLocale]||HOME_PHOTO_QUESTIONS.en;
 let language:string=target.spoken;
 try{language=new Intl.DisplayNames([ui],{type:"language"}).of(target.code)||language}catch{/* Older WebViews use the English language name. */}
 const choose=()=>{trackUsageEvent("home_entry_click","friend");input.current?.click()};
 return <section className="home-photo-entry" aria-labelledby={id}>
  <small>{t("photoEntry.eyebrow")}</small>
  <h2 id={id}>{t("photoEntry.title",{language})}</h2>
  <p>{t("photoEntry.desc")}</p>
  <div className="home-photo-examples">{EXAMPLES.map((example,index)=><article key={example.key}>
   <img src={example.image} alt={t("photoEntry.examples."+example.key)} loading="lazy" decoding="async" width="900" height="1200"/>
   <strong lang={questionLocale}>{questions[index]}</strong>
   {ui!==questionLocale&&<small>{t("photoEntry.questions."+example.key)}</small>}
  </article>)}</div>
  <input ref={input} type="file" accept="image/*" hidden aria-label={t("photoEntry.cta")} onChange={event=>{
   const file=event.currentTarget.files?.[0];event.currentTarget.value="";
   if(!file||!file.type.startsWith("image/"))return;
   navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId:stageHomePhoto(file)}});
  }}/>
  <button className="home-photo-cta" type="button" onClick={choose}>{t("photoEntry.cta")}</button>
  {ready&&<button className="home-photo-mission" type="button" onClick={choose}>{t("photoEntry.today")} · {t("photoEntry.tasks.day"+homePhotoMission())}</button>}
  <p className="home-photo-note">{t("photoEntry.footnote")}</p>
 </section>;
}
