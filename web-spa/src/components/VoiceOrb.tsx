import {useEffect,useRef} from "react";
import type {ReturnTypeOfLive} from "../live/types";

type Props={
 motion?:boolean;
 phase?:string;
 observe?:ReturnTypeOfLive["observeOutputLevel"];
 observeInput?:ReturnTypeOfLive["observeInputLevel"];
 onReady?:(ready:boolean)=>void;
};

export function VoiceOrb({motion=true,phase,observe,observeInput,onReady}:Props){
 const canvas=useRef<HTMLCanvasElement>(null);
 const mode=useRef(phase);
 const call=phase!==undefined;
 useEffect(()=>{mode.current=phase},[phase]);
 useEffect(()=>{
  const el=canvas.current;
  if(!el||!window.WebGL2RenderingContext||!window.IntersectionObserver)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  if(!motion||!reduced.addEventListener){el.style.visibility="hidden";onReady?.(false);return}
  let visible=false,active=false,disposed=false,frame=0,last=0,time=0,level=0,input=0,energy=0,inward=0,thinking=0,reply=0;
  let yaw=0,pitch=0,x=0,y=0,age=10,pointer:number|null=null,startX=0,startY=0;
  let renderer:ReturnType<typeof import("./renderOrb").renderOrb>;
  let stopInput:(()=>void)|undefined;
  let stopMeter:(()=>void)|undefined;
  const tick=(now:number)=>{
   frame=requestAnimationFrame(tick);
   if(now-last<1000/30||!renderer)return;
   const dt=Math.min(.1,(now-last)/1000);
   last=now;
   time+=dt*(mode.current==="waiting"?3:1);
   age+=dt;
   energy+=((mode.current==="replying"?level:mode.current==="recording"?input:0)-energy)*.38;
   const step=dt/.25;
   const fade=(value:number,phase:string)=>mode.current===phase?Math.min(1,value+step):Math.max(0,value-step);
   inward=fade(inward,"recording");
   thinking=fade(thinking,"waiting");
   reply=fade(reply,"replying");
   renderer.draw(time,yaw,pitch,energy,x,y,age,inward,call,thinking,reply);
  };
  const stop=()=>{
   active=false;
   cancelAnimationFrame(frame);frame=0;
   stopInput?.();
   stopInput=undefined;
   input=0;
   stopMeter?.();
   stopMeter=undefined;
   level=0;
  };
  const sync=()=>{
   if(disposed||!visible||document.hidden||reduced.matches){
    stop();
    el.style.visibility="hidden";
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
    onReady?.(true);
    stopInput=observeInput?.(value=>{input=value});
    stopMeter=observe?.(value=>{level=value});
    frame=requestAnimationFrame(tick);
   }).catch(()=>{if(!disposed){stop();el.style.visibility="hidden";onReady?.(false)}});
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
 },[motion,call,observe,observeInput,onReady]);
 const size=call?160:384;
 return <canvas ref={canvas} width={size} height={size} aria-hidden="true" style={{visibility:"hidden",position:"absolute",width:call?"128%":"80%",height:"auto",left:call?"-14%":"10%",top:"50%",transform:"translateY(-50%)",pointerEvents:call?"none":"auto",touchAction:"pan-y pinch-zoom",borderRadius:"50%",zIndex:call?-1:0}}/>;
}
