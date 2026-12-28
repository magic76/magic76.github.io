import {pictureStory} from "./pictureStoryCourse";
import {useCallback,useEffect,useRef,useState} from "react";
import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {resolveDuckTheaterScene} from "./duckTheaterScenes";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";

export interface AutoClassStep{
  zone:number;
  duckAction:DuckAction;
  note:string;
  speechText?:string;
  speechLang?:string;
  theaterBeat?:number;
  chunkIndex?:number;
  dialogueIndex?:number;
  holdMs:number;
}

export interface AutoClassState{
  playing:boolean;
  speed:LearningSpeechSpeed;
  muted:boolean;
  theaterBeat:number|undefined;
  chunkIndex:number|undefined;
  dialogueIndex:number|undefined;
  statusText:string;
}


export function buildLessonAutoClassSteps(
  lesson:PictureEnglishLesson,
  locale:string
):AutoClassStep[]{
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const nativeLang=zh?"zh":ja?"ja":ko?"ko":"en";
  const story=pictureStory(lesson.id);
  const steps:AutoClassStep[]=[];

  // 1. Story core
  steps.push({
    zone:0,
    duckAction:"point",
    note:lesson.core,
    speechText:story?.hook||lesson.core,
    speechLang:story?"en":nativeLang,
    theaterBeat:0,
    holdMs:2200
  });

  // 2. Interactive Duck Theater beats (box / coffee / book / key / card)
  if(!story)resolveDuckTheaterScene(lesson).beats.forEach((beat,idx)=>{
    steps.push({
      zone:0,
      duckAction:beat.duckAction,
      note:beat.caption?`${beat.label} — ${beat.caption}`:beat.label,
      speechText:beat.label.replace(/[✓✗←→]/g,"").trim(),
      speechLang:"en",
      theaterBeat:idx,
      holdMs:1800
    });
  });

  // 3. Chunks 1 -> 2 -> 3
  lesson.blocks.forEach((block,idx)=>{
    steps.push({
      zone:1,
      duckAction:"point",
      note:`${idx+1}. ${block.text} — ${block.cue}`,
      speechText:`${block.text}. ${block.example}`,
      speechLang:"en",
      chunkIndex:idx,
      holdMs:2400
    });
  });

  // 4. Dialogue lines 1 -> 4
  if(!story)lesson.dialogue.forEach((line,idx)=>{
    steps.push({
      zone:2,
      duckAction:"blink",
      note:`${line.speaker}: ${line.text}`,
      speechText:line.text,
      speechLang:"en",
      dialogueIndex:idx,
      holdMs:2100
    });
  });

  // 5. Common snag -> natural phrasing
  steps.push({
    zone:3,
    duckAction:"think",
    note:story?(zh?story.questionZh:story.question):lesson.tip,
    speechText:story?.question||lesson.tip,
    speechLang:story?"en":nativeLang,
    holdMs:story?8000:2200
  });
  steps.push({
    zone:3,
    duckAction:"aha",
    note:`✓ ${lesson.correct}`,
    speechText:lesson.correct,
    speechLang:"en",
    holdMs:2200
  });

  if(story)steps.push({zone:3,duckAction:"celebrate",note:lesson.tip,speechText:story.recap,speechLang:"en",holdMs:2500});

  // 6. Bridge to next lesson using built-in nextWord + nextHook!
  const bridgeNote=zh
    ?`這課結束！下一課「${lesson.nextWord}」— ${lesson.nextHook}`
    :ja
    ?`おつかれさま！次は「${lesson.nextWord}」— ${lesson.nextHook}`
    :ko
    ?`수고했어요! 다음은 "${lesson.nextWord}" — ${lesson.nextHook}`
    :`Nice! Up next: ${lesson.nextWord} — ${lesson.nextHook}`;
  steps.push({
    zone:4,
    duckAction:"celebrate",
    note:bridgeNote,
    speechText:lesson.nextHook,
    speechLang:story&&!zh?"en":nativeLang,
    holdMs:2600
  });

  return steps;
}

export function useDuckAutoClass({
  lesson,
  locale,
  onSelectZone,
  onDuckCue,
}:{
  lesson:PictureEnglishLesson;
  locale:string;
  onSelectZone:(zone:number)=>void;
  onDuckCue:(action:DuckAction,note?:string)=>void;
}){
  const [playing,setPlaying]=useState(false);
  const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
  const [muted,setMuted]=useState(false);
  const [theaterBeat,setTheaterBeat]=useState<number|undefined>(undefined);
  const [chunkIndex,setChunkIndex]=useState<number|undefined>(undefined);
  const [dialogueIndex,setDialogueIndex]=useState<number|undefined>(undefined);
  const [statusText,setStatusText]=useState("");

  const runIdRef=useRef(0);
  const callbacksRef=useRef({onSelectZone,onDuckCue});
  callbacksRef.current={onSelectZone,onDuckCue};

  const stop=useCallback(()=>{
    runIdRef.current+=1;
    stopLearningSpeech();
    setPlaying(false);
    setTheaterBeat(undefined);
    setChunkIndex(undefined);
    setDialogueIndex(undefined);
    setStatusText("");
  },[]);

  const start=useCallback(()=>{
    setPlaying(true);
  },[]);

  const togglePlay=useCallback(()=>{
    if(playing)stop();
    else start();
  },[playing,start,stop]);

  useEffect(()=>{
    if(!playing)return;
    const myRun=++runIdRef.current;
    const steps=buildLessonAutoClassSteps(lesson,locale);
    const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");

    const wait=(ms:number)=>new Promise<void>(resolve=>{
      window.setTimeout(resolve,ms);
    });

    const run=async()=>{
      for(let i=0;i<steps.length;i++){
        if(runIdRef.current!==myRun)return;
        const step=steps[i];
        callbacksRef.current.onSelectZone(step.zone);
        callbacksRef.current.onDuckCue(step.duckAction,step.note);
        setTheaterBeat(step.theaterBeat);
        setChunkIndex(step.chunkIndex);
        setDialogueIndex(step.dialogueIndex);
        setStatusText(`${i+1}/${steps.length}`);

        if(!muted&&step.speechText&&step.speechLang){
          try{
            await speakLearningText(step.speechText,step.speechLang,{speed});
            if(runIdRef.current!==myRun)return;
            await wait(speed==="slow"?700:450);
          }catch{
            // Fallback to reading timer when TTS is unavailable or blocked
            if(runIdRef.current!==myRun)return;
            await wait(speed==="slow"?Math.round(step.holdMs*1.35):step.holdMs);
          }
        }else{
          await wait(speed==="slow"?Math.round(step.holdMs*1.35):step.holdMs);
        }
      }

      if(runIdRef.current!==myRun)return;
      stop();
      callbacksRef.current.onDuckCue("celebrate",zh?"這課完成了！":ja?"レッスン完了！":ko?"수업 완료!":"Lesson complete!");
    };

    void run();
    return()=>{
      if(runIdRef.current===myRun)runIdRef.current+=1;
      stopLearningSpeech();
    };
  },[playing,lesson,locale,speed,muted,stop]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  return {
    playing,
    speed,
    setSpeed,
    muted,
    setMuted,
    theaterBeat,
    chunkIndex,
    dialogueIndex,
    statusText,
    togglePlay,
    stop
  };
}
