import {useEffect,useMemo,useRef,useState} from "react";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {resolveDuckTheaterScene,type TheaterScene,type TheaterBeat,type TheaterPoseId} from "./duckTheaterScenes";

interface ActionMeta{
  file:string;
  frames:number;
  cols:number;
  rows:number;
  cellW:number;
  cellH:number;
  fps:number;
  loop:boolean;
  anchorY?:number;
  webpSha256?:string;
}

const SPRITE_BASE="/images/picture-english/duck-sprites";
const PROP_BASE="/images/picture-english/duck-props";

const PROP_FILES:Record<string,string>={
  box:"prop_box.webp",
  box_back:"prop_box_back.webp",
  box_front:"prop_box_front.webp",
  coffee:"prop_coffee.webp",
  book:"prop_book.webp",
  key:"prop_key.webp"
};

interface PoseLayout{
  duckX:number;
  duckY:number;
  duckScale:number;
  facing:1|-1;
  propX:number;
  propY:number;
  propScale:number;
  layer:"duck_in_box"|"duck_behind_box"|"duck_in_front"|"two_boxes"|"prop_on_duck";
}

function layoutForPose(pose:TheaterPoseId):PoseLayout{
  switch(pose){
    case "in_box":
    case "into_box":
      return {duckX:0.5,duckY:0.8,duckScale:0.86,facing:1,propX:0.5,propY:0.93,propScale:1,layer:"duck_in_box"};
    case "on_box":
      return {duckX:0.5,duckY:0.53,duckScale:0.82,facing:1,propX:0.5,propY:0.94,propScale:0.94,layer:"duck_in_front"};
    case "over_box":
      return {duckX:0.52,duckY:0.44,duckScale:0.82,facing:1,propX:0.5,propY:0.94,propScale:0.92,layer:"duck_in_front"};
    case "under_box":
      return {duckX:0.5,duckY:0.94,duckScale:0.8,facing:1,propX:0.5,propY:0.58,propScale:0.88,layer:"duck_behind_box"};
    case "behind_box":
      return {duckX:0.60,duckY:0.74,duckScale:0.84,facing:1,propX:0.49,propY:0.94,propScale:1,layer:"duck_behind_box"};
    case "in_front_box":
      return {duckX:0.55,duckY:0.95,duckScale:0.9,facing:1,propX:0.44,propY:0.86,propScale:0.9,layer:"duck_in_front"};
    case "between_boxes":
      return {duckX:0.5,duckY:0.92,duckScale:0.86,facing:1,propX:0.5,propY:0.93,propScale:0.72,layer:"two_boxes"};
    case "out_of_box":
      return {duckX:0.74,duckY:0.92,duckScale:0.88,facing:1,propX:0.35,propY:0.93,propScale:0.92,layer:"duck_in_front"};
    case "at_box":
      return {duckX:0.31,duckY:0.92,duckScale:0.88,facing:1,propX:0.65,propY:0.93,propScale:0.92,layer:"duck_in_front"};
    case "pick_prop":
      return {duckX:0.44,duckY:0.93,duckScale:0.9,facing:1,propX:0.62,propY:0.76,propScale:0.78,layer:"prop_on_duck"};
    case "hold_prop":
      return {duckX:0.48,duckY:0.93,duckScale:0.9,facing:1,propX:0.59,propY:0.72,propScale:0.76,layer:"prop_on_duck"};
    case "give_prop":
      return {duckX:0.4,duckY:0.93,duckScale:0.9,facing:1,propX:0.67,propY:0.72,propScale:0.8,layer:"prop_on_duck"};
    case "bring_prop":
      return {duckX:0.34,duckY:0.93,duckScale:0.9,facing:-1,propX:0.24,propY:0.74,propScale:0.76,layer:"prop_on_duck"};
    case "take_prop":
      return {duckX:0.68,duckY:0.93,duckScale:0.9,facing:1,propX:0.78,propY:0.74,propScale:0.76,layer:"prop_on_duck"};
    case "find_prop":
      return {duckX:0.44,duckY:0.93,duckScale:0.9,facing:1,propX:0.64,propY:0.66,propScale:0.84,layer:"prop_on_duck"};
    case "drop_prop":
      return {duckX:0.36,duckY:0.93,duckScale:0.9,facing:1,propX:0.68,propY:0.92,propScale:0.82,layer:"prop_on_duck"};
    default:
      return {duckX:0.27,duckY:0.93,duckScale:0.9,facing:1,propX:0.67,propY:0.52,propScale:1,layer:"duck_in_front"};
  }
}

