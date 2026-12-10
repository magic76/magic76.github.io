import "../../../features/fortune/styles.css";
import{Link,Outlet,useLocation}from"react-router-dom";
import{useEffect,useState}from"react";
import{useTranslation}from"react-i18next";
import{AppChrome}from"../components/AppChrome";
export function FortuneLayout(){const {t}=useTranslation("fortune");const {pathname}=useLocation();
 const [signedIn,setSignedIn]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  const update=()=>{void fetch("/api/fortune/book-checkout?mode=bazi",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async response=>response.ok?response.json():null).then(data=>{if(!controller.signal.aborted)setSignedIn(data?.loggedIn===true)}).catch(()=>{if(!controller.signal.aborted)setSignedIn(false)})};
  update();window.addEventListener("focus",update);
  return()=>{controller.abort();window.removeEventListener("focus",update)};
 },[pathname]);
 useEffect(()=>{
  if(window.location.origin!=="https://koolo.app"||!["/fortune","/fortune/","/fortune/reading","/fortune/reading/"].includes(pathname))return;
  const originalPath=window.location.pathname,controller=new AbortController();
  void fetch("/api/fortune/site-status",{cache:"no-store",signal:controller.signal}).then(async response=>{
   if(!response.ok)return;
   const status=await response.json(),url=new URL(window.location.href);
   if(!controller.signal.aborted&&status.active===true&&url.pathname===originalPath&&!url.searchParams.has("history")&&!url.searchParams.has("reportId"))window.location.replace("https://fortune.koolo.app"+url.pathname+url.search+url.hash);
  }).catch(()=>{/* Keep the original site available on network failure. */});
  return()=>controller.abort();
 },[pathname]);return <AppChrome product="fortune" headerAction={signedIn?<Link className="fortune-header-history" to="/fortune/purchases">{t("home.historyButton")}</Link>:null}><Outlet/></AppChrome>}
