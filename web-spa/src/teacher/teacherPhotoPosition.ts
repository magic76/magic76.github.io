type Point={x:number;y:number};
type Bounds={left:number;top:number;right:number;bottom:number};

export function clampTeacherPhoto(point:Point,bounds:Bounds,size:number):Point{
 return {x:Math.max(bounds.left,Math.min(point.x,bounds.right-size)),y:Math.max(bounds.top,Math.min(point.y,bounds.bottom-size))};
}

/** Mount only while the ordinary teacher photo is open. No global pointer listeners. */
export function attachTeacherPhoto(layer:HTMLElement,panel:HTMLElement,move:HTMLButtonElement){
 const viewport=window.visualViewport;
 const header=document.querySelector<HTMLElement>(".teacher-call-header");
 const controls=Array.from(document.querySelectorAll<HTMLElement>(".teacher-call-voice-dock,.friend-call-primary,.call-composer-switch-row,.friend-phone-keyboard,.friend-unified-composer"));
 const stage=document.querySelector(".teacher-live-stage");
 let bounds:Bounds={left:0,top:0,right:0,bottom:0},size=0,point:Point|null=null,corner=0;
 let drag:{id:number;dx:number;dy:number}|null=null;
 function place(next:Point){
  point=clampTeacherPhoto(next,bounds,size);
  panel.style.left=point.x+"px";panel.style.top=point.y+"px";
 }
 function layout(){
  const x=viewport?.offsetLeft??0,y=viewport?.offsetTop??0,w=viewport?.width??window.innerWidth,h=viewport?.height??window.innerHeight;
  const padding=getComputedStyle(layer),inset=(value:string)=>parseFloat(value)||8;
  const top=y+inset(padding.paddingTop),bottom=y+h-inset(padding.paddingBottom);
  bounds={left:x+inset(padding.paddingLeft),top:Math.max(top,(header?.getBoundingClientRect().bottom??top)+8),right:x+w-inset(padding.paddingRight),bottom};
  for(const el of controls){
   const r=el.getBoundingClientRect();
   if(r.width>0&&r.height>0&&r.bottom>bounds.top&&r.top<bottom)bounds.bottom=Math.min(bounds.bottom,r.top-8);
  }
  size=Math.max(0,Math.min(160,w*.38,h*.32,bounds.right-bounds.left,bounds.bottom-bounds.top));
  panel.style.width=size+"px";panel.style.height=size+"px";
  panel.style.visibility=size>=88?"visible":"hidden";
  place(point??{x:bounds.left,y:bounds.top});
 }
 function down(event:PointerEvent){
  if(!event.isPrimary||event.button!==0||drag||(event.target instanceof Element&&event.target.closest("button")))return;
  event.preventDefault();event.stopPropagation();
  const rect=panel.getBoundingClientRect();
  drag={id:event.pointerId,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
  panel.setPointerCapture(event.pointerId);panel.dataset.dragging="true";
 }
 function moving(event:PointerEvent){
  if(drag?.id!==event.pointerId)return;
  event.preventDefault();event.stopPropagation();
  place({x:event.clientX-drag.dx,y:event.clientY-drag.dy});
 }
 function end(event:PointerEvent){
  if(drag?.id!==event.pointerId)return;
  event.stopPropagation();drag=null;delete panel.dataset.dragging;
  if(panel.hasPointerCapture(event.pointerId))panel.releasePointerCapture(event.pointerId);
 }
 function stopClick(event:MouseEvent){event.stopPropagation()}
 function nextCorner(){
  corner=(corner+1)%4;
  place({x:corner===1||corner===2?bounds.right-size:bounds.left,y:corner>=2?bounds.bottom-size:bounds.top});
 }
 function keys(event:KeyboardEvent){
  const steps:Record<string,Point>={ArrowLeft:{x:-24,y:0},ArrowRight:{x:24,y:0},ArrowUp:{x:0,y:-24},ArrowDown:{x:0,y:24}};
  const step=steps[event.key];
  if(!step||!point)return;
  event.preventDefault();event.stopPropagation();place({x:point.x+step.x,y:point.y+step.y});
 }
 const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(layout):null;
 for(const el of [header,stage,...controls])if(el)observer?.observe(el);
 window.addEventListener("resize",layout);viewport?.addEventListener("resize",layout);viewport?.addEventListener("scroll",layout);
 panel.addEventListener("pointerdown",down);panel.addEventListener("pointermove",moving);
 panel.addEventListener("pointerup",end);panel.addEventListener("pointercancel",end);panel.addEventListener("lostpointercapture",end);
 panel.addEventListener("click",stopClick);move.addEventListener("click",nextCorner);move.addEventListener("keydown",keys);
 layout();
 return ()=>{
  observer?.disconnect();window.removeEventListener("resize",layout);viewport?.removeEventListener("resize",layout);viewport?.removeEventListener("scroll",layout);
  panel.removeEventListener("pointerdown",down);panel.removeEventListener("pointermove",moving);
  panel.removeEventListener("pointerup",end);panel.removeEventListener("pointercancel",end);panel.removeEventListener("lostpointercapture",end);
  panel.removeEventListener("click",stopClick);move.removeEventListener("click",nextCorner);move.removeEventListener("keydown",keys);
  if(drag&&panel.hasPointerCapture(drag.id))panel.releasePointerCapture(drag.id);
 };
}
