import{CAMERA_HAND_CONNECTIONS,type CameraPointerPoint}from"./cameraHandPointer";

const PALM_LOOP=[0,1,2,5,9,13,17] as const;
const FINGER_SEGMENTS:readonly (readonly [number,number,number])[]=[
 // [from, to, thicknessFactor relative to palm width]
 [1,2,.26],[2,3,.22],[3,4,.18],
 [5,6,.23],[6,7,.19],[7,8,.15],
 [9,10,.24],[10,11,.2],[11,12,.16],
 [13,14,.22],[14,15,.18],[15,16,.15],
 [17,18,.19],[18,19,.16],[19,20,.13]
];
const TIPS=new Set([4,8,12,16,20]);

type Props={enabled:boolean;point:CameraPointerPoint|null;skeleton?:(CameraPointerPoint|null)[]|null;target:string|null;pinching:boolean;status:string|null;targetsLabel:string;lookLabel:string;speakLabel:string;hint:string;onAction:(target:"look"|"speak")=>void;onTargetRef:(target:"look"|"speak",node:HTMLButtonElement|null)=>void};
export function CameraHandPointerOverlay({enabled,point,skeleton,target,pinching,status,targetsLabel,lookLabel,speakLabel,hint,onAction,onTargetRef}:Props){
 if(!enabled)return null;
 const thumb=skeleton?.[4]??null,indexTip=skeleton?.[8]??null;
 const palmA=skeleton?.[5]??null,palmB=skeleton?.[17]??null;
 const palmPx=palmA&&palmB?Math.max(42,Math.min(220,Math.hypot(palmA.x-palmB.x,palmA.y-palmB.y))):92;
 const palmPoints=skeleton?PALM_LOOP.map(i=>skeleton[i]).filter((p):p is CameraPointerPoint=>Boolean(p)):[];
 const pinchMid=thumb&&indexTip?{x:(thumb.x+indexTip.x)/2,y:(thumb.y+indexTip.y)/2}:null;
 return <>
  {skeleton&&<svg className={"camera-hand-skeleton"+(pinching?" is-pinching":"")} aria-hidden="true">
   <defs>
    <linearGradient id="quest-hand-fill" x1="0" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor="rgba(186,230,253,0.42)"/>
     <stop offset="100%" stopColor="rgba(56,189,248,0.18)"/>
    </linearGradient>
    <linearGradient id="quest-hand-pinch-fill" x1="0" y1="0" x2="0" y2="1">
     <stop offset="0%" stopColor="rgba(167,243,208,0.52)"/>
     <stop offset="100%" stopColor="rgba(52,211,153,0.24)"/>
    </linearGradient>
   </defs>
   {palmPoints.length>=4&&<polygon className="camera-hand-palm" points={palmPoints.map(p=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} fill={pinching?"url(#quest-hand-pinch-fill)":"url(#quest-hand-fill)"}/>}
   {FINGER_SEGMENTS.map(([a,b,factor])=>{
    const from=skeleton[a],to=skeleton[b];
    if(!from||!to)return null;
    const width=Math.max(8,Math.min(34,palmPx*factor));
    return <g key={`seg-${a}-${b}`}>
     <line className="camera-hand-finger-rim" x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={width+3.2}/>
     <line className="camera-hand-bone" x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={width}/>
    </g>;
   })}
   {CAMERA_HAND_CONNECTIONS.map(([a,b])=>{
    const from=skeleton[a],to=skeleton[b];
    if(!from||!to)return null;
    return <line key={`wire-${a}-${b}`} className="camera-hand-wire" x1={from.x} y1={from.y} x2={to.x} y2={to.y}/>;
   })}
   {thumb&&indexTip&&<line className={"camera-hand-pinch-line"+(pinching?" is-pinching":"")} x1={thumb.x} y1={thumb.y} x2={indexTip.x} y2={indexTip.y}/>}
   {pinchMid&&<circle className={"camera-hand-pinch-halo"+(pinching?" is-pinching":"")} cx={pinchMid.x} cy={pinchMid.y} r={pinching?11:6}/>}
   {skeleton.map((joint,index)=>{
    if(!joint)return null;
    const isPinchTip=index===4||index===8,isTip=TIPS.has(index);
    return <circle key={index} className={"camera-hand-joint"+(isPinchTip?" is-tip":isTip?" is-fingertip":"")+(isPinchTip&&pinching?" is-pinching":"")} cx={joint.x} cy={joint.y} r={isPinchTip?5:isTip?3.6:2.2}/>;
   })}
  </svg>}
  <div className="camera-hand-targets" aria-label={targetsLabel}>
   <button ref={node=>onTargetRef("look",node)} type="button" className={"camera-hand-target camera-hand-target-look"+(target==="look"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("look")}} aria-label={lookLabel} title={lookLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span>{lookLabel}</span></button>
   <button ref={node=>onTargetRef("speak",node)} type="button" className={"camera-hand-target camera-hand-target-speak"+(target==="speak"?" is-hovered":"")} onClick={event=>{event.stopPropagation();onAction("speak")}} aria-label={speakLabel} title={speakLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2m7 9v3m-4 0h8"/></svg><span>{speakLabel}</span></button>
  </div>
  {point&&<span className={"camera-hand-cursor"+(pinching?" is-pinching":"")} style={{left:point.x,top:point.y}} aria-hidden="true"><i/></span>}
  <span className="camera-hand-pointer-status" role="status" aria-live="polite">{status==="loading"?hint:""}</span>
 </>;
}
