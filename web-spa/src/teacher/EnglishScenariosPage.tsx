import {theaterPosition,rememberTheater} from "./theaterPosition";
import {useManualStudyMarks,ManualStudyFilter,ManualStudyStatus} from "./ManualStudyMarks";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {CUSTOM_SCENARIO_PATH} from "./customScenario";
import {Link,useNavigate,useParams,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {ENGLISH_SCENARIOS,englishScenario,type EnglishScenario} from "./englishScenarios";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {getDeviceCapabilities} from "../lib/deviceCapabilities";
import {LessonSpeechButton} from "./LessonSpeechButton";
import {DuckReadingIcon} from "./duckPlayerIcons";
import {loadDiscoveredEndings} from "./duckTheaterV2/storage";
import "../pages/crewSections.css";
import "./learningFlow.css";
import "./englishScenarios.css";

const ScenarioDuckCatShow=lazy(()=>import("./ScenarioDuckCatShow").then(m=>({default:m.ScenarioDuckCatShow})));
const root="/teacher/scenarios";
function ScenarioDetail({scenario,locale}:{scenario:EnglishScenario;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [params,setParams]=useSearchParams();
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"}),firstStep=scenario.slug==="cafe-order";
 const setShowMode=(open:boolean)=>{
  const nextParams=new URLSearchParams(params);
  if(open)nextParams.set("mode","show");
  else nextParams.delete("mode");
  setParams(nextParams);
 };
 const [translations,setTranslations]=useState(true);
 const [quizComplete,setQuizComplete]=useState(false);
 const [slow,setSlow]=useState(false);
 const [active,setActive]=useState<string|null>(null);
 const [speechError,setSpeechError]=useState(false);
 const [canStop,setCanStop]=useState(false);
 const run=useRef(0),ownedSpeech=useRef(false);
 useEffect(()=>()=>{run.current++;if(ownedSpeech.current)stopLearningSpeech()},[]);
 async function listen(text:string,id:string){
  const token=++run.current;
  setActive(id);setSpeechError(false);
  // Native bridge promises acknowledge dispatch, not playback completion; only browser speech is cancellable here.
  ownedSpeech.current=getDeviceCapabilities().tts==="browser";setCanStop(ownedSpeech.current);
  try{await speakLearningText(text,"en",{speed:slow?"slow":"normal"})}
  catch{if(run.current===token)setSpeechError(true)}
  finally{if(run.current===token){setActive(null);ownedSpeech.current=false}}
 }
 function stop(){run.current++;if(ownedSpeech.current)stopLearningSpeech();ownedSpeech.current=false;setActive(null)}
 const stoppable=active!==null&&canStop;
 const stopLabel=zh?"停止":ja?"停止":"Stop",playingLabel=zh?"播放中":ja?"再生中":"Playing…";
 function play(text:string,id:string,label:string){
  return <LessonSpeechButton active={active===id} label={label} stopLabel={canStop?stopLabel+": "+text:playingLabel} disabled={active!==null&&!(active===id&&canStop)} onClick={()=>{if(active===id&&canStop)stop();else if(active===null)void listen(text,id)}}/>;
 }
 return <article className="crew-course-briefing-card crew-topic-material crew-scenario-detail">
  <span className="kicker">{scenario.level} · {zh?"自主學習":ja?"自主学習":"Self-study"}</span>
  <button type="button" className="crew-scenario-theater-btn" onClick={()=>{stop();setShowMode(true)}}>{zh?"🎬 小鴨小貓情境劇場（雙角色自動演繹）":ja?"🎬 アヒルとネコのシーン劇場":"🎬 Duck & Cat Scenario Theater"}</button>
  <h2>{zh?"情境對話":ja?"シーン別会話":"Dialogue"}</h2>
  {firstStep&&<p id="crew-coffee-first-step" className="crew-study-first-step">{t("coffeeFirstStep",{questionCount:scenario.questions.length})}</p>}
  <div className="crew-scenario-controls">
   <button type="button" className="btn primary crew-scenario-first-play" aria-describedby={firstStep?"crew-coffee-first-step":undefined} disabled={active!==null&&!canStop} onClick={()=>{if(stoppable)stop();else if(active===null)void listen(scenario.lines.map(line=>line[1]).join(" "),"all")}}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">{stoppable?<rect x="6" y="6" width="12" height="12" rx="2"/>:<path d="M8 5v14l11-7z"/>}</svg>
    {stoppable?stopLabel:active!==null?playingLabel:(zh?"播放完整對話":ja?"会話をすべて再生":"Play full dialogue")}
   </button>
   <div className="crew-scenario-settings">
    <label><input type="checkbox" checked={slow} disabled={active!==null} onChange={e=>setSlow(e.target.checked)}/>{zh?"慢速":ja?"ゆっくり":"Slow"}</label>
    {zh&&<label><input type="checkbox" checked={translations} onChange={e=>setTranslations(e.target.checked)}/>{zh?"顯示中文":"Show Chinese"}</label>}
   </div>
  </div>
  {speechError&&<p role="status" className="meta">{zh?"裝置語音暫時無法播放，你仍可以閱讀對話與完成測驗。":ja?"音声を再生できません。会話を読んでクイズに回答できます。":"Speech is unavailable. You can still read the dialogue and complete the quiz."}</p>}
  <ol className="crew-scenario-dialogue">{scenario.lines.map(([speaker,en,translation],i)=><li key={i}>
   <div className="crew-scenario-line"><div><small>{(zh?scenario.rolesZh:scenario.roles)[speaker]}</small><p lang="en">{en}</p>{zh&&translations&&<p className="meta">{translation}</p>}</div>{play(en,"line-"+i,(zh?"播放第 ":ja?"再生：":"Play line ")+(i+1))}</div>
  </li>)}</ol>
  <div className="crew-scenario-teacher"><StudyTeacherFollowUp topic={scenario.titleEn} locale={locale} compact/></div>
  <h2>{zh?"實用表達":ja?"役立つ表現":"Useful expressions"}</h2>
  <ul className="crew-scenario-phrases">{scenario.phrases.map(([en,translation],i)=><li key={en}><div><strong lang="en">{en}</strong>{zh&&translations&&<p className="meta">{translation}</p>}</div><div className="actions">{play(en,"phrase-"+i,(zh?"播放 ":ja?"再生：":"Play ")+en)}<SaveStudyItem text={en} translation={translation} language="en" category="phrase"/></div></li>)}</ul>
  <SelfStudyQuiz key={scenario.slug} questions={scenario.questions} locale={locale} teacherTopic={scenario.titleEn} onComplete={()=>setQuizComplete(true)} onRestart={()=>setQuizComplete(false)}/>
  <Link className={"btn crew-learning-full-cta "+(quizComplete?"primary":"secondary")} to={"/teacher/course/"+scenario.track}>{zh?"延伸學習：相關課程":ja?"関連コースで学ぶ":"Explore related courses"} <Arrow/></Link>
 </article>;
}
function theaterPractice(scene:EnglishScenario){
 const learner=scene.slug==="job-interview"?1:0;
 return scene.titleEn+" ("+scene.level+"). Learner: "+scene.roles[learner]+". Partner: "+scene.roles[1-learner]+". Practice: "+scene.phrases.slice(0,2).map(([phrase])=>phrase).join(" / ");
}

export function EnglishScenariosPage(){
 const {slug}=useParams(),{i18n,t}=useTranslation("teacher"),navigate=useNavigate(),[params,setParams]=useSearchParams();
 const showMode=params.get("mode")==="show";
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko"),scenario=slug?englishScenario(slug):undefined;
 const marks=useManualStudyMarks("en-scenarios",scenario?.slug??null);
 const [sheetOpen,setSheetOpen]=useState(false);
 const pickerTrigger=useRef<HTMLButtonElement|null>(null),sheetStart=useRef<number|null>(null);
 useEffect(()=>{window.scrollTo(0,0);setSheetOpen(false)},[slug]);
 useEffect(()=>{
  if(!sheetOpen)return;
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){setSheetOpen(false);requestAnimationFrame(()=>pickerTrigger.current?.focus())}};
  window.addEventListener("keydown",onKeyDown);
  return()=>window.removeEventListener("keydown",onKeyDown);
 },[sheetOpen]);

 const scenarioIndex=scenario?Math.max(0,ENGLISH_SCENARIOS.findIndex(item=>item.slug===scenario.slug)):0;
 const prevScenario=ENGLISH_SCENARIOS[(scenarioIndex-1+ENGLISH_SCENARIOS.length)%ENGLISH_SCENARIOS.length];
 const nextScenario=ENGLISH_SCENARIOS[(scenarioIndex+1)%ENGLISH_SCENARIOS.length];
 const trackLabel=(track:"daily"|"travel"|"business")=>zh?{daily:"日常生活",travel:"旅遊",business:"職場"}[track]:ja?{daily:"日常生活",travel:"旅行",business:"仕事"}[track]:ko?{daily:"일상생활",travel:"여행",business:"직장"}[track]:{daily:"Everyday life",travel:"Travel",business:"Work"}[track];
 const readingLabel=zh?"回到圖文版":ja?"テキスト版へ":ko?"텍스트 보기":"Reading view";
 const drawerTitle=zh?"選擇情境":ja?"シーンを選ぶ":ko?"상황 선택":"Choose a scenario";
 const closeDrawerLabel=zh?"關閉選單":ja?"シーン選択を閉じる":ko?"선택 닫기":"Close scenario picker";
 const closeSheet=()=>{setSheetOpen(false);requestAnimationFrame(()=>pickerTrigger.current?.focus())};
 const exitShowMode=()=>{const nextParams=new URLSearchParams(params);nextParams.delete("mode");setParams(nextParams)};
 const chooseScenario=(item:EnglishScenario)=>{setSheetOpen(false);navigate(root+"/"+item.slug+"?mode=show");requestAnimationFrame(()=>pickerTrigger.current?.focus())};

 if(scenario&&showMode){
  return <div className="crew-learning-focus crew-scenarios" data-show="true">
   <header className="scenario-show-head">
    <button type="button" className="scenario-show-back" onClick={()=>navigate(root)} aria-label={zh?"全部情境":ja?"すべてのシーン":ko?"모든 상황":"All scenarios"}><Arrow direction="left"/></button>
    <div className="scenario-show-head-content">
     <h1><button type="button" className="scenario-show-trigger" ref={pickerTrigger} aria-haspopup="dialog" aria-expanded={sheetOpen} onClick={()=>setSheetOpen(true)}><span>{zh?scenario.titleZh:scenario.titleEn}</span><span>{scenarioIndex+1}/{ENGLISH_SCENARIOS.length} ▾</span></button></h1>
    </div>
    <button type="button" className="scenario-show-read" aria-label={readingLabel} title={readingLabel} onClick={exitShowMode}><DuckReadingIcon/></button>
   </header>
   <Suspense fallback={null}>
    <ScenarioDuckCatShow
     key={scenario.slug}
     initialLine={()=>{
      const position=theaterPosition(ENGLISH_SCENARIOS);
      return position?.index===scenarioIndex?position.line:0;
     }}
     onPosition={(line,finished)=>rememberTheater(finished?nextScenario.slug:scenario.slug,finished?0:line)}
     scenario={scenario}
     scenarioIndex={scenarioIndex}
     totalScenarios={ENGLISH_SCENARIOS.length}
     locale={locale}
     onPrevScenario={()=>navigate(root+"/"+prevScenario.slug+"?mode=show")}
     onNextScenario={()=>navigate(root+"/"+nextScenario.slug+"?mode=show")}
     nextScenarioTitle={zh?nextScenario.titleZh:nextScenario.titleEn}
     onPracticeTeacher={()=>navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:theaterPractice(scenario),startVoice:true}})}
    />
   </Suspense>
   {sheetOpen&&typeof document!=="undefined"&&createPortal(<div className="scenario-sheet-layer"><button type="button" className="scenario-sheet-backdrop" aria-label={closeDrawerLabel} onClick={closeSheet}/><section className="scenario-sheet" role="dialog" aria-modal="true" aria-labelledby="scenario-sheet-title" onKeyDown={event=>{if(event.key==="Escape")closeSheet()}}><div className="scenario-sheet-handle" onPointerDown={event=>{sheetStart.current=event.clientY}} onPointerUp={event=>{if(sheetStart.current!==null&&event.clientY-sheetStart.current>55)closeSheet();sheetStart.current=null}}><span/></div><header><h2 id="scenario-sheet-title">{drawerTitle}</h2><button type="button" aria-label={closeDrawerLabel} autoFocus onClick={closeSheet}>×</button></header><div className="scenario-sheet-scroll">{(["daily","travel","business"] as const).map(track=>{const list=ENGLISH_SCENARIOS.filter(item=>item.track===track);return <section key={track}><h3>{trackLabel(track)} <span>{list.length}</span></h3><div className="scenario-sheet-grid">{list.map(item=><button type="button" key={item.slug} className="scenario-sheet-item" aria-current={item.slug===scenario.slug?"true":undefined} onClick={()=>chooseScenario(item)}><span>{zh?item.titleZh:item.titleEn}<small lang="en">{item.level}{zh?" · "+item.titleEn:""}</small></span></button>)}</div></section>})}</div></section></div>,document.body)}
  </div>;
 }

 return <div className="crew-learning-focus crew-scenarios">
  <div><Link className="btn secondary small" to={slug?root:"/learn"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?(zh?"全部情境":ja?"すべてのシーン":"All scenarios"):(zh?"返回學習":ja?"学習に戻る":"Back to learning")}</Link></div>
  <header className="crew-learning-page-heading"><span className="kicker">{zh?"英文自主學習":ja?"英語の自主学習":"English self-study"}</span><h1>{scenario?(zh?scenario.titleZh:scenario.titleEn):t("hub.scenarios")}</h1><p>{zh?"先聽或讀對話，學習實用表達，再做理解測驗。":ja?"会話を聞いたり読んだりして、役立つ表現を学び、理解度クイズに挑戦しましょう。":"Listen or read, study useful expressions, then check your understanding."}</p></header>
  {slug&&!scenario?<section role="status"><p>{zh?"找不到這個情境":ja?"シーンが見つかりません":"Scenario not found"}</p><Link to={root}>{zh?"瀏覽全部情境":ja?"すべてのシーンを見る":"Browse all scenarios"}</Link></section>:scenario?<><ManualStudyStatus marks={marks} id={scenario.slug} locale={locale}/><ScenarioDetail key={scenario.slug} scenario={scenario} locale={locale}/></>:<div className="crew-scenario-groups">
   <Link className="crew-scenario-theater-entry" to="/demo/duck-theater">
    <span><strong>{zh?"✨ 互動短劇《今天誰買單？》（4 結局）":ja?"✨ 分岐ショート劇『今日は誰がおごる？』（4エンディング）":ko?"✨ 인터랙티브 단막극 〈오늘 누가 계산해?〉 (4가지 엔딩)":"✨ Interactive Short: Who's Paying? (4 Endings)"}</strong><small>{zh?`第一人稱選英文決定劇情走向，小鴨 × 貓店員全程演給你看（已發現 ${loadDiscoveredEndings("whos-paying-v1",["A1_bankrupt_friendship","A2_vanishing_cake","B1_suspicious_wallet","B2_wash_dishes"]).length}/4）`:`Choose in English to trigger 4 hilarious Duck & Cat endings (${loadDiscoveredEndings("whos-paying-v1",["A1_bankrupt_friendship","A2_vanishing_cake","B1_suspicious_wallet","B2_wash_dishes"]).length}/4 discovered)`}</small></span>
    <Arrow/>
   </Link>
   <Link className="crew-scenario-theater-entry" to={root+"/cafe-order?mode=show"}>
    <span><strong>{zh?"🎬 小鴨小貓情境劇場":ja?"🎬 アヒルとネコのシーン劇場":"🎬 Duck & Cat Scenario Theater"}</strong><small>{zh?"30 個旅遊・日常・職場實境對話，粉紫小鴨 × 灰虎斑小貓雙角色自動演繹＋英文語音字幕":ja?"30の旅行・日常・仕事シーンをアヒルとネコが英語音声＆字幕で演じます":"30 travel, daily & work dialogues performed by Duck & Cat with English audio and subtitles"}</small></span>
    <Arrow/>
   </Link>
   <ManualStudyFilter marks={marks} locale={locale}/>
   <div className="actions"><Link className="btn secondary small" to="/teacher/workplace-english?view=vocabulary">{zh?"職場詞彙":ja?"職場の単語":"Workplace vocabulary"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=reading">{zh?"職場閱讀":ja?"職場の読解":"Workplace reading"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=listening">{zh?"職場聽力":ja?"職場のリスニング":"Workplace listening"}</Link></div>
   {!ENGLISH_SCENARIOS.some(item=>marks.visible(item.slug))&&<p role="status" className="meta">{zh?"此篩選沒有教材。":ja?"表示する教材がありません。":"No matching materials."}</p>}
   {(["daily","travel","business"] as const).map(track=><section key={track}><h2>{trackLabel(track)}</h2><div className="crew-scenario-grid">{ENGLISH_SCENARIOS.filter(item=>item.track===track&&marks.visible(item.slug)).map(item=><Link className="crew-section-card crew-scenario-card" key={item.slug} to={root+"/"+item.slug}><span className="crew-section-card-copy"><small>{item.level} · {zh?"6 句對話・3 題":ja?"会話6文・3問":"6 lines · 3 questions"}</small><strong>{zh?item.titleZh:item.titleEn}</strong>{zh&&<small lang="en">{item.titleEn}</small>}<ManualStudyStatus marks={marks} id={item.slug} locale={locale}/></span><Arrow/></Link>)}</div></section>)}
   <Link className="btn secondary small" to="/teacher/course">{zh?"跟 AI 老師上情境課程":ja?"AI講師とシーン別レッスン":"Scenario lessons with your AI teacher"} <Arrow/></Link>
  </div>}
 </div>;
}
