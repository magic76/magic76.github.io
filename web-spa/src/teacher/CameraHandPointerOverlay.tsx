import{type CameraPointerPoint}from"./cameraHandPointer";

const PALM_LOOP=[0,1,2,5,9,13,17] as const;
const FINGER_SEGMENTS:readonly (readonly [number,number,number])[]=[
 [1,2,.28],[2,3,.24],[3,4,.19],
 [5,6,.24],[6,7,.2],[7,8,.16],
 [9,10,.25],[10,11,.21],[11,12,.17],
 [13,14,.23],[14,15,.19],[15,16,.16],
 [17,18,.2],[18,19,.17],[19,20,.14]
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
 const wrist=skeleton?.[0]??null,palmA=skeleton?.[5]??null,palmMid=skeleton?.[9]??null,palmB=skeleton?.[17]??null;
 const palmPx=palmA&&palmB?Math.max(42,Math.min(220,Math.hypot(palmA.x-palmB.x,palmA.y-palmB.y))):92;
 const palmPoints=skeleton?PALM_LOOP.map(i=>skeleton[i]).filter((p):p is CameraPointerPoint=>Boolean(p)):[];
 const palmPath=smoothClosedPath(palmPoints);
 const palmPad=Math.max(10,Math.min(34,palmPx*.21));
 const segments=skeleton?FINGER_SEGMENTS.flatMap(([a,b,factor])=>{
  const from=skeleton[a],to=skeleton[b];
  return from&&to?[{key:`${a}-${b}`,x1:from.x,y1:from.y,x2:to.x,y2:to.y,w:Math.max(9,Math.min(36,palmPx*factor))}]:[];
 }):[];
 // Scale the metaball blur with hand size so finger webs round smoothly at any distance.
 const blur=Number(Math.max(5.5,Math.min(11,palmPx*.085)).toFixed(1));
 const rim=2.4;
 // Quest-style fade from wrist toward upper palm so the lower palm/wrist never shows a hard box edge.
 const fadeStart=wrist??palmMid??{x:0,y:100};
 const fadeEnd=palmMid??palmA??{x:0,y:0};
 return <>
  {skeleton&&(palmPath||segments.length>0)&&<svg className={"camera-hand-skeleton"+(pinching?" is-pinching":"")} aria-hidden="true">
   <defs>
    <filter id="quest-hand-smooth" x="-25%" y="-25%" width="150%" height="150%">
     <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blur"/>
     <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 26 -12"/>
    </filter>
    <linearGradient id="quest-hand-fade" gradientUnits="userSpaceOnUse" x1={fadeStart.x} y1={fadeStart.y} x2={fadeEnd.x} y2={fadeEnd.y}>
     <stop offset="0%" stopColor={pinching?"rgba(134,239,172,0)":"rgba(224,242,254,0)"}/>
     <stop offset="42%" stopColor={pinching?"rgba(134,239,172,0)":"rgba(224,242,254,0)"}/>
     <stop offset="85%" stopColor={pinching?"rgba(134,239,172,0.92)":"rgba(224,242,254,0.88)"}/>
     <stop offset="100%" stopColor={pinching?"rgba(134,239,172,0.96)":"rgba(224,242,254,0.92)"}/>
    </linearGradient>
    <mask id="quest-hand-outline-mask" className="camera-hand-outline-mask" maskUnits="userSpaceOnUse">
     <g filter="url(#quest-hand-smooth)">
      {palmPath&&<path d={palmPath} fill="#fff" stroke="#fff" strokeWidth={palmPad+rim*2} strokeLinejoin="round" strokeLinecap="round"/>}
      {segments.map(s=><line key={`o-${s.key}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#fff" strokeWidth={s.w+rim*2} strokeLinecap="round"/>)}
     </g>
     <g filter="url(#quest-hand-smooth)">
      {palmPath&&<path d={palmPath} fill="#000" stroke="#000" strokeWidth={palmPad} strokeLinejoin="round" strokeLinecap="round"/>}
      {segments.map(s=><line key={`i-${s.key}`} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#000" strokeWidth={s.w} strokeLinecap="round"/>)}
     </g>
    </mask>
   </defs>
   <rect className="camera-hand-outline" width="100%" height="100%" fill="url(#quest-hand-fade)" mask="url(#quest-hand-outline-mask)"/>
  </svg>}
  <div className="camera-hand-targets" aria-label={targetsLabel}>
   <button ref={node=>onTargetRef("look",node)} type="button" className={"camera-hand-target camera-hand-target-look"+(target==="look"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("look")}} aria-label={lookLabel} title={lookLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span>{lookLabel}</span></button>
   <button ref={node=>onTargetRef("speak",node)} type="button" className={"camera-hand-target camera-hand-target-speak"+(target==="speak"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("speak")}} aria-label={speakLabel} title={speakLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2m7 9v3m-4 0h8"/></svg><span>{speakLabel}</span></button>
  </div>
  {point&&<span className={"camera-hand-cursor"+(pinching?" is-pinching":"")} style={{left:point.x,top:point.y}} aria-hidden="true"><i/></span>}
  <span className="camera-hand-pointer-status" role="status" aria-live="polite">{status==="loading"?hint:""}</span>
 </>;
}
