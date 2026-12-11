import {useEffect,type ReactNode} from "react";
import {observePrimaryNavigation,finishPrimaryNavigation,schedulePrimaryRouteWarmup} from "../runtime/primaryNavigation";
import {warmAdjacentPrimaryRoutes,type PrimaryTab} from "./primaryRouteWarmup";
import "./crewSections.css";

// Shared shell: no destination-specific components or lesson catalog imports.
export function SectionFrame({section,children}:{section:"chat"|"adventure"|"learn"|"explore"|"me";children:ReactNode}){
 useEffect(()=>{
  if(section==="explore"||section==="chat")return; // Legacy SEO landing is not a primary tab.
  observePrimaryNavigation();
  finishPrimaryNavigation("/"+section);
  if(import.meta.env.MODE==="tv-compat")return;
  return schedulePrimaryRouteWarmup(()=>warmAdjacentPrimaryRoutes(("/"+section) as PrimaryTab),"/"+section);
 },[section]);
 return <div className={"crew-section-hub crew-section-"+section}>{children}</div>;
}
