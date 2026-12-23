// Keep locale-specific photo copy and its import graph out of the eager shell.
const catalogs=import.meta.glob("./locales/*/homePhoto.json",{import:"default"});
const photoNoteCatalogs=import.meta.glob("./locales/*/photoNoteClass.json",{import:"default"});
export function loadHomePhotoCatalog(locale:string){
 const load=catalogs["./locales/"+locale+"/homePhoto.json"];
 if(!load)return Promise.reject(new Error("Missing home photo resource: "+locale));
 return load();
}

export function loadPhotoNoteClassCatalog(locale:string){
 const load=photoNoteCatalogs["./locales/"+locale+"/photoNoteClass.json"];
 if(!load)return Promise.reject(new Error("Missing photo note resource: "+locale));
 return load();
}
