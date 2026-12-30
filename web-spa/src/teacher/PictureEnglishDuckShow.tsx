import {useDuckFocus} from "./duckFocus";
import {DuckPlayerIcon} from "./duckPlayerIcons";
import {DuckVoiceStatus} from "./DuckVoiceStatus";
import {SaveStudyItem} from "./LearningStudyNav";
import {useDuckShowCanvas,type ShowSceneBeat} from "./useDuckShowCanvas";
import "./duckShowPlayer.css";
import {lazy,Suspense,use,useEffect,useMemo,useRef,useState} from "react";
import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {resolveDuckTheaterScene} from "./duckTheaterScenes";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import {installPiperVoice,PIPER_CAT_VOICE_ID} from "./learningPiper";
import {playDuckSfx} from "./duckShowSfx";
import {pictureStory} from "./pictureStoryCourse";
import {loadStorySubtitles} from "./pictureStorySubtitles";
import type {PictureStory} from "./pictureStoryData";

import {DUCK_CLASS_PART_BOUNDARIES,duckClass,type Story} from "./duckClassScripts";

const StoryTheaterButton=lazy(()=>import("./StoryTheaterButton"));

function storyBeats(row:PictureStory,zh:boolean,lines?:string[]):ShowSceneBeat[]{
 const beats:ShowSceneBeat[]=[];
 function add(index:number,en:string,translation:string,cue:ShowSceneBeat["cue"]="teach",cardText=en){
  const pauseMs=cue==="answer"?10000:cue==="repeat"?3500:1200;
  beats.push({id:row.id+"-"+beats.length,subtitleEn:en,subtitleZh:lines?.[index]??(zh?translation:cardText===en?"":cardText),
   actLabel:zh?"小鴨老師":"Duck tutor",speechText:en,speechLang:"en",cue,cardText,
   duckAction:cue==="answer"?"think":cue==="recap"?"celebrate":"talk",
   pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2500,en.split(/\s+/).length*480)+pauseMs});
 }
 add(0,row.hook,row.hookZh);
 if(row.id==="wake-up"){
  add(6,"My eyes just opened. What did I do?","眼睛剛睜開，發生了哪個動作？","answer");
  beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===0}));
  add(7,"One more video under the blanket. What do I do next?","還窩在被子裡滑手機，我繼續做什麼？","answer");
  beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===1}));
 }
 row.examples.forEach(([phrase,en,translation],i)=>add(1+i,en,translation,"teach",phrase));
 add(4,row.question,row.questionZh,"answer");
 beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===row.answer}));
 const [phrase,en,translation]=row.examples[row.answer];
 add(1+row.answer,en,translation,"repeat",phrase);
 add(5,row.recap,row.recapZh,"recap");
 return beats;
}

type Series=PictureEnglishLesson["group"];
type StoryPack=Readonly<Record<string,Story>>;
const loaders:Record<Series,()=>Promise<StoryPack>>={
  words:()=>import("./duckWordStories").then(m=>m.wordStories),
  prepositions:()=>import("./duckPlaceStories").then(m=>m.placeStories),
  phrasalVerbs:()=>import("./duckPhraseStories").then(m=>m.phraseStories),
  understanding:()=>import("./duckContrastStories").then(m=>m.contrastStories)
};
const packs:Partial<Record<Series,Promise<StoryPack>>>={};
function loadSeries(group:Series){
  return packs[group]??=loaders[group]();
}

function seedFor(text:string){
  let h=0;
  for(let i=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))>>>0;
  return h;
}

const HOOK_INTROS=["Hey—picture this! ","Wait a second… ","Okay, imagine this: ","Listen to this one! "];
const TWIST_LEADS=["And then—plot twist! ","Wait for it… ","Here's the catch: ","And guess what? "];
const QUIZ_LEADS=["Alright, quick check! ","Your turn to guess— ","Okay, pop quiz! "];
const REPEAT_LEADS=["Nice! Now say it out loud: ","Good one! Try saying it: ","Your turn! Repeat after me: "];
const RECAP_LEADS=["So remember: ","Easy, right? ","Here's the takeaway: "];
const RIGHT_PRAISE=["Spot on! Now say the full sentence.","Nailed it! Say it out loud.","Boom, you got it! Try the full line."];
const WRONG_NUDGE=["Almost! Think back to the story.","Close one! Give it another shot."];
const CAT_HOOK_ASIDES=["Wait, really?","Haha, classic!","Oh no, what happened?","No way!"];
const CAT_RECAP_ASIDES=["Ooh, that makes sense!","Aha, got it now!","Easy peasy!","Nice, I'll remember that!"];

