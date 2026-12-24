import {loadUiNamespace} from "../i18n";

// Only adjacent destinations are warmed. Import expressions stay route-local lazy.
const neighbors={
 "/":["/notes","/learn"],
 "/notes":["/","/learn","/me"],
 "/adventure":["/","/notes"],
 "/explore":["/learn","/me","/"],
 "/learn":["/","/notes","/me"],
 "/me":["/notes","/"]
} as const;
export type PrimaryTab=keyof typeof neighbors;
export function primaryRouteWarmupTargets(path:PrimaryTab):readonly string[]{return neighbors[path]}
const loadRoute:Record<string,()=>Promise<unknown>>={
 "/":()=>import("./VoicePortalPage"),
 "/notes":()=>Promise.all([import("./NotesPage"),import("./LearnCollectionWall"),loadUiNamespace("photoNoteClass")]),
 "/explore":()=>import("./ExploreSectionPage"),
 "/adventure":()=>import("./AdventurePage"),
 "/learn":()=>Promise.all([import("./LearnSectionPage"),loadUiNamespace("lesson")]),
 "/me":()=>import("./MeSectionPage")
};
export async function warmAdjacentPrimaryRoutes(path:PrimaryTab){
 const targets=primaryRouteWarmupTargets(path);
 // Browsing lessons does not require the legacy voice scripts. ensureLive()
 // still loads them when a real call starts. Only warm the teacher route on
 // a fast connection, from the already idle-scheduled learning page.
 if(path==="/learn"){
  const connection=(navigator as Navigator&{connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;
  if(!connection?.saveData&&connection?.effectiveType==="4g"&&(connection.downlink??0)>=5){
   void Promise.all([import("../teacher/LivePage"),loadUiNamespace("lesson"),loadUiNamespace("voice")]).catch(()=>{});
  }
 }
 // Prioritize the main learning journey in both directions without blocking other routes on failure.
 if(path==="/"||path==="/learn"){
  const [first,...rest]=targets;
  try{await loadRoute[first]()}catch(error){
   await Promise.allSettled(rest.map(target=>loadRoute[target]()));throw error;
  }
  return Promise.all(rest.map(target=>loadRoute[target]()));
 }
 return Promise.all(targets.map(target=>loadRoute[target]()));
}
