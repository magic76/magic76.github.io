import {loadUiNamespace} from "../i18n";

// Only adjacent destinations are warmed. Import expressions stay route-local lazy.
const neighbors={
 "/":["/chat","/learn"],
 "/chat":["/","/learn"],
 "/learn":["/chat","/explore"],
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
export function warmAdjacentPrimaryRoutes(path:PrimaryTab){
 return Promise.all(primaryRouteWarmupTargets(path).map(target=>loadRoute[target]()));
}
