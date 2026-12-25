import { lazy,Suspense,useEffect,useLayoutEffect,useRef,useState } from "react";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {HeaderControls} from "./HeaderControls";
import { Link,NavLink,Outlet,useLocation } from "react-router-dom";
import { Icon } from "./Icon";
import {useHomeAmbientMotion} from "../lib/useHomeAmbientMotion";
import {CrewFeatureMenu} from "./CrewFeatureMenu";
import {isFortuneDomain} from "../lib/fortuneDomain";
import {OptionalWidgetBoundary} from "./OptionalWidgetBoundary";
const CrewInstallEntry=lazy(()=>import("./CrewInstallEntry").then(module=>({default:module.CrewInstallEntry})));
import "./mobileNavigation.css";
import "./desktopNavigation.css";
import {CREW_SECTIONS,type CrewSection} from "../pages/crewNavigation";

export type Product="home"|"teacher"|"story"|"fortune"|"settings"|"briefing";
const meta={
 home:"",
 teacher:"Teacher",
 story:"Story",
 fortune:"Fortune",
 settings:"",
 briefing:"Briefing"
} as const;

export function AppChrome({product,children,headerAction}:{product:Product;children?:React.ReactNode;headerAction?:React.ReactNode}){
 const {t,i18n}=useTranslation("common");
 const productName=product==="teacher"||product==="story"||product==="fortune"?t("nav."+product):meta[product],location=useLocation();
 const homeLogo=product==="home"&&location.pathname==="/";
 const legacyHeader=import.meta.env.MODE==="tv-compat";
 const sharedHeader=!legacyHeader&&!isFortuneDomain()&&product!=="fortune"&&!headerAction;
 const homeMotion=useHomeAmbientMotion(homeLogo);
 const [logoTap,setLogoTap]=useState(0);
 const headerContext=location.pathname==="/teacher/shorts"||location.pathname==="/teacher/shorts/"
  ?[t("chrome.shortsSection"),t("chrome.shortsTitle")]:null;
 // Apply the theme class before first paint so themed chrome (e.g. the role switcher) does not shift layout.
 const fortuneHome=product==="fortune"&&/^\/fortune\/*$/.test(location.pathname);
 const hideContactFooter=/^\/(?:teacher\/course\/picture-english|.*)$/.test(location.pathname);
 const theme=product==="teacher"||product==="story"||product==="fortune"?product+"-theme":"";
 useLayoutEffect(()=>{
  document.body.className=theme+(fortuneHome?" fortune-home-theme":"");
  return()=>{document.body.className=""};
 },[theme,fortuneHome]);
 useEffect(()=>{if(!location.pathname.startsWith("/guides/")&&!/^\/teacher\/course\/[^/]+\/?$/.test(location.pathname)&&!/^\/teacher\/confusing-words(?:\/|$)/.test(location.pathname)){
  const path=location.pathname.replace(/\/+$/,"")||"/";
  const locale=i18n.resolvedLanguage,fallback=t("seo."+product);
  if(path==="/teacher"){
   document.title=fallback;
   const description=t("seo.teacherDescription");
   const tags=[...document.querySelectorAll("meta[name=\"description\"],meta[property=\"og:description\"]")];
   const previous=tags.map(tag=>tag.getAttribute("content"));
   tags.forEach(tag=>tag.setAttribute("content",description));
   return()=>tags.forEach((tag,index)=>{const value=previous[index];if(value===null)tag.removeAttribute("content");else tag.setAttribute("content",value)});
  }
  if(!/^\/(?:chat|learn|explore|features)$/.test(path)||(locale!=="zh-TW"&&locale!=="en")){
   document.title=fallback;
   return;
  }
  // The static publisher already sets the first-load title. Keep the catalog
  // out of initial JS and update the title on client navigation.
  let current=true;
  void import("../pages/publicHubSeo.json").then(({default:catalog})=>{
   if(current)document.title=catalog.find(entry=>entry.path===path&&entry.locale===locale)?.title??fallback;
  },()=>{if(current)document.title=fallback});
  return()=>{current=false};
 }},[product,t,i18n.resolvedLanguage,location.pathname]);
 return <>
  <a className="crew-skip-link" href="#crew-main-content" onClick={event=>{const main=document.getElementById("crew-main-content");if(main){event.preventDefault();main.focus();main.scrollIntoView({block:"start"})}}}>{t("quickWins.skipMain")}</a>
  {fortuneHome?<header className="app-header"><div className="fortune-home-header"><Link className="fortune-home-brand" to="/fortune" aria-label={t("brand.homeLink",{name:"Koolo Fortune"})}><span>Koolo<b>.</b></span><small>FORTUNE</small></Link>{headerAction}</div></header>:<header className="app-header"><div className="shell inner">{legacyHeader&&!isFortuneDomain()&&<CrewFeatureMenu/>}<Link className="app-brand" to={isFortuneDomain()?"/fortune":product==="teacher"?"/teacher":"/"} aria-label={t("brand.homeLink",{name:"Koolo"+(productName?" "+productName:"")})} data-home-blink={homeMotion?"on":"off"} data-logo-tapped={logoTap>0?"true":"false"} onClick={event=>{if(homeLogo&&homeMotion){event.preventDefault();setLogoTap(count=>count+1)}}}><span className="koolo-wordmark-frame"><img className="app-wordmark" src="/brand/koolo-wordmark-sticker.png" alt="" aria-hidden="true" width="160" height="56"/>{homeLogo&&<svg key={logoTap} className="koolo-home-blink" viewBox="0 0 160 56" focusable="false" aria-hidden="true"><g fill="#fcf5e8"><ellipse cx="49" cy="27" rx="6.2" ry="6.2"/><ellipse cx="74.3" cy="27" rx="6.2" ry="6.2"/></g><g fill="none" stroke="#131927" strokeLinecap="round" strokeWidth="2.2"><path d="M44.5 27q4.5 3.5 9 0"/><path d="M69.8 27q4.5 3.5 9 0"/></g></svg>}</span><span className="app-title">{(headerContext||productName)&&<strong>{headerContext?.[0]||productName}</strong>}<small>{headerContext?.[1]||t("brand."+product)}</small></span></Link><div className="app-header-actions">{sharedHeader?<HeaderControls/>:<>{!legacyHeader&&!isFortuneDomain()&&<CrewFeatureMenu/>}<LanguageSwitcher/>{headerAction}</>} </div></div></header>}
  <main id="crew-main-content" tabIndex={-1} key={location.pathname} className="shell page page-enter" data-primary-route={/^\/(?:adventure|explore|notes|learn|me)?\/*$/.test(location.pathname)?"true":undefined}>{children||<Outlet/>}</main>
  {fortuneHome?<footer className="fortune-home-footer"><span>© Koolo · Fortune</span><div className="fortune-home-footer-tools"><LanguageSwitcher/><a href="mailto:cs@koolo.app">{t("contact.label")}</a><Link to={"/feedback?from="+encodeURIComponent(location.pathname)}>{t("contact.feedback")}</Link>{!isFortuneDomain()&&<><CrewFeatureMenu/><OptionalWidgetBoundary><Suspense fallback={null}><CrewInstallEntry/></Suspense></OptionalWidgetBoundary></>}</div></footer>:hideContactFooter?null:<footer className="crew-contact-footer shell" aria-label={t("contact.region")}>
   <span>{t("contact.label")}</span>
   <a href="mailto:cs@koolo.app">cs@koolo.app</a>
    {location.pathname==="/"&&<Link to="/features">{i18n.resolvedLanguage==="zh-TW"?"功能介紹":"Explore features"}</Link>}
   <Link className="crew-contact-feedback" to={"/feedback?from="+encodeURIComponent(location.pathname)}>{t("contact.feedback")}</Link>
   {!isFortuneDomain()&&<OptionalWidgetBoundary><Suspense fallback={null}><CrewInstallEntry/></Suspense></OptionalWidgetBoundary>}
  </footer>}
 </>;
}
/** Stable destinations shared by both responsive navigations. Product pages do not
 * supply their own bottom tabs. One data source prevents the phone and desktop
 * destinations from drifting apart. */
const NAV_SECTIONS=[
 {id:"home",to:"/",icon:"nav-home"},
 {id:"notes",to:"/notes",icon:"sticky-note"},
 {id:"learn",to:"/learn",icon:"graduation"},
 {id:"me",to:"/me",icon:"profile"}
] as const;
function navDestination(item:(typeof NAV_SECTIONS)[number],portalPreview:boolean){
 void portalPreview;
 return item.to;
}
function navIcon(item:(typeof NAV_SECTIONS)[number]){return item.icon}

/** Single mobile dock on every regular Crew page, independent of product themes. */
export function MobileBottomNav({active,hiddenOnMobile=false,portalPreview=false,dark=false}:{active:CrewSection;hiddenOnMobile?:boolean;portalPreview?:boolean;dark?:boolean}){
 const {t}=useTranslation("common");
 const index=Math.max(0,CREW_SECTIONS.indexOf(active)),pill=useRef<HTMLSpanElement>(null),previous=useRef(index);
 useEffect(()=>{
  const from=previous.current;previous.current=index;
  const node=pill.current;
  if(!node||from===index||!node.animate||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const column=node.parentElement!.clientWidth/4,stretch=1+Math.abs(index-from)*.85;
  node.animate([
   {transform:`translateX(${from*column}px) scaleX(1)`},
   {transform:`translateX(${Math.min(from,index)*column}px) scaleX(${stretch})`,offset:.42},
   {transform:`translateX(${index*column}px) scaleX(1)`}
  ],{duration:420,easing:"cubic-bezier(.3,1.15,.4,1)"});
 },[index]);
 return <nav className={"crew-mobile-dock"+(hiddenOnMobile?" crew-mobile-dock--immersive":"")}
  aria-label={t("nav.label")} data-active={active} data-preview={portalPreview} data-surface={dark?"dark":"light"}>
  <div className="crew-mobile-dock-inner" style={{"--nav-index":index} as React.CSSProperties}>
   <span ref={pill} className="crew-dock-pill" aria-hidden="true" style={{transform:`translateX(calc(var(--nav-index)*25cqw))`}}/>
   {NAV_SECTIONS.map(item=><Link key={item.id} to={navDestination(item,portalPreview)}
    className={"crew-mobile-dock-item "+(active===item.id?"active":"")}
    aria-current={active===item.id?"page":undefined} onClick={event=>{const icon=event.currentTarget.querySelector<HTMLElement>(".crew-mobile-dock-icon");if(icon){icon.classList.remove("is-popping");void icon.offsetWidth;icon.classList.add("is-popping")}if(active!==item.id)void import("../lib/haptics").then(({haptics})=>haptics.tap())}}>
    <span className="crew-mobile-dock-icon"><Icon name={navIcon(item)}/></span>
    <span className="crew-mobile-dock-label">{t("nav."+item.id)}</span>
   </Link>)}
  </div>
 </nav>;
}
/** Desktop retains the four-item global rail and SSG-required class. */
export function GlobalNav({active,mobileImmersive=false,portalPreview=false}:{active:CrewSection;mobileImmersive?:boolean;portalPreview?:boolean}){
 const {t}=useTranslation("common");
 const index=CREW_SECTIONS.indexOf(active),pathname=useLocation().pathname,dark=portalPreview&&/^\/(?:portal)?\/*$/.test(pathname);
 return <>
  <nav className="global-nav" aria-label={t("nav.label")} data-preview={portalPreview}>
   <div className="inner">
    <span className="nav-indicator" aria-hidden="true" data-inactive={index<0?"true":"false"}
     style={{"--nav-index":Math.max(0,index)} as React.CSSProperties}/>
    {NAV_SECTIONS.map(item=><NavLink key={item.id} to={navDestination(item,portalPreview)} end
     className={"navitem "+(active===item.id?"active":"")}
     aria-current={active===item.id?"page":undefined}>
     <span className="nav-icon"><Icon name={navIcon(item)}/></span><span>{t("nav."+item.id)}</span>
    </NavLink>)}
   </div>
  </nav>
  <MobileBottomNav active={active} hiddenOnMobile={mobileImmersive} portalPreview={portalPreview} dark={dark}/>
 </>;
}
