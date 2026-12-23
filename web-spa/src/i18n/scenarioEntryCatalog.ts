import i18n from "i18next";
import {normalizeUiLocale} from "./localeCatalog";

const catalogs=import.meta.glob("./locales/*/scenarioEntry.json",{import:"default"});
const loaded=new Map<string,Promise<void>>();

/** Load scenario copy on the Learn route, then expose it through the teacher namespace. */
export function loadScenarioEntryCopy(locale:string):Promise<void>{
 const code=normalizeUiLocale(locale)||"zh-TW",cached=loaded.get(code);
 if(cached)return cached;
 const load=catalogs[`./locales/${code}/scenarioEntry.json`];
 if(!load)return Promise.reject(new Error("Missing scenario entry locale: "+code));
 const pending=load().then(copy=>{i18n.addResourceBundle(code,"teacher",{scenarioEntry:copy},true,true)}).catch(error=>{loaded.delete(code);throw error});
 loaded.set(code,pending);
 return pending;
}
