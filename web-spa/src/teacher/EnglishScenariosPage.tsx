import {useManualStudyMarks,ManualStudyFilter,ManualStudyStatus} from "./ManualStudyMarks";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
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
import "../pages/crewSections.css";
import "./learningFlow.css";
import "./englishScenarios.css";

const ScenarioDuckCatShow=lazy(()=>import("./ScenarioDuckCatShow").then(m=>({default:m.ScenarioDuckCatShow})));
const root="/teacher/scenarios";
function ScenarioDetail({scenario,locale}:{scenario:EnglishScenario;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const navigate=useNavigate(),[params,setParams]=useSearchParams();
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"}),firstStep=scenario.slug==="cafe-order";
 const showMode=params.get("mode")==="show";
 const scenarioIndex=ENGLISH_SCENARIOS.findIndex(item=>item.slug===scenario.slug);
 const nextScenario=ENGLISH_SCENARIOS[(Math.max(0,scenarioIndex)+1)%ENGLISH_SCENARIOS.length];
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
  {showMode?<Suspense fallback={null}><ScenarioDuckCatShow scenario={scenario} scenarioIndex={Math.max(0,scenarioIndex)} totalScenarios={ENGLISH_SCENARIOS.length} locale={locale} onNextScenario={()=>navigate(root+"/"+nextScenario.slug+"?mode=show")} onClose={()=>setShowMode(false)}/></Suspense>:<>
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
  </>}
  <div className="crew-scenario-teacher"><StudyTeacherFollowUp topic={scenario.titleEn} locale={locale} compact/></div>
  <h2>{zh?"實用表達":ja?"役立つ表現":"Useful expressions"}</h2>
  <ul className="crew-scenario-phrases">{scenario.phrases.map(([en,translation],i)=><li key={en}><div><strong lang="en">{en}</strong>{zh&&translations&&<p className="meta">{translation}</p>}</div><div className="actions">{play(en,"phrase-"+i,(zh?"播放 ":ja?"再生：":"Play ")+en)}<SaveStudyItem text={en} translation={translation} language="en" category="phrase"/></div></li>)}</ul>
  <SelfStudyQuiz key={scenario.slug} questions={scenario.questions} locale={locale} teacherTopic={scenario.titleEn} onComplete={()=>setQuizComplete(true)} onRestart={()=>setQuizComplete(false)}/>
  <Link className={"btn crew-learning-full-cta "+(quizComplete?"primary":"secondary")} to={"/teacher/course/"+scenario.track}>{zh?"延伸學習：相關課程":ja?"関連コースで学ぶ":"Explore related courses"} <Arrow/></Link>
 </article>;
}
export function EnglishScenariosPage(){
 const {slug}=useParams(),{i18n,t}=useTranslation("teacher"),[params]=useSearchParams();
 const showMode=params.get("mode")==="show";
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),scenario=slug?englishScenario(slug):undefined;
 const marks=useManualStudyMarks("en-scenarios",scenario?.slug??null);
 useEffect(()=>{window.scrollTo(0,0)},[slug]);
 return <div className="crew-learning-focus crew-scenarios">
  <div><Link className="btn secondary small" to={slug?root:"/learn"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?(zh?"全部情境":ja?"すべてのシーン":"All scenarios"):(zh?"返回學習":ja?"学習に戻る":"Back to learning")}</Link></div>
  {scenario&&showMode?null:<header className="crew-learning-page-heading"><span className="kicker">{zh?"英文自主學習":ja?"英語の自主学習":"English self-study"}</span><h1>{scenario?(zh?scenario.titleZh:scenario.titleEn):t("hub.scenarios")}</h1><p>{zh?"先聽或讀對話，學習實用表達，再做理解測驗。":ja?"会話を聞いたり読んだりして、役立つ表現を学び、理解度クイズに挑戦しましょう。":"Listen or read, study useful expressions, then check your understanding."}</p></header>}
  {slug&&!scenario?<section role="status"><p>{zh?"找不到這個情境":ja?"シーンが見つかりません":"Scenario not found"}</p><Link to={root}>{zh?"瀏覽全部情境":ja?"すべてのシーンを見る":"Browse all scenarios"}</Link></section>:scenario?<>{!showMode&&<ManualStudyStatus marks={marks} id={scenario.slug} locale={locale}/>}<ScenarioDetail key={scenario.slug} scenario={scenario} locale={locale}/></>:<div className="crew-scenario-groups">
   <Link className="crew-scenario-theater-entry" to={root+"/cafe-order?mode=show"}>
    <span><strong>{zh?"🎬 小鴨小貓情境劇場":ja?"🎬 アヒルとネコのシーン劇場":"🎬 Duck & Cat Scenario Theater"}</strong><small>{zh?"30 個旅遊・日常・職場實境對話，粉紫小鴨 × 灰虎斑小貓雙角色自動演繹＋英文語音字幕":ja?"30の旅行・日常・仕事シーンをアヒルとネコが英語音声＆字幕で演じます":"30 travel, daily & work dialogues performed by Duck & Cat with English audio and subtitles"}</small></span>
    <Arrow/>
   </Link>
   <ManualStudyFilter marks={marks} locale={locale}/>
   <div className="actions"><Link className="btn secondary small" to="/teacher/workplace-english?view=vocabulary">{zh?"職場詞彙":ja?"職場の単語":"Workplace vocabulary"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=reading">{zh?"職場閱讀":ja?"職場の読解":"Workplace reading"}</Link><Link className="btn secondary small" to="/teacher/workplace-english?view=listening">{zh?"職場聽力":ja?"職場のリスニング":"Workplace listening"}</Link></div>
   {!ENGLISH_SCENARIOS.some(item=>marks.visible(item.slug))&&<p role="status" className="meta">{zh?"此篩選沒有教材。":ja?"表示する教材がありません。":"No matching materials."}</p>}
   {(["daily","travel","business"] as const).map(track=><section key={track}><h2>{zh?{daily:"日常生活",travel:"旅遊",business:"職場"}[track]:ja?{daily:"日常生活",travel:"旅行",business:"仕事"}[track]:{daily:"Everyday life",travel:"Travel",business:"Work"}[track]}</h2><div className="crew-scenario-grid">{ENGLISH_SCENARIOS.filter(item=>item.track===track&&marks.visible(item.slug)).map(item=><Link className="crew-section-card crew-scenario-card" key={item.slug} to={root+"/"+item.slug}><span className="crew-section-card-copy"><small>{item.level} · {zh?"6 句對話・3 題":ja?"会話6文・3問":"6 lines · 3 questions"}</small><strong>{zh?item.titleZh:item.titleEn}</strong>{zh&&<small lang="en">{item.titleEn}</small>}<ManualStudyStatus marks={marks} id={item.slug} locale={locale}/></span><Arrow/></Link>)}</div></section>)}
   <Link className="btn secondary small" to="/teacher/course">{zh?"跟 AI 老師上情境課程":ja?"AI講師とシーン別レッスン":"Scenario lessons with your AI teacher"} <Arrow/></Link>
  </div>}
 </div>;
}
