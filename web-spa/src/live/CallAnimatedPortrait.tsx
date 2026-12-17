import {useEffect,useRef,useState} from "react";
import type {AvatarAudioRef} from "./CallAvatarStage";

type Layer={file:string;order:number;purpose:string;opacity?:number};
type GenMouth={patch:string;erase:string;x:number;y:number;w:number;h:number;pivot:[number,number];closed?:{patch:string;x:number;y:number;w:number;h:number}};
type Manifest={id:string;assetVersion?:string;width:number;height:number;layers:Layer[];mouth:{pivot:[number,number];cx:number;cornerY:number;cornerX:number;top:number;height:number;maxOpen:number;liftRatio?:number;dropRatio?:number;cavity?:[number,number,number];gen?:GenMouth};head:{cx:number;eyeY:number;maxRotation:number;maxTranslation:number};fallback:string};
const root="/assets/characters/";
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));
// Per-purpose parallax depth for the gentle idle head turn. Face features
// move most, hair and body lag, so the head reads as turning in place
// instead of sliding. Amplitudes are hard-clamped in the draw loop. The
// nose shadow is painted shading, not a protruding feature: at depth 1
// it slid across the face (0.78) and read as a moving pale blob, so it
// stays close to the face depth (LY nose check, 2026-12-17).
const depth:Record<string,number>={"hair-back":0.45,body:0.35,other:0.62,face:0.78,eyes:1,brow:1,nose:0.86,"mouth-upper":1.05,"mouth-lower":1.05,"smile-line":1.05,"hair-front":0.68};

type Loaded={manifest:Manifest;layers:Layer[];images:ImageBitmap[];gen?:{patch:ImageBitmap;erase:ImageBitmap;closed?:ImageBitmap}};
// Loaded layers are cached per character for the page session: expanding,
// collapsing and re-expanding never refetches, and the stage preloads the
// current character while idle so the first tap is usually instant.
const cache=new Map<string,Promise<Loaded>>();
export function preloadAvatar(id:string):Promise<Loaded>{
 const hit=cache.get(id);
 if(hit)return hit;
 const job=(async():Promise<Loaded>=>{
  const response=await fetch(root+encodeURIComponent(id)+"/manifest.json");
  if(!response.ok)throw Error("manifest unavailable");
  const manifest=await response.json() as Manifest;
  if(manifest.id!==id||!Array.isArray(manifest.layers)||!manifest.layers.length||!manifest.width||!manifest.height)throw Error("invalid manifest");
  const layers=manifest.layers.slice().sort((a,b)=>a.order-b.order);
  // Asset WebPs are served with a 4-hour Cache-Control and fixed file
  // names, so a replaced layer/patch would keep showing the stale copy
  // (Olivia mouth frame, 2026-12-17). The manifest itself revalidates
  // (max-age=0); bump assetVersion whenever any asset file changes and
  // every asset URL changes with it.
  const version=typeof manifest.assetVersion==="string"&&/^[a-z0-9-]+$/i.test(manifest.assetVersion)?"?v="+manifest.assetVersion:"";
  const images=await Promise.all(layers.map(async layer=>{
   if(!/^[a-z0-9-]+\.webp$/i.test(layer.file))throw Error("invalid layer");
   const res=await fetch(root+encodeURIComponent(id)+"/layers/"+layer.file+version);
   if(!res.ok)throw Error("missing layer");
   const image=await createImageBitmap(await res.blob());
   if(image.width!==manifest.width||image.height!==manifest.height){image.close();throw Error("layer size mismatch")}
   return image;
  }));
  // Generative open-mouth patch (LY-approved Mia sample v2): lips,
  // teeth and tongue are painted in the generated image, only the
  // mouth region is cut out. Optional: without it the ellipse cavity
  // lens below remains the fallback.
  let gen:Loaded["gen"];
  const g=manifest.mouth.gen;
  if(g&&/^[a-z0-9-]+\.webp$/i.test(g.patch)&&/^[a-z0-9-]+\.webp$/i.test(g.erase)){
   const load=async(file:string)=>{const res=await fetch(root+encodeURIComponent(id)+"/"+file+version);if(!res.ok)throw Error("missing gen mouth");return createImageBitmap(await res.blob())};
   gen={patch:await load(g.patch),erase:await load(g.erase),closed:g.closed&&/^[a-z0-9-]+\.webp$/i.test(g.closed.patch)?await load(g.closed.patch):undefined};
  }
  return {manifest,layers,images,gen};
 })();
 cache.set(id,job);
 job.catch(()=>{if(cache.get(id)===job)cache.delete(id)});
 return job;
}

