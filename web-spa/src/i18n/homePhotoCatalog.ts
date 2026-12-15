// Keep locale-specific photo copy and its import graph out of the eager shell.
const catalogs=import.meta.glob("./locales/*/homePhoto.json",{import:"default"});
export function loadHomePhotoCatalog(locale:string){
 const load=catalogs["./locales/"+locale+"/homePhoto.json"];
 if(!load)return Promise.reject(new Error("Missing home photo resource: "+locale));
 return load();
}
