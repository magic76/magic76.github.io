import {use,useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {resolveDuckTheaterScene,type TheaterPoseId,type TheaterPropKind} from "./duckTheaterScenes";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import {installPiperVoice} from "./learningPiper";
import {playDuckSfx} from "./duckShowSfx";
import {pictureCourse,pictureStory} from "./pictureStoryCourse";
import {loadStorySubtitles} from "./pictureStorySubtitles";
import type {PictureStory} from "./pictureStoryData";

import {DUCK_CLASS_PART_BOUNDARIES,duckClass,type Story} from "./duckClassScripts";

function boardProgress(previous:number,elapsed:number,duration:number,audio:HTMLAudioElement|null){
 const progress=audio&&Number.isFinite(audio.duration)&&audio.duration>0
  ?audio.currentTime/audio.duration:elapsed/duration;
 return Math.max(previous,Math.min(1,progress));
}

function boardLetterCount(length:number,fraction:number){
 return Math.max(0,Math.min(length,Math.floor(length*fraction)));
}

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

interface ShowSceneBeat{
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
  cat_student:"prop_cat_student_f6_220x220.webp"
};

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

export function PictureEnglishDuckShow({
  lesson,
  lessonIndex,
  totalLessons,
  completedIds,
  locale,
  onSelectLesson,
  onEpisodeCompleted,
  onPrevLesson,
  onNextLesson,
  nextLessonTitle,
  onPracticeTeacher,
  onClose
}:{
  lesson:PictureEnglishLesson;
  lessonIndex:number;
  totalLessons:number;
  completedIds:readonly string[];
  locale:string;
  onSelectLesson:(lessonId:string)=>void;
  onEpisodeCompleted:(lessonId:string)=>void;
  onPrevLesson:()=>void;
  onNextLesson:()=>void;
  nextLessonTitle:string;
  onPracticeTeacher:()=>void;
  onClose:()=>void;
}){
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const {PICTURE_ENGLISH_WORD_LESSONS,PICTURE_ENGLISH_PREPOSITION_LESSONS,PICTURE_ENGLISH_PHRASAL_VERB_LESSONS,PICTURE_ENGLISH_UNDERSTANDING_LESSONS}=pictureCourse(locale);
  const seasons=useMemo(()=>[
    {id:"picture",label:zh?"看圖學概念":ja?"絵で意味をつかむ":ko?"그림으로 익히기":"Picture the meaning",items:[...PICTURE_ENGLISH_WORD_LESSONS,...PICTURE_ENGLISH_PREPOSITION_LESSONS]},
    {id:"everyday",label:zh?"生活裡會用":ja?"日常で使う":ko?"일상에서 쓰기":"Everyday phrases",items:PICTURE_ENGLISH_PHRASAL_VERB_LESSONS},
    {id:"aha",label:zh?"一聽就懂":ja?"なるほど":ko?"아하!":"Aha moments",items:PICTURE_ENGLISH_UNDERSTANDING_LESSONS}
  ],[zh,ja,ko,PICTURE_ENGLISH_WORD_LESSONS,PICTURE_ENGLISH_PREPOSITION_LESSONS,PICTURE_ENGLISH_PHRASAL_VERB_LESSONS,PICTURE_ENGLISH_UNDERSTANDING_LESSONS]);
  const completedSet=useMemo(()=>new Set(completedIds),[completedIds]);
  const [justRecorded,setJustRecorded]=useState(false);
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
  const [continuous,setAutoNext]=useState<boolean>();
  const autoNext=continuous??false;
  const continuousRef=useRef(autoNext);
  continuousRef.current=autoNext;
  const canvasRef=useRef<HTMLCanvasElement|null>(null);

  useEffect(()=>{
    let active=true;
    void installPiperVoice(()=>{}).catch((error:unknown)=>{
      if(active)console.warn("Piper Kristin background download failed; device speech remains active",error);
    });
    return()=>{active=false};
  },[]);

  const beat=beats[beatIdx]||beats[0];
  const pickedChoice=answerPick?.beatId===beat?.id?answerPick.index:null;
  const beatRef=useRef(beat);
  const writing=useRef({start:Infinity,duration:1,fraction:0,audio:null as HTMLAudioElement|null});
  const [revealed,setRevealed]=useState<ShowSceneBeat|null>(null);
  const animRef=useRef({
    duckX:-0.14,
    duckY:0.94,
    propX:0.6,
    propY:0.94,
    hop:0,
    squashX:1,
    squashY:1,
    camZoom:1,
    underline:0,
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
    setJustRecorded(false);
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
    st.underline=0;
    st.frameIdx=0;
    st.frameTimer=0;
    if(!playbackRef.current.muted&&playbackRef.current.playing){
      if(beat.duckAction==="celebrate"||beat.fx==="star")playDuckSfx("ding");
      else if(beat.duckAction==="write")playDuckSfx("chalk");
      else if(isHopPose)playDuckSfx("hop");
      else if(beat.duckAction==="think"||beat.pose==="card_warn")playDuckSfx("hmm");
      else if(beat.duckAction==="aha"||beat.fx==="aha")playDuckSfx("aha");
    }
    if(beat.id==="natural"){
      completeCbRef.current(lesson.id);
      setJustRecorded(true);
    }
    if(beat.duckAction==="celebrate"||beat.fx==="star"){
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
  const nextCbRef=useRef(onNextLesson);
  nextCbRef.current=onNextLesson;

  useEffect(()=>{
    setResponding(false);
    if(!playing){stopLearningSpeech();return}
    const myRun=++runIdRef.current;
    let timer:number|undefined;
    const wait=(ms:number)=>new Promise<void>(resolve=>{
      let done=false;
      const finish=()=>{
        if(done)return;
        done=true;
        window.clearTimeout(timer);
        if(wakeWaitRef.current===finish)wakeWaitRef.current=null;
        resolve();
      };
      timer=window.setTimeout(finish,ms);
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
      if(!muted&&cur.speechText){
        speaking.current=true;
        try{
          await speakLearningText(cur.speechText,cur.speechLang,{speed,onPlayback:begin});
          voiced=true;
        }catch{ /* Keep a readable silent lesson if TTS is unavailable. */ }
        if(!current())return;
        speaking.current=false;
      }
      if(!voiced)begin();
      if(voiced)reveal();
      if(cur.pauseMs){
        if(!voiced){
          await wait((cur.holdMs-cur.pauseMs)*(speed==="slow"?1.2:1));
          if(!current())return;
        }
        if(!voiced)reveal();
        if(cur.cue==="answer"||cur.cue==="repeat")setResponding(true);
        redraw.current?.();
        await wait(cur.pauseMs);
      }else{
        await wait(voiced?(speed==="slow"?750:480):(speed==="slow"?Math.round(cur.holdMs*1.35):cur.holdMs));
      }
      if(!current())return;
      if(beatIdx+1<beats.length){
        setPosition({id:lesson.id,index:beatIdx+1});
        return;
      }
      if(cur.cue==="recap"){
        setJustRecorded(true);
        completeCbRef.current(lesson.id);
      }
      if(part+1<partCount){
        setFinished(true);
        setPlaying(false);
        return;
      }
      if(continuousRef.current){
        await wait(900);
        if(!current())return;
        if(continuousRef.current){nextCbRef.current();return}
      }

      setFinished(!!cur.cue);
      setPlaying(false);
    };

    void playCurrent();
    return()=>{
      window.clearTimeout(timer);
      if(wakeWaitRef.current){wakeWaitRef.current();wakeWaitRef.current=null}
      speaking.current=false;
      if(current())runIdRef.current+=1;
      stopLearningSpeech();
    };
  },[playing,beatIdx,beats,muted,speed,replay,lesson.id,part,partCount]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  // Canvas 2D Cinema Renderer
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
          ...Object.entries(actions).map(async([name,meta])=>{
            if(guided&&!["walk","idle","talk","think","celebrate"].includes(name))return;
            const ver=meta.webpSha256?`?v=${meta.webpSha256.slice(0,8)}`:"";
            const img=await loadImg(`${SPRITE_BASE}/${meta.file}${ver}`);
            if(img&&active)spriteCache.set(name,{meta,img});
          }),
          ...Object.entries(PROP_FILES).map(async([k,file])=>{
            if(guided&&k==="pointer")return;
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
        st.time+=dt;

        const cur=beatRef.current;
        const type=writing.current;
        if(reducedMotion||!guided)type.fraction=1;
        if(playbackRef.current.playing&&type.fraction<1){
          type.fraction=boardProgress(type.fraction,now-type.start,type.duration,type.audio);
          if(type.fraction===1)setRevealed(cur);
        }
        const written=type.fraction===1;
        const target=layoutForShow(cur.pose);
        if(cur.prop==="card")target.duckX=Math.min(target.duckX,0.14);
        const lerp=reducedMotion?1:Math.min(1,dt*6.5);
        st.duckX+=(target.duckX-st.duckX)*lerp;
        st.duckY+=(target.duckY-st.duckY)*lerp;
        st.propX+=(target.propX-st.propX)*lerp;
        st.propY+=(target.propY-st.propY)*lerp;
        if(st.hop>0)st.hop=Math.max(0,st.hop-dt*2.4);
        st.squashX+=(1-st.squashX)*Math.min(1,dt*10);
        st.squashY+=(1-st.squashY)*Math.min(1,dt*10);
        st.underline=Math.min(1,st.underline+dt*1.9);

        // Gentle cinematic camera push-in on key teaching / reversal beats
        const wantZoom=cur.id==="snag"||cur.id==="natural"||cur.duckAction==="aha"||cur.duckAction==="celebrate"?1.06:1.0;
        st.camZoom+=(wantZoom-st.camZoom)*(reducedMotion?1:Math.min(1,dt*3.5));

        // Walk sprite automatically while duck is traveling across the stage!
        const movingDist=Math.abs(target.duckX-st.duckX);
        const resting=cur.cue&&cur.duckAction==="talk"&&!speaking.current;
        const effectiveAction=movingDist>0.045?"walk":resting?"idle":cur.duckAction;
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

        const bg=ctx.createLinearGradient(0,0,0,H);
        bg.addColorStop(0,"#fdf9ef");
        bg.addColorStop(0.75,"#f3e7d1");
        bg.addColorStop(0.76,"#e3c8a0");
        bg.addColorStop(1,"#cfa97a");
        ctx.fillStyle=bg;
        ctx.fillRect(0,0,W,H);

        // Cozy sunlit classroom window on upper-left wall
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

        // Soft top-left sunlight shaft
        const sun=ctx.createLinearGradient(20,20,W*0.62,H*0.84);
        sun.addColorStop(0,"rgba(255,245,208,0.42)");
        sun.addColorStop(1,"rgba(255,245,208,0)");
        ctx.fillStyle=sun;
        ctx.beginPath();ctx.moveTo(20,22);ctx.lineTo(112,22);ctx.lineTo(W*0.68,H);ctx.lineTo(W*0.04,H);ctx.closePath();ctx.fill();

        // Desk edge
        ctx.strokeStyle="rgba(122,91,66,0.48)";
        ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,H*0.76);ctx.lineTo(W,H*0.76);ctx.stroke();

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
        // Frames: 0=listen, 1=blink, 2=confused, 3=aha, 4=happy paw raise, 5=sleepy
        const drawCatStudent=()=>{
          const catImg=propCache.get("cat_student");
          if(!catImg)return;
          let catFrame=0;
          if(!playbackRef.current.playing){
            catFrame=5; // sleepy when paused!
          }else if(cur.duckAction==="celebrate"||cur.pose==="card_ok"){
            catFrame=4; // happy paw raise!
          }else if(cur.id==="snag"||cur.duckAction==="think"||cur.pose==="card_warn"){
            catFrame=2; // confused head tilt!
          }else if(cur.duckAction==="aha"||cur.fx==="aha"){
            catFrame=3; // wide-eyed "O!" realization!
          }else{
            // Periodic gentle blink while listening
            catFrame=Math.sin(st.time*1.3)>0.86?1:0;
          }
          const col=catFrame%3,row=Math.floor(catFrame/3);
          const cx=W*0.87,cy=H*0.97;
          const catSize=96;
          const happyHop=catFrame===4&&!reducedMotion?-Math.abs(Math.sin(st.time*6))*5:0;
          const breathY=reducedMotion?1:1+Math.sin(st.time*2.6)*0.015;

          ctx.fillStyle="rgba(74,52,36,0.16)";
          ctx.beginPath();
          ctx.ellipse(cx,cy-3,26,6,0,0,Math.PI*2);
          ctx.fill();

          ctx.save();
          ctx.translate(cx,cy+happyHop);
          ctx.scale(1,breathY);
          ctx.drawImage(catImg,col*220,row*220,220,220,-catSize*0.5,-catSize*0.95,catSize,catSize);
          ctx.restore();
        };

        const jumpHeight=cur.pose==="over_box"||cur.pose==="on_box"||cur.pose==="into_box"||cur.pose==="out_of_box"?36:18;
        const hopArc=reducedMotion?0:-Math.sin(st.hop*Math.PI)*jumpHeight;
        const drawDuck=()=>{
          if(!sprite)return;
          const dx=st.duckX*W,dy=st.duckY*H+hopArc;
          const sprSize=172*target.duckScale;
          const idx=reducedMotion?0:st.frameIdx%sprite.meta.frames;
          const col=idx%sprite.meta.cols,row=Math.floor(idx/sprite.meta.cols);
          const anchorY=sprite.meta.anchorY||0.9625;
          const travelFacing=movingDist>0.045?(target.duckX>=st.duckX?1:-1):target.facing;

          const shScale=Math.max(0.55,1+hopArc/90);
          ctx.fillStyle="rgba(74,52,36,0.18)";
          ctx.beginPath();
          ctx.ellipse(dx,Math.min(H*0.95,st.duckY*H-3),sprSize*0.26*shScale,sprSize*0.055*shScale,0,0,Math.PI*2);
          ctx.fill();

          ctx.save();
          ctx.translate(dx,dy);
          ctx.scale(travelFacing*st.squashX,st.squashY);
          ctx.drawImage(sprite.img,col*sprite.meta.cellW,row*sprite.meta.cellH,sprite.meta.cellW,sprite.meta.cellH,-sprSize*0.5,-sprSize*anchorY,sprSize,sprSize);
          ctx.restore();
        };

        const drawCard=()=>{
          const mainTxt=cur.subtitleEn||cur.cardText||"";
          const count=boardLetterCount(mainTxt.length,type.fraction);
          const boardImg=propCache.get("chalkboard");
          if(boardImg){
            // Keep the spoken English and its learner-language meaning together on the board.
            const bw=360,bh=350;
            const bx=W*0.609-bw*0.5,by=H-bh;
            ctx.drawImage(boardImg,bx,by,bw,bh);
            const slateX=bx+56,slateY=by+89,slateW=bw-112;
            ctx.save();
            ctx.fillStyle="rgba(247,210,106,0.92)";
            ctx.font="700 14px sans-serif";
            ctx.fillText(cur.actLabel.toUpperCase(),slateX,slateY);

            const fitWrappedLines=(text:string,x:number,y:number,maxWidth:number,preferredSize:number,minSize:number,maxLines:number,weight:number,fontFamily:string,limit=text.length)=>{
              const paragraphs=text.split(/\r?\n/);
              const wrap=(size:number)=>{
                ctx.font=`${weight} ${size}px ${fontFamily}`;
                const lines:string[]=[];
                for(const paragraph of paragraphs){
                  const cjk=Array.from(paragraph).some(char=>((char.charCodeAt(0)>=0x3400&&char.charCodeAt(0)<=0x9fff)||(char.charCodeAt(0)>=0x3040&&char.charCodeAt(0)<=0x30ff)||(char.charCodeAt(0)>=0x0e00&&char.charCodeAt(0)<=0x0e7f)));
                  const tokens=cjk?Array.from(paragraph):paragraph.trim().split(" ").filter(Boolean);
                  let line="";
                  for(const token of tokens){
                    const candidate=line?(cjk?line+token:line+" "+token):token;
                    if(line&&ctx.measureText(candidate).width>maxWidth){
                      lines.push(line);
                      line=token;
                    }else line=candidate;
                  }
                  if(line)lines.push(line);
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
              const lineHeight=Math.round(fontSize*1.08);
              // Wrap the complete sentence once per layout pass so words never jump mid-typing.
              let offset=0;
              visible.forEach((value,index)=>{
                while(offset<text.length&&/\s/.test(text[offset])&&!/^\s/.test(value))offset++;
                const shown=limit===text.length?value:value.slice(0,Math.max(0,limit-offset));
                if(shown)ctx.fillText(shown,x,y+index*lineHeight,maxWidth);
                offset+=value.length;
              });
              return {count:visible.length,lineHeight};
            };

            ctx.fillStyle=cur.pose==="card_warn"?"#ffb4bc":cur.pose==="card_ok"?"#b9f5d2":"#fffdf6";
            const english=fitWrappedLines(mainTxt,slateX,slateY+26,slateW,20,14,3,700,"Georgia, serif",count);

            // Keep the underline and translation inside the board even for long lesson lines.
            const underlineY=slateY+10+english.count*english.lineHeight;
            const lineW=Math.min(slateW,ctx.measureText(mainTxt).width)*st.underline*type.fraction;
            ctx.strokeStyle=cur.pose==="card_warn"?"rgba(255,148,162,0.88)":"rgba(247,210,106,0.92)";
            ctx.lineWidth=4;
            ctx.lineCap="round";
            ctx.beginPath();
            ctx.moveTo(slateX,underlineY);
            ctx.lineTo(slateX+lineW,underlineY);
            ctx.stroke();

            ctx.fillStyle="rgba(255,250,238,0.92)";
            if(written)fitWrappedLines(cur.subtitleZh||"",slateX,underlineY+19,slateW,14,11,5,600,"sans-serif");
            ctx.restore();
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
  },[guided]);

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
  const handleClose=useCallback(()=>{stopLearningSpeech();onClose()},[onClose]);

  return <section className="duck-show-shell" role="region" aria-label={zh?"小鴨教學劇場":"Koolo Duck Cinema Show"}>
    <header className="duck-show-topbar">
      <div className="duck-show-ep">
        <span className="duck-show-badge">EP {lessonIndex+1}/{totalLessons}</span>
        <strong>{lesson.word}</strong>
        {(justRecorded||completedSet.has(lesson.id))&&<span className="duck-show-done-pill" aria-label={zh?"已完成":"Completed"}>✓</span>}
      </div>
      <button type="button" className="duck-show-close" onClick={handleClose}>{zh?"回到圖文版":ja?"テキスト版へ":ko?"텍스트 보기":"Reading view"}</button>
    </header>

    <nav className="duck-show-seasons" aria-label={zh?"學習路徑":ja?"学習の道":ko?"학습 경로":"Learning paths"}>
      {seasons.map(season=>{
        const isCurrent=season.items.some(item=>item.id===lesson.id);
        const doneCount=season.items.filter(item=>completedSet.has(item.id)).length;
        const targetItem=season.items.find(item=>!completedSet.has(item.id))||season.items[0];
        return <button key={season.id} type="button" className={isCurrent?"is-on":undefined} aria-current={isCurrent?"true":undefined} onClick={()=>{if(!isCurrent&&targetItem)onSelectLesson(targetItem.id)}}><span>{season.label}</span><small>{doneCount}/{season.items.length}</small></button>;
      })}
    </nav>

    <button type="button" className="duck-show-subtitle-toggle" aria-pressed={showSubtitles} onClick={()=>setShowSubtitles(value=>!value)}>
      {showSubtitles?(zh?"收起字幕":ja?"字幕を隠す":ko?"자막 숨기기":"Hide subtitles"):(zh?"字幕／翻譯":ja?"字幕／翻訳":ko?"자막／번역":"Subtitles / translation")}
    </button>
    {showSubtitles&&<div className="duck-show-subtitles" data-class={guided||undefined} aria-live="polite">
      {partCount>1&&<span className="duck-show-part-label">{zh?"第 "+(part+1)+" 段 · "+["先猜","看懂","換你用"][part]:ja?["予想","気づく","使ってみる"][part]:ko?["먼저 추측","이해하기","직접 써보기"][part]:["Guess","Get it","Use it"][part]}</span>}
      <span className="duck-show-act">{responding?(zh?"現在換你開口":ja?"今度はあなた":ko?"이제 말해 보세요":"Your turn"):beat.actLabel} · {beatIdx+1}/{beats.length}</span>
      <p className="duck-show-sub-en" lang="en">{beat.subtitleEn}</p>
      <p className="duck-show-sub-zh" style={{visibility:!guided||revealed===beat?"visible":"hidden"}}>{beat.subtitleZh}</p>
    </div>}

    <div className="duck-show-stage">
      <canvas ref={canvasRef} className="duck-show-canvas" width={460} height={350} aria-label={beat.subtitleEn+" — "+beat.subtitleZh} onClick={togglePlayback}/>
      <div className="duck-show-progress" aria-hidden="true"><span style={{width:`${((beatIdx+1)/Math.max(1,beats.length))*100}%`}}/></div>
    </div>

    {guided&&responding&&beat.answerChoices&&<div className="duck-show-choice-panel" role="group" aria-label={zh?"選擇答案":ja?"答えを選ぶ":ko?"답 고르기":"Choose an answer"}>
      <p>{zh?"先選答案，再試著把句子說出來":ja?"答えを選んで、文を声に出しましょう":ko?"답을 고른 뒤 문장으로 말해 보세요":"Choose first, then say the full sentence."}</p>
      <div className="duck-show-choice-options">
        {beat.answerChoices.map((choice,index)=><button key={choice.label} type="button" aria-pressed={pickedChoice===index} className={pickedChoice===index?(choice.correct?"is-correct":"is-incorrect"):undefined} onClick={()=>setAnswerPick({beatId:beat.id,index})}>{choice.label}</button>)}
      </div>
      {pickedChoice!==null&&<p className="duck-show-choice-feedback" role="status">{beat.answerChoices[pickedChoice]?.correct?(zh?"答對了！把完整句子說一遍，再繼續。":ja?"正解です。文を言ってから続けましょう。":ko?"맞아요! 문장으로 말한 뒤 계속하세요.":"Correct. Say the full sentence, then continue."):(zh?"再想想剛才的情境，換一個答案試試。":ja?"もう一度考えてみましょう。":ko?"한 번 더 생각해 보세요.":"Think back to the story and try again.")}</p>}
    </div>}

    <div className="duck-show-controls">
      <button type="button" onClick={onPrevLesson} aria-label={zh?"上一課":"Previous lesson"}>⏮</button>
      <button type="button" className="duck-show-play" onClick={togglePlayback}>{finished?(zh?"再上一次":ja?"もう一度":ko?"다시 보기":"Replay"):playing?(zh?"⏸ 暫停":ja?"⏸ 停止":ko?"⏸ 일시정지":"⏸ Pause"):(zh?"▶ 繼續":ja?"▶ 再生":ko?"▶ 재생":"▶ Play")}</button>
      <button type="button" onClick={onNextLesson} aria-label={zh?"下一課":"Next lesson"}>⏭</button>
      <button type="button" className={autoNext?"is-on":undefined} aria-pressed={autoNext} onClick={()=>setAutoNext(!autoNext)}>{zh?"連播":ja?"連続":ko?"연속":"Auto"}</button>
      <button type="button" className={speed==="slow"?"is-on":undefined} onClick={()=>setSpeed(speed==="slow"?"normal":"slow")}>{speed==="slow"?"0.8×":"1×"}</button>
      <button type="button" className={muted?"is-on":undefined} onClick={()=>setMuted(m=>!m)} aria-label={muted?"Unmute":"Mute"}>{muted?"🔇":"🔊"}</button>
    </div>

    {guided&&responding&&(!beat.answerChoices||pickedChoice!==null)&&<button type="button" className="duck-show-answer-ready" onClick={()=>wakeWaitRef.current?.()}>{pickedChoice!==null?(zh?"繼續 →":ja?"続ける →":ko?"계속 →":"Continue →"):(zh?"我說好了，繼續 →":ja?"言い終わったので続ける →":ko?"말했어요, 계속 →":"I’m done speaking →")}</button>}
    {finished&&<button type="button" className="duck-show-next-lesson" onClick={part+1<partCount?continuePart:onNextLesson}>{part+1<partCount?(zh?"繼續第 "+(part+2)+" 段 →":ja?(part+2)+" 部へ進む →":ko?(part+2)+"부 계속하기 →":"Continue to part "+(part+2)+" →"):(zh?"下一堂："+nextLessonTitle+" →":ja?"次のレッスン："+nextLessonTitle+" →":ko?"다음 수업: "+nextLessonTitle+" →":"Next lesson: "+nextLessonTitle+" →")}</button>}
    {guided&&<div className="duck-class-tools">
      <button type="button" disabled={beatIdx===0} onClick={()=>playLine(beatIdx-1)}>{zh?"上一句":ja?"前の文":ko?"이전 문장":"Previous"}</button>
      <button type="button" onClick={()=>playLine(beatIdx)}>{zh?"重聽這句":ja?"もう一度聞く":ko?"다시 듣기":"Replay"}</button>
    </div>}
    <button type="button" className="duck-show-teacher-cta" onClick={()=>{stopLearningSpeech();onPracticeTeacher()}}>{zh?"看完這集？跟 AI 老師直接開口練這句 →":ja?"見終わったら先生と練習 →":ko?"보고 나서 선생님과 말하기 연습 →":"Practice this line with your AI teacher →"}</button>
  </section>;
}
