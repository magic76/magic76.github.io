let shared:MediaStream|null=null;
let element:HTMLVideoElement|null=null;
let home:HTMLElement|null=null;
export function setSharedCamera(stream:MediaStream|null){shared=stream}
export function sharedCamera(){return shared&&shared.getVideoTracks().some(track=>track.readyState==="live")?shared:null}
export function registerOrbVideo(video:HTMLVideoElement|null,parent:HTMLElement|null){element=video;home=parent}
export function orbVideoElement(){return element}
export function moveOrbVideoTo(stage:HTMLElement){if(element&&element.parentElement!==stage)stage.prepend(element);return element}
export function returnOrbVideo(){if(element){element.className="vp-home-orb-live";element.dataset.live="false";if(home&&element.parentElement!==home)home.prepend(element)}}
