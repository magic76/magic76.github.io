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