function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

export function PictureEnglishDuckTheater({
  lesson,
  en,
  externalBeatIndex
}:{
  lesson:PictureEnglishLesson;
  en:boolean;
  externalBeatIndex?:number;
}){
  const scene=useMemo(()=>resolveDuckTheaterScene(lesson),[lesson]);
  const [beatIdx,setBeatIdx]=useState(0);
  const resolvedBeatIdx=externalBeatIndex!==undefined&&externalBeatIndex<scene.beats.length?externalBeatIndex:beatIdx;
  const beat:TheaterBeat=scene.beats[resolvedBeatIdx]||scene.beats[0];
  useEffect(()=>{setBeatIdx(0)},[lesson.id]);
  return <div className="picture-english-theater">
    <div className="picture-english-theater-head">
      <strong>{en?scene.titleEn:scene.titleZh}</strong>
      {beat.caption&&<span>{beat.caption}</span>}
    </div>
    <DuckStage scene={scene} beat={beat}/>
    <div className="picture-english-theater-btns" role="group" aria-label={en?scene.titleEn:scene.titleZh}>
      {scene.beats.map((item,i)=><button key={item.id} type="button" className={resolvedBeatIdx===i?"is-on":undefined} lang="en" onClick={()=>setBeatIdx(i)}>{item.label}</button>)}
    </div>
  </div>;
}

