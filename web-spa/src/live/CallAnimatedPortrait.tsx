import {useEffect,useRef,useState} from "react";
import type {AvatarAudioRef} from "./CallAvatarStage";

type Layer={file:string;order:number;purpose:string;opacity?:number};
type GenMouth={patch:string;erase:string;x:number;y:number;w:number;h:number;pivot:[number,number];closed?:{patch:string;x:number;y:number;w:number;h:number}};
type MeshBox={file:string;x:number;y:number;w:number;h:number};
type MeshMouth={base:MeshBox;corners:[number,number];closedY:number;cavityPoly:[number,number][];layers:{upper:MeshBox;cavity:MeshBox;lower:MeshBox};disp:{cavityUp:number;lowerUpTop:number;lowerUpBottom:number;upperDownClosed:number;upperUpOpen:number};clip:{mode:string;closedBottomY?:number;thresholdY?:number;fadeA:[number,number]};vRange?:{upper:[number,number];cavity:[number,number];lower:[number,number]}};
type Manifest={id:string;assetVersion?:string;width:number;height:number;layers:Layer[];mouth:{pivot:[number,number];cx:number;cornerY:number;cornerX:number;top:number;height:number;maxOpen:number;liftRatio?:number;dropRatio?:number;cavity?:[number,number,number];gen?:GenMouth;mesh?:MeshMouth};head:{cx:number;eyeY:number;maxRotation:number;maxTranslation:number};fallback:string};
const root="/assets/characters/";
// LY 2026-12-19: sentence pauses stay in the open range until the speaking turn ends; tune after device review.
const MOUTH_HOLD_SECONDS=0.30,MOUTH_HOLD_FLOOR=0.12;
const MOUTH_SPEAKING_FLOOR=0.16,MOUTH_SPEAKING_SLOPE=0.72;
const MOUTH_SPEAKING_DECAY=3.2,MOUTH_IDLE_DECAY=7;
const clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));
// Per-purpose parallax depth for the gentle idle head turn. Face features
// move most, hair and body lag, so the head reads as turning in place
// instead of sliding. Amplitudes are hard-clamped in the draw loop. The
// nose shadow is painted shading, not a protruding feature: at depth 1
// it slid across the face (0.78) and read as a moving pale blob, so it
// stays close to the face depth (LY nose check, 2026-12-17).
const depth:Record<string,number>={"hair-back":0.45,body:0.35,other:0.62,face:0.78,eyes:1,brow:1,nose:0.86,"mouth-upper":1.05,"mouth-lower":1.05,"smile-line":1.05,"hair-front":0.68};

