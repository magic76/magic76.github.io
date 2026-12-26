import {useEffect,useRef,useState} from "react";
import "./kooloDuckBuddy.css";

export type DuckAction="idle"|"blink"|"walk"|"point"|"aha"|"celebrate"|"think"|"sleep"|"talk"|"write"|"wave"|"dance"|"surprised"|"shrug";

interface ActionMeta{
  action:string;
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

interface DuckManifest{
  initialActions?:string[];
  actions:Record<string,ActionMeta>;
}

interface SpriteEntry{
  meta:ActionMeta;
  img:HTMLImageElement|null;
  status:"loading"|"ready"|"error";
  promise:Promise<SpriteEntry|null>;
}

const SPRITE_BASE="/images/picture-english/duck-sprites";
const SLEEP_IDLE_MS=18000;

export function KooloDuckBuddy({
  action,
  actionNonce,
  message="",
  locale,
  onPoke,
  variant="bar",
  interactive=true,
  size
}:{
  action:DuckAction;
  actionNonce:number;
  message?:string;
  locale:string;
  onPoke?:()=>void;
  variant?:"bar"|"badge";
  interactive?:boolean;
  size?:number;
}){
  const canvasSize=size||(variant==="badge"?56:88);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const manifestRef=useRef<DuckManifest|null>(null);
  const cacheRef=useRef<Map<string,SpriteEntry>>(new Map());
  const stateRef=useRef<{
    current:DuckAction;
    frameIdx:number;
    frameTimer:number;
    stateTimer:number;
    nextBlinkIn:number;
    lastActiveAt:number;
    scaleX:number;
    scaleY:number;
    velX:number;
    velY:number;
  }>({
    current:"idle",
    frameIdx:0,
    frameTimer:0,
    stateTimer:0,
    nextBlinkIn:3.6,
    lastActiveAt:performance.now(),
    scaleX:1,
    scaleY:1,
    velX:0,
    velY:0
  });
  const [sleeping,setSleeping]=useState(false);

  const loadSheet=(name:string):Promise<SpriteEntry|null>=>{
    const manifest=manifestRef.current;
    const meta=manifest?.actions?.[name];
    if(!meta)return Promise.resolve(null);
    const existing=cacheRef.current.get(name);
    if(existing)return existing.promise;
    const entry:SpriteEntry={
      meta,
      img:null,
      status:"loading",
      promise:Promise.resolve(null)
    };
    entry.promise=new Promise(resolve=>{
      const img=new Image();
      img.decoding="async";
      img.onload=()=>{entry.img=img;entry.status="ready";resolve(entry)};
      img.onerror=()=>{entry.status="error";resolve(null)};
      const ver=meta.webpSha256?`?v=${meta.webpSha256.slice(0,8)}`:"";
      img.src=`${SPRITE_BASE}/${meta.file}${ver}`;
    });
    cacheRef.current.set(name,entry);
    return entry.promise;
  };

  useEffect(()=>{
    const st=stateRef.current;
    st.current=action;
    st.frameIdx=0;
    st.frameTimer=0;
    st.stateTimer=0;
    st.lastActiveAt=performance.now();
    if(action==="celebrate"||action==="aha"){
      st.scaleX=0.93;st.scaleY=1.08;st.velX=0;st.velY=0;
    }else if(action==="think"||action==="point"){
      st.scaleX=1.04;st.scaleY=0.97;st.velX=0;st.velY=0;
    }
    setSleeping(action==="sleep");
    void loadSheet(action);
  },[action,actionNonce]);

  useEffect(()=>{
    let active=true;
    let rafId=0;
    const reducedMotion=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const getDrawable=(preferred:DuckAction):SpriteEntry|null=>{
      const exact=cacheRef.current.get(preferred);
      if(exact?.status==="ready")return exact;
      if(manifestRef.current?.actions?.[preferred]&&!exact)void loadSheet(preferred);
      for(const fb of ["idle","blink"]){
        const cand=cacheRef.current.get(fb);
        if(cand?.status==="ready")return cand;
      }
      return null;
    };

    const draw=(ctx:CanvasRenderingContext2D,drawBox:number)=>{
      ctx.clearRect(0,0,drawBox,drawBox);
      const st=stateRef.current;
      const entry=getDrawable(st.current);
      const groundY=drawBox*0.95;
      ctx.fillStyle="rgba(74, 52, 36, 0.16)";
      ctx.beginPath();
      ctx.ellipse(drawBox*0.5,groundY-2,drawBox*0.28,drawBox*0.055,0,0,Math.PI*2);
      ctx.fill();

      if(!entry?.img)return;
      const meta=entry.meta;
      const idx=reducedMotion?0:st.frameIdx%meta.frames;
      const col=idx%meta.cols;
      const row=Math.floor(idx/meta.cols);
      const anchorY=meta.anchorY||0.9625;
      const drawSize=drawBox*0.92;

      ctx.save();
      ctx.translate(drawBox*0.5,groundY);
      ctx.scale(st.scaleX,st.scaleY);
      ctx.drawImage(
        entry.img,
        col*meta.cellW,
        row*meta.cellH,
        meta.cellW,
        meta.cellH,
        -drawSize*0.5,
        -drawSize*anchorY,
        drawSize,
        drawSize
      );
      ctx.restore();
    };

    const start=async()=>{
      try{
        const res=await fetch(`${SPRITE_BASE}/manifest.json`,{cache:"no-cache"});
        if(!res.ok||!active)return;
        const manifest=(await res.json()) as DuckManifest;
        manifestRef.current=manifest;
        const initial=manifest.initialActions||["idle","blink"];
        await Promise.all(initial.map(name=>loadSheet(name)));
        if(stateRef.current.current!=="idle")void loadSheet(stateRef.current.current);
      }catch{
        return;
      }
      if(!active)return;

      const canvas=canvasRef.current;
      const ctx=canvas?.getContext("2d");
      if(!canvas||!ctx)return;

      const dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(canvasSize*dpr);
      canvas.height=Math.round(canvasSize*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);

      let lastTs=performance.now();
      const tick=(now:number)=>{
        if(!active)return;
        const dt=Math.min(0.05,(now-lastTs)/1000);
        lastTs=now;
        const st=stateRef.current;
        st.stateTimer+=dt;

        st.velX+=((1-st.scaleX)*150-st.velX*15)*dt;
        st.velY+=((1-st.scaleY)*150-st.velY*15)*dt;
        st.scaleX+=st.velX*dt;
        st.scaleY+=st.velY*dt;

        if(!reducedMotion){
          const entry=getDrawable(st.current);
          if(entry){
            const fps=entry.meta.fps||6;
            st.frameTimer+=dt;
            if(st.frameTimer>=1/fps){
              st.frameTimer-=1/fps;
              if(entry.meta.loop){
                st.frameIdx=(st.frameIdx+1)%entry.meta.frames;
              }else if(st.frameIdx+1<entry.meta.frames){
                st.frameIdx+=1;
              }else{
                st.current="idle";
                st.frameIdx=0;
                st.stateTimer=0;
              }
            }
          }

          if(st.current==="idle"){
            if(now-st.lastActiveAt>SLEEP_IDLE_MS){
              st.current="sleep";
              st.frameIdx=0;
              st.stateTimer=0;
              setSleeping(true);
              void loadSheet("sleep");
            }else if(st.stateTimer>=st.nextBlinkIn){
              st.current="blink";
              st.frameIdx=0;
              st.stateTimer=0;
              st.nextBlinkIn=3.8+Math.random()*3.5;
            }
          }else if((st.current==="celebrate"&&st.stateTimer>2.6)||(st.current==="think"&&st.stateTimer>3.2)||(st.current==="point"&&st.stateTimer>3.2)||(st.current==="walk"&&st.stateTimer>2.4)){
            st.current="idle";
            st.frameIdx=0;
            st.stateTimer=0;
          }
        }

        draw(ctx,canvasSize);
        rafId=requestAnimationFrame(tick);
      };

      draw(ctx,canvasSize);
      if(!reducedMotion)rafId=requestAnimationFrame(tick);
    };

    void start();
    return()=>{
      active=false;
      if(rafId)cancelAnimationFrame(rafId);
    };
  },[canvasSize]);

  const handleTap=()=>{
    if(!interactive)return;
    const st=stateRef.current;
    st.lastActiveAt=performance.now();
    st.scaleX=1.1;st.scaleY=0.9;st.velX=0;st.velY=0;
    if(st.current==="sleep"){
      st.current="blink";
      st.frameIdx=0;
      st.stateTimer=0;
      setSleeping(false);
    }else{
      st.current="aha";
      st.frameIdx=0;
      st.stateTimer=0;
      void loadSheet("aha");
    }
    onPoke?.();
  };

  const sleepHint=locale.startsWith("ja")?"ちょっとひと休み中… タップして起こして":locale.startsWith("ko")?"잠깐 쉬는 중… 눌러서 깨워 주세요":locale.startsWith("en")?"Dozing off… tap me to wake up":"打盹中… 點我叫醒繼續學";
  const ariaLabel=locale.startsWith("ja")?"Kooloアヒル先生とやりとり":locale.startsWith("ko")?"Koolo 오리 선생님과 상호작용":locale.startsWith("en")?"Interact with Koolo Duck tutor":"與 Koolo 鴨助教互動";

  if(variant==="badge"){
    return <span className="koolo-duck-badge" aria-hidden="true">
      <canvas ref={canvasRef} width={canvasSize} height={canvasSize} style={{width:canvasSize,height:canvasSize}}/>
    </span>;
  }

  return <aside className="picture-english-duck-buddy koolo-duck-buddy" aria-live="polite">
    {interactive?<button type="button" className="picture-english-duck-avatar koolo-duck-avatar" onClick={handleTap} aria-label={ariaLabel}>
      <canvas ref={canvasRef} width={canvasSize} height={canvasSize}/>
    </button>:<span className="picture-english-duck-avatar koolo-duck-avatar" aria-hidden="true">
      <canvas ref={canvasRef} width={canvasSize} height={canvasSize}/>
    </span>}
    <div className="picture-english-duck-bubble koolo-duck-bubble">
      <p>{sleeping?sleepHint:message}</p>
    </div>
  </aside>;
}