export function DuckStage({scene,beat}:{scene:TheaterScene;beat:TheaterBeat}){
  const canvasRef=useRef<HTMLCanvasElement|null>(null);

  const animRef=useRef({
    duckX:0.5,
    duckY:0.9,
    propX:0.5,
    propY:0.9,
    hopPhase:0,
    frameIdx:0,
    frameTimer:0,
    time:0
  });

  const redraw=useRef<(()=>void)|null>(null);
  const beatRef=useRef(beat);
  const sceneRef=useRef(scene);
  useEffect(()=>{
    beatRef.current=beat;
    sceneRef.current=scene;
    animRef.current.hopPhase=1;
    animRef.current.frameIdx=0;
    animRef.current.frameTimer=0;
    redraw.current?.();
  },[beat,scene]);



  useEffect(()=>{
    let active=true;
    let rafId=0;
    const reducedMotion=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const spriteCache=new Map<string,{meta:ActionMeta;img:HTMLImageElement}>();
    const propCache=new Map<string,HTMLImageElement>();
    let manifestActions:Record<string,ActionMeta>={};

    const loadImg=(src:string)=>new Promise<HTMLImageElement|null>(resolve=>{
      const img=new Image();
      img.decoding="async";
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=src;
    });

    const ensureSprite=async(action:string)=>{
      if(spriteCache.has(action))return;
      const meta=manifestActions[action];
      if(!meta)return;
      const ver=meta.webpSha256?`?v=${meta.webpSha256.slice(0,8)}`:"";
      const img=await loadImg(`${SPRITE_BASE}/${meta.file}${ver}`);
      if(img&&active)spriteCache.set(action,{meta,img});
    };

    const ensureProps=async()=>{
      const need=sceneRef.current.prop==="box"
        ?["box","box_back","box_front"]
        :sceneRef.current.prop==="card"
        ?[]
        :[sceneRef.current.prop];
      await Promise.all(need.map(async name=>{
        if(propCache.has(name))return;
        const img=await loadImg(`${PROP_BASE}/${PROP_FILES[name]}`);
        if(img&&active)propCache.set(name,img);
      }));
    };

    const init=async()=>{
      try{
        const res=await fetch(`${SPRITE_BASE}/manifest.json`,{cache:"no-cache"});
        if(!res.ok||!active)return;
        const json=(await res.json()) as {actions:Record<string,ActionMeta>};
        manifestActions=json.actions||{};
        const actionsToLoad=new Set<string>(["idle","point",...sceneRef.current.beats.map(b=>b.duckAction)]);
        await Promise.all([
          ...Array.from(actionsToLoad).map(a=>ensureSprite(a)),
          ensureProps()
        ]);
      }catch{
        return;
      }
      if(!active)return;

      const canvas=canvasRef.current;
      const ctx=canvas?.getContext("2d");
      if(!canvas||!ctx)return;

      const W=340;
      const H=168;
      const dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(W*dpr);
      canvas.height=Math.round(H*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);

      const initialLayout=layoutForPose(beatRef.current.pose);
      animRef.current.duckX=initialLayout.duckX;
      animRef.current.duckY=initialLayout.duckY;
      animRef.current.propX=initialLayout.propX;
      animRef.current.propY=initialLayout.propY;

      let lastTs=performance.now();
      const render=(now:number)=>{
        if(!active)return;
        const dt=Math.min(0.05,(now-lastTs)/1000);
        lastTs=now;
        const st=animRef.current;
        st.time+=dt;

        const curBeat=beatRef.current;
        const curScene=sceneRef.current;
        const target=layoutForPose(curBeat.pose);

        const lerp=reducedMotion?1:Math.min(1,dt*8.5);
        st.duckX+=(target.duckX-st.duckX)*lerp;
        st.duckY+=(target.duckY-st.duckY)*lerp;
        st.propX+=(target.propX-st.propX)*lerp;
        st.propY+=(target.propY-st.propY)*lerp;
        if(st.hopPhase>0)st.hopPhase=Math.max(0,st.hopPhase-dt*3.2);

        const sprite=spriteCache.get(curBeat.duckAction)||spriteCache.get("idle");
        if(sprite&&!reducedMotion){
          st.frameTimer+=dt;
          const fps=sprite.meta.fps||6;
          if(st.frameTimer>=1/fps){
            st.frameTimer-=1/fps;
            if(sprite.meta.loop){
              st.frameIdx=(st.frameIdx+1)%sprite.meta.frames;
            }else if(st.frameIdx+1<sprite.meta.frames){
              st.frameIdx+=1;
            }
          }
        }

        // Warm watercolor stage background
        ctx.clearRect(0,0,W,H);
        const bg=ctx.createLinearGradient(0,0,0,H);
        bg.addColorStop(0,"#fdf9ef");
        bg.addColorStop(0.74,"#f5ecd9");
        bg.addColorStop(0.75,"#e6cfa9");
        bg.addColorStop(1,"#d9bc92");
        ctx.fillStyle=bg;
        ctx.fillRect(0,0,W,H);

        // Desk horizon line
        ctx.strokeStyle="rgba(122,91,66,0.45)";
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.moveTo(0,H*0.75);
        ctx.lineTo(W,H*0.75);
        ctx.stroke();

        const hopArc=reducedMotion?0:-Math.sin(st.hopPhase*Math.PI)*18;
        const drawDuckAt=()=>{
          if(!sprite)return;
          const dx=st.duckX*W;
          const dy=st.duckY*H+hopArc;
          const sprSize=116*target.duckScale;
          const idx=reducedMotion?0:st.frameIdx%sprite.meta.frames;
          const col=idx%sprite.meta.cols;
          const row=Math.floor(idx/sprite.meta.cols);
          const anchorY=sprite.meta.anchorY||0.9625;

          // Ground shadow
          ctx.fillStyle="rgba(74,52,36,0.16)";
          ctx.beginPath();
          ctx.ellipse(dx,Math.min(H*0.94,st.duckY*H-2),sprSize*0.26,sprSize*0.055,0,0,Math.PI*2);
          ctx.fill();

          ctx.save();
          ctx.translate(dx,dy);
          ctx.scale(target.facing,1);
          ctx.drawImage(
            sprite.img,
            col*sprite.meta.cellW,
            row*sprite.meta.cellH,
            sprite.meta.cellW,
            sprite.meta.cellH,
            -sprSize*0.5,
            -sprSize*anchorY,
            sprSize,
            sprSize
          );
          ctx.restore();
        };

        const drawPropImg=(key:string,pxNorm:number,pyNorm:number,scale:number,basePx:number)=>{
          const pImg=propCache.get(key);
          if(!pImg)return;
          const sz=basePx*scale;
          ctx.drawImage(pImg,pxNorm*W-sz*0.5,pyNorm*H-sz*0.92,sz,sz);
        };

        const drawCard=()=>{
          const cx=W*0.67;
          const cy=H*0.48;
          const cw=W*0.54;
          const ch=76;
          ctx.save();
          ctx.translate(cx,cy);
          ctx.rotate(Math.sin(st.time*1.6)*0.015);
          ctx.fillStyle=curBeat.pose==="card_ok"?"#ebf7f0":"#fffdf7";
          ctx.strokeStyle=curBeat.pose==="card_ok"?"#2c7a57":"#7c5d47";
          ctx.lineWidth=2;
          roundRect(ctx,-cw/2,-ch/2,cw,ch,12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle="#8e2a63";
          ctx.font="700 10px sans-serif";
          ctx.fillText("KOOLO TIP CARD",-cw/2+12,-ch/2+18);

          ctx.fillStyle="#2c231f";
          ctx.font="700 14px Georgia, serif";
          const txt=curBeat.cardText||curBeat.label;
          ctx.fillText(txt,-cw/2+12,-ch/2+44,cw-24);

          if(curBeat.caption){
            ctx.fillStyle="#6c5a4f";
            ctx.font="600 11px sans-serif";
            ctx.fillText(curBeat.caption,-cw/2+12,-ch/2+64,cw-24);
          }
          ctx.restore();
        };

        // Layered scene rendering
        if(curScene.prop==="box"){
          if(target.layer==="duck_in_box"){
            drawPropImg("box_back",st.propX,st.propY,target.propScale,118);
            drawDuckAt();
            drawPropImg("box_front",st.propX,st.propY,target.propScale,118);
          }else if(target.layer==="duck_behind_box"){
            drawDuckAt();
            drawPropImg("box",st.propX,st.propY,target.propScale,118);
          }else if(target.layer==="two_boxes"){
            drawPropImg("box",0.26,0.93,0.74,118);
            drawPropImg("box",0.74,0.93,0.74,118);
            drawDuckAt();
          }else{
            drawPropImg("box",st.propX,st.propY,target.propScale,118);
            drawDuckAt();
          }
        }else if(curScene.prop==="card"){
          drawCard();
          drawDuckAt();
        }else{
          drawDuckAt();
          const bob=reducedMotion?0:Math.sin(st.time*3.2)*2.5;
          drawPropImg(curScene.prop,st.propX,st.propY+bob/H,target.propScale,54);
        }

        // Hand-drawn watercolor FX particles (0 KiB)
        if(curBeat.fx&&curBeat.fx!=="none"){
          const fxX=st.duckX*W+26;
          const fxY=Math.max(24,st.duckY*H-92+Math.sin(st.time*4)*3);
          ctx.save();
          ctx.font="800 16px Georgia, serif";
          if(curBeat.fx==="star"){ctx.fillStyle="#e69528";ctx.fillText("★",fxX,fxY)}
          else if(curBeat.fx==="question"){ctx.fillStyle="#8e2a63";ctx.fillText("?",fxX,fxY)}
          else if(curBeat.fx==="aha"){ctx.fillStyle="#d96b27";ctx.fillText("!",fxX,fxY)}
          else if(curBeat.fx==="steam"){
            ctx.strokeStyle="rgba(130,112,96,0.55)";
            ctx.lineWidth=1.6;
            const sx=st.propX*W;
            const sy=st.propY*H-46;
            for(let i=-1;i<=1;i++){
              ctx.beginPath();
              ctx.moveTo(sx+i*6,sy);
              ctx.quadraticCurveTo(sx+i*6+Math.sin(st.time*3+i)*4,sy-10,sx+i*6,sy-18);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        if(!reducedMotion)rafId=requestAnimationFrame(render);
      };

      if(reducedMotion)redraw.current=()=>render(performance.now());
      render(performance.now());
    };

    void init();
    return()=>{
      redraw.current=null;
      active=false;
      if(rafId)cancelAnimationFrame(rafId);
    };
  },[scene]);

  return <canvas ref={canvasRef} className="picture-english-theater-canvas" width={340} height={168}/>;
}