function humanizeDuckSpeech(cur:ShowSceneBeat,beatIdx:number,lessonId:string,isStory:boolean):string{
  const base=cur.speechText?.trim();
  if(!base||!isStory)return base||"";
  const s=seedFor(lessonId+":"+beatIdx);
  if(beatIdx===0)return HOOK_INTROS[s%HOOK_INTROS.length]+base;
  if(cur.cue==="answer")return QUIZ_LEADS[s%QUIZ_LEADS.length]+base;
  if(cur.cue==="repeat")return REPEAT_LEADS[s%REPEAT_LEADS.length]+base;
  if(cur.cue==="recap")return RECAP_LEADS[s%RECAP_LEADS.length]+base;
  if(beatIdx===3&&cur.cue==="teach")return TWIST_LEADS[s%TWIST_LEADS.length]+base;
  return base;
}

function catBanterForBeat(cur:ShowSceneBeat,beatIdx:number,lessonId:string,isStory:boolean):string|null{
  if(!isStory)return null;
  const s=seedFor(lessonId);
  if(beatIdx===0)return CAT_HOOK_ASIDES[s%CAT_HOOK_ASIDES.length];
  if(cur.cue==="recap")return CAT_RECAP_ASIDES[(s+1)%CAT_RECAP_ASIDES.length];
  return null;
}

function buildShowBeats(lesson:PictureEnglishLesson,locale:string):ShowSceneBeat[]{
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const theater=resolveDuckTheaterScene(lesson);
  const beats:ShowSceneBeat[]=[];

  // Act 1: Intro — ALWAYS English voice, bilingual subtitles!
  beats.push({
    id:"intro",
    actLabel:zh?"開場":ja?"導入":ko?"도입":"Intro",
    subtitleEn:lesson.word,
    subtitleZh:lesson.core,
    speechText:`Today's English tip: ${lesson.word}.`,
    speechLang:"en",
    duckAction:"talk",
    prop:theater.prop,
    pose:theater.beats[0]?.pose||"card_focus",
    cardText:lesson.word,
    fx:"aha",
    holdMs:2400
  });

  // Act 2: Prop / Box / Card live demonstration beats (English voice)
  theater.beats.forEach((b,idx)=>{
    beats.push({
      id:`demo-${idx}`,
      actLabel:zh?"演出":ja?"実演":ko?"시연":"Demo",
      subtitleEn:b.label,
      subtitleZh:b.caption||lesson.core,
      speechText:b.label.replace(/[✓✗←→]/g,"").trim(),
      speechLang:"en",
      duckAction:b.duckAction,
      prop:theater.prop,
      pose:b.pose,
      cardText:b.cardText||b.label,
      fx:b.fx||"none",
      holdMs:2100
    });
  });

  // Act 3: 3 core chunks on classroom easel chalkboard (English voice)
  lesson.blocks.forEach((blk,idx)=>{
    const chunkActions:DuckAction[]=["write","talk","point"];
    beats.push({
      id:`chunk-${idx}`,
      actLabel:zh?`語塊 ${idx+1}`:`Chunk ${idx+1}`,
      subtitleEn:blk.example,
      subtitleZh:`${blk.text} — ${blk.cue}`,
      speechText:`${blk.text}. ${blk.example}`,
      speechLang:"en",
      duckAction:chunkActions[idx%3],
      prop:"card",
      pose:"card_focus",
      cardText:blk.text,
      fx:idx===2?"star":"none",
      holdMs:2700
    });
  });

  // Act 4: Common snag -> natural phrasing (English voice)
  if(lesson.incorrect){
    beats.push({
      id:"snag",
      actLabel:zh?"避雷":ja?"注意":ko?"주의":"Snag",
      subtitleEn:`✗ ${lesson.incorrect}`,
      subtitleZh:lesson.tip,
      speechText:`Watch out. Don't say: ${lesson.incorrect}.`,
      speechLang:"en",
      duckAction:"write",
      prop:"card",
      pose:"card_warn",
      cardText:`✗ ${lesson.incorrect}`,
      fx:"question",
      holdMs:2500
    });
  }
  beats.push({
    id:"natural",
    actLabel:zh?"正解":ja?"正解":ko?"정답":"Natural",
    subtitleEn:`✓ ${lesson.correct}`,
    subtitleZh:zh?"這樣說最自然！":ja?"こう言うと自然！":ko?"이렇게 말하면 자연스러워요!":"Say it like this!",
    speechText:`Instead, say: ${lesson.correct}.`,
    speechLang:"en",
    duckAction:"celebrate",
    prop:"card",
    pose:"card_ok",
    cardText:`✓ ${lesson.correct}`,
    fx:"star",
    holdMs:2400
  });

  // Act 5: Next episode teaser (English voice)
  beats.push({
    id:"next",
    actLabel:zh?"下集":ja?"次回":ko?"다음":"Next",
    subtitleEn:`Next: ${lesson.nextWord}`,
    subtitleZh:lesson.nextHook,
    speechText:`Great job! Up next: ${lesson.nextWord}.`,
    speechLang:"en",
    duckAction:"walk",
    prop:theater.prop,
    pose:theater.prop==="box"?"out_of_box":"card_focus",
    cardText:lesson.nextWord,
    fx:"aha",
    holdMs:2400
  });

  return beats;
}

