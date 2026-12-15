import {VoiceOrb} from "../components/VoiceOrb";
import {useEffect,useRef,useState} from "react";
import {portalCurveFrame} from "./portalMesh";

/** Only the curved glass layers update, never the portal or its navigation. */
function GlassCurves({motion}:{motion:boolean}){
 const [frame,setFrame]=useState(()=>portalCurveFrame(0));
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
    setFrame(portalCurveFrame(elapsed.current));
   }
   handle=window.requestAnimationFrame(tick);
  };
  const sync=()=>{stop();if(!media.matches)handle=window.requestAnimationFrame(tick)};
  sync();
  if(typeof media.addEventListener==="function"){
   media.addEventListener("change",sync);
   return()=>{stop();media.removeEventListener("change",sync)};
  }
  media.addListener(sync);
  return()=>{stop();media.removeListener(sync)};
 },[motion]);
 return <g className="vp-orb-breath">
  <path d={frame[0].outerPath} fill="url(#vp-orb-body)"/>
  <path className="vp-orb-mist" d={frame[0].outerPath} fill="url(#vp-core-mist)"/>
  {frame.map(layer=><g key={layer.id}>
   <path d={layer.bandPath} fill="url(#vp-glass-band)" fillRule="evenodd" opacity={layer.id===1?".7":".86"}/>
   <path d={layer.outerPath} fill="none" stroke="url(#vp-edge-refraction)" strokeWidth="3.4" opacity={layer.id===0?".62":".32"}/>
   <path d={layer.outerPath} className="vp-orb-glass-rim" fill="none" stroke="url(#vp-glass-rim)" strokeWidth={layer.id===0?"1.5":".85"} opacity={layer.id===0?".8":".48"}/>
   <path d={layer.innerPath} fill="none" stroke="url(#vp-glass-reflection)" strokeWidth=".7" opacity=".44"/>
  </g>)}
  <g fill="none" strokeLinecap="round" aria-hidden="true">
   <path className="vp-orb-specular" d={frame[0].outerPath} pathLength="100" stroke="url(#vp-specular-sweep)" strokeWidth="2.5"/>
   <path className="vp-orb-specular vp-orb-specular-secondary" d={frame[1].innerPath} pathLength="100" stroke="url(#vp-specular-sweep)" strokeWidth="1.25"/>
  </g>
  <g className="vp-orb-shimmer" aria-hidden="true">
   {[0,1,2].map((id)=>{
    const [x,y]=frame[id].outer[(id*7+3)%20];
    return <circle key={id} cx={x} cy={y} r={id===0?"1.5":"1"} fill="url(#vp-pearl-point)"/>;
   })}
  </g>
 </g>;
}
export function VoicePortalOrb({motion}:{motion:boolean}){
 const [ready,setReady]=useState(false);
 return <><svg className="vp-orb" viewBox="0 0 360 320" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id="vp-orb-halo"><stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity=".04"/><stop className="vp-orb-secondary" offset=".54" stopColor="#be9cf8" stopOpacity=".19"/><stop className="vp-orb-primary" offset=".72" stopColor="#83e7f2" stopOpacity=".11"/><stop offset="1" stopColor="#151832" stopOpacity="0"/></radialGradient>
   <radialGradient id="vp-orb-body" cx="50%" cy="47%" r="54%">
    <stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity=".025"/>
    <stop className="vp-orb-secondary" offset=".48" stopColor="#be9cf8" stopOpacity=".045"/>
    <stop className="vp-orb-depth" offset=".76" stopColor="#283b79" stopOpacity=".13"/>
    <stop className="vp-orb-primary" offset=".94" stopColor="#83e7f2" stopOpacity=".12"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity=".18"/>
   </radialGradient>
   <linearGradient id="vp-glass-rim" x1="12%" y1="0%" x2="88%" y2="100%">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".9"/>
    <stop className="vp-orb-primary" offset=".22" stopColor="#83e7f2" stopOpacity=".76"/>
    <stop className="vp-orb-secondary" offset=".48" stopColor="#be9cf8" stopOpacity=".16"/>
    <stop className="vp-orb-secondary" offset=".76" stopColor="#be9cf8" stopOpacity=".65"/>
    <stop className="vp-orb-pearl" offset="1" stopColor="#e0faff" stopOpacity=".85"/>
   </linearGradient>
   <linearGradient id="vp-glass-band" x1="75" y1="75" x2="280" y2="245" gradientUnits="userSpaceOnUse">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".32"/>
    <stop className="vp-orb-primary" offset=".26" stopColor="#83e7f2" stopOpacity=".27"/>
    <stop className="vp-orb-secondary" offset=".52" stopColor="#be9cf8" stopOpacity=".055"/>
    <stop className="vp-orb-secondary" offset=".75" stopColor="#be9cf8" stopOpacity=".23"/>
    <stop className="vp-orb-pearl" offset="1" stopColor="#e0faff" stopOpacity=".34"/>
   </linearGradient>
   <linearGradient id="vp-glass-reflection" x1="0%" y1="100%" x2="100%" y2="0%">
    <stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity="0"/>
    <stop className="vp-orb-pearl" offset=".42" stopColor="#e0faff" stopOpacity=".88"/>
    <stop className="vp-orb-pearl" offset=".67" stopColor="#e0faff" stopOpacity=".38"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity="0"/>
   </linearGradient>
   <radialGradient id="vp-core-mist" cx="35%" cy="30%" r="60%">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".065"/>
    <stop className="vp-orb-primary" offset=".35" stopColor="#83e7f2" stopOpacity=".04"/>
    <stop className="vp-orb-secondary" offset=".7" stopColor="#be9cf8" stopOpacity=".018"/>
    <stop className="vp-orb-secondary" offset="1" stopColor="#be9cf8" stopOpacity="0"/>
   </radialGradient>
   <linearGradient id="vp-edge-refraction" x1="8%" y1="0%" x2="92%" y2="100%">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".52"/>
    <stop className="vp-orb-primary" offset=".23" stopColor="#83e7f2" stopOpacity=".32"/>
    <stop className="vp-orb-depth" offset=".48" stopColor="#283b79" stopOpacity=".08"/>
    <stop className="vp-orb-secondary" offset=".76" stopColor="#be9cf8" stopOpacity=".39"/>
    <stop className="vp-orb-pearl" offset="1" stopColor="#e0faff" stopOpacity=".48"/>
   </linearGradient>
   <linearGradient id="vp-specular-sweep" x1="10%" y1="0%" x2="90%" y2="100%">
    <stop className="vp-orb-primary" stopColor="#83e7f2" stopOpacity=".35"/>
    <stop className="vp-orb-pearl" offset=".28" stopColor="#e0faff" stopOpacity=".96"/>
    <stop className="vp-orb-secondary" offset=".58" stopColor="#be9cf8" stopOpacity=".35"/>
    <stop className="vp-orb-pearl" offset="1" stopColor="#e0faff" stopOpacity=".8"/>
   </linearGradient>
   <radialGradient id="vp-pearl-point">
    <stop className="vp-orb-pearl" stopColor="#e0faff" stopOpacity=".9"/>
    <stop className="vp-orb-primary" offset="1" stopColor="#83e7f2" stopOpacity="0"/>
   </radialGradient>
   <linearGradient id="vp-orb-ring" x1="0" y1=".15" x2="1" y2=".85"><stop className="vp-orb-primary" stopColor="#5ce8ff"/><stop offset=".5" stopColor="#686bbb" stopOpacity=".22"/><stop className="vp-orb-secondary" offset="1" stopColor="#d99aff"/></linearGradient>
  </defs>
  <ellipse cx="180" cy="160" rx="178" ry="158" fill="url(#vp-orb-halo)"/>
  <g fill="none" stroke="url(#vp-orb-ring)">
   <ellipse cx="180" cy="160" rx="145" ry="88" transform="rotate(27 180 160)" strokeWidth="1.2" opacity=".3"/>
   <g className="vp-orb-track"><ellipse cx="180" cy="160" rx="130" ry="76" strokeWidth="1.4" opacity=".6"/><circle className="vp-orb-point" cx="180" cy="84" r="3" fill="#a8faff" stroke="none"/><circle cx="180" cy="236" r="2" fill="#e2a7ff" stroke="none"/></g>
   <ellipse cx="180" cy="160" rx="162" ry="53" transform="rotate(-13 180 160)" strokeWidth="1" opacity=".24"/>
  </g>
  {!ready&&<GlassCurves motion={motion}/>}
  <g className="vp-orb-orbit" fill="none" stroke="url(#vp-orb-ring)">
   <ellipse cx="180" cy="160" rx="164" ry="55" strokeWidth="1.6" opacity=".72"/>
   <circle className="vp-orb-point" cx="344" cy="160" r="3.2" fill="#e7c0ff" stroke="none"/><circle cx="16" cy="160" r="2.3" fill="#83eeff" stroke="none"/>
  </g>
 </svg><VoiceOrb motion={motion} onReady={setReady}/></>;
}
