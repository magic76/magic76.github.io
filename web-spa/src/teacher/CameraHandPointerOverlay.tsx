import{type CameraPointerPoint}from"./cameraHandPointer";

const PALM_LOOP=[0,1,2,5,9,13,17] as const;
const FINGER_SEGMENTS:readonly (readonly [number,number,number])[]=[
 [1,2,.28],[2,3,.24],[3,4,.2],
 [5,6,.25],[6,7,.21],[7,8,.17],
 [9,10,.26],[10,11,.22],[11,12,.18],
 [13,14,.24],[14,15,.2],[15,16,.17],
 [17,18,.21],[18,19,.18],[19,20,.15]
];

/** Closed midpoint quadratic Bezier path for an organic, corner-free palm silhouette. */
function smoothClosedPath(points:CameraPointerPoint[]):string{
 if(points.length<3)return "";
 const mid=(a:CameraPointerPoint,b:CameraPointerPoint)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
 const start=mid(points[points.length-1],points[0]);
 let d=`M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
 for(let i=0;i<points.length;i++){
  const p=points[i],next=mid(p,points[(i+1)%points.length]);
  d+=` Q ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
 }
 return d+" Z";
}

type Props={enabled:boolean;point:CameraPointerPoint|null;skeleton?:(CameraPointerPoint|null)[]|null;target:string|null;pinching:boolean;status:string|null;targetsLabel:string;lookLabel:string;speakLabel:string;hint:string;onAction:(target:"look"|"speak")=>void;onTargetRef:(target:"look"|"speak",node:HTMLButtonElement|null)=>void};
export function CameraHandPointerOverlay({enabled,point,skeleton,target,pinching,status,targetsLabel,lookLabel,speakLabel,hint,onAction,onTargetRef}:Props){
 if(!enabled)return null;
 const palmA=skeleton?.[5]??null,palmB=skeleton?.[17]??null;
 const palmPx=palmA&&palmB?Math.max(42,Math.min(220,Math.hypot(palmA.x-palmB.x,palmA.y-palmB.y))):92;
 const palmPoints=skeleton?PALM_LOOP.map(i=>skeleton[i]).filter((p):p is CameraPointerPoint=>Boolean(p)):[];
 const palmPath=smoothClosedPath(palmPoints);
 const segments=skeleton?FINGER_SEGMENTS.flatMap(([a,b,factor])=>{
  const from=skeleton[a],to=skeleton[b];
  return from&&to?[{key:`${a}-${b}`,x1:from.x,y1:from.y,x2:to.x,y2:to.y,w:Math.max(9,Math.min(36,palmPx*factor))}]:[];
 }):[];
 const rim=2.4;
 return <>
  {skeleton&&(palmPath||segments.length>0)&&<svg className={"camera-hand-skeleton"+(pinching?" is-pinching":"")} aria-hidden="true">
   <defs>
    <filter id="quest-hand-smooth" x="-15%" y="-15%" width="130%" height="130%">
     <feGaussianBlur in="SourceGraphic" stdDeviation="3.4" result="blur"/>
     <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11"/>
    </filter>
    <mask id="quest-hand-outline-mask" className="camera-hand-outline-mask" maskUnits="userSpaceOnUse">
     <g filter="url(#quest-hand-smooth)">
      {palmPath&&<path d={palmPath} fill="#fff" stroke="#fff" strokeWidth={rim*2} strokeLinejoin="round"/>}
      {segments.map(s=><line key={`o-${s.key}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#fff" strokeWidth={s.w+rim*2} strokeLinecap="round"/>)}
     </g>
     <g filter="url(#quest-hand-smooth)">
      {palmPath&&<path d={palmPath} fill="#000"/>}
      {segments.map(s=><line key={`i-${s.key}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#000" strokeWidth={s.w} strokeLinecap="round"/>)}
     </g>
    </mask>
   </defs>
   <rect className="camera-hand-outline" width="100%" height="100%" mask="url(#quest-hand-outline-mask)"/>
  </svg>}
  <div className="camera-hand-targets" aria-label={targetsLabel}>
   <button ref={node=>onTargetRef("look",node)} type="button" className={"camera-hand-target camera-hand-target-look"+(target==="look"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("look")}} aria-label={lookLabel} title={lookLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span>{lookLabel}</span></button>
   <button ref={node=>onTargetRef("speak",node)} type="button" className={"camera-hand-target camera-hand-target-speak"+(target==="speak"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("speak")}} aria-label={speakLabel} title={speakLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2m7 9v3m-4 0h8"/></svg><span>{speakLabel}</span></button>
  </div>
  {point&&<span className={"camera-hand-cursor"+(pinching?" is-pinching":"")} style={{left:point.x,top:point.y}} aria-hidden="true"><i/></span>}
  <span className="camera-hand-pointer-status" role="status" aria-live="polite">{status==="loading"?hint:""}</span>
 </>;
}
