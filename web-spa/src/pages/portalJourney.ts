import {useCallback} from "react";
import {useLocation,useNavigate,type NavigateOptions} from "react-router-dom";
/** A scoped return marker, never an arbitrary redirect. */
export type PortalMode="free"|"course"|"scenario"|"reading";
export function readPortalMode(state:unknown):PortalMode|null{
 if(!state||typeof state!=="object")return null;
 const mode=(state as {portalMode?:unknown}).portalMode;
 return mode==="free"||mode==="course"||mode==="scenario"||mode==="reading"?mode:null;
}
export function portalState(mode:PortalMode|null){
 return mode?{portalMode:mode}:undefined;
}

/** Only the normal call-exit destinations are redirected. Other routes, including
 * grammar scroll restoration and fortune, preserve their original behavior.
 * Replace the completed call entry so browser/Android Back cannot reopen it.
 * The call remains responsible for stopping, recording and settling exactly once. */
export function usePortalNavigate(){
 const navigate=useNavigate(),mode=readPortalMode(useLocation().state);
 return useCallback((to:string,options?:NavigateOptions)=>{
  if(mode&&!options?.state&&(to==="/learn"||to==="/learn/plan"||to==="/teacher/course")){
   return navigate("/",{...options,replace:true,state:portalState(mode)});
  }
  return navigate(to,{...options,replace:true});
 },[navigate,mode]);
}
