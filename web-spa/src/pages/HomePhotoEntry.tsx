import {useEffect,useRef,useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {isCrewStandalone} from "../runtime/pwa";
import {trackUsageEvent} from "../analytics/usage";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import "./homePhotoEntry.css";

export function HomePhotoEntry({strangerIntro=false}:{strangerIntro?:boolean}){
 const [showStranger,setShowStranger]=useState(false);
 const {t}=useTranslation("homePhoto");
 const navigate=useNavigate(),input=useRef<HTMLInputElement>(null);
 const choose=()=>{trackUsageEvent("home_entry_click","learn");input.current?.click()};
 useEffect(()=>{
  if(!strangerIntro||isCrewStandalone())return;
  let active=true;
  void Promise.all([import("../lib/accountSession"),import("../lib/previousCrewActivity")]).then(([account,activity])=>{
   if(!active||activity.hasPreviousCrewActivity())return null;
   return account.fetchAccountSession();
  }).then(session=>{
   if(!active||!session?.enabled||session.user)return;
   setShowStranger(true);
   trackUsageEvent("home_stranger_view","home_stranger");
  }).catch(()=>{/* Unknown account state must not show a first-visit claim. */});
  return()=>{active=false};
 },[strangerIntro]);
 return <div className={"home-photo-entry"+(showStranger?" has-stranger-intro":"")}>
  {showStranger&&<div className="home-stranger-intro">
   <h2>{t("strangerTitle")}</h2>
   <p>{t("strangerDescription")}</p>
   <Link to="/start?utm_source=home_stranger" onClick={()=>trackUsageEvent("home_stranger_click","home_stranger")}>{t("strangerStart")}</Link>
  </div>}
  <input ref={input} type="file" accept="image/*" hidden aria-label={t("photoEntry.teacherCta")} onChange={event=>{
   const file=event.currentTarget.files?.[0];event.currentTarget.value="";
   if(!file||!file.type.startsWith("image/"))return;
   navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId:stageHomePhoto(file),portalMode:"free"}});
  }}/>
  <button className="home-photo-upload" type="button" aria-label={t("photoEntry.teacherCta")} onClick={choose}>
   <span className="home-photo-icon" aria-hidden="true"><Icon name="image"/></span>
   <span className="home-photo-label" aria-hidden="true">{t("photoEntry.teacherCta")}</span>
  </button>
 </div>;
}
