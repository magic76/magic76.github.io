import {useEffect,useRef} from "react";
import type {ReturnTypeOfLive} from "../live/types";

type Props={
 motion?:boolean;
 phase?:string;
 observe?:ReturnTypeOfLive["observeOutputLevel"];
 onReady?:(ready:boolean)=>void;
};

export function VoiceOrb({motion=true,phase,observe,onReady}:Props){
 const canvas=useRef<HTMLCanvasElement>(null);
 const mode=useRef(phase);
 const call=phase!==undefined;
 useEffect(()=>{mode.current=phase},[phase]);
 useEffect(()=>{
  const el=canvas.current;
  if(!el||!window.WebGL2RenderingContext||!window.IntersectionObserver)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  if(!motion||!reduced.addEventListener){delete el.dataset.rendered;el.style.visibility="hidden";onReady?.(false);return}
  let visible=false,active=false,disposed=false,frame=0,last=0,time=0,level=0,energy=0,inward=0;
  let yaw=0,pitch=0,x=0,y=0,age=10,pointer:number|null=null,startX=0,startY=0;
  let renderer:ReturnType<typeof import("./renderOrb").renderOrb>;
  let stopMeter:(()=>void)|undefined;
  const tick=(now:number)=>{
   frame=requestAnimationFrame(tick);
   if(now-last<1000/30||!renderer)return;
   const dt=Math.min(.1,(now-last)/1000);
   last=now;
   time+=dt*(mode.current==="waiting"?3:1);
   age+=dt;
   energy+=((mode.current==="replying"?level:0)-energy)*.38;
   inward+=((mode.current==="recording"?1:0)-inward)*.14;
   renderer.draw(time,yaw,pitch,energy,x,y,age,inward,call);
  };
  const stop=()=>{
   active=false;
   cancelAnimationFrame(frame);frame=0;
   stopMeter?.();
   stopMeter=undefined;
   level=0;
  };
  const sync=()=>{
   if(disposed||!visible||document.hidden||reduced.matches){
    stop();
    delete el.dataset.rendered;el.style.visibility="hidden";
    onReady?.(false);
    return;
   }
   if(active)return;
   active=true;
   void import("./renderOrb").then(({renderOrb})=>{
    if(!active||disposed||frame)return;
    renderer??=renderOrb(el);
    if(!renderer)return;
    el.style.visibility="visible";
    if(call)el.dataset.rendered="true";
    onReady?.(true);
    stopMeter=observe?.(value=>{level=value});
    frame=requestAnimationFrame(tick);
   }).catch(()=>{if(!disposed){stop();delete el.dataset.rendered;el.style.visibility="hidden";onReady?.(false)}});
  };
  const observer=new IntersectionObserver(([entry])=>{if(disposed)return;visible=entry.isIntersecting;sync()});
  const down=(event:PointerEvent)=>{
   if(!event.isPrimary||event.button!==0)return;
   const rect=el.getBoundingClientRect();
   x=2*(event.clientX-rect.left)/rect.width-1;
   y=1-2*(event.clientY-rect.top)/rect.height;
   age=0;
   pointer=event.pointerId;
   startX=event.clientX;
   startY=event.clientY;
   el.setPointerCapture(pointer);
  };
  const move=(event:PointerEvent)=>{
   if(pointer!==event.pointerId)return;
   yaw+=(event.clientX-startX)*.018;
   pitch+=(event.clientY-startY)*.018;
   startX=event.clientX;
   startY=event.clientY;
  };
  const release=()=>{pointer=null};
  const lost=()=>{disposed=true;sync()};
  observer.observe(el);
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",sync);
  el.addEventListener("webglcontextlost",lost);
  el.addEventListener("pointerdown",down);
  el.addEventListener("pointermove",move);
  el.addEventListener("lostpointercapture",release);
  return()=>{
   disposed=true;
   stop();
   renderer?.dispose();
   observer.disconnect();
   document.removeEventListener("visibilitychange",sync);
   reduced.removeEventListener("change",sync);
   el.removeEventListener("webglcontextlost",lost);
   el.removeEventListener("pointerdown",down);
   el.removeEventListener("pointermove",move);
   el.removeEventListener("lostpointercapture",release);
  };
 },[motion,call,observe,onReady]);
 const size=call?160:384;
 return <canvas ref={canvas} width={size} height={size} aria-hidden="true" style={{visibility:"hidden",position:"absolute",width:call?"128%":"80%",height:"auto",left:call?"-14%":"10%",top:"50%",transform:"translateY(-50%)",pointerEvents:call?"none":"auto",touchAction:"pan-y pinch-zoom",borderRadius:"50%",zIndex:call?-1:0}}/>;
}
