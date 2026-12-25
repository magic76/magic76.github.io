import i18n from "i18next";
import {initReactI18next} from "react-i18next";
import {loadInternationalLearningCopy} from "./internationalLearningCopy";
import {normalizeUiLocale,resolveInitialUiLocale,UI_LOCALES,UI_LOCALE_KEY,localeFromPublicPath} from "./localeCatalog";
export {normalizeUiLocale,UI_LOCALES,UI_LOCALE_KEY,SEO_PRIORITY_LOCALES,PUBLISHED_SEO_LOCALES} from "./localeCatalog";
export type {UiLocale} from "./localeCatalog";

import zhCommon from "./locales/zh-TW/common.json";
import zhHome from "./locales/zh-TW/home.json";
import zhSettings from "./locales/zh-TW/settings.json";
import zhFriends from "./locales/zh-TW/friends.json";
import zhTeacher from "./locales/zh-TW/teacher.json";

function initialLocale(){
 if(typeof window==="undefined")return "zh-TW";
 let saved:string|null=null;
 try{saved=localStorage.getItem(UI_LOCALE_KEY)}catch{/* Restricted storage must not block first paint. */}
 return resolveInitialUiLocale({
  pathname:window.location.pathname,
  storedLocale:saved
 });
}
// Keep only the home/shared Traditional Chinese catalogs in the entry.
// Other languages and product catalogs use the same cached dynamic loader.
// These five catalogs are already statically imported. Exclude them from the
// dynamic graph so Rolldown need not create lazy-entry wrappers for eager data.
const bundledZhBase={common:zhCommon,home:zhHome,settings:zhSettings,teacher:zhTeacher,friends:zhFriends};
const localeImports=import.meta.glob(["./locales/*/{common,home,settings,teacher,friends,story,fortune}.json","!./locales/zh-TW/{common,home,settings,teacher,friends}.json"],{import:"default"});
const homeNamespaces=["common","home","settings","teacher","friends"] as const;
const namespaceNames=[...homeNamespaces,"story","fortune"] as const;
type BaseNamespace=typeof namespaceNames[number];
const loadingLocales=new Map<string,Promise<void>>();
const fullBaseLoads=new Map<string,Promise<void>>();
function baseLocales(locale:string){return locale==="zh-TW"?["zh-TW"]:locale==="en"?["en","zh-TW"]:[locale,"en","zh-TW"]}
function loadBaseBundle(locale:string,namespace:BaseNamespace):Promise<void>{
 if(i18n.hasResourceBundle(locale,namespace))return Promise.resolve();
 // Restore an explicitly removed eager bundle from the same in-memory source.
 if(locale==="zh-TW"&&namespace!=="story"&&namespace!=="fortune"){
  i18n.addResourceBundle(locale,namespace,bundledZhBase[namespace],true,true);
  return Promise.resolve();
 }
 const id=locale+"/"+namespace;
 const cached=loadingLocales.get(id);
 if(cached)return cached;
 const load=localeImports["./locales/"+id+".json"];
 if(!load)return Promise.reject(new Error("Missing locale resource: "+id));
 const pending=load().then(bundle=>{i18n.addResourceBundle(locale,namespace,bundle,true,true)}).catch(error=>{loadingLocales.delete(id);throw error});
 loadingLocales.set(id,pending);
 return pending;
}
function loadBaseLocale(locale:string,homeOnly:boolean):Promise<void>{
 const namespaces=homeOnly?homeNamespaces:namespaceNames;
 return Promise.all(baseLocales(locale).flatMap(language=>namespaces.map(namespace=>loadBaseBundle(language,namespace)))).then(()=>{});
}
/** Stable promise for Suspense; normal primary navigation is warmed after home paint. */
export function pendingProductCatalogs():Promise<void>|undefined{
 const locale=normalizeUiLocale(i18n.language)||"zh-TW";
 if(baseLocales(locale).every(language=>namespaceNames.every(ns=>i18n.hasResourceBundle(language,ns))))return;
 const cached=fullBaseLoads.get(locale);
 if(cached)return cached;
 const pending=loadBaseLocale(locale,false).catch(error=>{fullBaseLoads.delete(locale);throw error});
 fullBaseLoads.set(locale,pending);
 return pending;
}
export function warmProductCatalogs(){return pendingProductCatalogs()??Promise.resolve()}
/** Primary hubs and Teacher voice entry routes use the shared base namespaces. Other routes retain their
 * existing product coverage until their cross-product dependencies are audited. */
