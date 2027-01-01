import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {fetchAccountSession} from "../lib/accountSession";
import {isCrewStandalone} from "../runtime/pwa";
import {hasPreviousCrewActivity} from "../lib/previousCrewActivity";
import {trackUsageEvent} from "../analytics/usage";

export function HomeStrangerIntro(){
 const [visible,setVisible]=useState(false);
 const {t}=useTranslation("homePhoto");
 useEffect(()=>{
  if(isCrewStandalone()||hasPreviousCrewActivity())return;
  let active=true;
  void fetchAccountSession().then(session=>{
   if(!active||!session.enabled||session.user)return;
   setVisible(true);
   trackUsageEvent("home_stranger_view","home_stranger");
  }).catch(()=>{/* Unknown account state must not show a first-visit claim. */});
  return()=>{active=false};
 },[]);
 if(!visible)return null;
 return <div className="home-stranger-intro">
  <h2>{t("strangerTitle")}</h2>
  <p>{t("strangerDescription")}</p>
  <Link to="/start?utm_source=home_stranger" onClick={()=>trackUsageEvent("home_stranger_click","home_stranger")}>{t("strangerStart")}</Link>
 </div>;
}
