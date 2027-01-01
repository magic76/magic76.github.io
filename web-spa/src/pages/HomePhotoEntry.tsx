import {lazy,Suspense,useRef} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {trackUsageEvent} from "../analytics/usage";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import "./homePhotoEntry.css";

const HomeStrangerIntro=lazy(()=>import("./HomeStrangerIntro").then(module=>({default:module.HomeStrangerIntro})));

export function HomePhotoEntry({strangerIntro=false}:{strangerIntro?:boolean}){
 const {t}=useTranslation("homePhoto");
 const navigate=useNavigate(),input=useRef<HTMLInputElement>(null);
 const choose=()=>{trackUsageEvent("home_entry_click","learn");input.current?.click()};
 return <div className="home-photo-entry">
  {strangerIntro&&<Suspense fallback={null}><HomeStrangerIntro/></Suspense>}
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

export default HomePhotoEntry;
