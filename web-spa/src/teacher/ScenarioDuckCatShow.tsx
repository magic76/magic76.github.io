import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {EnglishScenario} from "./englishScenarios";
import type {CourseLesson} from "./courseTypes";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import {installPiperVoice} from "./learningPiper";
import {playDuckSfx} from "./duckShowSfx";
import {courseLessonToWarmupScenario,resolveLineChoreography,resolveLineReactions,resolveScenarioStageTheme,type ScenarioPropKey} from "./scenarioTheaterScenes";
import {useDuckFocus} from "./duckFocus";
import {DuckPlayerIcon} from "./duckPlayerIcons";
import "./duckShowPlayer.css";
import "./englishScenarios.css";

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
const PROP_FILES:Record<ScenarioPropKey|"cat_student"|"cat_talk",string>={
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
  cat_talk:"prop_cat_talk_f4_220x220.webp"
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

export function ScenarioDuckCatShow({
  scenario,
  scenarioIndex,
  totalScenarios,
  locale,
  onPrevScenario,
  onNextScenario,
  nextScenarioTitle,
  onPracticeTeacher,
  onClose,
  closeLabel,
  badgeLabel
}:{
  scenario:EnglishScenario;
  scenarioIndex:number;
  totalScenarios:number;
  locale:string;
  onPrevScenario?:()=>void;
  onNextScenario?:()=>void;
  nextScenarioTitle?:string;
  onPracticeTeacher?:()=>void;
  onClose?:()=>void;
  closeLabel?:string;
  badgeLabel?:string;
}){
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const label=(tw:string,jp:string,kr:string,english:string)=>zh?tw:ja?jp:ko?kr:english;
  const theme=useMemo(()=>resolveScenarioStageTheme(scenario),[scenario]);
  const [lineIdx,setLineIdx]=useState(0);
  const [replay,setReplay]=useState(0);
  const [finished,setFinished]=useState(false);
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
  const [muted,setMuted]=useState(false);
  const [showSubtitles,setShowSubtitles]=useState(true);
  const [autoNext,setAutoNext]=useState(false);
  const [danceParty,setDanceParty]=useState(false);
  const [more,setMore]=useState(false);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const pokeRef=useRef<{until:number;action:"wave"|"aha"}>({until:0,action:"wave"});
  const catPokeRef=useRef<{until:number}>({until:0});
  const {rootRef,fullscreen,toggleFullscreen,controlsVisible,wakeControls,toggleControls}=useDuckFocus(playing&&!danceParty,finished||more);

  useEffect(()=>{
    let active=true;
    void installPiperVoice(()=>{}).catch((error:unknown)=>{
      if(active)console.warn("Piper Kristin background download failed; device speech remains active",error);
    });
    return()=>{active=false};
  },[]);
  const drawOnceRef=useRef<(()=>void)|null>(null);

  const line=scenario.lines[lineIdx]||scenario.lines[0];
  const [speaker,lineEn,lineZh]=line;
  const reactions=useMemo(()=>resolveLineReactions(lineEn,speaker,lineIdx,scenario.lines.length),[lineEn,speaker,lineIdx,scenario.lines.length]);
  const choreo=useMemo(()=>resolveLineChoreography(scenario,lineIdx),[scenario,lineIdx]);

  const roleDuck=zh?`${scenario.rolesZh[0]} 小鴨`:ja?`${scenario.roles[0]} アヒル`:`${scenario.roles[0]} · Duck`;
  const roleCat=zh?`${scenario.rolesZh[1]} 小貓`:ja?`${scenario.roles[1]} ネコ`:`${scenario.roles[1]} · Cat`;
  const speakerBadge=speaker===0?roleDuck:roleCat;

  const stateRef=useRef({
    scenario,
    theme,
    lineIdx,
    speaker,
    lineEn,
    reactions,
    choreo,
    playing,
    muted,
    danceParty,
    roleDuck,
    roleCat
  });
  stateRef.current={scenario,theme,lineIdx,speaker,lineEn,reactions,choreo,playing,muted,danceParty,roleDuck,roleCat};

  const animRef=useRef({
    duckX:-0.14,
    catX:1.14,
    propX:0.50,
    propY:0.82,
    propScale:0.95,
    propArc:0,
    camZoom:1,
    camFocusX:0.5,
    duckBounce:0,
    prevDuckBounce:0,
    catBounce:0,
    prevCatBounce:0,
    duckSquashX:1,
    duckSquashY:1,
    catSquashX:1,
    catSquashY:1,
    bubblePop:0,
    lineStartAt:0,
    frameIdx:0,
    frameTimer:0,
    time:0,
    particles:[] as Array<{x:number;y:number;vx:number;vy:number;life:number;maxLife:number;color:string;r:number}>
  });

  useEffect(()=>{
    setLineIdx(0);
    setFinished(false);
    setPlaying(true);
    setDanceParty(false);
    const first=resolveLineChoreography(scenario,0);
    animRef.current.duckX=-0.14;
    animRef.current.catX=1.14;
    animRef.current.propX=first.propX;
    animRef.current.propY=first.propY;
    animRef.current.propScale=first.propScale;
    animRef.current.camZoom=1;
    animRef.current.camFocusX=0.5;
  },[scenario]);

  useEffect(()=>{
    const st=animRef.current;
    st.frameIdx=0;
    st.frameTimer=0;
    st.bubblePop=1;
    st.lineStartAt=performance.now();
    if(speaker===0){
      st.duckBounce=1;
      st.duckSquashX=0.92;
      st.duckSquashY=1.09;
    }else{
      st.catBounce=1;
      st.catSquashX=0.92;
      st.catSquashY=1.09;
    }
    const propSliding=Math.abs(choreo.propX-st.propX)>0.06;
    if(propSliding){
      st.propArc=1;
    }

    if(!stateRef.current.muted&&stateRef.current.playing){
      if(lineIdx===0){
        if(theme.backdrop==="cafe")playDuckSfx("bell");
        else if(theme.backdrop==="travel")playDuckSfx("chime");
        else if(theme.backdrop==="office")playDuckSfx("ding");
        else if(reactions.sfx)playDuckSfx(reactions.sfx);
      }else if(propSliding){
        playDuckSfx("whoosh");
      }else if(reactions.sfx){
        playDuckSfx(reactions.sfx);
      }
    }
    if(reactions.fx==="star"||choreo.emotiveFx==="star"){
      const colors=["#e69528","#8e2a63","#3e7c59","#f2c14e","#5b8cc4"];
      const originX=speaker===0?145:315;
      for(let i=0;i<14;i++){
        const ang=-Math.PI*0.85+Math.random()*Math.PI*0.7;
        const spd=50+Math.random()*85;
        st.particles.push({
          x:originX+(Math.random()-0.5)*42,
          y:186+(Math.random()-0.5)*18,
          vx:Math.cos(ang)*spd,
          vy:Math.sin(ang)*spd-24,
          life:0,
          maxLife:1.1+Math.random()*0.35,
          color:colors[i%colors.length],
          r:2.8+Math.random()*2.5
        });
      }
    }
    drawOnceRef.current?.();
  },[lineIdx,speaker,reactions,choreo,playing,theme.backdrop]);

  // English-only speech playback director with automatic line & scenario chaining
  const runIdRef=useRef(0);
  const nextScenarioRef=useRef(onNextScenario);
  nextScenarioRef.current=onNextScenario;

  // Dance party trigger: plays upbeat groove & spawns confetti!
  useEffect(()=>{
    if(!danceParty)return;
    stopLearningSpeech();
    if(!stateRef.current.muted)playDuckSfx("dance");
    const st=animRef.current;
    const colors=["#e69528","#8e2a63","#3e7c59","#f2c14e","#5b8cc4"];
    for(let i=0;i<18;i++){
      const ang=-Math.PI*0.9+Math.random()*Math.PI*0.8;
      const spd=60+Math.random()*95;
      st.particles.push({
        x:230+(Math.random()-0.5)*70,
        y:180+(Math.random()-0.5)*22,
        vx:Math.cos(ang)*spd,
        vy:Math.sin(ang)*spd-28,
        life:0,
        maxLife:1.25+Math.random()*0.35,
        color:colors[i%colors.length],
        r:3+Math.random()*2.6
      });
    }
    const id=window.setInterval(()=>{
      if(!stateRef.current.muted)playDuckSfx("dance");
    },1600);
    return()=>window.clearInterval(id);
  },[danceParty]);

  useEffect(()=>{
    if(!playing||danceParty){stopLearningSpeech();return}
    const myRun=++runIdRef.current;
    const wait=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));

    const playLine=async()=>{
      const current=scenario.lines[lineIdx];
      if(!current)return;
      const [lineSpeaker,text]=current;
      const fallbackHold=Math.max(2000,Math.min(4200,text.length*65));
      if(!muted&&text){
        try{
          // Distinct character voices: Speaker 0 (Duck) bright & lively; Speaker 1 (Cat) contrasting deeper & calmer voice
          await speakLearningText(text,"en",{
            speed,
            voiceIndex:lineSpeaker,
            pitch:lineSpeaker===0?1.35:0.72,
            rateScale:lineSpeaker===0?1.04:0.94,
            piperPitchScale:lineSpeaker===1?0.9:1
          });
          if(runIdRef.current!==myRun)return;
          const dramaticBeat=text.includes("?")||text.includes("!");
          const basePause=speed==="slow"?780:500;
          await wait(dramaticBeat?basePause+180:basePause);
        }catch{
          if(runIdRef.current!==myRun)return;
          await wait(speed==="slow"?Math.round(fallbackHold*1.3):fallbackHold);
        }
      }else{
        await wait(speed==="slow"?Math.round(fallbackHold*1.3):fallbackHold);
      }
      if(runIdRef.current!==myRun)return;
      if(lineIdx+1<scenario.lines.length){
        setLineIdx(lineIdx+1);
      }else if(autoNext&&nextScenarioRef.current){
        await wait(950);
        if(runIdRef.current!==myRun)return;
        nextScenarioRef.current();
      }else{
        setFinished(true);
        setPlaying(false);
      }
    };

    void playLine();
    return()=>{
      if(runIdRef.current===myRun)runIdRef.current+=1;
      stopLearningSpeech();
    };
  },[playing,danceParty,lineIdx,replay,scenario,muted,speed,autoNext]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  // Canvas 2D dual-character watercolor stage
  useEffect(()=>{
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

        const bg=ctx.createLinearGradient(0,0,0,H);
        bg.addColorStop(0,cur.theme.wallTop);
        bg.addColorStop(0.70,cur.theme.wallBottom);
        bg.addColorStop(0.71,cur.theme.floorTop);
        bg.addColorStop(1,cur.theme.floorBottom);
        ctx.fillStyle=bg;
        ctx.fillRect(0,0,W,H);

        // Backdrop architectural details per theme with living ambient motion
        if(cur.theme.backdrop==="cafe"){
          // Striped warm café awning along the top edge
          const stripeW=38;
          for(let x=0;x<W;x+=stripeW){
            ctx.fillStyle=(Math.floor(x/stripeW)%2===0)?"rgba(156,82,54,0.22)":"rgba(255,248,236,0.55)";
            ctx.fillRect(x,0,stripeW,22);
          }
          // Swaying warm café pendant lamps
          const sway=reducedMotion?0:Math.sin(st.time*1.35)*3;
          for(const lx of [166,296]){
            ctx.save();
            ctx.strokeStyle="rgba(122,86,62,0.55)";
            ctx.lineWidth=1.5;
            ctx.beginPath();ctx.moveTo(lx,22);ctx.lineTo(lx+sway,54);ctx.stroke();
            const glow=ctx.createRadialGradient(lx+sway,60,2,lx+sway,60,26);
            glow.addColorStop(0,"rgba(255,232,168,0.42)");
            glow.addColorStop(1,"rgba(255,232,168,0)");
            ctx.fillStyle=glow;
            ctx.beginPath();ctx.arc(lx+sway,60,26,0,Math.PI*2);ctx.fill();
            ctx.fillStyle="#c9804e";
            ctx.beginPath();ctx.arc(lx+sway,56,9,Math.PI,0);ctx.closePath();ctx.fill();
            ctx.restore();
          }
          // Sunlit café window with slowly drifting cloud
          ctx.save();
          ctx.fillStyle="rgba(255,252,240,0.76)";
          ctx.strokeStyle="rgba(148,112,82,0.42)";
          ctx.lineWidth=2;
          roundRect(ctx,24,36,88,92,8);
          ctx.fill();
          ctx.save();ctx.clip();
          const cxCloud=28+((st.time*6)%110)-16;
          ctx.fillStyle="rgba(222,238,248,0.6)";
          ctx.beginPath();ctx.arc(cxCloud,64,12,0,Math.PI*2);ctx.arc(cxCloud+12,61,14,0,Math.PI*2);ctx.arc(cxCloud+24,65,10,0,Math.PI*2);ctx.fill();
          ctx.restore();
          roundRect(ctx,24,36,88,92,8);ctx.stroke();
          ctx.beginPath();ctx.moveTo(68,36);ctx.lineTo(68,128);ctx.moveTo(24,82);ctx.lineTo(112,82);ctx.stroke();
          ctx.restore();
        }else if(cur.theme.backdrop==="travel"){
          // Arched sunlit travel window with drifting clouds & tiny passing plane
          ctx.save();
          ctx.fillStyle="rgba(255,255,255,0.72)";
          ctx.strokeStyle="rgba(82,124,152,0.36)";
          ctx.lineWidth=2;
          roundRect(ctx,26,24,104,104,44);
          ctx.fill();
          ctx.save();ctx.clip();
          const cloudDrift=reducedMotion?0:((st.time*7)%130)-22;
          ctx.fillStyle="rgba(186,218,238,0.52)";
          ctx.beginPath();ctx.arc(46+cloudDrift,72,15,0,Math.PI*2);ctx.arc(66+cloudDrift,68,18,0,Math.PI*2);ctx.arc(82+cloudDrift,74,12,0,Math.PI*2);ctx.fill();
          // Tiny airplane silhouette gliding across the sky window
          const px=reducedMotion?76:20+((st.time*14)%128);
          const py=54-Math.sin((px-20)/128*Math.PI)*10;
          ctx.fillStyle="rgba(90,130,158,0.55)";
          ctx.beginPath();ctx.moveTo(px+8,py);ctx.lineTo(px-6,py-4);ctx.lineTo(px-3,py);ctx.lineTo(px-6,py+4);ctx.closePath();ctx.fill();
          ctx.restore();
          roundRect(ctx,26,24,104,104,44);ctx.stroke();
          ctx.restore();
        }else if(cur.theme.backdrop==="office"){
          // Clean studio window with soft skyline & subtle daylight
          ctx.save();
          ctx.fillStyle="rgba(255,255,252,0.76)";
          ctx.strokeStyle="rgba(86,118,100,0.34)";
          ctx.lineWidth=2;
          roundRect(ctx,22,22,94,98,8);
          ctx.fill();
          ctx.save();ctx.clip();
          ctx.fillStyle="rgba(176,200,188,0.34)";
          ctx.fillRect(30,86,16,34);ctx.fillRect(50,74,20,46);ctx.fillRect(74,82,18,38);ctx.fillRect(96,90,14,30);
          ctx.restore();
          roundRect(ctx,22,22,94,98,8);ctx.stroke();
          ctx.beginPath();ctx.moveTo(69,22);ctx.lineTo(69,120);ctx.stroke();
          ctx.restore();
        }else{
          // Cozy sunlit home window with gently swaying leaves outside
          ctx.save();
          ctx.fillStyle="rgba(255,250,235,0.76)";
          ctx.strokeStyle="rgba(148,118,90,0.42)";
          ctx.lineWidth=2;
          roundRect(ctx,22,22,90,98,8);
          ctx.fill();
          ctx.save();ctx.clip();
          const leafSway=reducedMotion?0:Math.sin(st.time*1.8)*3;
          ctx.fillStyle="rgba(124,174,116,0.38)";
          ctx.beginPath();ctx.ellipse(36+leafSway,38,14,7,-0.3,0,Math.PI*2);ctx.ellipse(52+leafSway*0.8,32,12,6,0.2,0,Math.PI*2);ctx.fill();
          ctx.restore();
          roundRect(ctx,22,22,90,98,8);ctx.stroke();
          ctx.beginPath();ctx.moveTo(67,22);ctx.lineTo(67,120);ctx.moveTo(22,71);ctx.lineTo(112,71);ctx.stroke();
          ctx.restore();
        }

        // Soft sunlight diagonal glow + drifting warm dust motes
        const sun=ctx.createLinearGradient(24,22,W*0.66,H*0.86);
        sun.addColorStop(0,"rgba(255,248,220,0.38)");
        sun.addColorStop(1,"rgba(255,248,220,0)");
        ctx.fillStyle=sun;
        ctx.beginPath();ctx.moveTo(24,22);ctx.lineTo(114,22);ctx.lineTo(W*0.72,H);ctx.lineTo(W*0.04,H);ctx.closePath();ctx.fill();
        if(!reducedMotion){
          ctx.save();
          for(let i=0;i<6;i++){
            const mx=34+((i*47+st.time*(7+i*1.4))%180);
            const my=36+((i*39+st.time*(5+i*1.1))%185);
            const alpha=0.2+0.2*Math.sin(st.time*2.1+i*1.7);
            ctx.fillStyle=`rgba(255,244,196,${alpha.toFixed(2)})`;
            ctx.beginPath();ctx.arc(mx,my,1.7+(i%2)*0.9,0,Math.PI*2);ctx.fill();
          }
          ctx.restore();
        }

        // Top-right subtle scene + live stage-direction cue badge
        ctx.save();
        ctx.font="700 11px sans-serif";
        const stageCue=locale.startsWith("zh")?ch.stageCueZh:ch.stageCueEn;
        const tagText=cur.scenario.level+" · "+stageCue;
        const tagW=ctx.measureText(tagText).width+18;
        ctx.fillStyle="rgba(255,255,255,0.82)";
        ctx.strokeStyle="rgba(122,91,66,0.28)";
        ctx.lineWidth=1;
        roundRect(ctx,W-tagW-14,14,tagW,24,12);
        ctx.fill();ctx.stroke();
        ctx.fillStyle=cur.theme.accentColor;
        ctx.fillText(tagText,W-tagW-5,30);
        ctx.restore();

        // Floor divider line + cozy wooden counter/table for counter & office scenes
        ctx.strokeStyle="rgba(122,91,66,0.42)";
        ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,H*0.71);ctx.lineTo(W,H*0.71);ctx.stroke();
        if(ch.style==="counter"||ch.style==="handoff_to_cat"||ch.style==="meeting"){
          ctx.save();
          const cx=W*0.35,cy=H*0.74,cw=W*0.30,chH=42;
          ctx.fillStyle=cur.theme.backdrop==="office"?"rgba(190,164,132,0.52)":"rgba(176,132,92,0.45)";
          ctx.strokeStyle="rgba(116,84,58,0.45)";
          ctx.lineWidth=1.8;
          roundRect(ctx,cx,cy,cw,chH,8);
          ctx.fill();ctx.stroke();
          // Table top highlight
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

        // Draw Speaker 1: Grey Tabby Cat (right) with walk bounce, squash-stretch, listening nod & poke reaction
        const catImg=propCache.get("cat_student");
        const catTalkImg=propCache.get("cat_talk");
        const catActive=cur.speaker===1&&!isDancing;
        const catMoving=Math.abs(targetCatX-st.catX)>0.025;
        const catPoked=now<catPokeRef.current.until;
        const catWalkBob=catMoving&&!reducedMotion?-Math.abs(Math.sin(st.time*10))*5:0;
        const catTalkBob=(catActive&&cur.playing||isDancing)&&!reducedMotion?-Math.abs(Math.sin(st.time*6.5))*4.5:0;
        const catListenNod=!catActive&&!isDancing&&cur.playing&&!reducedMotion?Math.max(0,Math.sin(st.time*3.0+1.1))*2.4:0;
        const catJump=reducedMotion?0:-Math.sin(st.catBounce*Math.PI)*16;
        const catLean=catActive&&cur.playing&&!reducedMotion?-2.5:0;
        const catXpx=st.catX*W+catLean,catYpx=H*0.88+catJump+catWalkBob+catTalkBob+catListenNod;
        if(catImg||catTalkImg){
          const useTalkSheet=Boolean(!isDancing&&!catPoked&&catTalkImg&&cur.playing&&(catActive||cur.reactions.catFrame===0));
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
          ctx.scale(st.catSquashX*breathX,st.catSquashY*breathY);
          if(useTalkSheet&&catTalkImg){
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
        if(!isDancing&&cur.lineEn){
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

  const handleClose=useCallback(()=>{stopLearningSpeech();onClose?.()},[onClose]);
  const playLine=useCallback((index:number)=>{
    setDanceParty(false);
    setLineIdx(Math.max(0,Math.min(scenario.lines.length-1,index)));
    setFinished(false);
    setReplay(v=>v+1);
    setPlaying(true);
  },[scenario.lines.length]);
  const togglePlayback=useCallback(()=>{
    if(danceParty){setDanceParty(false);setPlaying(true);return}
    if(finished){playLine(0);return}
    setPlaying(p=>!p);
  },[danceParty,finished,playLine]);
  const handleStageClick=(event:React.MouseEvent<HTMLCanvasElement>)=>{
    const rect=event.currentTarget.getBoundingClientRect();
    if(rect.width>0&&rect.height>0){
      const x=(event.clientX-rect.left)/rect.width;
      const y=(event.clientY-rect.top)/rect.height;
      const st=animRef.current;
      if(Math.abs(x-st.duckX)<0.16&&y>0.42&&y<0.96){
        st.duckBounce=1;
        st.duckSquashX=0.88;
        st.duckSquashY=1.14;
        pokeRef.current={until:performance.now()+1050,action:pokeRef.current.action==="wave"?"aha":"wave"};
        if(!muted)playDuckSfx("hop");
        drawOnceRef.current?.();
        return;
      }
      if(Math.abs(x-st.catX)<0.16&&y>0.44&&y<0.96){
        st.catBounce=1;
        st.catSquashX=0.88;
        st.catSquashY=1.14;
        catPokeRef.current={until:performance.now()+1050};
        const colors=["#f2c14e","#5b8cc4","#8e2a63"];
        for(let i=0;i<6;i++){
          const ang=-Math.PI*0.85+Math.random()*Math.PI*0.7;
          const spd=45+Math.random()*65;
          st.particles.push({x:st.catX*460,y:240,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-20,life:0,maxLife:0.9,color:colors[i%colors.length],r:2.6});
        }
        if(!muted)playDuckSfx("aha");
        drawOnceRef.current?.();
        return;
      }
    }
    (fullscreen?toggleControls:togglePlayback)();
  };

  return <section ref={rootRef} className="duck-show-shell" data-focus={fullscreen||undefined} data-hidden={!controlsVisible||undefined} role="region" aria-label={label("小鴨小貓情境劇場","アヒルとネコのシーン劇場","오리와 고양이 상황 극장","Duck & Cat Scenario Theater")} onKeyDown={event=>{if(event.key==="Escape")setMore(false);wakeControls()}}>
    {badgeLabel&&!fullscreen&&<header className="scenario-warmup-bar">
      <div className="scenario-warmup-ep">
        <span className="scenario-warmup-badge">{badgeLabel||`${scenarioIndex+1}/${totalScenarios} · ${scenario.level}`}</span>
        <strong>{zh?scenario.titleZh:scenario.titleEn}</strong>
      </div>
      {onClose&&<button type="button" className="scenario-warmup-close" onClick={handleClose}>{closeLabel||label("收合劇場","閉じる","닫기","Close show")}</button>}
    </header>}

    <div className="duck-show-stage">
      <canvas ref={canvasRef} className="duck-show-canvas" width={460} height={350} aria-label={lineEn+(zh&&lineZh?" — "+lineZh:"")} onClick={handleStageClick}/>
      <div className="duck-show-progress" aria-hidden="true"><span style={{width:`${((lineIdx+1)/Math.max(1,scenario.lines.length))*100}%`}}/></div>
      <button type="button" className="duck-expand" onClick={toggleFullscreen} aria-label={fullscreen?label("退出全螢幕","全画面を終了","전체 화면 종료","Exit fullscreen"):label("全螢幕","全画面","전체 화면","Fullscreen")}><DuckPlayerIcon name={fullscreen?"shrink":"expand"}/></button>
    </div>

    <div className="duck-deck" onPointerDown={wakeControls} onFocus={wakeControls}>
      <div className="duck-show-controls">
        <button type="button" onClick={()=>playLine(lineIdx-1)} disabled={lineIdx===0} aria-label={label("上一句","前のセリフ","이전 대사","Previous line")}><DuckPlayerIcon name="previous"/></button>
        <button type="button" onClick={()=>playLine(lineIdx)} aria-label={label("重聽這句","もう一度聞く","다시 듣기","Replay line")}><DuckPlayerIcon name="replay"/></button>
        <button type="button" className="duck-show-play" onClick={togglePlayback} aria-label={finished?label("再看一次","もう一度","다시 보기","Replay scenario"):playing&&!danceParty?label("暫停","一時停止","일시정지","Pause"):label("播放","再生","재생","Play")}><DuckPlayerIcon name={finished?"replay":playing&&!danceParty?"pause":"play"}/></button>
        <button type="button" onClick={()=>playLine(lineIdx+1)} disabled={lineIdx+1>=scenario.lines.length} aria-label={label("下一句","次のセリフ","다음 대사","Next line")}><DuckPlayerIcon name="next"/></button>
        <button type="button" aria-label={label("播放速度","再生速度","재생 속도","Playback speed")} aria-pressed={speed==="slow"} onClick={()=>setSpeed(s=>s==="slow"?"normal":"slow")}>{speed==="slow"?"0.85×":"1×"}</button>
        <button type="button" className="duck-show-subtitle-toggle" aria-label={label("字幕與翻譯","字幕と翻訳","자막 및 번역","Subtitles and translation")} aria-pressed={showSubtitles} onClick={()=>setShowSubtitles(v=>!v)}>CC</button>
        <button type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)} aria-label={label("更多播放選項","その他","더 보기","More controls")}><DuckPlayerIcon name="more"/></button>
      </div>

      {more&&<div className="duck-more">
        <button type="button" aria-pressed={muted} onClick={()=>setMuted(m=>!m)}>{label("靜音","ミュート","음소거","Mute")}</button>
        {onNextScenario&&<button type="button" aria-pressed={autoNext} onClick={()=>setAutoNext(v=>!v)}>{label("連播","連続再生","연속 재생","Auto play")}</button>}
        <button type="button" aria-pressed={danceParty} onClick={()=>setDanceParty(d=>!d)}>{label("小鴨跳舞","ダンス","댄스","Dance")}</button>
        {onPrevScenario&&<button type="button" onClick={()=>{setMore(false);onPrevScenario()}}>{label("上一情境","前のシーン","이전 상황","Previous")}</button>}
        {onNextScenario&&<button type="button" onClick={()=>{setMore(false);onNextScenario()}}>{label("下一情境","次のシーン","다음 상황","Next")}</button>}
      </div>}

      {finished&&scenario.phrases.length>0&&<div className="duck-recap" lang="en">{scenario.phrases.slice(0,4).map(([phrase])=><span key={phrase}>{phrase}</span>)}</div>}
      {finished&&onNextScenario&&<button type="button" className="duck-show-next-lesson" onClick={onNextScenario}>{label("下一情境：","次のシーン：","다음 상황: ","Next scenario: ")}{nextScenarioTitle||label("下一個","次へ","다음","Next")} →</button>}
      {finished&&onPracticeTeacher&&<button type="button" className="duck-show-teacher-cta" onClick={()=>{stopLearningSpeech();onPracticeTeacher()}}>{label("跟 AI 老師練習","AI 講師と練習","AI 선생님과 연습","Practice with your AI teacher")}</button>}

      {showSubtitles&&<div className="duck-show-subtitles" aria-live="polite">
        <span className={"duck-show-act"+(speaker===1?" is-cat":"")}>{speakerBadge} · {lineIdx+1}/{scenario.lines.length}</span>
        <p className="duck-show-sub-en" lang="en">{lineEn}</p>
        {zh&&<p className="duck-show-sub-zh">{lineZh}</p>}
      </div>}
    </div>
  </section>;
}

/** Pre-call Duck & Cat warmup theater for roleplay CourseBriefing lessons. */
export function CourseWarmupDuckShow({lesson,locale,onClose}:{lesson:CourseLesson;locale:string;onClose:()=>void}){
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
  const scenario=useMemo(()=>courseLessonToWarmupScenario(lesson),[lesson]);
  return <ScenarioDuckCatShow
    scenario={scenario}
    scenarioIndex={0}
    totalScenarios={1}
    locale={locale}
    onClose={onClose}
    badgeLabel={zh?"課前暖身劇場":ja?"予習劇場":"Warmup show"}
    closeLabel={zh?"收合劇場":ja?"閉じる":"Close show"}
  />;
}
