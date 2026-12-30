import {useEffect,useRef} from "react";
import type {EnglishScenario} from "./englishScenarios";
import {resolveLineChoreography,resolveLineReactions,resolveScenarioStageTheme,type ScenarioPropKey} from "./scenarioTheaterScenes";

type Ref<T>={current:T};
type ScenarioCanvasState={
 scenario:EnglishScenario;theme:ReturnType<typeof resolveScenarioStageTheme>;lineIdx:number;speaker:number;lineEn:string;
 reactions:ReturnType<typeof resolveLineReactions>;choreo:ReturnType<typeof resolveLineChoreography>;
 playing:boolean;muted:boolean;danceParty:boolean;listenOnly?:boolean;roleDuck:string;roleCat:string;
};
type ScenarioCanvasAnim={
 duckX:number;catX:number;propX:number;propY:number;propScale:number;propArc:number;camZoom:number;camFocusX:number;
 duckBounce:number;prevDuckBounce:number;catBounce:number;prevCatBounce:number;duckSquashX:number;duckSquashY:number;
 catSquashX:number;catSquashY:number;bubblePop:number;lineStartAt:number;frameIdx:number;frameTimer:number;time:number;
 particles:Array<{x:number;y:number;vx:number;vy:number;life:number;maxLife:number;color:string;r:number}>;
};
type ScenarioCanvasInput={locale:string;canvasRef:Ref<HTMLCanvasElement|null>;pokeRef:Ref<{until:number;action:"wave"|"aha"}>;
 catPokeRef:Ref<{until:number}>;stateRef:Ref<ScenarioCanvasState>;animRef:Ref<ScenarioCanvasAnim>;drawOnceRef:Ref<(()=>void)|null>};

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
const NEEDED_DUCK_ACTIONS=["idle","blink","walk","talk","point","aha","celebrate","think","write","wave","dance","surprised","shrug"] as const;
const PROP_FILES:Record<ScenarioPropKey|"cat_student"|"cat_talk"|"cat_walk"|"cat_act"|"cat_hats"|"bg_cafe"|"bg_travel"|"bg_office"|"bg_daily",string>={
  box:"prop_box.webp",
  coffee:"prop_coffee.webp",
  book:"prop_book.webp",
  key:"prop_key.webp",
  chalkboard:"prop_chalkboard.webp",
  pointer:"prop_pointer.webp",
  apple:"prop_apple.webp",
  star:"prop_star.webp",
  suitcase:"prop_suitcase.webp",
  passport:"prop_passport.webp",
  laptop:"prop_laptop.webp",
  menu_board:"prop_menu_board.webp",
  cat_student:"prop_cat_student_f6_220x220.webp",
  cat_talk:"prop_cat_talk_f4_220x220.webp",
  cat_walk:"prop_cat_walk_f6_220x220.webp",
  cat_act:"prop_cat_act_f6_220x220.webp",
  cat_hats:"prop_cat_hats_f4_160x160.webp",
  bg_cafe:"bg_cafe.webp",
  bg_travel:"bg_travel.webp",
  bg_office:"bg_office.webp",
  bg_daily:"bg_daily.webp"
};

function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

function findPhraseSpans(text:string,phrases:readonly (readonly [string,string])[]){
  const lower=text.toLowerCase();
  const spans:{start:number;end:number}[]=[];
  const sorted=[...phrases].map(([p])=>p.trim()).filter(p=>p.length>=3).sort((a,b)=>b.length-a.length);
  for(const phrase of sorted){
    const needle=phrase.toLowerCase().replace(/[?.!,]+$/,"");
    if(needle.length<3)continue;
    let pos=lower.indexOf(needle);
    while(pos!==-1){
      const end=pos+needle.length;
      if(!spans.some(s=>pos<s.end&&end>s.start))spans.push({start:pos,end});
      pos=lower.indexOf(needle,end);
    }
  }
  return spans.sort((a,b)=>a.start-b.start);
}

function wrapBubbleLines(ctx:CanvasRenderingContext2D,text:string,maxWidth:number,maxLines:number){
  const words=text.split(/(\s+)/);
  const lines:string[]=[];
  let current="";
  for(const token of words){
    if(!token)continue;
    if(current.trim()&&ctx.measureText(current+token).width>maxWidth){
      lines.push(current.trimEnd());
      current=token.trimStart();
    }else{
      current+=token;
    }
  }
  if(current.trim())lines.push(current.trimEnd());
  if(lines.length<=maxLines)return lines;
  const trimmed=lines.slice(0,maxLines);
  let last=trimmed[maxLines-1];
  while(last&&ctx.measureText(last+"…").width>maxWidth)last=last.slice(0,-1);
  trimmed[maxLines-1]=last.trimEnd()+"…";
  return trimmed;
}


