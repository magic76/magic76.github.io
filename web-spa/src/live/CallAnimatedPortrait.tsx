import {useEffect,useRef,useState} from "react";
import type {AvatarAudioRef} from "./CallAvatarStage";

type Layer={file:string;order:number;purpose:string};
type Manifest={id:string;width:number;height:number;layers:Layer[];mouth:{pivot:[number,number];maxOpen:number};head:{maxRotation:number;maxTranslation:number};fallback:string};
const root="/assets/characters/";
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));

export default function CallAnimatedPortrait({id,fallback,audio}:{id:string;fallback:string;audio:AvatarAudioRef}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let cancelled=false,frame=0;
  const controller=new AbortController();
  const loaded:ImageBitmap[]=[];
  async function start(){
   try{
    const response=await fetch(root+encodeURIComponent(id)+"/manifest.json",{signal:controller.signal});
    if(!response.ok)throw Error("manifest unavailable");
    const manifest=await response.json() as Manifest;
    if(manifest.id!==id||!Array.isArray(manifest.layers)||!manifest.layers.length||!manifest.width||!manifest.height)throw Error("invalid manifest");
    const layers=manifest.layers.slice().sort((a,b)=>a.order-b.order);
    const images:ImageBitmap[]=[];
    for(const layer of layers){
     if(!/^[a-z0-9-]+\.webp$/i.test(layer.file))throw Error("invalid layer");
     const path=root+encodeURIComponent(id)+"/layers/"+layer.file;
     const res=await fetch(path,{signal:controller.signal});
     if(!res.ok)throw Error("missing layer");
     const image=await createImageBitmap(await res.blob());
     if(cancelled){image.close();return}
     loaded.push(image);images.push(image);
     if(image.width!==manifest.width||image.height!==manifest.height)throw Error("layer size mismatch");
    }
    if(cancelled)return;
    const element=canvas.current,ctx=element?.getContext("2d",{alpha:true});
    if(!element||!ctx)throw Error("canvas unavailable");
    element.width=manifest.width;element.height=manifest.height;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let smooth=0,started=performance.now(),last=started;
    const draw=(now:number)=>{
     if(cancelled)return;
     const dt=clamp((now-last)/1000,0,0.05);last=now;
     const target=motion||!Number.isFinite(audio.current)?0:clamp(audio.current,0,1);
     smooth+=(target-smooth)*(1-Math.exp(-dt*(target>smooth?20:12)));
     const t=(now-started)/1000;
     const blink=motion?0:Math.max(0,1-Math.abs((t%4.7-4.45)/0.11));
     const sway=motion?0:Math.sin(t*0.6)*clamp(manifest.head.maxRotation,0,2)*Math.PI/180;
     const drift=motion?0:Math.sin(t*0.42)*clamp(manifest.head.maxTranslation,0,5);
     ctx.clearRect(0,0,element.width,element.height);
     ctx.save();ctx.translate(element.width/2+drift,element.height/2);ctx.rotate(sway);ctx.translate(-element.width/2,-element.height/2);
     layers.forEach((layer,i)=>{
      ctx.save();
      if(layer.purpose==="mouth-lower"||layer.purpose==="mouth-upper"){
       const [x,y]=manifest.mouth.pivot;
       const opening=clamp(smooth*manifest.mouth.maxOpen,0,Math.min(manifest.mouth.maxOpen,16));
       ctx.translate(x,y);
       ctx.scale(1,1+opening/100);
       ctx.translate(-x,-y+ (layer.purpose==="mouth-lower"?opening:-opening*0.2));
      }else if(layer.purpose==="eyes")ctx.globalAlpha=1-blink;
      else if(layer.purpose==="hair-front"&&!motion)ctx.translate(Math.sin(t*1.25)*1.5,0);
      else if(layer.purpose==="body"&&!motion)ctx.translate(0,Math.sin(t*1.6)*1.2);
      ctx.drawImage(images[i],0,0,element.width,element.height);ctx.restore();
     });
     ctx.restore();
     frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    setReady(true);
   }catch{loaded.splice(0).forEach(image=>image.close());if(!cancelled)setReady(false)}
  }
  void start();
  return()=>{cancelled=true;controller.abort();cancelAnimationFrame(frame);loaded.forEach(image=>image.close())};
 },[id,audio]);
 return <>{!ready&&<img src={fallback} alt="" />}<canvas ref={canvas} aria-hidden="true" style={{display:ready?"block":"none"}} /></>;
}
