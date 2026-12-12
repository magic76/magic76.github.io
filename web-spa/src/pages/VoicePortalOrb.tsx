import {useEffect,useRef,useState} from "react";
import {portalMeshFrame} from "./portalMesh";

/** Only the small mesh updates, never the whole portal or its navigation. */
function GlassMesh({motion}:{motion:boolean}){
 const [frame,setFrame]=useState(()=>portalMeshFrame(0));
 const elapsed=useRef(0);
 useEffect(()=>{
  if(!motion)return;
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  let handle:number|null=null,previous:number|null=null;
  const stop=()=>{if(handle!==null)window.cancelAnimationFrame(handle);handle=null;previous=null};
  const tick=(now:number)=>{
   if(previous===null)previous=now;
   if(now-previous>=1000/30){
    elapsed.current+=Math.min(now-previous,100)/1000;
    previous=now;
    setFrame(portalMeshFrame(elapsed.current));
   }
   handle=window.requestAnimationFrame(tick);
  };
  const sync=()=>{stop();if(!media.matches)handle=window.requestAnimationFrame(tick)};
  sync();media.addEventListener("change",sync);
  return()=>{stop();media.removeEventListener("change",sync)};
 },[motion]);
 return <g className="vp-orb-breath">
  <polygon points={frame.outline} fill="url(#vp-orb-body)"/>
  {frame.facets.map(face=><polygon key={face.id} points={face.points} fill="url(#vp-glass-face)" fillOpacity={face.fillOpacity} stroke="url(#vp-glass-reflection)" strokeOpacity={face.edgeOpacity} strokeWidth=".85" strokeLinejoin="round"/>)}
  <polygon className="vp-orb-glass-rim" points={frame.outline} fill="none" stroke="url(#vp-glass-rim)" strokeWidth="1.6" strokeLinejoin="round"/>
 </g>;
}
export function VoicePortalOrb({motion}:{motion:boolean}){
 return <svg className="vp-orb" viewBox="0 0 360 320" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id="vp-orb-halo"><stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity=".04"/><stop className="vp-orb-secondary" offset=".54" stopColor="#be9cf8" stopOpacity=".19"/><stop className="vp-orb-primary" offset=".72" stopColor="#83e7f2" stopOpacity=".11"/><stop offset="1" stopColor="#151832" stopOpacity="0"/></radialGradient>
   <radialGradient id="vp-orb-body" cx="50%" cy="47%" r="54%">
    <stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity=".025"/>
    <stop className="vp-orb-secondary" offset=".48" stopColor="#be9cf8" stopOpacity=".045"/>
    <stop className="vp-orb-depth" offset=".76" stopColor="#283b79" stopOpacity=".13"/>
    <stop className="vp-orb-primary" offset=".94" stopColor="#83e7f2" stopOpacity=".25"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity=".48"/>
   </radialGradient>
   <linearGradient id="vp-glass-rim" x1="12%" y1="0%" x2="88%" y2="100%">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".9"/>
    <stop className="vp-orb-primary" offset=".22" stopColor="#83e7f2" stopOpacity=".76"/>
    <stop className="vp-orb-secondary" offset=".48" stopColor="#be9cf8" stopOpacity=".16"/>
    <stop className="vp-orb-secondary" offset=".76" stopColor="#be9cf8" stopOpacity=".65"/>
    <stop className="vp-orb-pearl" offset="1" stopColor="#e0faff" stopOpacity=".85"/>
   </linearGradient>
   <linearGradient id="vp-glass-face" x1="90" y1="65" x2="270" y2="255" gradientUnits="userSpaceOnUse">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".21"/>
    <stop className="vp-orb-primary" offset=".26" stopColor="#83e7f2" stopOpacity=".16"/>
    <stop className="vp-orb-secondary" offset=".52" stopColor="#be9cf8" stopOpacity=".045"/>
    <stop className="vp-orb-primary" offset=".75" stopColor="#83e7f2" stopOpacity=".12"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity=".29"/>
   </linearGradient>
   <linearGradient id="vp-glass-reflection" x1="0%" y1="100%" x2="100%" y2="0%">
    <stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity="0"/>
    <stop className="vp-orb-pearl" offset=".42" stopColor="#e0faff" stopOpacity=".88"/>
    <stop className="vp-orb-pearl" offset=".67" stopColor="#e0faff" stopOpacity=".38"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity="0"/>
   </linearGradient>
   <linearGradient id="vp-orb-ring" x1="0" y1=".15" x2="1" y2=".85"><stop className="vp-orb-primary" stopColor="#5ce8ff"/><stop offset=".5" stopColor="#686bbb" stopOpacity=".22"/><stop className="vp-orb-secondary" offset="1" stopColor="#d99aff"/></linearGradient>
  </defs>
  <ellipse cx="180" cy="160" rx="178" ry="158" fill="url(#vp-orb-halo)"/>
  <g fill="none" stroke="url(#vp-orb-ring)">
   <circle cx="180" cy="160" r="139" strokeWidth="1.2" opacity=".3"/>
   <g className="vp-orb-track"><circle cx="180" cy="160" r="126" strokeWidth="1.4" opacity=".6"/><circle className="vp-orb-point" cx="180" cy="34" r="3" fill="#a8faff" stroke="none"/><circle cx="180" cy="286" r="2" fill="#e2a7ff" stroke="none"/></g>
   <ellipse cx="180" cy="160" rx="162" ry="53" transform="rotate(-13 180 160)" strokeWidth="1" opacity=".24"/>
  </g>
  <GlassMesh motion={motion}/>
  <g className="vp-orb-orbit" fill="none" stroke="url(#vp-orb-ring)">
   <ellipse cx="180" cy="160" rx="164" ry="55" strokeWidth="1.6" opacity=".72"/>
   <circle className="vp-orb-point" cx="344" cy="160" r="3.2" fill="#e7c0ff" stroke="none"/><circle cx="16" cy="160" r="2.3" fill="#83eeff" stroke="none"/>
  </g>
 </svg>;
}
