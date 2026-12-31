import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {EnglishScenario} from "./englishScenarios";
import type {CourseLesson} from "./courseTypes";
import {speakLearningText,stopLearningSpeech,type LearningSpeechSpeed} from "./learningSpeech";
import {installPiperVoice,PIPER_CAT_VOICE_ID} from "./learningPiper";
import {playDuckSfx} from "./duckShowSfx";
import {courseLessonToWarmupScenario,resolveLineChoreography,resolveLineReactions,resolveScenarioStageTheme} from "./scenarioTheaterScenes";
import {useDuckFocus} from "./duckFocus";
import {DuckPlayerIcon} from "./duckPlayerIcons";
import {DuckVoiceStatus} from "./DuckVoiceStatus";
import {SaveStudyItem} from "./LearningStudyNav";
import {useScenarioDuckCanvas} from "./useScenarioDuckCanvas";
import {DuckTheaterV2Player} from "./duckTheaterV2/DuckTheaterV2Page";
import {scenarioToTheaterEpisode} from "./duckTheaterV2/scenarioToEpisode";
import "./duckShowPlayer.css";
import "./englishScenarios.css";

export function ScenarioDuckCatShow(props:{
  initialLine?:()=>number;
  onPosition?:(line:number,finished:boolean)=>void;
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
  const v2Episode=useMemo(()=>props.badgeLabel?null:scenarioToTheaterEpisode(props.scenario,props.locale),[props.badgeLabel,props.locale,props.scenario]);
  if(v2Episode){
    return <DuckTheaterV2Player
      key={props.scenario.slug}
      episode={v2Episode}
      immersive
      onNextEpisode={props.onNextScenario}
      nextEpisodeTitle={props.nextScenarioTitle}
      onPracticeTeacher={props.onPracticeTeacher}
      onReachEnding={()=>props.onPosition?.(Math.max(0,props.scenario.lines.length-1),true)}
    />;
  }
  return <ScenarioDuckCatShowWarmup {...props}/>;
}

function ScenarioDuckCatShowWarmup({
  initialLine,
  onPosition,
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
  initialLine?:()=>number;
  onPosition?:(line:number,finished:boolean)=>void;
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
  const [startLine]=useState(initialLine??0);
  const [lineIdx,setLineIdx]=useState(startLine);
  const [replay,setReplay]=useState(0);
  const [finished,setFinished]=useState(false);
  const [playing,setPlaying]=useState(true);
  const [speed,setSpeed]=useState<LearningSpeechSpeed>("normal");
  const [muted,setMuted]=useState(false);
  const [showSubtitles,setShowSubtitles]=useState(true);
  const [autoNext,setAutoNext]=useState(false);
  const [listenOnly,setListenOnly]=useState(false);
  const [danceParty,setDanceParty]=useState(false);
  const [more,setMore]=useState(false);
  const [myRole,setMyRole]=useState<null|0|1>(null);
  const [quizPick,setQuizPick]=useState<number|null>(null);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const pokeRef=useRef<{until:number;action:"wave"|"aha"}>({until:0,action:"wave"});
  const catPokeRef=useRef<{until:number}>({until:0});
  const line=scenario.lines[lineIdx]||scenario.lines[0];
  const [speaker,lineEn,lineZh]=line;
  const isMyTurn=myRole!==null&&!finished&&!danceParty&&speaker===myRole;
  const finaleQuiz=scenario.questions[0]||null;
  const {rootRef,fullscreen,toggleFullscreen,controlsVisible,wakeControls,toggleControls}=useDuckFocus(playing&&!danceParty&&!isMyTurn,finished||more||isMyTurn);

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
  const drawOnceRef=useRef<(()=>void)|null>(null);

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
    listenOnly,
    roleDuck,
    roleCat
  });
  stateRef.current={scenario,theme,lineIdx,speaker,lineEn,reactions,choreo,playing,muted,danceParty,listenOnly,roleDuck,roleCat};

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
    onPosition?.(lineIdx,finished);
  },[lineIdx,finished,onPosition]);

  useEffect(()=>{
    setLineIdx(startLine);
    setFinished(false);
    setPlaying(true);
    setDanceParty(false);
    const first=resolveLineChoreography(scenario,startLine);
    animRef.current.duckX=-0.14;
    animRef.current.catX=1.14;
    animRef.current.propX=first.propX;
    animRef.current.propY=first.propY;
    animRef.current.propScale=first.propScale;
    animRef.current.camZoom=1;
    animRef.current.camFocusX=0.5;
  },[scenario,startLine]);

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
    setQuizPick(null);
  },[scenario.slug]);

  useEffect(()=>{
    if(!playing||danceParty||isMyTurn){stopLearningSpeech();return}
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
            piperPitchScale:lineSpeaker===1?0.9:1,
            piperVoiceId:lineSpeaker===1?PIPER_CAT_VOICE_ID:undefined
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
  },[playing,danceParty,isMyTurn,lineIdx,replay,scenario,muted,speed,autoNext]);

  useEffect(()=>()=>stopLearningSpeech(),[]);

  useScenarioDuckCanvas({locale,canvasRef,pokeRef,catPokeRef,stateRef,animRef,drawOnceRef});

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

  const handleMyTurnDone=useCallback(()=>{
    if(!muted)playDuckSfx("hop");
    if(lineIdx+1<scenario.lines.length){
      setLineIdx(lineIdx+1);
      setPlaying(true);
    }else{
      setFinished(true);
      setPlaying(false);
    }
  },[lineIdx,scenario.lines.length,muted]);
  const handlePreviewMyLine=useCallback(()=>{
    if(!lineEn)return;
    void speakLearningText(lineEn,"en",{
      speed,
      voiceIndex:speaker,
      pitch:speaker===0?1.35:0.72,
      rateScale:speaker===0?1.04:0.94,
      piperPitchScale:speaker===1?0.9:1,
      piperVoiceId:speaker===1?PIPER_CAT_VOICE_ID:undefined
    }).catch(()=>{});
  },[lineEn,speed,speaker]);
  const handleFinalePick=(index:number)=>{
    if(!finaleQuiz)return;
    setQuizPick(index);
    const ok=index===finaleQuiz.correctIndex;
    const st=animRef.current;
    st.duckBounce=1;st.catBounce=1;
    if(!muted)playDuckSfx(ok?"dance":"whoa");
    if(ok){
      const colors=["#e69528","#8e2a63","#3e7c59","#f2c14e","#5b8cc4"];
      for(let i=0;i<16;i++){
        const ang=-Math.PI*0.9+Math.random()*Math.PI*0.8;
        const spd=55+Math.random()*95;
        st.particles.push({x:230+(Math.random()-0.5)*90,y:190,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd-24,life:0,maxLife:1.2,color:colors[i%colors.length],r:3});
      }
    }
    drawOnceRef.current?.();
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
        <button type="button" aria-pressed={myRole===0} onClick={()=>{setMyRole(r=>r===0?null:0);setMore(false)}}>{label("我演小鴨","アヒル役","오리 역할","Play Duck")}</button>
        <button type="button" aria-pressed={myRole===1} onClick={()=>{setMyRole(r=>r===1?null:1);setMore(false)}}>{label("我演小貓","ネコ役","고양이 역할","Play Cat")}</button>
        <button type="button" aria-pressed={listenOnly} onClick={()=>{setListenOnly(v=>{const next=!v;if(next)setShowSubtitles(false);return next});setMore(false)}}>{label("純聽力","リスニング","리스닝","Listen only")}</button>
        <button type="button" aria-pressed={muted} onClick={()=>setMuted(m=>!m)}>{label("靜音","ミュート","음소거","Mute")}</button>
        {onNextScenario&&<button type="button" aria-pressed={autoNext} onClick={()=>setAutoNext(v=>!v)}>{label("連播","連続再生","연속 재생","Auto play")}</button>}
        <button type="button" aria-pressed={danceParty} onClick={()=>setDanceParty(d=>!d)}>{label("小鴨跳舞","ダンス","댄스","Dance")}</button>
        {onPrevScenario&&<button type="button" onClick={()=>{setMore(false);onPrevScenario()}}>{label("上一情境","前のシーン","이전 상황","Previous")}</button>}
        {onNextScenario&&<button type="button" onClick={()=>{setMore(false);onNextScenario()}}>{label("下一情境","次のシーン","다음 상황","Next")}</button>}
        <DuckVoiceStatus locale={locale}/>
      </div>}

      {isMyTurn&&<div className="duck-show-roleplay-row" role="group" aria-label={label("換你演這句","あなたの番です","당신 차례입니다","Your line to speak")}>
        <button type="button" className="duck-show-roleplay-hint" onClick={handlePreviewMyLine}>{label("🔊 聽示範","🔊 手本","🔊 듣기","🔊 Model")}</button>
        <button type="button" className="duck-show-answer-ready" onClick={handleMyTurnDone}>{label("我說完了，換對方 →","言い終わった →","말했어요 →","I said it, continue →")}</button>
      </div>}

      {finished&&scenario.phrases.length>0&&<div className="duck-recap" lang="en">{scenario.phrases.slice(0,4).map(([phrase,meaning])=><span key={phrase} className="duck-recap-item"><span>{phrase}</span><SaveStudyItem text={phrase} translation={meaning} language="en" category="phrase"/></span>)}</div>}
      {finished&&finaleQuiz&&<div className="duck-show-choice-panel" role="group" aria-label={label("情境快問","シーンクイズ","상황 퀴즈","Quick scene check")}>
        <p lang="en">{finaleQuiz.prompt}</p>
        <div className="duck-show-choice-options">
          {finaleQuiz.options.map((opt,index)=><button key={opt} type="button" lang="en" aria-pressed={quizPick===index} className={quizPick===index?(index===finaleQuiz.correctIndex?"is-correct":"is-incorrect"):undefined} onClick={()=>handleFinalePick(index)}>{opt}</button>)}
        </div>
        {quizPick!==null&&<p className="duck-show-choice-feedback" role="status">{quizPick===finaleQuiz.correctIndex?(zh?"答對了！"+finaleQuiz.explanationZh:"Correct! "+finaleQuiz.explanationEn):(zh?"差一點，再回想剛才的對話試試看。":ja?"もう一度考えてみましょう。":ko?"다시 한 번 생각해 보세요.":"Almost — think back to the dialogue and try again.")}</p>}
      </div>}
      {finished&&onPracticeTeacher&&<button type="button" className="duck-show-teacher-cta" onClick={()=>{stopLearningSpeech();onPracticeTeacher()}}>{label("換你說，跟 AI 老師演一遍","AI 講師と練習","AI 선생님과 연습","Act it out with your AI teacher")}</button>}
      {finished&&onNextScenario&&<button type="button" className="duck-show-next-lesson" onClick={onNextScenario}>{label("下一情境：","次のシーン：","다음 상황: ","Next scenario: ")}{nextScenarioTitle||label("下一個","次へ","다음","Next")} →</button>}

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