type Loaded={manifest:Manifest;layers:Layer[];images:ImageBitmap[];gen?:{patch:ImageBitmap;erase:ImageBitmap;closed?:ImageBitmap};mesh?:{base:ImageBitmap;upper:ImageBitmap;cavity:ImageBitmap;lower:ImageBitmap}};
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
  // Mesh mouth (2026-12-17, non-whitelist 9): upper/cavity/lower layers
  // cut from a generated open mouth, warped by a triangle mesh so the
  // same lips part continuously instead of crossfading patches. The
  // base patch is the closed-mouth lower face (de-bearded for
  // James/Victor/Leo) feathered over the layered portrait. Any mesh
  // load/validation failure falls back to the gen patch path above.
  let mesh:Loaded["mesh"];
  const mm=manifest.mouth.mesh;
  if(mm){
   try{
    const loadBox=async(box:MeshBox)=>{
     if(!/^[a-z0-9-]+\.webp$/i.test(box.file)||!(box.w>0&&box.h>0))throw Error("invalid mesh box");
     const res=await fetch(root+encodeURIComponent(id)+"/"+box.file+version);
     if(!res.ok)throw Error("missing mesh asset");
     const image=await createImageBitmap(await res.blob());
     if(image.width!==box.w||image.height!==box.h){image.close();throw Error("mesh size mismatch")}
     return image;
    };
    if(!Array.isArray(mm.corners)||mm.corners[1]<=mm.corners[0]||!Array.isArray(mm.cavityPoly)||mm.cavityPoly.length<3)throw Error("invalid mesh geometry");
    mesh={base:await loadBox(mm.base),upper:await loadBox(mm.layers.upper),cavity:await loadBox(mm.layers.cavity),lower:await loadBox(mm.layers.lower)};
   }catch{mesh=undefined}
  }
  return {manifest,layers,images,gen,mesh};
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
    const {manifest,layers,images,gen,mesh}=await preloadAvatar(id);
    if(cancelled)return;
    const element=canvas.current,ctx=element?.getContext("2d",{alpha:true});
    if(!element||!ctx)throw Error("canvas unavailable");
    element.width=manifest.width;element.height=manifest.height;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const {cx,eyeY}=manifest.head,[pivotX,pivotY]=manifest.mouth.pivot;
    void pivotY;
    let smooth=0,stage=0,envelope=0,silence=0,started=performance.now(),last=started;
    let wasSpeaking=false;
    const draw=(now:number)=>{
     if(cancelled)return;
     const dt=clamp((now-last)/1000,0,0.05);last=now;
     const target=motion||!Number.isFinite(audio.current)?0:clamp(audio.current,0,1);
     // Keep the existing double low-pass and slew limits below. Speaking
     // state spans punctuation pauses, unlike the instantaneous audio meter.
     const gained=target>0.02?Math.pow(clamp((target-0.02)/0.55,0,1),0.8):0;
     if(audio.speaking===undefined){
      // Compatibility for callers that do not publish call state: retain #1904.
      silence=target<0.005?silence+dt:0;
      if(gained>MOUTH_HOLD_FLOOR)wasSpeaking=true;
      const decay=silence>MOUTH_HOLD_SECONDS?9:4.2;
      envelope=Math.max(gained,envelope*Math.exp(-dt*decay));
      if(silence>0&&silence<=MOUTH_HOLD_SECONDS&&wasSpeaking)envelope=Math.max(envelope,MOUTH_HOLD_FLOOR);
      if(silence>MOUTH_HOLD_SECONDS&&envelope<0.02)wasSpeaking=false;
     }else{
      // LY judged the 0.16 floor and 0.72 slope on a 65ms stepped replay;
      // fine-tune these named values after the next device review.
      const mapped=gained>0?MOUTH_SPEAKING_FLOOR+MOUTH_SPEAKING_SLOPE*gained:0;
      const decay=audio.speaking?MOUTH_SPEAKING_DECAY:MOUTH_IDLE_DECAY;
      envelope=Math.max(mapped,envelope*Math.exp(-dt*decay));
      if(gained>0.10)wasSpeaking=true;
      if(audio.speaking&&wasSpeaking&&!motion)envelope=Math.max(envelope,MOUTH_SPEAKING_FLOOR);
      if(!audio.speaking&&envelope<0.02)wasSpeaking=false;
     }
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
     // Finish the gen mouth transition early to avoid two translucent
     // lip shapes ghosting through normal speech. Mesh motion is unchanged.
     const ramp=(()=>{const x=clamp((mouth-0.02)/0.08,0,1);return x*x*(3-2*x)})();
     const eraseAlpha=(()=>{const x=clamp((mouth-0.02)/0.04,0,1);return x*x*(3-2*x)})();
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
      ctx.globalAlpha=eraseAlpha;
      ctx.drawImage(gen.erase,genMouth.x,genMouth.y,genMouth.w,genMouth.h);
      ctx.globalAlpha=ramp;
      const scaleY=0.10+0.90*Math.pow(mouth,0.85),scaleX=1.06-0.06*mouth;
      ctx.save();
      ctx.translate(genMouth.pivot[0],genMouth.pivot[1]+3*mouth);ctx.scale(scaleX,scaleY);ctx.translate(-genMouth.pivot[0],-genMouth.pivot[1]);
      ctx.drawImage(gen.patch,genMouth.x,genMouth.y,genMouth.w,genMouth.h);
      ctx.restore();
     };
     const meshMouth=mesh?manifest.mouth.mesh:undefined;
     const drawMeshMouth=()=>{
      if(!mesh||!meshMouth)return;
      // a is the smoothed envelope from #1883; bell pins the mouth
      // corners, v runs lip-edge to lip-edge (vRange batch) or over
      // the layer box. 12x6 triangle grid per layer, expanded stage
      // only, so the warp cost never touches the collapsed call page.
      const a=mouth,[cornerL,cornerR]=meshMouth.corners,disp=meshMouth.disp;
      const bell=(x:number)=>Math.pow(Math.sin(Math.PI*clamp((x-cornerL)/(cornerR-cornerL),0,1)),0.7);
      const vOf=(kind:"upper"|"cavity"|"lower",box:MeshBox,y:number)=>{
       const range=meshMouth.vRange?.[kind];
       return range?clamp((y-range[0])/(range[1]-range[0]),0,1):clamp((y-box.y)/box.h,0,1);
      };
      const dyOf=(kind:"upper"|"cavity"|"lower",box:MeshBox,x:number,y:number)=>{
       const v=vOf(kind,box,y),b=bell(x);
       if(kind==="cavity")return -(1-a)*disp.cavityUp*v*b;
       if(kind==="lower")return -(1-a)*(disp.lowerUpTop*(1-v)+disp.lowerUpBottom*v)*b;
       return ((1-a)*disp.upperDownClosed*v*v-a*disp.upperUpOpen*v)*b;
      };
      const warpLayer=(image:ImageBitmap,box:MeshBox,kind:"upper"|"cavity"|"lower")=>{
       const cols=12,rows=6;
       const point=(i:number,j:number)=>{
        const sx=box.w*i/cols,sy=box.h*j/rows;
        return {sx,sy,dx:box.x+sx,dy:box.y+sy+dyOf(kind,box,box.x+sx,box.y+sy)};
       };
       const triangle=(p:{sx:number;sy:number;dx:number;dy:number},q:{sx:number;sy:number;dx:number;dy:number},r:{sx:number;sy:number;dx:number;dy:number})=>{
        const det=(q.sx-p.sx)*(r.sy-p.sy)-(r.sx-p.sx)*(q.sy-p.sy);
        if(!det)return;
        const m11=((q.dx-p.dx)*(r.sy-p.sy)-(r.dx-p.dx)*(q.sy-p.sy))/det;
        const m12=((r.dx-p.dx)*(q.sx-p.sx)-(q.dx-p.dx)*(r.sx-p.sx))/det;
        const m21=((q.dy-p.dy)*(r.sy-p.sy)-(r.dy-p.dy)*(q.sy-p.sy))/det;
        const m22=((r.dy-p.dy)*(q.sx-p.sx)-(q.dy-p.dy)*(r.sx-p.sx))/det;
        // Inflate the clip triangle a hair from its centroid so
        // neighbouring triangles never leave a hairline gap.
        const gx=(p.dx+q.dx+r.dx)/3,gy=(p.dy+q.dy+r.dy)/3,pad=0.7;
        const grow=(pt:{dx:number;dy:number})=>{const vx=pt.dx-gx,vy=pt.dy-gy,len=Math.hypot(vx,vy)||1;return [pt.dx+vx/len*pad,pt.dy+vy/len*pad] as const};
        const [ax,ay]=grow(p),[bx,by]=grow(q),[cx2,cy2]=grow(r);
        ctx.save();
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineTo(cx2,cy2);ctx.closePath();ctx.clip();
        ctx.transform(m11,m21,m12,m22,p.dx-m11*p.sx-m12*p.sy,p.dy-m21*p.sx-m22*p.sy);
        ctx.drawImage(image,0,0);
        ctx.restore();
       };
       for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const p00=point(i,j),p10=point(i+1,j),p01=point(i,j+1),p11=point(i+1,j+1);
        triangle(p00,p10,p01);triangle(p10,p11,p01);
       }
      };
      ctx.globalAlpha=1;
      ctx.drawImage(mesh.base,meshMouth.base.x,meshMouth.base.y,meshMouth.base.w,meshMouth.base.h);
      // Cavity clipping: the oral polygon collapses toward the closed
      // line as a->0 (mode per batch: both edges, bottom half, or
      // points below a threshold toward closedBottomY), with an
      // optional alpha fade-in so teeth/tongue never leak at rest.
      const clip=meshMouth.clip,[fade0,fade1]=clip.fadeA;
      const cavityAlpha=fade1>fade0?clamp((a-fade0)/(fade1-fade0),0,1):1;
      if(cavityAlpha>0.01){
       ctx.save();
       ctx.globalAlpha=cavityAlpha;
       ctx.beginPath();
       meshMouth.cavityPoly.forEach(([px,py],i)=>{
        let y=py;
        if(clip.mode==="both")y=meshMouth.closedY+(py-meshMouth.closedY)*Math.pow(a,0.8);
        else if(clip.mode==="half"&&i>=meshMouth.cavityPoly.length/2)y=meshMouth.closedY+(py-meshMouth.closedY)*a;
        else if(clip.mode==="bottom"&&py>(clip.thresholdY??Infinity))y=(clip.closedBottomY??meshMouth.closedY)+(py-(clip.closedBottomY??meshMouth.closedY))*a;
        if(i===0)ctx.moveTo(px,y);else ctx.lineTo(px,y);
       });
       ctx.closePath();ctx.clip();
       warpLayer(mesh.cavity,meshMouth.layers.cavity,"cavity");
       ctx.restore();
      }
      ctx.globalAlpha=1;
      warpLayer(mesh.lower,meshMouth.layers.lower,"lower");
      warpLayer(mesh.upper,meshMouth.layers.upper,"upper");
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
       if(meshMouth)drawMeshMouth();
       else if(genMouth){drawGenMouth();if(ramp<0.99){ctx.globalAlpha=1-ramp;drawLip(image,0)}}
       else{drawMouthCavity();drawLip(image,-open*(manifest.mouth.liftRatio??0.45))}
      }else if(layer.purpose==="mouth-lower"){
       if(meshMouth){/* mesh lower lip already drawn with the mesh mouth */}
       else if(genMouth){if(ramp<0.99){ctx.globalAlpha=1-ramp;drawLip(image,0)}}
       else drawLip(image,open*(manifest.mouth.dropRatio??0.55));
      }else if(layer.purpose==="smile-line"){
       const alpha=meshMouth?0:genMouth?clamp(1-ramp,0,1):clamp(1-mouth/0.09,0,1);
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
