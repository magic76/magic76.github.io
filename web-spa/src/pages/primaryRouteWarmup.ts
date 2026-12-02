import {loadUiNamespace} from "../i18n";

// Only adjacent destinations are warmed. Import expressions stay route-local lazy.
const neighbors={
 "/":["/learn","/chat"],
 "/chat":["/","/learn"],
 "/learn":["/","/chat","/explore"],
 "/explore":["/learn","/me"],
 "/me":["/explore","/"]
} as const;
export type PrimaryTab=keyof typeof neighbors;
export function primaryRouteWarmupTargets(path:PrimaryTab):readonly string[]{return neighbors[path]}
const loadRoute:Record<string,()=>Promise<unknown>>={
 "/":()=>import("./HomePage"),
 "/chat":()=>import("./ChatSectionPage"),
 "/learn":()=>Promise.all([import("./LearnSectionPage"),loadUiNamespace("lesson")]),
 "/explore":()=>import("./ExploreSectionPage"),
 "/me":()=>import("./MeSectionPage")
};
export async function warmAdjacentPrimaryRoutes(path:PrimaryTab){
 const targets=primaryRouteWarmupTargets(path);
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
