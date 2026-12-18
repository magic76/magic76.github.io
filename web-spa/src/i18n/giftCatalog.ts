// Do not put the gift locale lookup in the eager browser entry.
const catalogs=import.meta.glob("./locales/*/gifts.json",{import:"default"});
export function loadGiftCatalog(locale:string){
 const load=catalogs["./locales/"+locale+"/gifts.json"];
 if(!load)return Promise.reject(new Error("Missing gift resource: "+locale));
 return load();
}
