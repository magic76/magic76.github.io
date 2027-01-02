import {createElement,useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {fetchAccountSession} from "../lib/accountSession";
import {isCrewStandalone} from "../runtime/pwa";
import {hasPreviousCrewActivity} from "../lib/previousCrewActivity";
import {trackUsageEvent} from "../analytics/usage";

export function HomeStrangerMessage({title,description,cta,onClick}:{title:string;description:string;cta:string;onClick:()=>void}){
 return createElement("div",{className:"home-stranger-intro"},createElement("h2",null,title),createElement("p",null,description),createElement(Link,{to:"/start?utm_source=home_stranger",onClick},cta));
}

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
 return <HomeStrangerMessage title={t("strangerTitle")} description={t("strangerDescription")} cta={t("strangerStart")} onClick={()=>trackUsageEvent("home_stranger_click","home_stranger")}/>;
}
\nexport default HomeStrangerIntro;\n