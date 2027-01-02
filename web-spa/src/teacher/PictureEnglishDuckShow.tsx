import {DuckOutfitPicker} from "./DuckOutfitPicker";
import {useDuckOutfit} from "./duckWardrobe";
import {buildTipsDirective,resolveGodotStageCoat,tipsClassroomFile} from "./godotStageProtocol";
import {useGodotStage} from "./useGodotStage";
import {useDuckFocus} from "./duckFocus";
import {DuckPlayerIcon} from "./duckPlayerIcons";
import {DuckVoiceStatus} from "./DuckVoiceStatus";
import {SaveStudyItem} from "./LearningStudyNav";
import {useDuckShowCanvas,type ShowSceneBeat} from "./useDuckShowCanvas";
import {applyQuizOutcome,loadQuizOutcome} from "./quizOutcomes";
import "./duckShowPlayer.css";
import {DuckChalkText} from "./DuckChalkText";
import {lazy,Suspense,use,useEffect,useMemo,useRef,useState} from "react";
import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {isLearningSpeechAutoplayBlocked,speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import {primeLearningMedia,hasUnlockedLearningMedia} from "./learningMedia";
import {installPiperVoice,preparePiperSpeech,PIPER_CAT_VOICE_ID} from "./learningPiper";
import {duckSpeechDelivery,duckSpeechGap} from "./duckSpeechDelivery";
import {playDuckSfx} from "./duckShowSfx";
import {pictureStory} from "./pictureStoryCourse";
import {loadStorySubtitles} from "./pictureStorySubtitles";
import {DUCK_CLASS_PART_BOUNDARIES,duckClass} from "./duckClassScripts";
import {RIGHT_PRAISE,WRONG_NUDGE,buildShowBeats,catBanterForBeat,humanizeDuckSpeech,loadSeries,seedFor,storyBeats} from "./pictureEnglishShowBeats";

const StoryTheaterButton=lazy(()=>import("./StoryTheaterButton"));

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
  const pilot=useMemo(()=>row?storyBeats(row,zh,lines,locale):duckClass(lesson.id,locale),[lesson.id,locale,row,zh,lines]);
  const story=!pilot&&/^zh(?:-|$)/i.test(locale)?use(loadSeries(lesson.group))[lesson.id]:undefined;
  const script=useMemo(()=>pilot??(story?duckClass(lesson.id,locale,story,lesson):null),[pilot,story,lesson,locale]);
  const [supportsQuizOutcomes,setSupportsQuizOutcomes]=useState(false);
  const authoredQuiz=use(loadQuizOutcome(lesson.id));
  const allBeats=useMemo<ShowSceneBeat[]>(()=>applyQuizOutcome(script??buildShowBeats(lesson,locale),supportsQuizOutcomes?authoredQuiz:null,locale),[script,lesson,locale,supportsQuizOutcomes,authoredQuiz]);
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
  const [finishedConsequence,setFinishedConsequence]=useState<string|null>(null);
  const [consequenceReplay,setConsequenceReplay]=useState(0);
  const consequenceRun=useRef(0);
  const wakeWaitRef=useRef<(()=>void)|null>(null);
  const speaking=useRef(false);
  const [stageSpeaker,setStageSpeaker]=useState<"duck"|"cat"|"none">("none");
  const [stageStartedKey,setStageStartedKey]=useState<string|null>(null);
  const redraw=useRef<(()=>void)|null>(null);
  const [position,setPosition]=useState({id:lesson.id,index:0});
  const beatIdx=position.id===lesson.id?position.index:0;
  const [playing,setPlaying]=useState(true);
  const [speechBlocked,setSpeechBlocked]=useState(false);
  const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
  const [muted,setMuted]=useState(false);
  const [showSubtitles,setShowSubtitles]=useState(true);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const [canvasStatus,setCanvasStatus]=useState<{lessonId:string;drawn:boolean}|null>(null);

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
  const pickedAnswer=pickedChoice===null?null:beat.answerChoices?.[pickedChoice];
  const consequence=pickedAnswer?.consequence;
  const consequenceRunning=Boolean(consequence&&finishedConsequence!==consequence.id);
  const stageBeat=useMemo<ShowSceneBeat>(()=>consequence?{
    ...beat,id:consequence.id,subtitleEn:consequence.en,subtitleZh:consequence.translation,
    cardText:pickedAnswer?.label,duckAction:pickedAnswer?.correct?"celebrate":"surprised",quizOutcome:consequence.visual
  }:beat,[beat,consequence,pickedAnswer]);
  useEffect(()=>{
    if(!consequence||!playing||!consequenceRunning)return;
    const timer=window.setTimeout(()=>setFinishedConsequence(consequence.id),2600);
    return()=>window.clearTimeout(timer);
  },[consequence,consequenceRunning,playing]);

  const beatRef=useRef(stageBeat);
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
    setSpeechBlocked(false);
    setPlaying(true);
    // Start each episode with the duck walking in from off-stage left!
    animRef.current.duckX=-0.14;
  },[lesson.id]);
  useEffect(()=>{beatRef.current=stageBeat;redraw.current?.()},[stageBeat]);
  const completeCbRef=useRef(onEpisodeCompleted);
  completeCbRef.current=onEpisodeCompleted;
  const playbackRef=useRef({muted,playing});
  playbackRef.current={muted,playing};
  useEffect(()=>{
    beatRef.current=beat;
    consequenceRun.current+=1;
    writing.current={start:Infinity,duration:1,fraction:0,audio:null};
    setAnswerPick(null);
    const st=animRef.current;
    const isHopPose=beat.pose==="in_box"||beat.pose==="into_box"||beat.pose==="on_box"||beat.pose==="over_box"||beat.pose==="out_of_box";
    st.hop=isHopPose||beat.duckAction==="celebrate"?1:0.35;
    st.squashX=0.92;
    st.squashY=1.09;
    st.frameIdx=0;
    st.frameTimer=0;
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

  const storyImage=lesson.anchor?.image||`/images/picture-english/duck/${lesson.id}.webp`;
  const [duckOutfit,setDuckOutfit]=useDuckOutfit();
  const stagePlaying=playing&&!finished;
  // Authored acting waits for audible speech, not the time spent synthesizing it.
  const voiceCueKey=beat.id+":"+replay;
  const stageClockPlaying=stagePlaying&&(!beat.speechText||muted||stageStartedKey===voiceCueKey);
  const legacyMorningEligible=zh&&!row&&!!pilot&&lesson.id==="wake-up"&&allBeats.length===20;
  const pickedState:"none"|"correct"|"incorrect"=pickedChoice===null?"none":beat.answerChoices?.[pickedChoice]?.correct?"correct":"incorrect";
  const stageDirective=useMemo(()=>stageBeat?buildTipsDirective({
    lessonId:lesson.id,
    guided,
    beatIndex:partStart+beatIdx,
    beat:stageBeat,
    bgUrl:storyImage,
    playing:consequence?stagePlaying&&consequenceRunning:stageClockPlaying,
    restart:false,
    speaking:consequence?stagePlaying&&stageSpeaker==="cat":stageClockPlaying&&!responding&&stageSpeaker!=="none",
    speaker:stageSpeaker,
    reducedMotion:typeof window!=="undefined"&&typeof window.matchMedia==="function"?window.matchMedia("(prefers-reduced-motion: reduce)").matches:false,
    coat:typeof window!=="undefined"?resolveGodotStageCoat(window.location.search):"star",
    outfit:duckOutfit,
    pickedState,
    choosing:responding&&!consequence,
    customPlugin:legacyMorningEligible?"morning-wake-up":undefined,
  }):null,[lesson.id,guided,partStart,beatIdx,stageBeat,storyImage,stageClockPlaying,responding,stageSpeaker,duckOutfit,pickedState,legacyMorningEligible,consequence,consequenceRunning,stagePlaying]);
  const godotStage=useGodotStage({
    mode:"tips",
    onOutcomeSupport:setSupportsQuizOutcomes,
    directive:stageDirective,
    replay:consequence?replay+consequenceReplay:replay,
    legacyMorningFallback:{eligible:legacyMorningEligible,line:partStart+beatIdx,playing:stageClockPlaying},
  });
  const fallbackReady=canvasStatus?.lessonId===lesson.id;
  const textFallback=!godotStage.active&&fallbackReady&&!canvasStatus?.drawn;
  const playbackReady=godotStage.ready||(!godotStage.active&&fallbackReady);

  // Playback director: speaks current beat with subtitles, then advances automatically!
  const runIdRef=useRef(0);

  useEffect(()=>{
    setResponding(false);
    setStageSpeaker("none");
    setStageStartedKey(null);
    if(!playing||!playbackReady){stopLearningSpeech();setStageSpeaker("none");return}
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
      if(!muted){
        const hopPose=["in_box","into_box","on_box","over_box","out_of_box"].includes(cur.pose);
        if(cur.cue==="recap")playDuckSfx("dance");
        else if(cur.duckAction==="celebrate"||cur.fx==="star")playDuckSfx("ding");
        else if(cur.duckAction==="write")playDuckSfx("chalk");
        else if(hopPose)playDuckSfx("hop");
        else if(cur.duckAction==="think"||cur.pose==="card_warn")playDuckSfx("hmm");
        else if(cur.duckAction==="aha"||cur.fx==="aha")playDuckSfx("aha");
      }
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
        redraw.current?.();
      };
      let voiced=false;
      const spokenText=humanizeDuckSpeech(cur,beatIdx,lesson.id,Boolean(row));
      const next=beats[beatIdx+1];
      const catLine=catBanterForBeat(cur,beatIdx,lesson.id,Boolean(row));
      const asideBeat={id:cur.id+"-aside",speaker:"cat" as const};
      const prepareNext=()=>{
        if(!current()||!next||next.speechLang!=="en")return;
        const nextText=humanizeDuckSpeech(next,beatIdx+1,lesson.id,Boolean(row));
        const direction=duckSpeechDelivery(next,nextText);
        preparePiperSpeech(nextText,speed,direction.rateScale,direction.piperPitchScale,next.speaker==="cat"?PIPER_CAT_VOICE_ID:undefined);
      };
      const prepareFollowing=()=>{
        if(catLine){
          const direction=duckSpeechDelivery(asideBeat,catLine);
          preparePiperSpeech(catLine,speed,direction.rateScale,direction.piperPitchScale,PIPER_CAT_VOICE_ID);
        }else prepareNext();
      };
      if(!muted&&spokenText){
        speaking.current=false;
        const speechStarted=performance.now();
        let playbackStarted=false;
        try{
          await speakLearningText(spokenText,cur.speechLang,{
            speed,stopOnAutoplayBlock:true,
            ...(cur.speaker==="cat"?{voiceIndex:1,piperVoiceId:PIPER_CAT_VOICE_ID}:{}),
            ...duckSpeechDelivery(cur,spokenText),
            onPlayback:audio=>{if(current()){playbackStarted=true;speaking.current=true;setStageSpeaker(cur.speaker??"duck");setStageStartedKey(voiceCueKey);setSpeechBlocked(false);begin(audio);prepareFollowing()}}
          });
          // Do not mistake synthesis time for audible playback.
          if(playbackStarted&&performance.now()-speechStarted>=400)voiced=true;
          if(current()&&!playbackStarted&&!hasUnlockedLearningMedia()&&navigator.userActivation?.hasBeenActive===false){
            setSpeechBlocked(true);
            setPlaying(false);
            return;
          }
        }catch(error){
          // A blocked autoplay requires a real tap. Never consume this beat silently.
          if(current()&&isLearningSpeechAutoplayBlocked(error)){
            setSpeechBlocked(true);
            setPlaying(false);
            return;
          }
          /* Other TTS failures retain the existing readable lesson fallback. */
        }
        if(!current())return;
        speaking.current=false;
        setStageSpeaker("none");
      }
      if(!voiced){
        setStageStartedKey(voiceCueKey);
        begin();
      }
      if(voiced)reveal();
      if(!muted&&catLine&&voiced){
        catAsideRef.current=catLine;
        redraw.current?.();
        try{
          await speakLearningText(catLine,"en",{
            speed,
            onPlayback:()=>{if(current()){setStageSpeaker("cat");prepareNext()}},
            voiceIndex:1,
            ...duckSpeechDelivery(asideBeat,catLine),
            piperVoiceId:PIPER_CAT_VOICE_ID
          });
        }catch{ /* Keep class flowing if secondary banter fails. */ }
        if(!current())return;
        catAsideRef.current=null;
        setStageSpeaker("none");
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
        if(voiced&&!needsButton&&cur.cue==="teach")await wait(duckSpeechGap(cur,next)*(speed==="slow"?1.25:1));
        else await wait(needsButton?null:cur.pauseMs);
      }else{
        await wait(voiced?duckSpeechGap(cur,next)*(speed==="slow"?1.25:1):(speed==="slow"?Math.round(cur.holdMs*1.35):cur.holdMs));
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
      consequenceRun.current+=1;
      catAsideRef.current=null;
      if(current())runIdRef.current+=1;
      stopLearningSpeech();
    };
  },[playing,beatIdx,beats,muted,speed,replay,lesson.id,guided,row,playbackReady,voiceCueKey]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  useDuckShowCanvas({classroomFile:tipsClassroomFile(lesson.id),suspended:godotStage.active,showTranslation:showSubtitles,guided,storyImage,canvasRef,beatRef,beatIdxRef,finishedRef,pickedStateRef,pokeRef,catPokeRef,catAsideRef,writing,playbackRef,animRef,speaking,redraw,onReady:drawn=>setCanvasStatus({lessonId:lesson.id,drawn})});

  useEffect(()=>{redraw.current?.()},[showSubtitles]);

  function playLine(index:number){
    if(!muted)primeLearningMedia();
    setSpeechBlocked(false);
    setPosition({id:lesson.id,index});
    consequenceRun.current+=1;
    setFinished(false);
    setReplay(v=>v+1);
    setPlaying(true);
  }
  const restartLesson=()=>{
    setPartState({lessonId:lesson.id,index:0});
    setAnswerPick(null);
    setFinishedConsequence(null);
    setResponding(false);
    animRef.current.duckX=-0.14;
    animRef.current.particles=[];
    playLine(0);
  };
  const togglePlayback=()=>{if(speechBlocked)playLine(beatIdx);else if(finished)restartLesson();else{if(!playing&&!muted)primeLearningMedia();if(playing&&consequence){setAnswerPick(null);consequenceRun.current+=1}setPlaying(p=>!p)}};
  const continuePart=()=>{
    if(part+1>=partCount)return;
    if(!muted)primeLearningMedia();
    setSpeechBlocked(false);
    setPosition({id:lesson.id,index:0});
    setPartState({lessonId:lesson.id,index:part+1});
    setFinished(false);
    setReplay(value=>value+1);
    setPlaying(true);
  };
  const [more,setMore]=useState(false);
  const {rootRef,fullscreen,toggleFullscreen,controlsVisible,wakeControls,toggleControls}=useDuckFocus(playing,responding||finished||more);
  const label=(tw:string,jp:string,kr:string,english:string)=>zh?tw:ja?jp:ko?kr:english;
  const focusPhrases=lesson.blocks.map(block=>block.text);
  const chalkText=<DuckChalkText key={stageBeat.id+":"+replay} text={stageBeat.subtitleEn} phrases={focusPhrases} quiz={beat.cue==="answer"&&!consequence}/>;
  const translation=showSubtitles&&stageBeat.subtitleZh?<span className="duck-board-translation" lang={locale} aria-live="polite">{stageBeat.subtitleZh}</span>:null;
  const stageLabel=translation?stageBeat.subtitleEn+" — "+stageBeat.subtitleZh:stageBeat.subtitleEn;
  const handleStageClick=(event:React.MouseEvent<HTMLCanvasElement>)=>{
    if(speechBlocked){playLine(beatIdx);return}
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
      {!godotStage.active&&!playbackReady&&<span role="status" className="duck-stage-loading">{label("小鴨準備中…","準備中…","준비 중…","Getting the stage ready…")}</span>}
      {!godotStage.active&&!textFallback&&<canvas ref={canvasRef} className="duck-show-canvas" width={460} height={350} aria-label={stageLabel} onClick={handleStageClick}/>}
      {textFallback&&<div className="duck-show-text-fallback" role="status"><strong lang="en">{chalkText}</strong>{translation}</div>}
      {godotStage.active&&<div className="duck-show-canvas" style={{position:"relative",background:"#fbf5e8",display:"grid",placeItems:"center",aspectRatio:"1",height:"auto",margin:"auto",width:fullscreen?"min(100%,100cqh)":"100%",containerType:"inline-size"}}>
        {!godotStage.ready&&<span role="status" className="duck-stage-loading">{label("小鴨準備中…","準備中…","준비 중…","Getting the stage ready…")}</span>}
        {godotStage.src&&<iframe ref={godotStage.frame} title={stageBeat.subtitleEn} src={godotStage.src}
          tabIndex={-1}
          style={{display:"block",border:0,pointerEvents:"none",width:"100%",height:"100%",opacity:godotStage.ready?1:0,transition:"opacity 160ms ease"}}/>}
        {godotStage.ready&&<button type="button" aria-label={stageBeat.subtitleEn}
          onClick={speechBlocked?togglePlayback:fullscreen?()=>toggleControls():()=>togglePlayback()}
          className="duck-godot-touch">
          {(guided||beat.prop==="card")?<span className="duck-godot-board" data-translated={!!translation||undefined} data-dense={stageBeat.subtitleEn.length+stageBeat.subtitleZh.length>175||undefined}>
            <span className="duck-godot-board-en" lang="en">{chalkText}</span>{translation}
          </span>:<span className="duck-godot-caption"><span lang="en">{chalkText}</span>{translation}</span>}
        </button>}
        {godotStage.ready&&responding&&pickedState==="incorrect"&&<span key={beat.id+":"+consequenceReplay} className="duck-godot-wrong-mark" role="img" aria-label={label("答錯了","不正解","틀렸어요","Incorrect")}><span aria-hidden="true">×</span></span>}
      </div>}
      {speechBlocked&&<button type="button" className="duck-show-start-audio" onClick={()=>playLine(beatIdx)}><DuckPlayerIcon name="play"/>{label("點一下開始","タップして開始","탭하여 시작","Tap to start")}</button>}
      <div className="duck-show-progress" aria-hidden="true"><span style={{width:`${((beatIdx+1)/Math.max(1,beats.length))*100}%`}}/></div>
      <button type="button" className="duck-expand" onClick={toggleFullscreen} aria-label={fullscreen?label("退出全螢幕","全画面を終了","전체 화면 종료","Exit fullscreen"):label("全螢幕","全画面","전체 화면","Fullscreen")}><DuckPlayerIcon name={fullscreen?"shrink":"expand"}/></button>
    </div>
    <div className="duck-deck" onPointerDown={wakeControls} onFocus={wakeControls}>
    <div className="duck-show-controls">
      <button type="button" onClick={()=>{setMore(false);onPrevLesson()}} aria-label={label("上一堂","前のレッスン","이전 수업","Previous lesson")}><DuckPlayerIcon name="previous"/></button>
      <button type="button" onClick={restartLesson} aria-label={label("重播整堂課","レッスンを最初から","수업 처음부터 재생","Restart lesson")}><DuckPlayerIcon name="replay"/></button>
      <button type="button" className="duck-show-play" onClick={togglePlayback} aria-label={finished?label("再上一次","もう一度","다시 보기","Replay lesson"):playing?label("暫停","一時停止","일시정지","Pause"):label("播放","再生","재생","Play")}><DuckPlayerIcon name={finished?"replay":playing?"pause":"play"}/></button>
      <button type="button" onClick={()=>{setMore(false);onNextLesson()}} aria-label={label("下一堂","次のレッスン","다음 수업","Next lesson")}><DuckPlayerIcon name="next"/></button>
      <button type="button" aria-label={label("播放速度","再生速度","재생 속도","Playback speed")} aria-pressed={speed==="slow"} onClick={()=>setSpeed(speed==="slow"?"normal":"slow")}>{speed==="slow"?"0.8×":"1×"}</button>
      <button type="button" className="duck-show-subtitle-toggle" aria-label={label("黑板翻譯","黒板の翻訳","칠판 번역","Board translation")} aria-pressed={showSubtitles} onClick={()=>setShowSubtitles(value=>!value)}>CC</button>
      <DuckOutfitPicker outfit={duckOutfit} onChange={setDuckOutfit} locale={locale} compact/>
      <button type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)} aria-label={label("更多播放選項","その他","더 보기","More controls")}><DuckPlayerIcon name="more"/></button>
    </div>
    {more&&<div className="duck-more">
      <button type="button" aria-pressed={muted} onClick={()=>setMuted(m=>!m)}>{label("靜音","ミュート","음소거","Mute")}</button>
      <DuckVoiceStatus locale={locale}/>
    </div>}
    {guided&&responding&&beat.answerChoices&&<div className="duck-show-choice-panel" data-action-quiz={beat.answerChoices.some(choice=>choice.consequence)||undefined} role="group" aria-label={zh?"選擇答案":ja?"答えを選ぶ":ko?"답 고르기":"Choose an answer"}>
      <p>{beat.answerChoices.some(choice=>choice.consequence)?label("選一句話，看看小貓會怎麼做。","一つ選んで、ネコの行動を見よう。","한 문장을 골라 고양이의 행동을 보세요.","Choose what to say, then watch the cat."):zh?"先選答案，再試著把句子說出來":ja?"答えを選んで、文を声に出しましょう":ko?"답을 고른 뒤 문장으로 말해 보세요":"Choose first, then say the full sentence."}</p>
      {consequence&&<p className="duck-action-quiz-goal">{beat.subtitleZh||beat.subtitleEn}</p>}
      <div className="duck-show-choice-options">
        {beat.answerChoices.map((choice,index)=><button key={choice.label} type="button" disabled={consequenceRunning} aria-pressed={pickedChoice===index} className={pickedChoice===index&&!consequenceRunning?(choice.correct?"is-correct":"is-incorrect"):undefined} onClick={()=>{
          setAnswerPick({beatId:beat.id,index});
          if(choice.consequence){
            setFinishedConsequence(null);
            setConsequenceReplay(value=>value+1);
            const run=++consequenceRun.current;
            setStageSpeaker("none");
            if(!muted){
              primeLearningMedia();
              void speakLearningText(choice.consequence.en,"en",{
                speed,voiceIndex:1,piperVoiceId:PIPER_CAT_VOICE_ID,
                ...duckSpeechDelivery({id:choice.consequence.id,cue:"teach"},choice.consequence.en),
                onPlayback:()=>{if(consequenceRun.current===run)setStageSpeaker("cat")}
              }).catch(()=>{}).finally(()=>{if(consequenceRun.current===run)setStageSpeaker("none")});
            }
            return;
          }

          const st=animRef.current;
          st.hop=1;
          st.squashX=0.9;
          st.squashY=1.12;
          if(!muted){
            playDuckSfx(choice.correct?"dance":"whoa");
            const pool=choice.correct?RIGHT_PRAISE:WRONG_NUDGE;
            const praise=pool[seedFor(beat.id+index)%pool.length];
            void speakLearningText(praise,"en",{speed,...duckSpeechDelivery({id:"feedback",cue:"teach"},praise)}).catch(()=>{});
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
      {pickedChoice!==null&&!consequenceRunning&&<p className="duck-show-choice-feedback" role="status">{beat.answerChoices[pickedChoice]?.correct?(zh?"答對了！把完整句子說一遍，再繼續。":ja?"正解です。文を言ってから続けましょう。":ko?"맞아요! 문장으로 말한 뒤 계속하세요.":"Correct. Say the full sentence, then continue."):(zh?"再想想剛才的情境，換一個答案試試。":ja?"もう一度考えてみましょう。":ko?"한 번 더 생각해 보세요.":"Think back to the story and try again.")}</p>}
    </div>}

    {guided&&responding&&!consequenceRunning&&(!beat.answerChoices||pickedState==="correct")&&<button type="button" className="duck-show-answer-ready" onClick={()=>wakeWaitRef.current?.()}>{pickedChoice!==null?(zh?"繼續 →":ja?"続ける →":ko?"계속 →":"Continue →"):(zh?"我說好了，繼續 →":ja?"言い終わったので続ける →":ko?"말했어요, 계속 →":"I’m done speaking →")}</button>}
    {finished&&<div className="duck-recap" lang="en">{lesson.blocks.map(block=><span key={block.text} className="duck-recap-item"><span>{block.text}</span><SaveStudyItem text={block.text} translation={block.cue} notes={block.example} language="en" category="phrase"/></span>)}</div>}
    {finished&&row&&part+1===partCount&&<Suspense fallback={null}>
      <StoryTheaterButton id={row.id} zh={zh} label={label("看情境劇場","シーンを見る","상황극 보기","Watch the scene")}/>
    </Suspense>}
    {finished&&<button type="button" className="duck-show-next-lesson" onClick={part+1<partCount?continuePart:onNextLesson}>{part+1<partCount?(zh?"繼續第 "+(part+2)+" 段 →":ja?(part+2)+" 部へ進む →":ko?(part+2)+"부 계속하기 →":"Continue to part "+(part+2)+" →"):(zh?"下一堂："+nextLessonTitle+" →":ja?"次のレッスン："+nextLessonTitle+" →":ko?"다음 수업: "+nextLessonTitle+" →":"Next lesson: "+nextLessonTitle+" →")}</button>}
    {finished&&<button type="button" className="duck-show-teacher-cta" onClick={()=>{stopLearningSpeech();onPracticeTeacher()}}>{label("跟 AI 老師練這一課","このレッスンを先生と練習","이 수업을 선생님과 연습","Practice this lesson with your AI teacher")}</button>}
    {finished&&<button type="button" className="duck-show-done" onClick={onDone}>{label("今天先到這裡","今日はここまで","오늘은 여기까지","Finish for today")}</button>}

    </div>
  </section>;
}
