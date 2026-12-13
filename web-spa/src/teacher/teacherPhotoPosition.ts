type Point={x:number;y:number};
type Bounds={left:number;top:number;right:number;bottom:number};

export function clampTeacherPhoto(point:Point,bounds:Bounds,size:number):Point{
 return {x:Math.max(bounds.left,Math.min(point.x,bounds.right-size)),y:Math.max(bounds.top,Math.min(point.y,bounds.bottom-size))};
}

/** Touch taps also work when a browser suppresses the first compatibility click after a drag. */
function bindPhotoButton(button:HTMLButtonElement,activate:()=>void){
 let touch:{id:number;x:number;y:number}|null=null,skipClick=false;
 function begin(id:number,x:number,y:number,touch:boolean){
  const rect=panel.getBoundingClientRect();
  drag={id,dx:x-rect.left,dy:y-rect.top,touch};
  panel.dataset.dragging="true";
 }
 function finish(){
  const active=drag;drag=null;delete panel.dataset.dragging;
  if(active&&!active.touch&&image.hasPointerCapture(active.id))image.releasePointerCapture(active.id);
 }
 // Mouse and pen capture on the actual image. Touch uses its own non-passive
 // listeners so native scrolling, long-press and compatibility clicks cannot
 // steal the gesture before pointer capture is established.
 function down(event:PointerEvent){
  if(event.pointerType==="touch"||!event.isPrimary||event.button!==0||drag)return;
  event.preventDefault();event.stopPropagation();
  begin(event.pointerId,event.clientX,event.clientY,false);
  image.setPointerCapture(event.pointerId);
 }
 function moving(event:PointerEvent){
  if(drag?.touch||drag?.id!==event.pointerId)return;
  event.preventDefault();event.stopPropagation();
  place({x:event.clientX-drag.dx,y:event.clientY-drag.dy});
 }
 function end(event:PointerEvent){
  if(drag?.touch||drag?.id!==event.pointerId)return;
  event.stopPropagation();finish();
 }
 function touchStart(event:TouchEvent){
  event.preventDefault();event.stopPropagation();
  if(drag||event.touches.length!==1)return;
  const t=event.changedTouches[0];
  if(t)begin(t.identifier,t.clientX,t.clientY,true);
 }
 function touchMove(event:TouchEvent){
  event.preventDefault();event.stopPropagation();
  if(!drag?.touch)return;
  const t=Array.from(event.changedTouches).find(t=>t.identifier===drag?.id);
  if(t)place({x:t.clientX-drag.dx,y:t.clientY-drag.dy});
 }
 function touchEnd(event:TouchEvent){
  event.preventDefault();event.stopPropagation();
  if(drag?.touch&&Array.from(event.changedTouches).some(t=>t.identifier===drag?.id))finish();
 }
 function suppressNative(event:Event){event.preventDefault();event.stopPropagation()}
 function keys(event:KeyboardEvent){
  const steps:Record<string,Point>={ArrowLeft:{x:-24,y:0},ArrowRight:{x:24,y:0},ArrowUp:{x:0,y:-24},ArrowDown:{x:0,y:24}};
  const step=steps[event.key];
  if(!step||!point)return;
  event.preventDefault();event.stopPropagation();place({x:point.x+step.x,y:point.y+step.y});
 }
 const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(layout):null;
 for(const el of [header,stage,...controls])if(el)observer?.observe(el);
 window.addEventListener("resize",layout);viewport?.addEventListener("resize",layout);viewport?.addEventListener("scroll",layout);
 image.addEventListener("pointerdown",down);image.addEventListener("pointermove",moving);
 image.addEventListener("pointerup",end);image.addEventListener("pointercancel",end);image.addEventListener("lostpointercapture",end);
 image.addEventListener("touchstart",touchStart,{passive:false});image.addEventListener("touchmove",touchMove,{passive:false});
 image.addEventListener("touchend",touchEnd,{passive:false});image.addEventListener("touchcancel",touchEnd,{passive:false});
 image.addEventListener("contextmenu",suppressNative);image.addEventListener("dragstart",suppressNative);
 const unbindDismiss=bindPhotoButton(dismiss,onClose);
 panel.addEventListener("keydown",keys);
 layout();
 return ()=>{
  observer?.disconnect();window.removeEventListener("resize",layout);viewport?.removeEventListener("resize",layout);viewport?.removeEventListener("scroll",layout);
  image.removeEventListener("pointerdown",down);image.removeEventListener("pointermove",moving);
  image.removeEventListener("pointerup",end);image.removeEventListener("pointercancel",end);image.removeEventListener("lostpointercapture",end);
  image.removeEventListener("touchstart",touchStart);image.removeEventListener("touchmove",touchMove);
  image.removeEventListener("touchend",touchEnd);image.removeEventListener("touchcancel",touchEnd);
  image.removeEventListener("contextmenu",suppressNative);image.removeEventListener("dragstart",suppressNative);
  unbindDismiss();panel.removeEventListener("keydown",keys);finish();
 };
}
