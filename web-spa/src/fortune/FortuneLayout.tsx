import "../../../features/fortune/styles.css";
import{Link,Outlet,useLocation}from"react-router-dom";
import{useEffect}from"react";
import{useTranslation}from"react-i18next";
import{AppChrome}from"../components/AppChrome";
export function FortuneLayout(){const {t}=useTranslation("fortune");const {pathname}=useLocation();
 useEffect(()=>{
  if(window.location.origin!=="https://koolo.app"||!["/fortune","/fortune/","/fortune/reading","/fortune/reading/"].includes(pathname))return;
  const originalPath=window.location.pathname,controller=new AbortController();
  void fetch("/api/fortune/site-status",{cache:"no-store",signal:controller.signal}).then(async response=>{
   if(!response.ok)return;
   const status=await response.json(),url=new URL(window.location.href);
   if(!controller.signal.aborted&&status.active===true&&url.pathname===originalPath&&!url.searchParams.has("history")&&!url.searchParams.has("reportId"))window.location.replace("https://fortune.koolo.app"+url.pathname+url.search+url.hash);
  }).catch(()=>{/* Keep the original site available on network failure. */});
  return()=>controller.abort();
 },[pathname]);return <AppChrome product="fortune" headerAction={<Link className="fortune-header-history" to="/fortune/purchases">{t("home.historyButton")}</Link>}><Outlet/></AppChrome>}
