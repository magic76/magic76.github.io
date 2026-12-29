import {useEffect,useRef} from "react";
import type {DuckAction} from "../components/KooloDuckBuddy";
import type {TheaterPoseId,TheaterPropKind} from "./duckTheaterScenes";
import {pictureStory} from "./pictureStoryCourse";

type Ref<T>={current:T};

export interface ShowSceneBeat{
  cue?:"teach"|"repeat"|"answer"|"recap";
  answerChoices?:readonly {label:string;correct:boolean}[];
  pauseMs?:number;
  id:string;
  actLabel:string;
  subtitleEn:string;
  subtitleZh:string;
  speechText:string;
  speechLang:string;
  duckAction:DuckAction;
  prop:TheaterPropKind;
  pose:TheaterPoseId;
  cardText?:string;
  fx?:"none"|"star"|"question"|"aha"|"steam";
  holdMs:number;
}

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
const CHALK_FONT_EN='"KooloChalk", Georgia, serif';
const CHALK_FONT_ZH='"PingFang TC", "Hiragino Maru Gothic ProN", "Noto Sans TC", sans-serif';
let chalkFontLoad:Promise<void>|null=null;
function ensureChalkFont(){
  if(chalkFontLoad||typeof FontFace==="undefined"||typeof document==="undefined"||!document.fonts)return chalkFontLoad;
  chalkFontLoad=(async()=>{
    try{
      const face=new FontFace("KooloChalk","url(/fonts/patrick-hand-latin.woff2) format('woff2')",{weight:"400 700"});
      const loaded=await face.load();
      document.fonts.add(loaded);
    }catch{ /* Keep Georgia fallback silently if offline */ }
  })();
  return chalkFontLoad;
}
const PROP_FILES:Record<string,string>={
  box:"prop_box.webp",
  box_back:"prop_box_back.webp",
  box_front:"prop_box_front.webp",
  coffee:"prop_coffee.webp",
  book:"prop_book.webp",
  key:"prop_key.webp",
  chalkboard:"prop_chalkboard.webp",
  pointer:"prop_pointer.webp",
  apple:"prop_apple.webp",
  star:"prop_star.webp",
  cat_student:"prop_cat_student_f6_220x220.webp",
  cat_act:"prop_cat_act_f6_220x220.webp",
  bg_classroom:"bg_classroom.webp"
};

function boardProgress(previous:number,elapsed:number,duration:number,audio:HTMLAudioElement|null){
 const progress=audio&&Number.isFinite(audio.duration)&&audio.duration>0
  ?audio.currentTime/audio.duration:elapsed/duration;
 return Math.max(previous,Math.min(1,progress));
}

function boardLetterCount(length:number,fraction:number){
 return Math.max(0,Math.min(length,Math.floor(length*fraction)));
}

// Match whole words in the full sentence before revealing the first letter.
// Keep particles separate when an object comes between them ("gives the crust back").
function chalkSpans(text:string,phrases:string[]){
  const words=Array.from(text.toLowerCase().replace(/’/g,"'").matchAll(/[a-z]+(?:'[a-z]+)?/g));
  const forms:Record<string,string>={meant:"mean",gives:"give",gets:"get",costs:"cost",running:"run",heard:"hear",scored:"score",won:"win",checked:"check",missed:"miss"};
  const colors=["#ffdf75","#82f3da","#ffb9d4"];
  const result:{start:number;end:number;color:string}[]=[];
  const used=new Set<number>();
  const ordered=phrases.map((phrase,index)=>({index,parts:phrase.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)??[]}))
    .sort((a,b)=>b.parts.length-a.parts.length);
  for(const {index,parts} of ordered){
    if(!parts.length)continue;
    for(let start=0;start<words.length;start++){
      const hits:number[]=[];
      let cursor=start;
      for(const part of parts){
        const stop=Math.min(words.length,cursor+(hits.length?4:1));
        while(cursor<stop){
          const word=words[cursor][0];
          if(!used.has(cursor)&&(word===part||forms[word]===part||(part==="a"&&word==="our")))break;
          cursor++;
        }
        if(cursor===stop)break;
        hits.push(cursor++);
      }
      if(hits.length!==parts.length)continue;
      for(const i of hits){
        used.add(i);
        const start=words[i].index!,end=start+words[i][0].length;
        const previous=result[result.length-1],color=colors[index%colors.length];
        if(previous&&previous.color===color&&previous.end+1===start)previous.end=end;
        else result.push({start,end,color});
      }
    }
  }
  return result;
}

function boardTokens(paragraph:string){
  // Preserve Latin words inside CJK/Thai subtitles, including contractions.
  return paragraph.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]|\s+|[^\s\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]+/gu)??[];
}

interface StageLayout{
  duckX:number;duckY:number;duckScale:number;facing:1|-1;
  propX:number;propY:number;propScale:number;
  layer:"duck_in_box"|"duck_behind_box"|"duck_in_front"|"two_boxes"|"prop_on_duck";
}