export default function CallAnimatedPortrait({id,audio}:{id:string;audio:AvatarAudioRef}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [fading,setFading]=useState(false);
 useEffect(()=>{
  let cancelled=false,frame=0;
  const controller=new AbortController();
  async function start(){
   try{
    const {manifest,layers,images,gen}=await preloadAvatar(id);
    if(cancelled)return;
    const element=canvas.current,ctx=element?.getContext("2d",{alpha:true});
    if(!element||!ctx)throw Error("canvas unavailable");
    element.width=manifest.width;element.height=manifest.height;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const {cx,eyeY}=manifest.head,[pivotX,pivotY]=manifest.mouth.pivot;
    void pivotY;
    let smooth=0,stage=0,envelope=0,silence=0,started=performance.now(),last=started;
    const draw=(now:number)=>{
     if(cancelled)return;
     const dt=clamp((now-last)/1000,0,0.05);last=now;
     const target=motion||!Number.isFinite(audio.current)?0:clamp(audio.current,0,1);
     // Mouth envelope (LY 2026-12-17: Emma's mouth moved in jerks, not
     // smoothly). The upstream meter emits an instantaneous RMS level
     // only every 65ms and normal speech sits low on it (~0.05-0.35),
     // so the old single fast follower (attack 22/s) chased each 65ms
     // step and hovered on the crossfade threshold: the mouth flipped
     // between the closed line and a barely-open patch instead of
     // opening per syllable. Fix in the renderer only: expand the
     // usable level range, hold syllable peaks through consonant dips
     // with a decaying envelope, then two cascaded low-pass stages and
     // a slew limit so no 65ms step can move the mouth abruptly.
     // Sustained true silence (pause or interruption, level pinned at
     // zero upstream) decays faster so the mouth still stops promptly.
     silence=target<0.005?silence+dt:0;
     const gained=target>0.02?Math.pow(clamp((target-0.02)/0.55,0,1),0.8):0;
     envelope=Math.max(gained,envelope*Math.exp(-dt*(silence>0.12?9:4.2)));
     stage+=(envelope-stage)*(1-Math.exp(-dt*(envelope>stage?18:10)));
     const before=smooth;
     smooth+=(stage-smooth)*(1-Math.exp(-dt*(stage>smooth?18:10)));
     smooth=before+clamp(smooth-before,-4.5*dt,4.5*dt);
     const t=(now-started)/1000;
     const blinkCycle=t%4.7,eyeOpen=motion?1:blinkCycle>4.34?Math.max(0.07,Math.abs((blinkCycle-4.52)/0.18)):1;
     const u=motion?0:Math.sin(t*0.45)*0.28,v=motion?0:Math.sin(t*0.32+1.2)*0.22;
     const roll=motion?0:Math.sin(t*0.45)*clamp(manifest.head.maxRotation,0,2)*Math.PI/180;
     const bob=motion?0:Math.sin(t*1.6)*1.1,breath=motion?0:Math.sin(t*1.6)*1.4;
     const sway=motion?0:Math.sin(t*1.25)*5-u*16;
     const mouth=clamp(smooth,0,1),open=mouth*clamp(manifest.mouth.maxOpen,0,28);
     ctx.clearRect(0,0,element.width,element.height);
     const drawMouthCavity=()=>{
      if(open<=0.4)return;
      const {cornerX,cornerY}=manifest.mouth,lift=open*(manifest.mouth.liftRatio??0.45),drop=open*(manifest.mouth.dropRatio??0.55);
      const topC=cornerY-2-lift,botC=cornerY+8+drop*1.45,alpha=Math.min(1,open/3);
      // Cavity colour is sampled per character from their lips
      // (manifest mouth.cavity, darkened); the old fixed pale lens
      // read as a frame around every teacher's mouth. The lens tucks
      // under both lips (botC well past the dropped lower lip) and
      // darkens downwards: a lens ending at the lower lip's top edge
      // left a pale skin band above the lower lip when open.
      const cav=manifest.mouth.cavity??[168,102,86];
      const grad=ctx.createLinearGradient(0,cornerY-8,0,cornerY+22);
      grad.addColorStop(0,`rgba(${cav[0]},${cav[1]},${cav[2]},${alpha})`);
      grad.addColorStop(1,`rgba(${Math.round(cav[0]*0.72)},${Math.round(cav[1]*0.72)},${Math.round(cav[2]*0.72)},${alpha})`);
      ctx.beginPath();
      ctx.moveTo(pivotX-cornerX,cornerY);
      ctx.quadraticCurveTo(pivotX,2*topC-cornerY,pivotX+cornerX,cornerY);
      ctx.quadraticCurveTo(pivotX,2*botC-cornerY,pivotX-cornerX,cornerY);
      ctx.closePath();ctx.fillStyle=grad;ctx.fill();
     };
     const drawLip=(image:ImageBitmap,amount:number)=>{
      // Thin vertical strips with a cosine falloff that reaches zero at
      // the mouth corners: corners stay anchored, edge lines stay
      // continuous, and the cavity always meets both lips (no crack).
      const {top,height,cornerX}=manifest.mouth,span=cornerX*1.45,strip=3;
      for(let x=-span;x<span;x+=strip){
       const w=Math.min(strip,span-x),t2=Math.min(1,Math.abs((x+w/2)/span)/0.8);
       const f=Math.pow(Math.cos(t2*Math.PI/2),0.9);
       ctx.drawImage(image,pivotX+x,top,w,height,pivotX+x,top+amount*f,w+0.7,height);
      }
     };
     const genMouth=gen?manifest.mouth.gen:undefined;
     // Crossfade spans a wide mouth range: at the old 0.14 width the
     // closed lips faded in/out whenever the level hovered near it.
     const ramp=(()=>{const x=clamp(mouth/0.30,0,1);return x*x*(3-2*x)})();
     const drawGenMouth=()=>{
      if(!gen||!genMouth)return;
      // Beard-style closed patch (James/Victor, LY 2026-12-17): the
      // reshaped mustache/beard must look identical closed and open and
      // never move with the mouth, so it is drawn unscaled at full
      // alpha under the erase/open patches in every state.
      if(gen.closed&&genMouth.closed){ctx.globalAlpha=1;ctx.drawImage(gen.closed,genMouth.closed.x,genMouth.closed.y,genMouth.closed.w,genMouth.closed.h)}
      if(ramp<=0.01)return;
      // Mia sample v2 blend: skin erase covers only the closed lips,
      // the generated mouth scales around its pivot. The patch mask
      // hugs the lip contour and never touches skin above the upper
      // lip, so no fog band forms there.
      ctx.globalAlpha=ramp;
      ctx.drawImage(gen.erase,genMouth.x,genMouth.y,genMouth.w,genMouth.h);
      const scaleY=0.10+0.90*Math.pow(mouth,0.85),scaleX=1.06-0.06*mouth;
      ctx.save();
      ctx.translate(genMouth.pivot[0],genMouth.pivot[1]+3*mouth);ctx.scale(scaleX,scaleY);ctx.translate(-genMouth.pivot[0],-genMouth.pivot[1]);
      ctx.drawImage(gen.patch,genMouth.x,genMouth.y,genMouth.w,genMouth.h);
      ctx.restore();
     };
     layers.forEach((layer,i)=>{
      const image=images[i],d=depth[layer.purpose]??0.7;
      ctx.save();
      ctx.globalAlpha=layer.opacity??1;
      ctx.translate(cx,element.height*0.58);ctx.rotate(roll*(layer.purpose==="body"?0.25:1));ctx.translate(-cx,-element.height*0.58);
      const dx=clamp(u*((d-0.72)*52+9),-14,14)*clamp(manifest.head.maxTranslation,0,5)/3;
      const dy=clamp(-v*13*d+(d>0.9?bob:bob*0.4),-11,11)+(layer.purpose==="body"?breath:0);
      ctx.translate(dx,dy);
      const sx=Math.max(0.985,1-0.045*Math.abs(u)*d);
      ctx.translate(cx,0);ctx.scale(sx,1);ctx.translate(-cx,0);
      if(layer.purpose==="eyes"){
       ctx.translate(0,eyeY);ctx.scale(1,eyeOpen);ctx.translate(0,-eyeY);
       ctx.drawImage(image,0,0,element.width,element.height);
      }else if(layer.purpose==="mouth-upper"){
       if(genMouth){drawGenMouth();if(ramp<0.99){ctx.globalAlpha=1-ramp;drawLip(image,0)}}
       else{drawMouthCavity();drawLip(image,-open*(manifest.mouth.liftRatio??0.45))}
      }else if(layer.purpose==="mouth-lower"){
       if(genMouth){if(ramp<0.99){ctx.globalAlpha=1-ramp;drawLip(image,0)}}
       else drawLip(image,open*(manifest.mouth.dropRatio??0.55));
      }else if(layer.purpose==="smile-line"){
       const alpha=genMouth?clamp(1-ramp,0,1):clamp(1-mouth/0.09,0,1);
       if(alpha>0.01){ctx.globalAlpha=alpha;ctx.drawImage(image,0,0,element.width,element.height)}
      }else if(layer.purpose==="hair-front"||layer.purpose==="hair-back"){
       const stripH=42;
       for(let sy=0;sy<element.height;sy+=stripH){
        const sh=Math.min(stripH,element.height-sy);
        const f=clamp((sy-60)/(element.height*0.72),0,1);
        const off=clamp(sway*Math.pow(f,1.4),-7,7);
        ctx.drawImage(image,0,sy,element.width,sh,off,sy,element.width,sh+1);
       }
      }else{
       ctx.drawImage(image,0,0,element.width,element.height);
      }
      ctx.restore();
     });
     frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    // Direct animation: the expanded stage never shows the static
    // photo. Until layers are ready it is only the brand gradient and
    // a spinner; the first animated frame fades in over the gradient.
    setFading(true);
   }catch{if(!cancelled)setFading(false)}
  }
  void start();
  return()=>{cancelled=true;controller.abort();cancelAnimationFrame(frame);void 0};
 },[id,audio]);
 return <>{!fading&&<span className="call-avatar-loading" aria-hidden="true" />}<canvas ref={canvas} aria-hidden="true" className={fading?"call-avatar-canvas is-ready":"call-avatar-canvas"} /></>;
}
