type Props={enabled:boolean;point:{x:number;y:number}|null;target:string|null;pinching:boolean;status:string|null;targetsLabel:string;lookLabel:string;speakLabel:string;hint:string;onAction:(target:"look"|"speak")=>void;onTargetRef:(target:"look"|"speak",node:HTMLButtonElement|null)=>void};
export function CameraHandPointerOverlay({enabled,point,target,pinching,status,targetsLabel,lookLabel,speakLabel,hint,onAction,onTargetRef}:Props){
 if(!enabled)return null;
 return <>
  <div className="camera-hand-targets" aria-label={targetsLabel}>
   <button ref={node=>onTargetRef("look",node)} type="button" className={"camera-hand-target camera-hand-target-look"+(target==="look"?" is-hovered":"")} onClick={()=>onAction("look")} aria-label={lookLabel} title={lookLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span>{lookLabel}</span></button>
   <button ref={node=>onTargetRef("speak",node)} type="button" className={"camera-hand-target camera-hand-target-speak"+(target==="speak"?" is-hovered":"")} onClick={()=>onAction("speak")} aria-label={speakLabel} title={speakLabel}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2m7 9v3m-4 0h8"/></svg><span>{speakLabel}</span></button>
  </div>
  {point&&<span className={"camera-hand-cursor"+(pinching?" is-pinching":"")} style={{left:point.x,top:point.y}} aria-hidden="true"><i/></span>}
  <span className="camera-hand-pointer-status" role="status" aria-live="polite">{status==="loading"?hint:""}</span>
 </>;
}