export function usesSharedBaseCatalogs(pathname:string):boolean{
 const path=pathname.replace(/\/+$/,"")||"/";
 return path==="/"||path==="/learn"||path==="/learn/plan"||path==="/chat"||path==="/adventure"||path==="/explore"||path==="/me"||path==="/teacher/live"||path==="/teacher/pronunciation"||path==="/features"||path==="/portal"||path==="/first-sentence"||path==="/start";
}
function initialHomeRoute(){
 if(typeof window==="undefined")return true;
 const pathname=window.location.pathname;
 if(pathname.startsWith("/crew-app/")||/^\/tv\/app(?:\/|$)/.test(pathname)||import.meta.env.MODE==="tv-compat")return usesSharedBaseCatalogs(window.location.hash.slice(1).split("?")[0]||"/");
 const path=localeFromPublicPath(pathname)?pathname.replace(/^\/[^/]+/,""):pathname;
 return usesSharedBaseCatalogs(path);
}
// Route-scoped catalogs (every locale, zh-TW and en included) stay out of the
// entry bundle. Routes await loadUiNamespace() inside their lazy() import, so
// the strings exist before the first render and raw keys never flash.
const routeNamespaceImports=import.meta.glob("./locales/*/{games,mate,lesson,voice,fortuneReport,fortuneDaily,feedback}.json",{import:"default"});
export type RouteNamespace="games"|"mate"|"lesson"|"voice"|"fortuneReport"|"fortuneDaily"|"feedback"|"homePhoto"|"photoNoteClass";
const wantedRouteNamespaces=new Set<RouteNamespace>();
const loadingRouteNamespaces=new Map<string,Promise<void>>();
function loadRouteBundle(locale:string,namespace:RouteNamespace):Promise<void>{
 const id=locale+"/"+namespace;
 const cached=loadingRouteNamespaces.get(id);
 if(cached)return cached;
 // Photo copy is shared by the home and friend routes, not the browser entry.
 const load=namespace==="homePhoto"?()=>import("./homePhotoCatalog").then(m=>m.loadHomePhotoCatalog(locale)):namespace==="photoNoteClass"?()=>import("./homePhotoCatalog").then(m=>m.loadPhotoNoteClassCatalog(locale)):routeNamespaceImports["./locales/"+id+".json"];
 if(!load)return Promise.resolve();
 const promise=load().then(bundle=>{i18n.addResourceBundle(locale,namespace,bundle,true,true)});
 loadingRouteNamespaces.set(id,promise);
 return promise.catch(error=>{loadingRouteNamespaces.delete(id);throw error});
}
function loadRouteNamespaces(locale:string,namespaces:Iterable<RouteNamespace>):Promise<void>{
 // Beta locales fall back to English, so their English catalog loads too.
 const locales=locale==="zh-TW"?["zh-TW"]:locale==="en"?["en"]:[locale,"en"];
 return Promise.all([...namespaces].flatMap(namespace=>locales.map(l=>loadRouteBundle(l,namespace)))).then(()=>{});
}
/** True when the active locale (and its English fallback) has this route catalog. */
export function routeNamespaceReady(namespace:RouteNamespace):boolean{
 const locale=normalizeUiLocale(i18n.language)||"zh-TW";
 return i18n.hasResourceBundle(locale,namespace)&&(locale==="zh-TW"||locale==="en"||i18n.hasResourceBundle("en",namespace));
}
export function loadUiNamespace(namespace:RouteNamespace):Promise<void>{
 wantedRouteNamespaces.add(namespace);
 return loadRouteNamespaces(normalizeUiLocale(i18n.language)||"zh-TW",[namespace]);
}
export function loadUiLocale(locale:string,homeOnly=false):Promise<void>{
 if(!UI_LOCALES.includes(locale as (typeof UI_LOCALES)[number]))return Promise.resolve();
 return Promise.all([loadBaseLocale(locale,homeOnly),loadRouteNamespaces(locale,wantedRouteNamespaces),loadInternationalLearningCopy(locale)]).then(()=>{});
}
const activeLocale=initialLocale();
void i18n.use(initReactI18next).init({
 lng:activeLocale,
 // Missing product strings fall back to English without changing learning language.
 fallbackLng:{"zh-TW":["zh-TW"],default:["en","zh-TW"]},
 supportedLngs:[...UI_LOCALES],
 ns:["common","home","settings","teacher","friends","story","fortune"],
 defaultNS:"common",
 resources:{
  "zh-TW":bundledZhBase
 },
 interpolation:{escapeValue:false},
 // Route pages call useTranslation(["lesson","teacher"]) etc.; look keys up in every listed namespace.
 react:{useSuspense:false,nsMode:"fallback"},
 initImmediate:false
});
function applyLocale(language:string){
 const locale=normalizeUiLocale(language)||"zh-TW";
 if(typeof document!=="undefined")document.documentElement.lang=locale;
 // Only explicit selections in LanguageSwitcher persist; direct links must not override the user\'s saved preference.
}
i18n.on("languageChanged",applyLocale);
applyLocale(i18n.language);
// Browser entry waits for the selected locale before mounting, preventing
// an English flash while keeping all other locales out of the initial JS.
export let uiLocaleFailedToLoad=false;
// The first i18next init contains only zh-TW. Adding async bundles does not
// refresh resolvedLanguage, so select the loaded locale before hydrateRoot,
// exactly as ssg-entry does before prerendering.
export const localeResourcesReady=loadUiLocale(activeLocale,initialHomeRoute()).then(async()=>{
 await i18n.changeLanguage(activeLocale);
}).catch(error=>{
 uiLocaleFailedToLoad=true;
 console.warn("Crew UI locale could not load; falling back to English",error);
 return loadUiLocale("en",initialHomeRoute()).then(()=>i18n.changeLanguage("en")).catch(()=>i18n.changeLanguage("zh-TW")).then(()=>{});
});
if(typeof window!=="undefined"){
 window.addEventListener("storage",event=>{
  if(event.key!==UI_LOCALE_KEY)return;
  const next=normalizeUiLocale(event.newValue);
  if(next&&next!==i18n.language&&(window.location.pathname.startsWith("/crew-app/")||import.meta.env.MODE==="tv-compat"))void loadUiLocale(next).then(()=>i18n.changeLanguage(next));
 });
}
export default i18n;
