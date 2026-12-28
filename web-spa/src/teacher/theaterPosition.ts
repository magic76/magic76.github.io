import type {EnglishScenario} from "./englishScenarios";

const key="koolo.theater.position";
export function theaterPosition(scenarios:readonly EnglishScenario[]){
 try{
  const saved=JSON.parse(sessionStorage.getItem(key)||"null");
  const index=scenarios.findIndex(s=>s.slug===saved?.slug);
  if(index>=0&&Number.isInteger(saved.line)&&saved.line>=0&&saved.line<scenarios[index].lines.length){
   return {index,line:saved.line as number};
  }
 }catch{/* Storage is optional in private browsing. */}
 return null;
}

export function rememberTheater(slug:string,line:number){
 try{sessionStorage.setItem(key,JSON.stringify({slug,line}))}catch{/* Playback works without storage. */}
}
