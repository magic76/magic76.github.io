import {useId,useRef} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {trackUsageEvent} from "../analytics/usage";
import {HOME_PHOTO_ROUTE,homePhotoMission,stageHomePhoto} from "./homePhotoHandoff";
import zoePhoto from "../../../assets/friends/crew_friend_zoe.webp";
import "./homePhotoEntry.css";

export function HomePhotoEntry(){
 const {t,i18n}=useTranslation("homePhoto");
 const navigate=useNavigate(),id=useId(),input=useRef<HTMLInputElement>(null);
 const ready=useClientReady(),savedTarget=useTeacherStore(s=>s.targetLanguage);
 const target=TARGET_LANGUAGES.find(item=>item.value===(ready?savedTarget:"英文"))||TARGET_LANGUAGES[0];
 const ui=i18n.resolvedLanguage||i18n.language;
 let language:string=target.spoken;
 try{language=new Intl.DisplayNames([ui],{type:"language"}).of(target.code)||language}catch{/* Older WebViews use the English language name. */}
 const choose=()=>{trackUsageEvent("home_entry_click","friend");input.current?.click()};
 return <section className="home-photo-entry" aria-labelledby={id}>
  <div className="home-photo-invitation">
   <img src={zoePhoto} alt="" width="48" height="48" loading="lazy" decoding="async"/>
   <h2 id={id}>{t("photoEntry.invitation",{language})}</h2>
  </div>
  <input ref={input} type="file" accept="image/*" hidden aria-label={t("photoEntry.cta")} onChange={event=>{
   const file=event.currentTarget.files?.[0];event.currentTarget.value="";
   if(!file||!file.type.startsWith("image/"))return;
   navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId:stageHomePhoto(file)}});
  }}/>
  <button className="home-photo-upload" type="button" onClick={choose}>
   <span className="home-photo-plus" aria-hidden="true">＋</span>
   <span className="home-photo-upload-label">
    <strong>{t("photoEntry.cta")}</strong>
    <small>{t("photoEntry.uploadHint")}</small>
   </span>
  </button>
  {ready&&<p className="home-photo-mission">{t("photoEntry.today",{task:t("photoEntry.tasks.day"+homePhotoMission())})}</p>}
 </section>;
}
