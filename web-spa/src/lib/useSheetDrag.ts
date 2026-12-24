import {useCallback,useLayoutEffect,useRef,type RefObject} from "react";
import {haptics} from "./haptics";
import "./sheetDrag.css";

/** Keep motion off the React render path, including during live transcript updates. */
export function useSheetDrag(ref:RefObject<HTMLElement|null>,open:boolean,onClose:()=>void,header:string,always=false){
 const finish=useRef(onClose),exit=useRef<(()=>void)|null>(null);
 useLayoutEffect(()=>{finish.current=onClose});
 useLayoutEffect(()=>{
  const panel=ref.current,grip=panel?.querySelector<HTMLElement>(header);
  if(!open||!panel||!grip||panel.querySelector(".mirror-setup,.mirror-birth-wheel"))return;
  const mobile=matchMedia("(max-width:639px)"),reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const shade=always?panel.parentElement!:panel;
  let frame=0,height=1,y=0,closing=false,pointer=-1,start=0,last=0,speed=0;
  function paint(offset:number){
   y=offset;
   panel!.style.transform=y?"translateY("+y+"px)":"";
   shade.style.setProperty("--sheet-shade",String(Math.max(0,Math.min(1,1-y/height))));
  }
  function animate(stiffness:number,velocity=0){
   cancelAnimationFrame(frame);
   if(reduce.matches){if(closing)finish.current();else paint(0);return}
   let previous=performance.now();
   function tick(now:number){
    let dt=Math.min(48,now-previous)/1000;
    previous=now;
    // Small substeps keep the spring stable even when a frame is missed.
    while(dt>0){
     const step=Math.min(dt,.004);
     velocity+=step*(closing?height*42:-stiffness*y-25*velocity);
     y+=step*velocity;
     dt-=step;
    }
    if(closing&&y>=height){paint(height);finish.current();return}
    if(!closing&&Math.abs(y)<.35&&Math.abs(velocity)<5){paint(0);return}
    paint(y);
    frame=requestAnimationFrame(tick);
   }
   frame=requestAnimationFrame(tick);
  }
  function dismiss(velocity=0){
   if(closing)return;
   closing=true;
   pointer=-1;
   height=panel!.offsetHeight;
   haptics.tap();
   animate(0,Math.max(0,velocity));
  }
  function down(e:PointerEvent){
   if(closing||pointer!==-1||e.button!==0||!e.isPrimary||(e.target as Element).closest("button"))return;
   e.preventDefault();
   grip!.setPointerCapture(e.pointerId);
   cancelAnimationFrame(frame);
   pointer=e.pointerId;
   height=panel!.offsetHeight;
   start=e.clientY-(y<0?y/.32:y);
   last=e.timeStamp;
   speed=0;
  }
  const resist=(delta:number)=>delta<0?delta*.32:delta;
  function move(e:PointerEvent){
   if(e.pointerId!==pointer)return;
   const next=resist(e.clientY-start);
   speed=(next-y)/Math.max(1,e.timeStamp-last);
   last=e.timeStamp;
   paint(next);
  }
  function release(e:PointerEvent){
   if(e.pointerId!==pointer)return;
   const delta=e.clientY-start;
   if(e.type==="pointerup"&&Math.abs(resist(delta)-y)>1)move(e);
   pointer=-1;
   if(e.timeStamp-last>80||e.type!=="pointerup")speed=0;
   const velocity=Math.max(-3000,Math.min(3000,speed*1000));
   if(e.type==="pointerup"&&(y>120||speed>.55))dismiss(velocity);
   else animate(210,velocity);
  }
  function configure(){
   if(closing)return;
   const active=always||mobile.matches;
   panel!.toggleAttribute("data-sheet",active);
   grip!.toggleAttribute("data-grip",active);
   exit.current=active?dismiss:null;
   if(!active){pointer=-1;cancelAnimationFrame(frame);paint(0)}
  }
  configure();
  haptics.tap();
  if(always||mobile.matches){
   height=panel.offsetHeight;
   if(!reduce.matches){paint(height);animate(175,-16*height)}
  }
  const controller=new AbortController(),options={signal:controller.signal};
  mobile.addEventListener("change",configure,options);
  grip.addEventListener("pointerdown",e=>{if(exit.current)down(e)},options);
  grip.addEventListener("pointermove",move,options);
  grip.addEventListener("pointerup",release,options);
  grip.addEventListener("pointercancel",release,options);
  grip.addEventListener("lostpointercapture",release,options);
  return()=>{
   controller.abort();
   cancelAnimationFrame(frame);
   exit.current=null;
   panel.removeAttribute("data-sheet");
   grip.removeAttribute("data-grip");
   panel.style.transform="";
   shade.style.removeProperty("--sheet-shade");
  };
 },[ref,open,header,always]);
 return useCallback(()=>{
  if(exit.current)exit.current();
  else{haptics.tap();finish.current()}
 },[]);
}