function layoutForShow(pose:TheaterPoseId):StageLayout{
  switch(pose){
    case "in_box":
    case "into_box":
      return {duckX:0.5,duckY:0.84,duckScale:0.9,facing:1,propX:0.5,propY:0.94,propScale:1.05,layer:"duck_in_box"};
    case "on_box":
      return {duckX:0.5,duckY:0.62,duckScale:0.84,facing:1,propX:0.5,propY:0.95,propScale:0.95,layer:"duck_in_front"};
    case "over_box":
      return {duckX:0.52,duckY:0.54,duckScale:0.84,facing:1,propX:0.5,propY:0.95,propScale:0.92,layer:"duck_in_front"};
    case "under_box":
      return {duckX:0.5,duckY:0.95,duckScale:0.82,facing:1,propX:0.5,propY:0.64,propScale:0.88,layer:"duck_behind_box"};
    case "behind_box":
      return {duckX:0.52,duckY:0.83,duckScale:0.86,facing:1,propX:0.49,propY:0.95,propScale:1.02,layer:"duck_behind_box"};
    case "in_front_box":
      return {duckX:0.56,duckY:0.95,duckScale:0.92,facing:1,propX:0.43,propY:0.88,propScale:0.92,layer:"duck_in_front"};
    case "between_boxes":
      return {duckX:0.5,duckY:0.94,duckScale:0.88,facing:1,propX:0.5,propY:0.94,propScale:0.76,layer:"two_boxes"};
    case "out_of_box":
      return {duckX:0.74,duckY:0.94,duckScale:0.9,facing:1,propX:0.34,propY:0.94,propScale:0.95,layer:"duck_in_front"};
    case "at_box":
      return {duckX:0.32,duckY:0.94,duckScale:0.9,facing:1,propX:0.65,propY:0.94,propScale:0.95,layer:"duck_in_front"};
    case "pick_prop":
      return {duckX:0.44,duckY:0.94,duckScale:0.92,facing:1,propX:0.61,propY:0.79,propScale:0.84,layer:"prop_on_duck"};
    case "hold_prop":
      return {duckX:0.48,duckY:0.94,duckScale:0.92,facing:1,propX:0.59,propY:0.76,propScale:0.82,layer:"prop_on_duck"};
    case "give_prop":
      return {duckX:0.4,duckY:0.94,duckScale:0.92,facing:1,propX:0.67,propY:0.76,propScale:0.84,layer:"prop_on_duck"};
    case "bring_prop":
      return {duckX:0.36,duckY:0.94,duckScale:0.92,facing:-1,propX:0.25,propY:0.77,propScale:0.82,layer:"prop_on_duck"};
    case "take_prop":
      return {duckX:0.66,duckY:0.94,duckScale:0.92,facing:1,propX:0.77,propY:0.77,propScale:0.82,layer:"prop_on_duck"};
    case "find_prop":
      return {duckX:0.44,duckY:0.94,duckScale:0.92,facing:1,propX:0.64,propY:0.7,propScale:0.88,layer:"prop_on_duck"};
    case "drop_prop":
      return {duckX:0.36,duckY:0.94,duckScale:0.92,facing:1,propX:0.68,propY:0.93,propScale:0.86,layer:"prop_on_duck"};
    default:
      return {duckX:0.27,duckY:0.94,duckScale:0.92,facing:1,propX:0.67,propY:0.66,propScale:1,layer:"duck_in_front"};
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


type DuckShowAnimState={
 duckX:number;duckY:number;propX:number;propY:number;hop:number;prevHop:number;
 squashX:number;squashY:number;camZoom:number;frameIdx:number;frameTimer:number;time:number;
 particles:Array<{x:number;y:number;vx:number;vy:number;life:number;maxLife:number;color:string;r:number}>;
};
type DuckShowCanvasInput={
 guided:boolean;storyImage?:string;canvasRef:Ref<HTMLCanvasElement|null>;beatRef:Ref<ShowSceneBeat>;beatIdxRef:Ref<number>;
 finishedRef:Ref<boolean>;pickedStateRef:Ref<"none"|"correct"|"incorrect">;
 pokeRef:Ref<{until:number;action:DuckAction}>;catPokeRef:Ref<{until:number}>;
 catAsideRef?:Ref<string|null>;
 writing:Ref<{start:number;duration:number;fraction:number;audio:HTMLAudioElement|null}>;
 playbackRef:Ref<{muted:boolean;playing:boolean}>;animRef:Ref<DuckShowAnimState>;
 speaking:Ref<boolean>;redraw:Ref<(()=>void)|null>;setRevealed:(beat:ShowSceneBeat|null)=>void;
};

export function useDuckShowCanvas(input:DuckShowCanvasInput){
  const {guided,storyImage}=input,latest=useRef(input);
  latest.current=input;
  // Canvas 2D Cinema Renderer
  useEffect(()=>{
    const {canvasRef,beatRef,beatIdxRef,finishedRef,pickedStateRef,pokeRef,catPokeRef,catAsideRef,writing,playbackRef,animRef,speaking,redraw,setRevealed}=latest.current;
    let active=true;
    let rafId=0;
    const reducedMotion=typeof window!=="undefined"&&window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const spriteCache=new Map<string,{meta:ActionMeta;img:HTMLImageElement}>();
    const propCache=new Map<string,HTMLImageElement>();
    let storyCardImg:HTMLImageElement|null=null;

    const loadImg=(src:string)=>new Promise<HTMLImageElement|null>(resolve=>{
      const img=new Image();
      img.decoding="async";
      img.onload=()=>resolve(img);
      img.onerror=()=>resolve(null);
      img.src=src;
    });

    if(storyImage){
      void loadImg(storyImage).then(img=>{if(active&&img)storyCardImg=img});
    }
    void ensureChalkFont()?.then(()=>{if(active)redraw.current?.()});

    const start=async()=>{
      try{
        const res=await fetch(`${SPRITE_BASE}/manifest.json`,{cache:"no-cache"});
        if(!res.ok||!active)return;
        const json=(await res.json()) as {actions:Record<string,ActionMeta>};
        const actions=json.actions||{};
        await Promise.all([
          ...Object.entries(actions).map(async([name,meta])=>{
            if(guided&&!["walk","idle","blink","talk","think","celebrate","wave","point","write","aha","surprised","shrug","dance"].includes(name))return;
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
      let chalkBeat:ShowSceneBeat|undefined;
      let spans:ReturnType<typeof chalkSpans>=[];
      let storyPhrases:string[]=[];
      let boardWipe=0;
      let dustCooldown=0;
      const chalkDust:Array<{x:number;y:number;vx:number;vy:number;life:number;maxLife:number;r:number}>=[];
      const render=(now:number)=>{
        if(!active)return;
        const dt=Math.min(0.05,(now-lastTs)/1000);
        lastTs=now;
        const st=animRef.current;
        st.time+=dt;

        const cur=beatRef.current;
        const type=writing.current;
        if(reducedMotion||!guided)type.fraction=1;
        if(playbackRef.current.playing&&type.fraction<1){
          type.fraction=boardProgress(type.fraction,now-type.start,type.duration,type.audio);
          if(type.fraction===1)setRevealed(cur);
        }
        const written=type.fraction===1;
        if(boardWipe>0)boardWipe=Math.max(0,boardWipe-dt*4.5);
        if(dustCooldown>0)dustCooldown-=dt;
        const target=layoutForShow(cur.pose);
        if(cur.prop==="card"){
          target.duckX=speaking.current?0.19:0.175;
          target.duckY=0.96;
        }
        const lerp=reducedMotion?1:Math.min(1,dt*6.5);
        st.duckX+=(target.duckX-st.duckX)*lerp;
        st.duckY+=(target.duckY-st.duckY)*lerp;
        st.propX+=(target.propX-st.propX)*lerp;
        st.propY+=(target.propY-st.propY)*lerp;
        st.prevHop=st.hop;
        if(st.hop>0){
          st.hop=Math.max(0,st.hop-dt*2.4);
          if(st.prevHop>0&&st.hop===0&&!reducedMotion){st.squashX=1.09;st.squashY=0.92}
        }
        st.squashX+=(1-st.squashX)*Math.min(1,dt*10);
        st.squashY+=(1-st.squashY)*Math.min(1,dt*10);

        // Gentle cinematic camera push-in on key teaching / reversal beats
        const wantZoom=cur.prop==="card"?1:cur.id==="snag"||cur.id==="natural"||cur.duckAction==="aha"||cur.duckAction==="celebrate"||cur.cue==="recap"?1.06:1.0;
        st.camZoom+=(wantZoom-st.camZoom)*(reducedMotion?1:Math.min(1,dt*3.5));

        // Expressive multi-action classroom choreography using all 13 loaded Duck sprites!
        const movingDist=Math.abs(target.duckX-st.duckX);
        const isSurpriseLine=/\b(surprise|wait!|no!|alarm|dropped|whoa)\b/i.test(cur.subtitleEn);
        const poked=now<pokeRef.current.until;
        const pickedState=pickedStateRef.current;
        let expressiveAction:DuckAction=cur.duckAction;
        if(poked){
          expressiveAction=pokeRef.current.action;
        }else if(finishedRef.current||pickedState==="correct"||cur.cue==="recap"){
          expressiveAction="dance";
        }else if(pickedState==="incorrect"){
          expressiveAction="surprised";
        }else if(beatIdxRef.current===0&&cur.cue==="teach"){
          expressiveAction="wave";
        }else if(isSurpriseLine){
          expressiveAction="surprised";
        }else if(cur.cue==="repeat"){
          expressiveAction=speaking.current?"point":"wave";
        }else if(cur.cue==="answer"){
          expressiveAction="shrug";
        }else if(cur.prop==="card"&&!written&&speaking.current){
          expressiveAction="write";
        }else if(cur.cue&&cur.duckAction==="talk"&&!speaking.current){
          expressiveAction=Math.sin(st.time*1.4)>0.86?"blink":"idle";
        }
        const effectiveAction=movingDist>0.045?"walk":expressiveAction;
        const sprite=spriteCache.get(effectiveAction)||spriteCache.get(cur.duckAction)||spriteCache.get("idle");
        if(sprite&&!reducedMotion){
          st.frameTimer+=dt;
          const fps=sprite.meta.fps||6;
          if(st.frameTimer>=1/fps){
            st.frameTimer-=1/fps;
            st.frameIdx=sprite.meta.loop?(st.frameIdx+1)%sprite.meta.frames:Math.min(sprite.meta.frames-1,st.frameIdx+1);
          }
        }

        // Cozy warm watercolor classroom with gentle camera zoom
        ctx.clearRect(0,0,W,H);
        ctx.save();
        const focusX=W*(0.5+(st.duckX-0.5)*0.22);
        const focusY=H*0.64;
        ctx.translate(focusX,focusY);
        ctx.scale(st.camZoom,st.camZoom);
        ctx.translate(-focusX,-focusY);

        const classroomBg=propCache.get("bg_classroom");
        if(classroomBg){
          ctx.drawImage(classroomBg,0,0,W,H);
        }else{
          const bg=ctx.createLinearGradient(0,0,0,H);
          bg.addColorStop(0,"#fdf9ef");
          bg.addColorStop(0.75,"#f3e7d1");
          bg.addColorStop(0.76,"#e3c8a0");
          bg.addColorStop(1,"#cfa97a");
          ctx.fillStyle=bg;
          ctx.fillRect(0,0,W,H);

          // Cozy sunlit classroom window fallback before watercolor image loads
          ctx.save();
          ctx.fillStyle="rgba(255,250,235,0.75)";
          ctx.strokeStyle="rgba(148,118,90,0.45)";
          ctx.lineWidth=2;
          roundRect(ctx,20,22,92,102,8);
          ctx.fill();ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(66,22);ctx.lineTo(66,124);
          ctx.moveTo(20,73);ctx.lineTo(112,73);
          ctx.stroke();
          ctx.restore();

          // Desk edge fallback
          ctx.strokeStyle="rgba(122,91,66,0.48)";
          ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(0,H*0.76);ctx.lineTo(W,H*0.76);ctx.stroke();
        }

        // Soft top-left sunlight shaft + drifting golden dust motes
        const sun=ctx.createLinearGradient(20,20,W*0.62,H*0.84);
        sun.addColorStop(0,"rgba(255,245,208,0.28)");
        sun.addColorStop(1,"rgba(255,245,208,0)");
        ctx.fillStyle=sun;
        ctx.beginPath();ctx.moveTo(20,22);ctx.lineTo(112,22);ctx.lineTo(W*0.68,H);ctx.lineTo(W*0.04,H);ctx.closePath();ctx.fill();
        if(!reducedMotion){
          ctx.save();
          for(let i=0;i<6;i++){
            const mx=34+((i*47+st.time*(7+i*1.5))%170);
            const my=36+((i*39+st.time*(5+i*1.2))%185);
            const alpha=0.22+0.22*Math.sin(st.time*2.2+i*1.7);
            ctx.fillStyle=`rgba(255,244,196,${alpha.toFixed(2)})`;
            ctx.beginPath();ctx.arc(mx,my,1.8+(i%2)*0.9,0,Math.PI*2);ctx.fill();
          }
          ctx.restore();
        }

        // Cozy ambient desk props (book & coffee on far-left corner when not the hero prop)
        const drawProp=(k:string,px:number,py:number,sc:number,base:number)=>{
          const p=propCache.get(k);
          if(!p)return;
          const sz=base*sc;
          ctx.drawImage(p,px*W-sz*0.5,py*H-sz*0.92,sz,sz);
        };
        if(cur.prop==="card"){
          drawProp("book",0.08,0.92,0.75,64);
          drawProp("apple",0.16,0.93,0.62,48);
        }else{
          drawProp("apple",0.1,0.93,0.62,48);
        }

        // Reactive Grey Tabby Cat Student sitting attentively on the right corner!
        // Uses cat_act (dance/wave/surprised/think) when reacting and cat_student for listening/sleepy/aha.
        const drawCatStudent=()=>{
          const catImg=propCache.get("cat_student");
          const catActImg=propCache.get("cat_act");
          if(!catImg&&!catActImg)return;
          const catPoked=now<catPokeRef.current.until;
          const catAside=catAsideRef?.current||null;
          const isHappy=effectiveAction==="dance"||cur.duckAction==="celebrate"||cur.pose==="card_ok"||cur.cue==="recap"||pickedState==="correct";
          const isConfused=cur.id==="snag"||effectiveAction==="shrug"||cur.duckAction==="think"||cur.pose==="card_warn"||cur.cue==="answer";
          const isSurprised=effectiveAction==="surprised"||pickedState==="incorrect";
          const cx=W*0.86,cy=H*0.96;
          const catSize=96;
          const happyHop=(isHappy||catPoked||Boolean(catAside))&&!reducedMotion?-Math.abs(Math.sin(st.time*6.4))*6:0;
          const breathY=reducedMotion?1:1+Math.sin(st.time*2.6)*0.015;

          ctx.fillStyle="rgba(74,52,36,0.16)";
          ctx.beginPath();
          ctx.ellipse(cx,cy-3,26,6,0,0,Math.PI*2);
          ctx.fill();

          ctx.save();
          ctx.translate(cx,cy+happyHop);
          ctx.scale(1,breathY);
          if((catPoked||catAside)&&catActImg){
            // Friendly high paw wave when poked or chiming in!
            ctx.drawImage(catActImg,2*220,1*220,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          }else if(isHappy&&catActImg){
            // Alternating 2-frame celebration dance!
            const danceFrame=reducedMotion?3:(Math.floor(st.time*4.5)%2===0?3:4);
            const col=danceFrame%3,row=Math.floor(danceFrame/3);
            ctx.drawImage(catActImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          }else if(isSurprised&&catActImg){
            ctx.drawImage(catActImg,1*220,0,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          }else if(isConfused&&catActImg){
            ctx.drawImage(catActImg,2*220,0,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          }else if(catImg){
            let catFrame=0;
            if(!playbackRef.current.playing&&!finishedRef.current){
              catFrame=5; // sleepy when paused!
            }else if(cur.duckAction==="aha"||cur.fx==="aha"||cur.cue==="repeat"){
              catFrame=3; // wide-eyed "O!" realization!
            }else{
              catFrame=Math.sin(st.time*1.3)>0.86?1:0;
            }
            const col=catFrame%3,row=Math.floor(catFrame/3);
            ctx.drawImage(catImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          }
          ctx.restore();

          // Miniature comic aside bubble above Cat Student while chiming in
          if(catAside){
            ctx.save();
            ctx.font="700 12px Georgia, serif";
            const tw=ctx.measureText(catAside).width;
            const bw=Math.min(180,tw+20),bh=26;
            const bx=Math.min(W-bw-8,Math.max(8,cx-bw*0.72));
            const by=cy-catSize-26;
            ctx.shadowColor="rgba(54,36,24,0.16)";
            ctx.shadowBlur=8;
            ctx.shadowOffsetY=2;
            ctx.fillStyle="rgba(255,253,247,0.97)";
            ctx.strokeStyle="#2f5d7c";
            ctx.lineWidth=1.8;
            roundRect(ctx,bx,by,bw,bh,12);
            ctx.fill();
            ctx.shadowColor="transparent";
            ctx.stroke();
            const tx=Math.min(bx+bw-14,Math.max(bx+14,cx-4));
            ctx.beginPath();ctx.moveTo(tx-5,by+bh-1);ctx.lineTo(tx+2,by+bh+8);ctx.lineTo(tx+6,by+bh-1);ctx.closePath();ctx.fill();
            ctx.beginPath();ctx.moveTo(tx-5,by+bh);ctx.lineTo(tx+2,by+bh+8);ctx.lineTo(tx+6,by+bh);ctx.stroke();
            ctx.fillStyle="#243a4d";
            ctx.fillText(catAside,bx+10,by+17,bw-20);
            ctx.restore();
          }
        };

        const jumpHeight=cur.pose==="over_box"||cur.pose==="on_box"||cur.pose==="into_box"||cur.pose==="out_of_box"?36:18;
        const hopArc=reducedMotion?0:-Math.sin(st.hop*Math.PI)*jumpHeight;
        const drawDuck=()=>{
          if(!sprite)return;
          const sprSize=cur.prop==="card"?144:172*target.duckScale;
          const dx=st.duckX*W;
          const talkBob=speaking.current&&!reducedMotion?-Math.abs(Math.sin(st.time*6.4))*3.2:0;
          const danceBob=effectiveAction==="dance"&&!reducedMotion?-Math.abs(Math.sin(st.time*7.2))*5:0;
          const dy=st.duckY*H+hopArc+talkBob+danceBob;
          const idx=reducedMotion?0:st.frameIdx%sprite.meta.frames;
          const col=idx%sprite.meta.cols,row=Math.floor(idx/sprite.meta.cols);
          const anchorY=sprite.meta.anchorY||0.9625;
          const travelFacing=movingDist>0.045?(target.duckX>=st.duckX?1:-1):target.facing;
          const breathY=reducedMotion?1:1+Math.sin(st.time*2.5)*0.018;
          const breathX=reducedMotion?1:1/breathY;

          const shScale=Math.max(0.55,1+(hopArc+danceBob)/90);
          ctx.fillStyle="rgba(74,52,36,0.18)";
          ctx.beginPath();
          ctx.ellipse(dx,Math.min(H*0.95,st.duckY*H-3),sprSize*0.26*shScale,sprSize*0.055*shScale,0,0,Math.PI*2);
          ctx.fill();

          ctx.save();
          ctx.translate(dx,dy);
          ctx.scale(travelFacing*st.squashX*breathX,st.squashY*breathY);
          ctx.drawImage(sprite.img,col*sprite.meta.cellW,row*sprite.meta.cellH,sprite.meta.cellW,sprite.meta.cellH,-sprSize*0.5,-sprSize*anchorY,sprSize,sprSize);
          ctx.restore();

          // Teacher wooden pointer wand aimed toward the wall chalkboard while explaining/repeating
          const pointerImg=propCache.get("pointer");
          if(pointerImg&&cur.prop==="card"&&movingDist<=0.045&&(speaking.current||cur.cue==="repeat"||effectiveAction==="point"||effectiveAction==="write")){
            ctx.save();
            const px=dx+sprSize*0.24;
            const py=dy-sprSize*0.42;
            const sway=reducedMotion?-0.42:-0.42+Math.sin(st.time*5.2)*0.12;
            ctx.translate(px,py);
            ctx.rotate(sway);
            ctx.drawImage(pointerImg,-10,-52,62,62);
            ctx.restore();
          }

          // Subtle speaking sound-wave arcs near Duck's beak while talking
          if(speaking.current&&!playbackRef.current.muted&&!reducedMotion){
            const wx=dx+travelFacing*(sprSize*0.36);
            const wy=dy-sprSize*0.58;
            ctx.save();
            ctx.strokeStyle="rgba(142,42,99,0.48)";
            ctx.lineWidth=2;
            ctx.lineCap="round";
            for(let i=0;i<2;i++){
              const r=7+i*6+Math.sin(st.time*7-i)*1.6;
              ctx.beginPath();
              if(travelFacing===1)ctx.arc(wx,wy,r,-0.55,0.55);
              else ctx.arc(wx,wy,r,Math.PI-0.55,Math.PI+0.55);
              ctx.stroke();
            }
            ctx.restore();
          }
        };

        const drawCard=()=>{
          const mainTxt=cur.subtitleEn||cur.cardText||"";
          const count=boardLetterCount(mainTxt.length,type.fraction);
          const boardImg=propCache.get("chalkboard");
          if(chalkBeat!==cur){
            chalkBeat=cur;
            if(!reducedMotion)boardWipe=1;
            const story=pictureStory(cur.id.replace(/-\d+$/,""));
            storyPhrases=story?.examples.map(([phrase])=>phrase)??[];
            spans=chalkSpans(mainTxt,storyPhrases.map(p=>cur.cardText===mainTxt||p===cur.cardText?p:""));
          }
          if(boardImg){
            // Wall-mounted wide watercolor chalkboard (cropped cleanly above easel legs) so floor, bookshelf & larger Duck shine!
            const bw=344,bh=224;
            const bx=W-bw-12,by=12;
            ctx.save();
            ctx.shadowColor="rgba(58,40,26,0.22)";
            ctx.shadowBlur=12;
            ctx.shadowOffsetY=5;
            ctx.drawImage(boardImg,30,34,260,186,bx,by,bw,bh);
            ctx.restore();

            const slateX=bx+26,slateY=by+26,slateW=bw-52;
            ctx.save();
            let tipX=0,tipY=0;
            const circleEmphasis=cur.cue==="repeat"||cur.cue==="recap";

            const fitWrappedLines=(text:string,x:number,y:number,maxWidth:number,preferredSize:number,minSize:number,maxLines:number,weight:number,fontFamily:string,limit=text.length)=>{
              const paragraphs=text.split(/\r?\n/);
              const wrap=(size:number)=>{
                ctx.font=`${weight} ${size}px ${fontFamily}`;
                const lines:string[]=[];
                for(const paragraph of paragraphs){
                  let line="";
                  for(const token of boardTokens(paragraph)){
                    if(line.trim()&&ctx.measureText(line+token).width>maxWidth){
                      lines.push(line.trimEnd());
                      line="";
                    }
                    if(line||token.trim())line+=token;
                  }
                  if(line)lines.push(line.trimEnd());
                }
                return lines;
              };
              let fontSize=preferredSize;
              let lines=wrap(fontSize);
              for(;lines.length>maxLines&&fontSize>minSize;){
                fontSize--;
                lines=wrap(fontSize);
              }
              const overflow=lines.length>maxLines;
              const visible=lines.slice(0,maxLines);
              if(overflow&&visible.length){
                let last=visible[visible.length-1];
                while(last&&ctx.measureText(last+"…").width>maxWidth)last=Array.from(last).slice(0,-1).join("");
                visible[visible.length-1]=last+"…";
              }
              const lineHeight=Math.round(fontSize*(weight===700?1.23:1.15));
              // Wrap the complete sentence once per layout pass so words never jump mid-typing.
              let offset=0;
              visible.forEach((value,index)=>{
                while(offset<text.length&&/\s/.test(text[offset])&&!/^\s/.test(value))offset++;
                const shown=limit===text.length?value:value.slice(0,Math.max(0,limit-offset));
                if(shown){
                  const baseline=y+index*lineHeight;
                  ctx.fillText(shown,x,baseline,maxWidth);
                  if(weight===700&&!written&&limit<text.length){
                    tipX=x+Math.min(maxWidth,ctx.measureText(shown).width);
                    tipY=baseline-fontSize*0.25;
                  }
                  if(weight===700&&spans.length){
                    ctx.save();
                    ctx.lineCap="round";
                    ctx.lineWidth=1.8;
                    for(const span of spans){
                      const from=Math.max(0,span.start-offset),to=Math.min(shown.length,span.end-offset);
                      if(to<=from)continue;
                      const left=x+ctx.measureText(shown.slice(0,from)).width;
                      const right=x+ctx.measureText(shown.slice(0,to)).width;
                      ctx.fillStyle=span.color;
                      ctx.strokeStyle=span.color;
                      ctx.lineWidth=circleEmphasis?2.4:1.8;
                      if(cur.cue==="repeat"&&!reducedMotion){
                        ctx.shadowColor=span.color;
                        ctx.shadowBlur=6+Math.sin(st.time*4.5)*4;
                      }
                      ctx.fillText(shown.slice(from,to),left,baseline);
                      ctx.beginPath();
                      ctx.moveTo(left,baseline+4);
                      ctx.quadraticCurveTo((left+right)/2,baseline+5.5,right,baseline+4);
                      ctx.stroke();
                      ctx.shadowBlur=0;
                    }
                    ctx.restore();
                  }
                }
                offset+=value.length;
              });
              return {count:visible.length,lineHeight};
            };

            // Top chalk focus pill / section header (highlights the hero chunk, quiz, repeat, or recap)
            const hasChunkTag=Boolean(cur.cardText&&cur.cardText!==mainTxt&&cur.cue!=="answer"&&cur.cue!=="recap");
            const headerColor=
              cur.cue==="answer"?"#ffb9d4":
              cur.cue==="repeat"?"#82f3da":
              "#ffdf75";
            const headerText=
              cur.cue==="answer"?"? QUIZ TIME":
              cur.cue==="repeat"?(hasChunkTag?`♪ SAY IT · ${cur.cardText}`:"♪ SAY IT OUT LOUD"):
              cur.cue==="recap"?"★ KEY TAKEAWAY":
              hasChunkTag?`★ ${cur.cardText}`:
              cur.actLabel?`★ ${cur.actLabel.toUpperCase()}`:"";
            if(headerText){
              ctx.save();
              ctx.font="700 11px sans-serif";
              const hw=Math.min(slateW,ctx.measureText(headerText).width+14);
              ctx.fillStyle="rgba(255,253,246,0.1)";
              ctx.strokeStyle=headerColor;
              ctx.lineWidth=1.1;
              roundRect(ctx,slateX,slateY-6,hw,19,9.5);
              ctx.fill();ctx.stroke();
              ctx.fillStyle=headerColor;
              ctx.fillText(headerText,slateX+7,slateY+7,slateW-14);
              ctx.restore();
            }

            ctx.fillStyle=cur.pose==="card_warn"?"#ffb4bc":cur.pose==="card_ok"?"#b9f5d2":"#fffdf6";
            ctx.shadowColor="rgba(255,253,246,0.22)";
            ctx.shadowBlur=1.4;
            const english=fitWrappedLines(mainTxt,slateX,slateY+38,slateW,22,15,3,700,CHALK_FONT_EN,count);

            // Hand-drawn chalk dashed divider + learner-language translation
            const underlineY=slateY+22+english.count*english.lineHeight;
            if(written&&cur.subtitleZh){
              ctx.save();
              ctx.shadowBlur=0;
              ctx.strokeStyle="rgba(255,250,238,0.28)";
              ctx.lineWidth=1.3;
              ctx.setLineDash([5,5]);
              ctx.beginPath();
              ctx.moveTo(slateX,underlineY+5);
              ctx.quadraticCurveTo(slateX+slateW*0.5,underlineY+7,slateX+slateW*0.86,underlineY+5);
              ctx.stroke();
              ctx.restore();
              ctx.fillStyle="rgba(255,250,238,0.92)";
              fitWrappedLines(cur.subtitleZh,slateX,underlineY+22,slateW,13.5,11,cur.cue==="recap"?3:4,600,CHALK_FONT_ZH);
            }
            ctx.shadowBlur=0;

            // Three-color chalk formula strip at the bottom of the board on recap beats (e.g. get -> give -> give back)
            if(cur.cue==="recap"&&written&&storyPhrases.length>=2){
              ctx.save();
              const formulaColors=["#ffdf75","#82f3da","#ffb9d4"];
              const sep="  →  ";
              let fSize=14;
              ctx.font=`700 ${fSize}px ${CHALK_FONT_EN}`;
              while(fSize>10.5&&ctx.measureText(storyPhrases.join(sep)).width>slateW){
                fSize-=0.5;
                ctx.font=`700 ${fSize}px ${CHALK_FONT_EN}`;
              }
              const fy=by+bh-24;
              let fx=slateX;
              storyPhrases.forEach((phrase,idx)=>{
                if(idx>0){
                  ctx.fillStyle="rgba(255,253,246,0.6)";
                  ctx.fillText(sep,fx,fy);
                  fx+=ctx.measureText(sep).width;
                }
                ctx.fillStyle=formulaColors[idx%formulaColors.length];
                ctx.fillText(phrase,fx,fy);
                fx+=ctx.measureText(phrase).width;
              });
              ctx.restore();
            }

            // Chalk tip glow + falling chalk dust while writing
            if(!written&&tipX>0&&!reducedMotion){
              ctx.save();
              ctx.fillStyle="rgba(255,252,235,0.9)";
              ctx.beginPath();ctx.arc(tipX+2,tipY,2.8,0,Math.PI*2);ctx.fill();
              ctx.restore();
              if(dustCooldown<=0){
                dustCooldown=0.055;
                for(let i=0;i<2;i++){
                  chalkDust.push({x:tipX+(Math.random()-0.5)*4,y:tipY+2,vx:(Math.random()-0.5)*14,vy:18+Math.random()*24,life:0,maxLife:0.55+Math.random()*0.25,r:1.1+Math.random()*1.1});
                }
              }
            }
            for(let i=chalkDust.length-1;i>=0;i--){
              const d=chalkDust[i];
              d.life+=dt;
              if(d.life>=d.maxLife){chalkDust.splice(i,1);continue}
              d.x+=d.vx*dt;d.y+=d.vy*dt;
              ctx.save();
              ctx.globalAlpha=(1-d.life/d.maxLife)*0.65;
              ctx.fillStyle="#fffdf6";
              ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,Math.PI*2);ctx.fill();
              ctx.restore();
            }

            // Quiz corner mark: floating pink chalk "?" that flips to a bright green "✓" when answered correctly!
            if(pickedState==="correct"){
              ctx.save();
              ctx.strokeStyle="#82f3da";
              ctx.lineWidth=4;
              ctx.lineCap="round";
              ctx.lineJoin="round";
              const gx=bx+bw-46,gy=by+bh-38;
              ctx.beginPath();ctx.moveTo(gx-10,gy);ctx.lineTo(gx-2,gy+9);ctx.lineTo(gx+14,gy-11);ctx.stroke();
              ctx.restore();
            }else if(cur.cue==="answer"){
              ctx.save();
              const bob=reducedMotion?0:Math.sin(st.time*3.4)*2.5;
              ctx.fillStyle="rgba(255,185,212,0.88)";
              ctx.font="800 28px Georgia, serif";
              ctx.fillText("?",bx+bw-48,by+bh-28+bob);
              ctx.restore();
            }

            // Soft chalk-eraser wipe sweep when switching to a new beat
            if(boardWipe>0&&!reducedMotion){
              ctx.save();
              const wx=bx+18+(1-boardWipe)*(bw-36);
              const wg=ctx.createLinearGradient(wx-36,0,wx+36,0);
              wg.addColorStop(0,"rgba(255,253,246,0)");
              wg.addColorStop(0.5,`rgba(255,253,246,${(boardWipe*0.26).toFixed(2)})`);
              wg.addColorStop(1,"rgba(255,253,246,0)");
              ctx.fillStyle=wg;
              ctx.fillRect(bx+18,by+18,bw-36,bh-36);
              ctx.restore();
            }
            ctx.restore();

            // Pinned watercolor Polaroid story card tucked on the left wall!
            if(storyCardImg){
              ctx.save();
              const px=16,py=122,pw=82,ph=62;
              const pop=boardWipe>0&&beatIdxRef.current===0?1+Math.sin(boardWipe*Math.PI)*0.06:1;
              ctx.translate(px+pw*0.5,py+ph*0.5);
              ctx.rotate(-0.07);
              ctx.scale(pop,pop);
              ctx.shadowColor="rgba(54,36,24,0.2)";
              ctx.shadowBlur=7;
              ctx.shadowOffsetY=3;
              ctx.fillStyle="#fffdf8";
              roundRect(ctx,-pw*0.5,-ph*0.5,pw,ph,5);
              ctx.fill();
              ctx.shadowColor="transparent";
              ctx.drawImage(storyCardImg,-pw*0.5+4,-ph*0.5+4,pw-8,ph-14);
              // Cute red pushpin at top center
              ctx.fillStyle="#c94a58";
              ctx.beginPath();ctx.arc(0,-ph*0.5+3,3.8,0,Math.PI*2);ctx.fill();
              ctx.fillStyle="rgba(255,255,255,0.55)";
              ctx.beginPath();ctx.arc(-1,-ph*0.5+2,1.2,0,Math.PI*2);ctx.fill();
              ctx.restore();
            }
          }else{
            const cx=W*0.61,cy=H*0.56,cw=360,ch=160;
            ctx.save();
            ctx.translate(cx,cy);
            ctx.fillStyle="#35463f";
            ctx.strokeStyle="#8d6342";
            ctx.lineWidth=4;
            roundRect(ctx,-cw/2,-ch/2,cw,ch,12);
            ctx.fill();ctx.stroke();
            ctx.fillStyle="#fffdf6";
            ctx.font="700 20px Georgia, serif";
            ctx.fillText(mainTxt.slice(0,count), -cw/2+22,-ch/2+68,cw-44);
            ctx.font="600 13px sans-serif";
            if(written)ctx.fillText(cur.subtitleZh||"", -cw/2+22,-ch/2+98,cw-44);
            ctx.restore();
          }
        };

        if(cur.prop==="box"){
          if(target.layer==="duck_in_box"){
            drawProp("box_back",st.propX,st.propY,target.propScale,154);
            drawDuck();
            drawProp("box_front",st.propX,st.propY,target.propScale,154);
          }else if(target.layer==="duck_behind_box"){
            drawDuck();
            drawProp("box",st.propX,st.propY,target.propScale,154);
          }else if(target.layer==="two_boxes"){
            drawProp("box",0.25,0.94,0.78,154);
            drawProp("box",0.75,0.94,0.78,154);
            drawDuck();
          }else{
            drawProp("box",st.propX,st.propY,target.propScale,154);
            drawDuck();
          }
        }else if(cur.prop==="card"){
          drawCard();
          drawDuck();
        }else{
          drawDuck();
          const bob=reducedMotion?0:Math.sin(st.time*3.2)*3;
          drawProp(cur.prop,st.propX,st.propY+bob/H,target.propScale,74);
        }

        // Draw reactive cat student in foreground right corner so it watches every lesson beat!
        drawCatStudent();

        // Watercolor FX (real hand-drawn gold star prop on star beats!)
        if(cur.fx&&cur.fx!=="none"){
          const fxX=st.duckX*W+34,fxY=Math.max(104,st.duckY*H-126+Math.sin(st.time*4)*3);
          ctx.save();
          ctx.font="800 22px Georgia, serif";
          if(cur.fx==="star"){
            const starImg=propCache.get("star");
            if(starImg){
              const sSz=34+Math.sin(st.time*6)*3;
              ctx.drawImage(starImg,fxX-sSz*0.5,fxY-sSz*0.65,sSz,sSz);
            }else{
              ctx.fillStyle="#e69528";ctx.fillText("★",fxX,fxY);
            }
          }else if(cur.fx==="question"){ctx.fillStyle="#8e2a63";ctx.fillText("?",fxX,fxY)}
          else if(cur.fx==="aha"){ctx.fillStyle="#d96b27";ctx.fillText("!",fxX,fxY)}
          else if(cur.fx==="steam"){
            ctx.strokeStyle="rgba(130,112,96,0.55)";
            ctx.lineWidth=2;
            const sx=st.propX*W,sy=st.propY*H-64;
            for(let i=-1;i<=1;i++){
              ctx.beginPath();ctx.moveTo(sx+i*8,sy);
              ctx.quadraticCurveTo(sx+i*8+Math.sin(st.time*3+i)*5,sy-12,sx+i*8,sy-22);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Watercolor celebration confetti particles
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

        ctx.restore(); // end camera zoom transform
        if(!reducedMotion)rafId=requestAnimationFrame(render);
      };
      if(reducedMotion)redraw.current=()=>render(performance.now());
      render(performance.now());
    };

    void start();
    return()=>{active=false;redraw.current=null;if(rafId)cancelAnimationFrame(rafId)};
  },[guided,storyImage]);

}