export function useScenarioDuckCanvas(input:ScenarioCanvasInput){
  const {locale}=input,latest=useRef(input);
  latest.current=input;
  // Canvas 2D dual-character watercolor stage
  useEffect(()=>{
    const {canvasRef,pokeRef,catPokeRef,stateRef,animRef,drawOnceRef}=latest.current;
    let active=true;
    let rafId=0;
    const reducedMotion=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const spriteCache=new Map<string,{meta:ActionMeta;img:HTMLImageElement}>();
    const propCache=new Map<string,HTMLImageElement>();

    const loadImg=(src:string)=>new Promise<HTMLImageElement|null>(resolve=>{
      const img=new Image();
      img.decoding="async";
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=src;
    });

    const start=async()=>{
      try{
        const res=await fetch(`${SPRITE_BASE}/manifest.json`,{cache:"no-cache"});
        if(!res.ok||!active)return;
        const json=(await res.json()) as {actions:Record<string,ActionMeta>};
        const actions=json.actions||{};
        await Promise.all([
          ...NEEDED_DUCK_ACTIONS.map(async name=>{
            const meta=actions[name];
            if(!meta)return;
            const ver=meta.webpSha256?`?v=${meta.webpSha256.slice(0,8)}`:"";
            const img=await loadImg(`${SPRITE_BASE}/${meta.file}${ver}`);
            if(img&&active)spriteCache.set(name,{meta,img});
          }),
          ...Object.entries(PROP_FILES).map(async([k,file])=>{
            const img=await loadImg(`${PROP_BASE}/${file}`);
            if(img&&active)propCache.set(k,img);
          })
        ]);
      }catch{return}
      if(!active)return;

      const canvas=canvasRef.current;
      const ctx=canvas?.getContext("2d");
      if(!canvas||!ctx)return;

      const W=460,H=350;
      const dpr=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(W*dpr);
      canvas.height=Math.round(H*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);

      let lastTs=performance.now();
      const render=(now:number)=>{
        if(!active)return;
        const dt=Math.min(0.05,(now-lastTs)/1000);
        lastTs=now;
        const st=animRef.current;
        const cur=stateRef.current;
        st.time+=dt;

        const ch=cur.choreo;
        const isDancing=cur.danceParty;
        const targetDuckX=isDancing?0.44:ch.duckX;
        const targetCatX=isDancing?0.74:ch.catX;
        const lerp=reducedMotion?1:Math.min(1,dt*5.8);
        const camLerp=reducedMotion?1:Math.min(1,dt*3.4);
        st.duckX+=(targetDuckX-st.duckX)*lerp;
        st.catX+=(targetCatX-st.catX)*lerp;
        st.propX+=(ch.propX-st.propX)*lerp;
        st.propY+=(ch.propY-st.propY)*lerp;
        st.propScale+=(ch.propScale-st.propScale)*lerp;
        st.camZoom+=((reducedMotion?1:(isDancing?1.06:ch.camZoom))-st.camZoom)*camLerp;
        st.camFocusX+=((isDancing?0.5:ch.camFocusX)-st.camFocusX)*camLerp;
        st.prevDuckBounce=st.duckBounce;
        st.prevCatBounce=st.catBounce;
        if(st.duckBounce>0){
          st.duckBounce=Math.max(0,st.duckBounce-dt*2.8);
          if(st.prevDuckBounce>0&&st.duckBounce===0&&!reducedMotion){st.duckSquashX=1.09;st.duckSquashY=0.92}
        }
        if(st.catBounce>0){
          st.catBounce=Math.max(0,st.catBounce-dt*2.8);
          if(st.prevCatBounce>0&&st.catBounce===0&&!reducedMotion){st.catSquashX=1.09;st.catSquashY=0.92}
        }
        st.duckSquashX+=(1-st.duckSquashX)*Math.min(1,dt*10);
        st.duckSquashY+=(1-st.duckSquashY)*Math.min(1,dt*10);
        st.catSquashX+=(1-st.catSquashX)*Math.min(1,dt*10);
        st.catSquashY+=(1-st.catSquashY)*Math.min(1,dt*10);
        if(st.bubblePop>0)st.bubblePop=Math.max(0,st.bubblePop-dt*4.5);
        if(st.propArc>0)st.propArc=Math.max(0,st.propArc-dt*2.2);

        const duckMoving=Math.abs(targetDuckX-st.duckX)>0.032;
        const poked=now<pokeRef.current.until;
        const stagedDuckAction=poked?pokeRef.current.action:isDancing?"dance":cur.speaker===0?(ch.duckActionOverride||cur.reactions.duckAction):cur.reactions.duckAction;
        const effectiveDuckAction=duckMoving?"walk":stagedDuckAction;
        const duckTravelFacing:1|-1=duckMoving?(targetDuckX>=st.duckX?1:-1):ch.duckFacing;
        const sprite=spriteCache.get(effectiveDuckAction)||spriteCache.get("idle");
        if(sprite&&!reducedMotion){
          st.frameTimer+=dt;
          const fps=sprite.meta.fps||6;
          if(st.frameTimer>=1/fps){
            st.frameTimer-=1/fps;
            st.frameIdx=sprite.meta.loop?(st.frameIdx+1)%sprite.meta.frames:Math.min(sprite.meta.frames-1,st.frameIdx+1);
          }
        }

        // Background watercolor wall + floor with gentle cinematic camera push-in
        ctx.clearRect(0,0,W,H);
        ctx.save();
        const camX=W*st.camFocusX,camY=H*0.64;
        ctx.translate(camX,camY);
        ctx.scale(st.camZoom,st.camZoom);
        ctx.translate(-camX,-camY);

        // Hand-painted watercolor stage backdrop (falls back to procedural wall + window before load)
        const bgImg=propCache.get("bg_"+cur.theme.backdrop);
        if(bgImg){
          ctx.drawImage(bgImg,0,0,W,H);
        }else{
          const bg=ctx.createLinearGradient(0,0,0,H);
          bg.addColorStop(0,cur.theme.wallTop);
          bg.addColorStop(0.70,cur.theme.wallBottom);
          bg.addColorStop(0.71,cur.theme.floorTop);
          bg.addColorStop(1,cur.theme.floorBottom);
          ctx.fillStyle=bg;
          ctx.fillRect(0,0,W,H);

          // Procedural fallback backdrop details before watercolor image loads
          if(cur.theme.backdrop==="cafe"){
            const stripeW=38;
            for(let x=0;x<W;x+=stripeW){
              ctx.fillStyle=(Math.floor(x/stripeW)%2===0)?"rgba(156,82,54,0.22)":"rgba(255,248,236,0.55)";
              ctx.fillRect(x,0,stripeW,22);
            }
          }
          ctx.strokeStyle="rgba(122,91,66,0.42)";
          ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(0,H*0.71);ctx.lineTo(W,H*0.71);ctx.stroke();
        }

        // Soft sunlight diagonal glow + drifting warm dust motes over the watercolor stage
        const sun=ctx.createLinearGradient(24,22,W*0.66,H*0.86);
        sun.addColorStop(0,"rgba(255,248,220,0.28)");
        sun.addColorStop(1,"rgba(255,248,220,0)");
        ctx.fillStyle=sun;
        ctx.beginPath();ctx.moveTo(24,22);ctx.lineTo(114,22);ctx.lineTo(W*0.72,H);ctx.lineTo(W*0.04,H);ctx.closePath();ctx.fill();
        if(!reducedMotion){
          ctx.save();
          for(let i=0;i<6;i++){
            const mx=34+((i*47+st.time*(7+i*1.4))%180);
            const my=36+((i*39+st.time*(5+i*1.1))%185);
            const alpha=0.22+0.2*Math.sin(st.time*2.1+i*1.7);
            ctx.fillStyle=`rgba(255,244,196,${alpha.toFixed(2)})`;
            ctx.beginPath();ctx.arc(mx,my,1.7+(i%2)*0.9,0,Math.PI*2);ctx.fill();
          }
          ctx.restore();
        }

        // Top-left subtle scene + live stage-direction cue badge (keeps clear of top-right fullscreen button)
        ctx.save();
        ctx.font="700 11px sans-serif";
        const stageCue=locale.startsWith("zh")?ch.stageCueZh:ch.stageCueEn;
        const tagText=cur.scenario.level+" · "+stageCue;
        const tagW=ctx.measureText(tagText).width+18;
        ctx.fillStyle="rgba(255,255,255,0.86)";
        ctx.strokeStyle="rgba(122,91,66,0.28)";
        ctx.lineWidth=1;
        roundRect(ctx,12,12,tagW,24,12);
        ctx.fill();ctx.stroke();
        ctx.fillStyle=cur.theme.accentColor;
        ctx.fillText(tagText,21,28);
        ctx.restore();

        // Cozy wooden counter only when fallback background is active
        if(!bgImg&&(ch.style==="counter"||ch.style==="handoff_to_cat"||ch.style==="meeting")){
          ctx.save();
          const cx=W*0.35,cy=H*0.74,cw=W*0.30,chH=42;
          ctx.fillStyle=cur.theme.backdrop==="office"?"rgba(190,164,132,0.52)":"rgba(176,132,92,0.45)";
          ctx.strokeStyle="rgba(116,84,58,0.45)";
          ctx.lineWidth=1.8;
          roundRect(ctx,cx,cy,cw,chH,8);
          ctx.fill();ctx.stroke();
          ctx.fillStyle="rgba(255,248,236,0.42)";
          roundRect(ctx,cx+2,cy+2,cw-4,9,5);
          ctx.fill();
          ctx.restore();
        }

        // Center prop (animated handoff across stage!) or office chalkboard behind characters
        const drawProp=(key:string,px:number,py:number,size:number)=>{
          const img=propCache.get(key);
          if(!img)return;
          ctx.drawImage(img,px-size*0.5,py-size*0.92,size,size);
        };

        const propArcLift=reducedMotion?0:-Math.sin(st.propArc*Math.PI)*24;
        if(cur.theme.centerProp==="chalkboard"){
          const bw=176,bh=176;
          const bx=W*0.5-bw*0.5,by=H*0.76-bh*0.86;
          const boardImg=propCache.get("chalkboard");
          if(boardImg){
            ctx.drawImage(boardImg,bx,by,bw,bh);
            ctx.save();
            ctx.fillStyle="rgba(247,210,106,0.92)";
            ctx.font="700 10px sans-serif";
            ctx.fillText(cur.scenario.level+" AGENDA",bx+30,by+48,bw-60);
            ctx.fillStyle="#fffdf6";
            ctx.font="700 13px Georgia, serif";
            ctx.fillText(cur.scenario.titleEn,bx+30,by+70,bw-60);
            ctx.restore();
          }
          if(cur.theme.accentProp&&ch.propVisible){
            drawProp(cur.theme.accentProp,st.propX*W,st.propY*H+propArcLift,58*st.propScale);
          }
        }else{
          if(cur.theme.accentProp){
            const accentSize=cur.theme.accentProp==="menu_board"||cur.theme.accentProp==="suitcase"?66:48;
            drawProp(cur.theme.accentProp,W*0.10,H*0.85,accentSize);
          }
          if(ch.propVisible){
            const baseSize=
              cur.theme.centerProp==="box"?102:
              cur.theme.centerProp==="suitcase"?88:
              cur.theme.centerProp==="laptop"?82:
              cur.theme.centerProp==="passport"?74:66;
            const px=st.propX*W,py=st.propY*H+propArcLift;
            // Soft shadow under moving prop
            ctx.fillStyle="rgba(74,52,36,0.14)";
            ctx.beginPath();
            ctx.ellipse(px,st.propY*H-3,baseSize*0.28*st.propScale,5,0,0,Math.PI*2);
            ctx.fill();
            drawProp(cur.theme.centerProp,px,py,baseSize*st.propScale);
            if(cur.theme.centerProp==="laptop"&&!reducedMotion){
              // Subtle breathing screen glow on office laptop
              const glowAlpha=0.14+0.08*Math.sin(st.time*2.6);
              const lg=ctx.createRadialGradient(px,py-34*st.propScale,4,px,py-34*st.propScale,32);
              lg.addColorStop(0,`rgba(164,226,255,${glowAlpha.toFixed(2)})`);
              lg.addColorStop(1,"rgba(164,226,255,0)");
              ctx.fillStyle=lg;
              ctx.beginPath();ctx.arc(px,py-34*st.propScale,32,0,Math.PI*2);ctx.fill();
            }
            if(cur.theme.centerProp==="coffee"&&!reducedMotion){
              ctx.save();
              ctx.strokeStyle="rgba(130,112,96,0.48)";
              ctx.lineWidth=1.8;
              for(let i=-1;i<=1;i++){
                const sx=px+i*7,sy=py-54*st.propScale;
                ctx.beginPath();
                ctx.moveTo(sx,sy);
                ctx.quadraticCurveTo(sx+Math.sin(st.time*2.8+i)*4,sy-10,sx,sy-20);
                ctx.stroke();
              }
              ctx.restore();
            }
          }
        }

        // Active speaker spotlight ring on floor
        const spotX=(cur.speaker===0?st.duckX:st.catX)*W;
        ctx.save();
        ctx.fillStyle=cur.speaker===0?"rgba(142,42,99,0.13)":"rgba(58,111,143,0.14)";
        ctx.beginPath();
        ctx.ellipse(spotX,H*0.87,54,13,0,0,Math.PI*2);
        ctx.fill();
        ctx.restore();

        // Draw Speaker 0: Koolo Duck (left) with breathing, squash-stretch & listening nod
        const duckActive=cur.speaker===0;
        const duckTalkBob=duckActive&&cur.playing&&!reducedMotion?-Math.abs(Math.sin(st.time*6.2))*4.5:0;
        const duckListenNod=!duckActive&&cur.playing&&!reducedMotion?Math.max(0,Math.sin(st.time*3.2))*2.4:0;
        const duckJump=reducedMotion?0:-Math.sin(st.duckBounce*Math.PI)*16;
        const duckLean=duckActive&&cur.playing&&!reducedMotion?2.5:0;
        const duckXpx=st.duckX*W+duckLean,duckYpx=H*0.87+duckJump+duckTalkBob+duckListenNod;
        if(sprite){
          const sprSize=duckActive?168:156;
          const idx=reducedMotion?0:st.frameIdx%sprite.meta.frames;
          const col=idx%sprite.meta.cols,row=Math.floor(idx/sprite.meta.cols);
          const anchorY=sprite.meta.anchorY||0.9625;
          const breathY=reducedMotion?1:1+Math.sin(st.time*2.5)*0.018;
          const breathX=reducedMotion?1:1/breathY;
          const shScale=Math.max(0.6,1+duckJump/80);
          ctx.fillStyle="rgba(74,52,36,0.18)";
          ctx.beginPath();
          ctx.ellipse(duckXpx,H*0.87-2,sprSize*0.24*shScale,sprSize*0.05*shScale,0,0,Math.PI*2);
          ctx.fill();
          ctx.save();
          ctx.translate(duckXpx,duckYpx);
          ctx.scale(duckTravelFacing*st.duckSquashX*breathX,st.duckSquashY*breathY);
          ctx.drawImage(sprite.img,col*sprite.meta.cellW,row*sprite.meta.cellH,sprite.meta.cellW,sprite.meta.cellH,-sprSize*0.5,-sprSize*anchorY,sprSize,sprSize);
          ctx.restore();
        }

        // Draw Speaker 1: Grey Tabby Cat (right) with walk cycle, acting poses, scenario accessory & poke reaction
        const catImg=propCache.get("cat_student");
        const catTalkImg=propCache.get("cat_talk");
        const catWalkImg=propCache.get("cat_walk");
        const catActImg=propCache.get("cat_act");
        const catHatsImg=propCache.get("cat_hats");
        const catActive=cur.speaker===1&&!isDancing;
        const catMoving=Math.abs(targetCatX-st.catX)>0.025;
        const catPoked=now<catPokeRef.current.until;
        const catWalkFacing:1|-1=catMoving?(targetCatX<=st.catX?1:-1):1;
        const catWalkBob=catMoving&&!reducedMotion?-Math.abs(Math.sin(st.time*10))*4:0;
        const catTalkBob=(catActive&&cur.playing||isDancing)&&!reducedMotion?-Math.abs(Math.sin(st.time*6.5))*4.5:0;
        const catListenNod=!catActive&&!isDancing&&cur.playing&&!reducedMotion?Math.max(0,Math.sin(st.time*3.0+1.1))*2.4:0;
        const catJump=reducedMotion?0:-Math.sin(st.catBounce*Math.PI)*16;
        const catLean=catActive&&cur.playing&&!reducedMotion?-2.5:0;
        const catXpx=st.catX*W+catLean,catYpx=H*0.88+catJump+catWalkBob+catTalkBob+catListenNod;
        if(catImg||catTalkImg||catWalkImg||catActImg){
          const catSize=catActive?128:118;
          const breathY=reducedMotion?1:1+Math.sin(st.time*2.6+0.7)*0.017;
          const breathX=reducedMotion?1:1/breathY;
          const catShScale=Math.max(0.6,1+(catJump+catWalkBob)/80);
          ctx.fillStyle="rgba(74,52,36,0.17)";
          ctx.beginPath();
          ctx.ellipse(catXpx,H*0.87-2,32*catShScale,7*catShScale,0,0,Math.PI*2);
          ctx.fill();
          ctx.save();
          ctx.translate(catXpx,catYpx);
          ctx.scale(catWalkFacing*st.catSquashX*breathX,st.catSquashY*breathY);

          // Priority: walk -> dance/final -> poked -> acting beats (handoff/surprised/think) -> talk -> student idle
          const isFinalCelebrate=cur.lineIdx===cur.scenario.lines.length-1&&cur.playing;
          const isOffering=st.propArc>0.15&&cur.speaker===1;
          const isSurprised=cur.reactions.sfx==="whoa";
          const isThinking=cur.reactions.catFrame===2&&!catActive;

          if(catMoving&&catWalkImg){
            const walkFrame=reducedMotion?0:Math.floor(st.time*7.5)%6;
            const col=walkFrame%3,row=Math.floor(walkFrame/3);
            ctx.drawImage(catWalkImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }else if((isDancing||isFinalCelebrate)&&catActImg){
            // cat_act 3,4 = alternating joyful dance poses
            const danceFrame=reducedMotion?3:(Math.floor(st.time*4.5)%2===0?3:4);
            const col=danceFrame%3,row=Math.floor(danceFrame/3);
            ctx.drawImage(catActImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }else if(catPoked&&catActImg){
            // cat_act 5 = friendly high paw wave
            ctx.drawImage(catActImg,2*220,1*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }else if((isOffering||isSurprised||isThinking)&&catActImg){
            const actFrame=isOffering?0:isSurprised?1:2;
            const col=actFrame%3,row=Math.floor(actFrame/3);
            ctx.drawImage(catActImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }else if(!isDancing&&catTalkImg&&cur.playing&&(catActive||cur.reactions.catFrame===0)){
            // cat_talk 2x2: 0=gentle talk, 1=enthusiastic talk, 2=warm wave smile, 3=attentive listening smile
            let talkFrame=3;
            if(catActive){
              const seq=cur.reactions.catFrame===4?[0,1,2,1]:[0,1,0,2];
              talkFrame=reducedMotion?0:seq[Math.floor(st.time*4.8)%seq.length];
            }
            const col=talkFrame%2,row=Math.floor(talkFrame/2);
            ctx.drawImage(catTalkImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }else if(catImg){
            let catFrame=isDancing||catPoked?4:cur.reactions.catFrame;
            if(!cur.playing&&!isDancing&&!catPoked){
              catFrame=5; // sleepy when paused
            }else if(!catActive&&catFrame===0&&!reducedMotion){
              catFrame=Math.sin(st.time*1.3)>0.86?1:0;
            }
            const col=catFrame%3,row=Math.floor(catFrame/3);
            ctx.drawImage(catImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.94,catSize,catSize);
          }

          // Scenario-themed watercolor accessory on Cat (0=cafe beret, 1=travel cap, 2=office glasses, 3=daily scarf)
          if(catHatsImg){
            const acc=
              cur.theme.backdrop==="cafe"?{idx:0,dx:-catSize*0.04,dy:-catSize*0.79,sz:catSize*0.42}:
              cur.theme.backdrop==="travel"?{idx:1,dx:-catSize*0.04,dy:-catSize*0.81,sz:catSize*0.43}:
              cur.theme.backdrop==="office"?{idx:2,dx:-catSize*0.07,dy:-catSize*0.56,sz:catSize*0.40}:
              {idx:3,dx:-catSize*0.04,dy:-catSize*0.40,sz:catSize*0.35};
            const hc=acc.idx%2,hr=Math.floor(acc.idx/2);
            ctx.drawImage(catHatsImg,hc*160,hr*160,160,160,acc.dx-acc.sz*0.5,acc.dy-acc.sz*0.5,acc.sz,acc.sz);
          }
          ctx.restore();
        }

        // Subtle speaking voice-wave arcs near active speaker
        if(cur.playing&&!cur.muted){
          const wx=cur.speaker===0?duckXpx+52:catXpx-52;
          const wy=cur.speaker===0?H*0.52:H*0.56;
          const dir=cur.speaker===0?1:-1;
          ctx.save();
          ctx.strokeStyle=cur.speaker===0?"rgba(142,42,99,0.55)":"rgba(58,111,143,0.55)";
          ctx.lineWidth=2.2;
          ctx.lineCap="round";
          for(let i=0;i<2;i++){
            const r=9+i*7+(reducedMotion?0:Math.sin(st.time*7-i)*1.8);
            ctx.beginPath();
            if(dir===1)ctx.arc(wx,wy,r,-0.55,0.55);
            else ctx.arc(wx,wy,r,Math.PI-0.55,Math.PI+0.55);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Reaction & Acting Emotion FX (? / ! / ★ / ♪ / sweat drop)
        const activeFx=ch.emotiveFx!=="none"?ch.emotiveFx:cur.reactions.fx;
        if(activeFx!=="none"){
          const fxX=(cur.speaker===0?duckXpx+34:catXpx-34);
          const fxY=Math.max(82,(cur.speaker===0?duckYpx-138:catYpx-116)+(reducedMotion?0:Math.sin(st.time*4)*3));
          ctx.save();
          ctx.font="800 22px Georgia, serif";
          if(activeFx==="star"){
            const starImg=propCache.get("star");
            if(starImg){
              const sSz=32+(reducedMotion?0:Math.sin(st.time*6)*2.5);
              ctx.drawImage(starImg,fxX-sSz*0.5,fxY-sSz*0.65,sSz,sSz);
            }else{
              ctx.fillStyle="#e69528";ctx.fillText("★",fxX,fxY);
            }
          }else if(activeFx==="question"){
            ctx.fillStyle="#8e2a63";ctx.fillText("?",fxX,fxY);
          }else if(activeFx==="aha"){
            ctx.fillStyle="#d96b27";ctx.fillText("!",fxX,fxY);
          }else if(activeFx==="music"){
            ctx.fillStyle="#3e7c59";ctx.fillText("♪",fxX,fxY);
          }else if(activeFx==="sweat"){
            // Two cute watercolor sweat drops for worried acting beats
            ctx.fillStyle="#5b9bd5";
            const dropY=fxY+(reducedMotion?0:(st.time*18)%8);
            ctx.beginPath();
            ctx.moveTo(fxX,dropY-10);
            ctx.quadraticCurveTo(fxX+6,dropY,fxX,dropY+4);
            ctx.quadraticCurveTo(fxX-6,dropY,fxX,dropY-10);
            ctx.fill();
          }
          ctx.restore();
        }

        // End cinematic camera transform before drawing grounded UI nameplates & comic bubble
        ctx.restore();

        // Storybook comic speech bubble above the active speaker with key-phrase highlight
        if(!isDancing&&!cur.listenOnly&&cur.lineEn){
          const speakerX=cur.speaker===0?duckXpx:catXpx;
          const bubbleBorder=cur.speaker===0?"#8e2a63":"#2f5d7c";
          const maxBubbleW=296;
          const padX=13,padY=9,lineH=18;
          ctx.save();
          ctx.font="700 13.5px Georgia, serif";
          const wrapped=wrapBubbleLines(ctx,cur.lineEn,maxBubbleW-padX*2,3);
          const contentW=Math.max(76,...wrapped.map(l=>ctx.measureText(l).width));
          const bw=Math.min(maxBubbleW,contentW+padX*2);
          const bh=wrapped.length*lineH+padY*2;
          const bx=Math.max(12,Math.min(W-bw-12,speakerX-bw*0.5));
          const by=44;
          const popScale=reducedMotion?1:1+Math.sin(st.bubblePop*Math.PI)*0.07;
          const tailTipX=Math.max(bx+18,Math.min(bx+bw-18,speakerX));

          ctx.translate(bx+bw*0.5,by+bh*0.5);
          ctx.scale(popScale,popScale);
          ctx.translate(-(bx+bw*0.5),-(by+bh*0.5));

          // Soft drop shadow + creamy comic bubble body
          ctx.shadowColor="rgba(54,36,24,0.14)";
          ctx.shadowBlur=10;
          ctx.shadowOffsetY=3;
          ctx.fillStyle="rgba(255,253,247,0.96)";
          ctx.strokeStyle=bubbleBorder;
          ctx.lineWidth=2;
          roundRect(ctx,bx,by,bw,bh,14);
          ctx.fill();
          ctx.shadowColor="transparent";
          ctx.stroke();

          // Speech bubble tail pointing toward the speaking character
          ctx.beginPath();
          ctx.moveTo(tailTipX-7,by+bh-1);
          ctx.lineTo(tailTipX+(cur.speaker===0?-3:3),by+bh+10);
          ctx.lineTo(tailTipX+7,by+bh-1);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(tailTipX-7,by+bh);
          ctx.lineTo(tailTipX+(cur.speaker===0?-3:3),by+bh+10);
          ctx.lineTo(tailTipX+7,by+bh);
          ctx.stroke();

          // Typewriter reveal synced with elapsed line time + key-phrase highlight
          const elapsed=Math.max(0,now-st.lineStartAt);
          const charBudget=reducedMotion?cur.lineEn.length:Math.min(cur.lineEn.length,Math.max(1,Math.floor(elapsed/34)));
          const spans=findPhraseSpans(cur.lineEn,cur.scenario.phrases);
          let cursor=0;
          wrapped.forEach((lineText,idx)=>{
            while(cursor<cur.lineEn.length&&/\s/.test(cur.lineEn[cursor])&&!/^\s/.test(lineText))cursor++;
            const shownCount=Math.max(0,Math.min(lineText.length,charBudget-cursor));
            const shown=lineText.slice(0,shownCount);
            const ly=by+padY+13+idx*lineH;
            if(shown){
              // Highlight matching key phrases in warm amber pill behind text
              for(const sp of spans){
                const from=Math.max(0,sp.start-cursor),to=Math.min(shown.length,sp.end-cursor);
                if(to<=from)continue;
                const left=bx+padX+ctx.measureText(shown.slice(0,from)).width;
                const width=ctx.measureText(shown.slice(from,to)).width;
                ctx.fillStyle="rgba(247,210,106,0.42)";
                roundRect(ctx,left-2,ly-12,width+4,15,4);
                ctx.fill();
              }
              ctx.fillStyle="#2f231e";
              ctx.fillText(shown,bx+padX,ly,bw-padX*2);
            }
            cursor+=lineText.length;
          });
          ctx.restore();
        }

        // Role Nameplates under Duck & Cat (clearly indicating who is who)
        const drawNameplate=(cx:number,label:string,isSpeaking:boolean,activeBg:string)=>{
          ctx.save();
          ctx.font="700 12px sans-serif";
          const padX=11;
          const maxW=186;
          const textW=Math.min(maxW-padX*2,ctx.measureText(label).width);
          const boxW=textW+padX*2;
          const boxH=24;
          const bx=Math.max(8,Math.min(W-boxW-8,cx-boxW*0.5));
          const by=H-30;
          ctx.fillStyle=isSpeaking?activeBg:"rgba(255,253,247,0.88)";
          ctx.strokeStyle=isSpeaking?activeBg:"rgba(122,91,66,0.32)";
          ctx.lineWidth=1.5;
          roundRect(ctx,bx,by,boxW,boxH,12);
          ctx.fill();ctx.stroke();
          ctx.fillStyle=isSpeaking?"#ffffff":"#4e3d32";
          ctx.textAlign="center";
          ctx.fillText(label,bx+boxW*0.5,by+16,maxW-padX*2);
          ctx.restore();
        };
        drawNameplate(duckXpx,cur.roleDuck,duckActive,"#6d1f52");
        drawNameplate(catXpx,cur.roleCat,catActive,"#2f5d7c");

        // Celebration confetti particles
        for(let i=st.particles.length-1;i>=0;i--){
          const pt=st.particles[i];
          pt.life+=dt;
          if(pt.life>=pt.maxLife){st.particles.splice(i,1);continue}
          pt.x+=pt.vx*dt;
          pt.y+=pt.vy*dt;
          pt.vy+=150*dt;
          ctx.save();
          ctx.globalAlpha=1-pt.life/pt.maxLife;
          ctx.fillStyle=pt.color;
          ctx.beginPath();
          ctx.arc(pt.x,pt.y,pt.r,0,Math.PI*2);
          ctx.fill();
          ctx.restore();
        }

        if(!reducedMotion)rafId=requestAnimationFrame(render);
      };

      drawOnceRef.current=()=>{if(reducedMotion)render(performance.now())};
      render(performance.now());
    };

    void start();
    return()=>{active=false;drawOnceRef.current=null;if(rafId)cancelAnimationFrame(rafId)};
  },[locale]);

}
