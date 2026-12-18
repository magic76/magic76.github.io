// Hardware lens helpers for the textbook camera: optical zoom and tap-to-refocus when the
// device/browser exposes them. Every call is defensive: unsupported browsers simply no-op.
type Range={min:number;max:number;step?:number};
type Caps={zoom?:Range;focusMode?:string[]};
export type LensInfo={hardwareZoom:boolean;maxZoom:number;focusModes:string[]};
const trackOf=(stream:MediaStream|null)=>stream?.getVideoTracks?.()[0]||null;
function capsOf(track:MediaStreamTrack|null):Caps|null{
 try{return (track?.getCapabilities?.() as Caps|undefined)||null}catch{return null}
}
export function readLensInfo(stream:MediaStream|null):LensInfo{
 const caps=capsOf(trackOf(stream)),zoom=caps?.zoom;
 const hardwareZoom=!!zoom&&typeof zoom.max==="number"&&zoom.max>(zoom.min??1);
 return{hardwareZoom,maxZoom:hardwareZoom?Math.max(1,Math.min(3,zoom!.max)):3,focusModes:Array.isArray(caps?.focusMode)?caps!.focusMode!:[]};
}
// Returns true when the hardware accepted the zoom (caller then skips digital scaling/cropping).
export async function applyHardwareZoom(stream:MediaStream|null,zoom:number){
 const track=trackOf(stream),caps=capsOf(track)?.zoom;
 if(!track||!caps||!(caps.max>(caps.min??1)))return false;
 // Never exceed the UI ceiling (maxZoom is capped at 3x) even if a caller asks for more.
 const value=Math.max(caps.min??1,Math.min(caps.max,3,zoom));
 try{await track.applyConstraints({advanced:[{zoom:value}] as unknown as MediaTrackConstraintSet[]});return true}
 catch{return false}
}
export async function refocusLens(stream:MediaStream|null,modes:string[]){
 const track=trackOf(stream);
 if(!track||!modes.includes("single-shot"))return false;
 try{
  await track.applyConstraints({advanced:[{focusMode:"single-shot"}] as unknown as MediaTrackConstraintSet[]});
  if(modes.includes("continuous"))window.setTimeout(()=>{track.applyConstraints({advanced:[{focusMode:"continuous"}] as unknown as MediaTrackConstraintSet[]}).catch(()=>{})},900);
  return true;
 }catch{return false}
}
