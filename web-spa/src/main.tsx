import React from "react";
import {createRoot,hydrateRoot} from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import "../../features/shared/design-system.css";
import "../../features/teacher/practice/styles.css";
import "./styles.css";
import "./motion.css";
import "./desktop-workspace.css";
import "./teacher/parity.css";
import "./uxReadability.css";
import "./uxPass2.css";
// Keep the scrollbar policy last so route and dialog styles cannot bring tracks back.
import "./scrollbar-policy.css";
import "./i18n";
import {localeResourcesReady} from "./i18n";
import {localeFromPublicPath,localePrefix} from "./i18n/localeCatalog";
import { App,preloadInitialHome } from "./App";
import {fortuneDomainDestination,isFortuneDomain} from "./lib/fortuneDomain";

import {PublicResearchProvider,type PublicResearchSeed} from "./briefing/PublicResearchContext";

// Keep the installed PWA's worker current even when opened directly on a
// Live/game route (no AppChrome footer) or in standalone display mode.
function ensureCrewPwaUpdates(){
 void import("./runtime/pwa").then(module=>module.registerCrewPwa()).catch(()=>{
  // The PWA helper is optional; it must never stop React mounting.
 });
}
if(import.meta.env.MODE!=="tv-compat"&&!isFortuneDomain()){
 if(document.readyState==="complete")ensureCrewPwaUpdates();
 else window.addEventListener("load",ensureCrewPwaUpdates,{once:true});
}

const root = document.getElementById("root");
if (!root) throw new Error("Crew root not found");

// Dual deployment during migration: GitHub Pages retains legacy links;
// Cloudflare serves clean BrowserRouter URLs from the website root.
const legacy = window.location.pathname.startsWith("/crew-app/") || import.meta.env.MODE==="tv-compat";
const languagePrefix = !legacy ? (localePrefix(localeFromPublicPath(window.location.pathname)||"zh-TW")||undefined) : undefined;

// Only deep links with no dedicated SSG snapshot require a temporary hide.
function FinishSsgMount() {
  React.useLayoutEffect(() => {
    document.documentElement.classList.remove("crew-dynamic-route");
    // Clean the temporary cache-busting query after the current app mounts.
    const url=new URL(window.location.href);
    if(url.searchParams.has("__crew_reload")){
      url.searchParams.delete("__crew_reload");
      window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
    }
  }, []);
  return null;
}

// Only a published public research seed is ever embedded into SSG HTML.
let researchSeed:PublicResearchSeed|null=null;
try{const element=document.getElementById("crew-research-seed");if(element?.textContent)researchSeed=JSON.parse(element.textContent) as PublicResearchSeed}catch{/* Invalid or absent seed falls back to the public JSON feed. */}
const Router=legacy?HashRouter:BrowserRouter;
const app = (
  <React.StrictMode>
    <PublicResearchProvider seed={researchSeed}>
      <Router basename={languagePrefix}><App/><FinishSsgMount/></Router>
    </PublicResearchProvider>
  </React.StrictMode>
);
const pathname=window.location.pathname.replace(/\/+$/,"")||"/";
const prerenderedPath=root.dataset.crewSsgPath;
// The URL, not a saved preference or mismatched SSG shell, selects the initial route.
const initialPath=(languagePrefix?pathname.slice(languagePrefix.length):pathname)||"/";
const initialHome=!legacy&&!isFortuneDomain()&&initialPath==="/";
// Local User Timing only. Navigation/Resource Timing supplies HTML and asset costs;
// koolo:primary:mounted:home (HomePage) supplies the actual route commit.
function markHomeStartup(phase:string){
 if(initialHome)try{performance.mark("koolo:startup:"+phase)}catch{/* Optional diagnostics. */}
}
// Only hydrate when the delivered SSG HTML belongs to this exact route.
// The root-index SPA fallback is intentionally NOT hydrated for deep links.
// Wait only for the active locale, never for all nine languages.
// Canonicalize the www alias before mounting or claiming a guest session.
// Keep pathname, query and hash intact; do not redirect the old 3sssi.com site here.
const kooloCanonicalDestination=window.location.origin==="https://www.koolo.app"
 ? "https://koolo.app"+window.location.pathname+window.location.search+window.location.hash:null;
const destination=kooloCanonicalDestination||fortuneDomainDestination(window.location.origin,window.location.pathname,window.location.search,window.location.hash,languagePrefix);
if(!destination){
 markHomeStartup("entry-ready");
 markHomeStartup(prerenderedPath===pathname&&root.hasChildNodes()?"ssg-present":"spa-shell");
}
if(destination){
 window.location.replace(destination);
} else {
 void localeResourcesReady.then(()=>{
  markHomeStartup("locale-ready");
  // History state can open a different hub screen on reload than the default SSG.
  const hubState=window.history.state?.usr;
  const barePath=languagePrefix?pathname.slice(languagePrefix.length):pathname;
  const alternateHub=(barePath==="/chat"&&hubState?.openFriendDirectory)||(barePath==="/learn"&&hubState?.openTeacherPicker);
  // Course snapshots contain the public default curriculum, not a saved progress view.
  let alternateCourse=false;
  if(barePath.startsWith("/teacher/course/")){
   const query=new URLSearchParams(window.location.search);
   alternateCourse=["lesson","briefing","study"].some(key=>query.has(key));
   try{
    alternateCourse=alternateCourse||Boolean(localStorage.getItem("crew_teacher_course_progress_v1")||
     localStorage.getItem("crew_teacher_course_text_progress_v1")||
     (localStorage.getItem("crew_teacher_lang")||"英文")!=="英文");
   }catch{alternateCourse=true}
  }
  if(!isFortuneDomain()&&!legacy&&prerenderedPath===pathname&&!alternateHub&&!alternateCourse){
   markHomeStartup("hydrate-requested");
   hydrateRoot(root,app);
  }else{
   markHomeStartup("client-render-requested");
   createRoot(root).render(app);
  }
 });
 // Start before the locale promise settles. Do not delay mounting or force
 // HomePage into the entry bundle; an optional preload failure can be retried
 // by the existing lazy loader when React actually renders the route.
 if(initialHome){
  markHomeStartup("home-module-start");
  void preloadInitialHome().then(()=>markHomeStartup("home-module-ready"),()=>markHomeStartup("home-module-error"));
 }
}
