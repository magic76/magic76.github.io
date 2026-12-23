let shared:MediaStream|null=null;
export function setSharedCamera(stream:MediaStream|null){shared=stream}
export function sharedCamera(){return shared&&shared.getVideoTracks().some(track=>track.readyState==="live")?shared:null}
let snapshot="";
export function setCameraSnapshot(value:string){snapshot=value}
export function cameraSnapshot(){return snapshot}