export function PictureEnglishDuckShow({
  lesson,
  locale,
  onEpisodeCompleted,
  onPrevLesson,
  onNextLesson,
  nextLessonTitle,
  onPracticeTeacher,
  onDone,
}:{
  lesson:PictureEnglishLesson;
  locale:string;
  onEpisodeCompleted:(lessonId:string)=>void;
  onPrevLesson:()=>void;
  onNextLesson:()=>void;
  nextLessonTitle:string;
  onPracticeTeacher:()=>void;
  onDone:()=>void;
}){
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const row=pictureStory(lesson.id);
  const subtitles=row?loadStorySubtitles(locale):null;
  const lines=subtitles?use(subtitles)[lesson.id]:undefined;
  const pilot=useMemo(()=>row?storyBeats(row,zh,lines):duckClass(lesson.id,locale),[lesson.id,locale,row,zh,lines]);
  const story=!pilot&&/^zh(?:-|$)/i.test(locale)?use(loadSeries(lesson.group))[lesson.id]:undefined;
  const script=useMemo(()=>pilot??(story?duckClass(lesson.id,locale,story,lesson):null),[pilot,story,lesson,locale]);
  const allBeats=useMemo<ShowSceneBeat[]>(()=>script??buildShowBeats(lesson,locale),[script,lesson,locale]);
  const partBoundaries=row?[0,allBeats.length]:script?(DUCK_CLASS_PART_BOUNDARIES[lesson.id]??[0,5,11,allBeats.length]):undefined;
  const partCount=partBoundaries?partBoundaries.length-1:1;
  const [partState,setPartState]=useState({lessonId:lesson.id,index:0});
  const part=partState.lessonId===lesson.id?partState.index:0;
  const partStart=partBoundaries?.[part]??0;
  const partEnd=partBoundaries?.[part+1]??allBeats.length;
  const beats=useMemo(()=>allBeats.slice(partStart,partEnd),[allBeats,partStart,partEnd]);
  const guided=!!script;
  const [replay,setReplay]=useState(0);
  const [finished,setFinished]=useState(false);
  const [responding,setResponding]=useState(false);
  const [answerPick,setAnswerPick]=useState<{beatId:string;index:number}|null>(null);
  const wakeWaitRef=useRef<(()=>void)|null>(null);
  const speaking=useRef(false);
  const redraw=useRef<(()=>void)|null>(null);
  const [position,setPosition]=useState({id:lesson.id,index:0});
  const beatIdx=position.id===lesson.id?position.index:0;
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
  const [muted,setMuted]=useState(false);
  const [showSubtitles,setShowSubtitles]=useState(false);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);

  useEffect(()=>{
    let active=true;
    void installPiperVoice(()=>{}).catch((error:unknown)=>{
      if(active)console.warn("Piper LJSpeech background download failed; device speech remains active",error);
    });
    void installPiperVoice(()=>{},PIPER_CAT_VOICE_ID).catch((error:unknown)=>{
      if(active)console.warn("Piper Bryce background download failed; Cat uses fallback voice",error);
    });
    return()=>{active=false};
  },[]);

  const beat=beats[beatIdx]||beats[0];
  const pickedChoice=answerPick&&answerPick.beatId===beat?.id?answerPick.index:null;
  const beatRef=useRef(beat);
  const beatIdxRef=useRef(beatIdx);
  beatIdxRef.current=beatIdx;
  const finishedRef=useRef(finished);
  finishedRef.current=finished;
  const pickedStateRef=useRef<"none"|"correct"|"incorrect">("none");
  pickedStateRef.current=pickedChoice===null?"none":beat.answerChoices?.[pickedChoice]?.correct?"correct":"incorrect";
  const pokeRef=useRef<{until:number;action:DuckAction}>({until:0,action:"wave"});
  const catPokeRef=useRef<{until:number}>({until:0});
  const catAsideRef=useRef<string|null>(null);
  const writing=useRef({start:Infinity,duration:1,fraction:0,audio:null as HTMLAudioElement|null});
  const [revealed,setRevealed]=useState<ShowSceneBeat|null>(null);
  const animRef=useRef({
    duckX:-0.14,
    duckY:0.94,
    propX:0.6,
    propY:0.94,
    hop:0,
    prevHop:0,
    squashX:1,
    squashY:1,
    camZoom:1,
    frameIdx:0,
    frameTimer:0,
    time:0,
    particles:[] as Array<{x:number;y:number;vx:number;vy:number;life:number;maxLife:number;color:string;r:number}>
  });

  useEffect(()=>{
    setPosition({id:lesson.id,index:0});
    setPartState({lessonId:lesson.id,index:0});
    setFinished(false);
    setPlaying(true);
    // Start each episode with the duck walking in from off-stage left!
    animRef.current.duckX=-0.14;
  },[lesson.id]);
  const completeCbRef=useRef(onEpisodeCompleted);
  completeCbRef.current=onEpisodeCompleted;
  const playbackRef=useRef({muted,playing});
  playbackRef.current={muted,playing};
  useEffect(()=>{
    beatRef.current=beat;
    writing.current={start:Infinity,duration:1,fraction:0,audio:null};
    setRevealed(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches?beat:null);
    setAnswerPick(null);
    const st=animRef.current;
    const isHopPose=beat.pose==="in_box"||beat.pose==="into_box"||beat.pose==="on_box"||beat.pose==="over_box"||beat.pose==="out_of_box";
    st.hop=isHopPose||beat.duckAction==="celebrate"?1:0.35;
    st.squashX=0.92;
    st.squashY=1.09;
    st.frameIdx=0;
    st.frameTimer=0;
    if(!playbackRef.current.muted&&playbackRef.current.playing){
      if(beat.cue==="recap")playDuckSfx("dance");
      else if(beat.duckAction==="celebrate"||beat.fx==="star")playDuckSfx("ding");
      else if(beat.duckAction==="write")playDuckSfx("chalk");
      else if(isHopPose)playDuckSfx("hop");
      else if(beat.duckAction==="think"||beat.pose==="card_warn")playDuckSfx("hmm");
      else if(beat.duckAction==="aha"||beat.fx==="aha")playDuckSfx("aha");
    }
    if(beat.id==="natural"){
      completeCbRef.current(lesson.id);
    }
    if(beat.duckAction==="celebrate"||beat.cue==="recap"||beat.fx==="star"){
      const colors=["#e69528","#8e2a63","#3e7c59","#f2c14e","#5b8cc4"];
      for(let i=0;i<14;i++){
        const ang=-Math.PI*0.85+Math.random()*Math.PI*0.7;
        const spd=55+Math.random()*95;
        st.particles.push({
          x:st.duckX*480+(Math.random()-0.5)*36,
          y:st.duckY*320-95+(Math.random()-0.5)*20,
          vx:Math.cos(ang)*spd,
          vy:Math.sin(ang)*spd-25,
          life:0,
          maxLife:1.15+Math.random()*0.35,
          color:colors[i%colors.length],
          r:3+Math.random()*2.8
        });
      }
    }
    redraw.current?.();
  },[beat,lesson.id,replay]);

  // Playback director: speaks current beat with subtitles, then advances automatically!
  const runIdRef=useRef(0);

  useEffect(()=>{
    setResponding(false);
    if(!playing){stopLearningSpeech();return}
    const myRun=++runIdRef.current;
    let timer:number|undefined;
    const wait=(ms:number|null)=>new Promise<void>(resolve=>{
      let done=false;
      const finish=()=>{
        if(done)return;
        done=true;
        window.clearTimeout(timer);
        if(wakeWaitRef.current===finish)wakeWaitRef.current=null;
        resolve();
      };
      if(ms!==null)timer=window.setTimeout(finish,ms);
      wakeWaitRef.current=finish;
    });
    const current=()=>runIdRef.current===myRun;

    const playCurrent=async()=>{
      const cur=beats[beatIdx];
      if(!cur)return;
      const type=writing.current;
      const duration=Math.max(450,Math.min(cur.subtitleEn.length*52,(cur.holdMs-(cur.pauseMs||0))*0.85))*(speed==="slow"?1.25:1);
      const begin=(audio?:HTMLAudioElement)=>{
        if(!current())return;
        type.start=performance.now();
        type.duration=duration;
        type.audio=audio??null;
      };
      const reveal=()=>{
        type.fraction=1;
        type.audio=null;
        setRevealed(cur);
        redraw.current?.();
      };
      let voiced=false;
      const spokenText=humanizeDuckSpeech(cur,beatIdx,lesson.id,Boolean(row));
      if(!muted&&spokenText){
        speaking.current=true;
        const speechStarted=performance.now();
        try{
          await speakLearningText(spokenText,cur.speechLang,{speed,onPlayback:begin});
          // Guard against native bridge dispatch or blocked autoplay resolving instantly (<400ms)
          if(performance.now()-speechStarted>=400)voiced=true;
        }catch{ /* Keep a readable silent lesson if TTS is unavailable. */ }
        if(!current())return;
        speaking.current=false;
      }
      if(!voiced)begin();
      if(voiced)reveal();
      const catLine=catBanterForBeat(cur,beatIdx,lesson.id,Boolean(row));
      if(!muted&&catLine&&voiced){
        catAsideRef.current=catLine;
        redraw.current?.();
        try{
          await speakLearningText(catLine,"en",{
            speed,
            voiceIndex:1,
            pitch:0.72,
            rateScale:0.96,
            piperPitchScale:0.9,
            piperVoiceId:PIPER_CAT_VOICE_ID
          });
        }catch{ /* Keep class flowing if secondary banter fails. */ }
        if(!current())return;
        catAsideRef.current=null;
        redraw.current?.();
      }
      if(cur.pauseMs){
        if(!voiced){
          await wait((cur.holdMs-cur.pauseMs)*(speed==="slow"?1.2:1));
          if(!current())return;
        }
        if(!voiced)reveal();
        const needsButton=guided&&(cur.cue==="answer"||cur.cue==="repeat");
        if(needsButton)setResponding(true);
        redraw.current?.();
        await wait(needsButton?null:cur.pauseMs);
      }else{
        await wait(voiced?(speed==="slow"?750:480):(speed==="slow"?Math.round(cur.holdMs*1.35):cur.holdMs));
      }
      if(!current())return;
      if(beatIdx+1<beats.length){
        setPosition({id:lesson.id,index:beatIdx+1});
        return;
      }
      if(cur.cue==="recap"){
        completeCbRef.current(lesson.id);
      }
      setFinished(true);
      setPlaying(false);
    };

    void playCurrent();
    return()=>{
      window.clearTimeout(timer);
      if(wakeWaitRef.current){wakeWaitRef.current();wakeWaitRef.current=null}
      speaking.current=false;
      catAsideRef.current=null;
      if(current())runIdRef.current+=1;
      stopLearningSpeech();
    };
  },[playing,beatIdx,beats,muted,speed,replay,lesson.id,guided,row]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  const storyImage=lesson.anchor?.image||`/images/picture-english/duck/${lesson.id}.webp`;
  useDuckShowCanvas({guided,storyImage,canvasRef,beatRef,beatIdxRef,finishedRef,pickedStateRef,pokeRef,catPokeRef,catAsideRef,writing,playbackRef,animRef,speaking,redraw,setRevealed});

  function playLine(index:number){
    setPosition({id:lesson.id,index});
    setFinished(false);
    setReplay(v=>v+1);
    setPlaying(true);
  }
  const togglePlayback=()=>finished?playLine(0):setPlaying(p=>!p);
  const continuePart=()=>{
    if(part+1>=partCount)return;
    setPosition({id:lesson.id,index:0});
    setPartState({lessonId:lesson.id,index:part+1});
    setFinished(false);
    setReplay(value=>value+1);
    setPlaying(true);
  };
  const [more,setMore]=useState(false);
  const {rootRef,fullscreen,toggleFullscreen,controlsVisible,wakeControls,toggleControls}=useDuckFocus(playing,responding||finished||more);
  const label=(tw:string,jp:string,kr:string,english:string)=>zh?tw:ja?jp:ko?kr:english;
  const nextLine=()=>playLine(beatIdx+1);
  const handleStageClick=(event:React.MouseEvent<HTMLCanvasElement>)=>{
    const rect=event.currentTarget.getBoundingClientRect();
    if(rect.width>0&&rect.height>0){
      const x=(event.clientX-rect.left)/rect.width;
      const y=(event.clientY-rect.top)/rect.height;
      const st=animRef.current;
      // Direct tap on Koolo Duck triggers a playful hop + wave/aha reaction without pausing class!
      if(Math.abs(x-st.duckX)<0.15&&y>0.46&&y<0.98){
        st.hop=0.95;
        st.squashX=0.88;
        st.squashY=1.14;
        pokeRef.current={until:performance.now()+1100,action:pokeRef.current.action==="wave"?"aha":"wave"};
        if(!muted)playDuckSfx("hop");
        redraw.current?.();
        return;
      }
      // Direct tap on the Cat Student triggers a friendly wave + confetti sparkle without pausing!
      if(Math.abs(x-0.86)<0.13&&y>0.64&&y<0.98){
        catPokeRef.current={until:performance.now()+1050};
        const colors=["#f2c14e","#5b8cc4","#8e2a63"];
        for(let i=0;i<6;i++){
          const ang=-Math.PI*0.85+Math.random()*Math.PI*0.7;
          const spd=45+Math.random()*65;
          st.particles.push({x:460*0.86,y:350*0.82,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-20,life:0,maxLife:0.9,color:colors[i%colors.length],r:2.5});
        }
        if(!muted)playDuckSfx("aha");
        redraw.current?.();
        return;
      }
    }
    (fullscreen?toggleControls:togglePlayback)();
  };
  return <section ref={rootRef} className="duck-show-shell" data-focus={fullscreen||undefined} data-hidden={!controlsVisible||undefined} role="region" aria-label={label("小鴨教學劇場","アヒル劇場","오리 극장","Koolo Duck Cinema Show")} onKeyDown={event=>{if(event.key==="Escape")setMore(false);wakeControls()}}>
    <div className="duck-show-stage">
      <canvas ref={canvasRef} className="duck-show-canvas" width={460} height={350} aria-label={beat.subtitleEn+" — "+beat.subtitleZh} onClick={handleStageClick}/>
      <div className="duck-show-progress" aria-hidden="true"><span style={{width:`${((beatIdx+1)/Math.max(1,beats.length))*100}%`}}/></div>
      <button type="button" className="duck-expand" onClick={toggleFullscreen} aria-label={fullscreen?label("退出全螢幕","全画面を終了","전체 화면 종료","Exit fullscreen"):label("全螢幕","全画面","전체 화면","Fullscreen")}><DuckPlayerIcon name={fullscreen?"shrink":"expand"}/></button>
    </div>
    <div className="duck-deck" onPointerDown={wakeControls} onFocus={wakeControls}>
    <div className="duck-show-controls">
      <button type="button" onClick={()=>playLine(beatIdx-1)} disabled={!beatIdx} aria-label={label("上一句","前の文","이전 문장","Previous line")}><DuckPlayerIcon name="previous"/></button>
      <button type="button" onClick={()=>playLine(beatIdx)} aria-label={label("重聽這句","もう一度聞く","다시 듣기","Replay line")}><DuckPlayerIcon name="replay"/></button>
      <button type="button" className="duck-show-play" onClick={togglePlayback} aria-label={finished?label("再上一次","もう一度","다시 보기","Replay lesson"):playing?label("暫停","一時停止","일시정지","Pause"):label("播放","再生","재생","Play")}><DuckPlayerIcon name={finished?"replay":playing?"pause":"play"}/></button>
      <button type="button" onClick={nextLine} disabled={beatIdx+1===beats.length} aria-label={label("下一句","次の文","다음 문장","Next line")}><DuckPlayerIcon name="next"/></button>
      <button type="button" aria-label={label("播放速度","再生速度","재생 속도","Playback speed")} aria-pressed={speed==="slow"} onClick={()=>setSpeed(speed==="slow"?"normal":"slow")}>{speed==="slow"?"0.8×":"1×"}</button>
      <button type="button" className="duck-show-subtitle-toggle" aria-label={label("字幕與翻譯","字幕と翻訳","자막 및 번역","Subtitles and translation")} aria-pressed={showSubtitles} onClick={()=>setShowSubtitles(value=>!value)}>CC</button>
      <button type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)} aria-label={label("更多播放選項","その他","더 보기","More controls")}><DuckPlayerIcon name="more"/></button>
    </div>
    {more&&<div className="duck-more">
      <button type="button" aria-pressed={muted} onClick={()=>setMuted(m=>!m)}>{label("靜音","ミュート","음소거","Mute")}</button>
      <button type="button" onClick={()=>{setMore(false);onPrevLesson()}}>{label("上一堂","前のレッスン","이전 수업","Previous lesson")}</button>
      <button type="button" onClick={()=>{setMore(false);onNextLesson()}}>{label("下一堂","次のレッスン","다음 수업","Next lesson")}</button>
      <DuckVoiceStatus locale={locale}/>
    </div>}
    {guided&&responding&&beat.answerChoices&&<div className="duck-show-choice-panel" role="group" aria-label={zh?"選擇答案":ja?"答えを選ぶ":ko?"답 고르기":"Choose an answer"}>
      <p>{zh?"先選答案，再試著把句子說出來":ja?"答えを選んで、文を声に出しましょう":ko?"답을 고른 뒤 문장으로 말해 보세요":"Choose first, then say the full sentence."}</p>
      <div className="duck-show-choice-options">
        {beat.answerChoices.map((choice,index)=><button key={choice.label} type="button" aria-pressed={pickedChoice===index} className={pickedChoice===index?(choice.correct?"is-correct":"is-incorrect"):undefined} onClick={()=>{
          setAnswerPick({beatId:beat.id,index});
          const st=animRef.current;
          st.hop=1;
          st.squashX=0.9;
          st.squashY=1.12;
          if(!muted){
            playDuckSfx(choice.correct?"dance":"whoa");
            const pool=choice.correct?RIGHT_PRAISE:WRONG_NUDGE;
            const praise=pool[seedFor(beat.id+index)%pool.length];
            void speakLearningText(praise,"en",{speed}).catch(()=>{});
          }
          if(choice.correct){
            const colors=["#e69528","#8e2a63","#3e7c59","#f2c14e","#5b8cc4"];
            for(let i=0;i<14;i++){
              const ang=-Math.PI*0.85+Math.random()*Math.PI*0.7;
              const spd=55+Math.random()*95;
              st.particles.push({x:st.duckX*460+(Math.random()-0.5)*36,y:st.duckY*350-88,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-24,life:0,maxLife:1.15,color:colors[i%colors.length],r:3+Math.random()*2.4});
            }
          }
          redraw.current?.();
        }}>{choice.label}</button>)}
      </div>
      {pickedChoice!==null&&<p className="duck-show-choice-feedback" role="status">{beat.answerChoices[pickedChoice]?.correct?(zh?"答對了！把完整句子說一遍，再繼續。":ja?"正解です。文を言ってから続けましょう。":ko?"맞아요! 문장으로 말한 뒤 계속하세요.":"Correct. Say the full sentence, then continue."):(zh?"再想想剛才的情境，換一個答案試試。":ja?"もう一度考えてみましょう。":ko?"한 번 더 생각해 보세요.":"Think back to the story and try again.")}</p>}
    </div>}

    {guided&&responding&&(!beat.answerChoices||pickedChoice!==null)&&<button type="button" className="duck-show-answer-ready" onClick={()=>wakeWaitRef.current?.()}>{pickedChoice!==null?(zh?"繼續 →":ja?"続ける →":ko?"계속 →":"Continue →"):(zh?"我說好了，繼續 →":ja?"言い終わったので続ける →":ko?"말했어요, 계속 →":"I’m done speaking →")}</button>}
    {finished&&<div className="duck-recap" lang="en">{lesson.blocks.map(block=><span key={block.text} className="duck-recap-item"><span>{block.text}</span><SaveStudyItem text={block.text} translation={block.cue} notes={block.example} language="en" category="phrase"/></span>)}</div>}
    {finished&&row&&part+1===partCount&&<Suspense fallback={null}>
      <StoryTheaterButton id={row.id} zh={zh} label={label("看情境劇場","シーンを見る","상황극 보기","Watch the scene")}/>
    </Suspense>}
    {finished&&<button type="button" className="duck-show-next-lesson" onClick={part+1<partCount?continuePart:onNextLesson}>{part+1<partCount?(zh?"繼續第 "+(part+2)+" 段 →":ja?(part+2)+" 部へ進む →":ko?(part+2)+"부 계속하기 →":"Continue to part "+(part+2)+" →"):(zh?"下一堂："+nextLessonTitle+" →":ja?"次のレッスン："+nextLessonTitle+" →":ko?"다음 수업: "+nextLessonTitle+" →":"Next lesson: "+nextLessonTitle+" →")}</button>}
    {finished&&<button type="button" className="duck-show-teacher-cta" onClick={()=>{stopLearningSpeech();onPracticeTeacher()}}>{label("跟 AI 老師練這一課","このレッスンを先生と練習","이 수업을 선생님과 연습","Practice this lesson with your AI teacher")}</button>}
    {finished&&<button type="button" className="duck-show-done" onClick={onDone}>{label("今天先到這裡","今日はここまで","오늘은 여기까지","Finish for today")}</button>}
    {showSubtitles&&<div className="duck-show-subtitles" data-class={guided||undefined} aria-live="polite">
      {partCount>1&&<span className="duck-show-part-label">{zh?"第 "+(part+1)+" 段 · "+["先猜","看懂","換你用"][part]:ja?["予想","気づく","使ってみる"][part]:ko?["먼저 추측","이해하기","직접 써보기"][part]:["Guess","Get it","Use it"][part]}</span>}
      <span className="duck-show-act">{responding?(zh?"現在換你開口":ja?"今度はあなた":ko?"이제 말해 보세요":"Your turn"):beat.actLabel} · {beatIdx+1}/{beats.length}</span>
      <p className="duck-show-sub-en" lang="en">{beat.subtitleEn}</p>
      <p className="duck-show-sub-zh" style={{visibility:!guided||revealed===beat?"visible":"hidden"}}>{beat.subtitleZh}</p>
    </div>}

    </div>
  </section>;
}
