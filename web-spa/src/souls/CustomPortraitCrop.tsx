import {useRef,useState,type KeyboardEvent,type PointerEvent} from "react";
import type {Photo} from "./soulData";

export type PortraitFrame={x:number;y:number;zoom:number};
export const centeredPortrait:PortraitFrame={x:0,y:0,zoom:1};
const clamp=(n:number,limit:number)=>Math.max(-limit,Math.min(limit,n));
export function portraitBounds(ratio:number,{x,y,zoom}:PortraitFrame){
 const width=Math.max(1,ratio)*zoom,height=Math.max(1,1/ratio)*zoom;
 return {width,height,x:clamp(x,(width-1)/2),y:clamp(y,(height-1)/2)};
}
function decode(src:string){
 return new Promise<HTMLImageElement>((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("Portrait could not be read"));img.src=src;
 });
}
function drawPortrait(img:HTMLImageElement,size:number,width:number,height:number,x:number,y:number){
 const canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
 ctx.fillStyle="#eee4f9";ctx.fillRect(0,0,size,size);ctx.drawImage(img,x,y,width,height);
 return {image:canvas.toDataURL("image/jpeg",.82),hash:"",color:[]} satisfies Photo;
}
export async function cropPortrait(source:string,frame:PortraitFrame){
 const img=await decode(source),size=640;
 const {width,height,x,y}=portraitBounds(img.naturalWidth/img.naturalHeight,frame);
 return drawPortrait(img,size,size*width,size*height,size*((1-width)/2+x),size*((1-height)/2+y));
}
export async function loadPortrait(file:File){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw Error("Invalid portrait");
 const url=URL.createObjectURL(file);
 try{
  const img=await decode(url),fit=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*fit));canvas.height=Math.max(1,Math.round(img.naturalHeight*fit));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
  ctx.fillStyle="#eee4f9";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",.85);
 }finally{URL.revokeObjectURL(url)}
}

export function CustomPortraitCrop({source,frame,setFrame,disabled,en}:{source:string;frame:PortraitFrame;setFrame:(frame:PortraitFrame)=>void;disabled:boolean;en:boolean}){
 const [ratio,setRatio]=useState(1);
 const drag=useRef<{x:number;y:number;frame:PortraitFrame;size:number}|null>(null);
 const move=(x:number,y:number,zoom=frame.zoom)=>{const b=portraitBounds(ratio,{x,y,zoom});setFrame({x:b.x,y:b.y,zoom})};
 const down=(event:PointerEvent<HTMLDivElement>)=>{
  if(disabled||!event.isPrimary||event.button!==0)return;
  drag.current={x:event.clientX,y:event.clientY,frame,size:event.currentTarget.getBoundingClientRect().width};
  event.currentTarget.setPointerCapture(event.pointerId);
 };
 const pointerMove=(event:PointerEvent<HTMLDivElement>)=>{
  const d=drag.current;if(!event.isPrimary||!d||d.size<=0)return;
  move(d.frame.x+(event.clientX-d.x)/d.size,d.frame.y+(event.clientY-d.y)/d.size,d.frame.zoom);
 };
 const key=(event:KeyboardEvent<HTMLDivElement>)=>{
  if(disabled)return;
  const step=event.shiftKey ? .14 : .035;
  const delta:Record<string,number[]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  const d=delta[event.key];if(d){event.preventDefault();move(frame.x+d[0],frame.y+d[1])}
 };
 const b=portraitBounds(ratio,frame);
 return <div className="custom-portrait-crop">
  <div role="group" aria-label={en?"Portrait position (use arrow keys)":"頭像位置（可用方向鍵）"} tabIndex={disabled?-1:0} className="custom-portrait-frame"
   onKeyDown={key} onPointerDown={down} onPointerMove={pointerMove} onLostPointerCapture={()=>{drag.current=null}}>
   <img src={source} alt="" draggable={false} onLoad={e=>{const image=e.currentTarget;setRatio(image.naturalWidth/image.naturalHeight)}} style={{width:b.width*100+"%",height:b.height*100+"%",left:(.5+b.x-b.width/2)*100+"%",top:(.5+b.y-b.height/2)*100+"%"}}/>
  </div>
  <p>{en?"Drag the photo to reposition it.":"拖曳照片調整位置。"}</p>
  <label>{en?"Zoom":"縮放"}<input type="range" min="1" max="4" step=".01" value={frame.zoom} disabled={disabled} onChange={e=>move(frame.x,frame.y,Number(e.target.value))}/></label>
  <button type="button" disabled={disabled} onClick={()=>setFrame(centeredPortrait)}>{en?"Reset crop":"重設裁切"}</button>
 </div>;
}
