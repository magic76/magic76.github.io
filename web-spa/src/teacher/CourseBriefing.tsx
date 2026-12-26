import {readPortalMode,portalState} from "../pages/portalJourney";
import {liveCourseCopy,liveCourseHref} from "./liveCourseMeta";
import {SaveStudyItem} from "./LearningStudyNav";
import {grammarScroll} from "./grammarExplanation";
import {TopicCourseMaterial} from "./TopicCourseMaterial";
import {Arrow} from "../components/Arrow";
import {useTranslation} from "react-i18next";
import {lazy,Suspense,useEffect,useLayoutEffect,useState} from "react";
import {preloadLiveResources} from "../lib/runtime";
import {loadUiNamespace} from "../i18n";
import {Link,useLocation} from "react-router-dom";
import type {CourseLesson} from "./courseCatalog";
import {courseDisplayTitle,courseDisplayDescription,courseDisplayMission,courseDisplayWarmupGloss} from "./courseLocale";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {localizedNativeName} from "./teacherLocale";
import "./learningFlow.css";

const CourseChineseExplanation=lazy(()=>import("./CourseChineseExplanation"));
const CourseWarmupDuckShow=lazy(()=>import("./ScenarioDuckCatShow").then(m=>({default:m.CourseWarmupDuckShow})));

/** UI language never changes the spoken practice target or mission evaluation. */
export function CourseBriefing({lesson}:{lesson:CourseLesson}){
 const {t,i18n}=useTranslation("teacher");
 const location=useLocation();
 const journey=portalState(readPortalMode(location.state)),startJourney={...journey,startVoice:true};
 // Only a mounted mission briefing signals likely intent to enter Live. The
 // course list and build-time SSG never execute this effect. No session starts.
 useEffect(()=>{
  preloadLiveResources();
  void Promise.all([import("./TeacherLiveEntry"),loadUiNamespace("lesson"),loadUiNamespace("voice")]).catch(()=>{});
 },[]);
 // The course list and article can share a pathname; reset on each article navigation.
 useLayoutEffect(()=>{
  const top=lesson.specialty==="grammar"?grammarScroll(location.state?.grammarScroll):null;
  if(top!==null){window.scrollTo({top,left:0,behavior:"instant"});const frame=requestAnimationFrame(()=>window.scrollTo({top,left:0,behavior:"instant"}));return()=>cancelAnimationFrame(frame)}
  if(location.hash==="#teaching-material"&&lesson.specialty){
   document.getElementById("teaching-material")?.scrollIntoView({block:"start",behavior:"instant"});
  }else window.scrollTo({top:0,left:0,behavior:"instant"});
 },[lesson.id,lesson.specialty,location.key,location.hash,location.state?.grammarScroll]);
 const locale=i18n.resolvedLanguage||"en";
 const title=courseDisplayTitle(lesson,locale);
 const warmups=lesson.warmupPhrases||[];
 const chinese=locale==="zh-TW";
 const zh=locale.startsWith("zh");
 const ja=locale.startsWith("ja");
 const optionalTitle=zh?"AI 老師指導":ja?"AI 講師の指導":"AI teacher guidance";
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage),native=useTeacherStore(s=>s.nativeLanguage);
 const [warmupFor,setWarmupFor]=useState<string|null>(null);
 const canShowWarmup=ready&&target==="英文"&&!lesson.specialty&&warmups.length>0;
 const showWarmup=canShowWarmup&&warmupFor===lesson.id;
 return <div className={"crew-learning-focus crew-course-briefing"+(lesson.specialty==="grammar"?" crew-grammar-page":"")}>
  <div className="crew-course-briefing-top">
   <Link className="btn secondary small" to={"/teacher/course?lesson="+encodeURIComponent(lesson.id)} state={journey} aria-label={t("briefing.back")}><Arrow direction="left" className="crew-arrow--plain"/> {t("briefing.back")}</Link>
   <span className="kicker">{t("briefing.kicker")}</span>
  </div>
  <section className="crew-course-briefing-card" aria-labelledby="crew-briefing-title">
   <span className="kicker">{lesson.specialty?lesson.level+" · "+(zh?"自主學習":ja?"自習教材":"Self-study"):t("briefing.roleplay")}</span>
   <h1 id="crew-briefing-title">{title}</h1>
   {lesson.specialty==="grammar"&&zh&&<p className="crew-grammar-subtitle" lang="en">{lesson.titleEn}</p>}
   <p className="crew-course-briefing-description">{courseDisplayDescription(lesson,locale)}</p>
   {!lesson.specialty&&<Link className="btn primary crew-learning-full-cta" to={liveCourseHref(lesson.id)} state={startJourney}>
    {liveCourseCopy(locale).start} <Arrow/>
   </Link>}
   {lesson.specialty==="grammar"?null:lesson.specialty?<Link className="btn secondary crew-learning-full-cta" to={{pathname:location.pathname,search:location.search,hash:"#teaching-material"}} state={journey}>{chinese?"閱讀教學文件":ja?"解説教材を読む":"Read teaching material"}</Link>:<Link className="btn secondary crew-learning-full-cta" to={"/teacher/live?mode=course&lesson="+encodeURIComponent(lesson.id)} state={startJourney}>{t("briefing.start")}</Link>}
   {lesson.specialty&&<Link className={"btn crew-learning-full-cta "+(lesson.specialty==="grammar"?"secondary":"primary")} to={liveCourseHref(lesson.id)} state={startJourney}>{lesson.specialty==="grammar"?(zh?"完整 AI 課程":ja?"AI レッスン":"Full AI lesson"):liveCourseCopy(locale).teacher} <Arrow/></Link>}
   {ready&&target!=="英文"&&<p className="crew-course-language-note" role="note">{t("course.materialNotice",{language:t("friends:languages."+target,{defaultValue:target}),native:localizedNativeName(native,locale)})}</p>}
   {lesson.specialty&&<TopicCourseMaterial lesson={lesson} locale={locale}/>}
   {canShowWarmup&&(showWarmup?<Suspense fallback={null}><CourseWarmupDuckShow lesson={lesson} locale={locale} onClose={()=>setWarmupFor(null)}/></Suspense>:<button type="button" className="btn secondary crew-learning-full-cta" onClick={()=>setWarmupFor(lesson.id)}>{zh?"🎬 先看小鴨小貓演一次暖身（30 秒預習）":ja?"🎬 アヒルとネコの予習劇場を見る":"🎬 Watch Duck & Cat warmup preview"}</button>)}
   <h2>{t("briefing.goals",{count:lesson.missions.length})}</h2>
   <ol className="crew-course-briefing-missions">
    {lesson.missions.map((mission,index)=><li key={index}>
     <span aria-hidden="true">{index+1}</span>
     <p>{courseDisplayMission(lesson,index,locale)}</p>
    </li>)}
   </ol>
   {chinese&&lesson.trackId==="travel"&&!lesson.specialty&&<Suspense fallback={null}><CourseChineseExplanation lesson={lesson}/></Suspense>}
   {!!warmups.length&&<details className="crew-course-warmups">
    <summary>{t("briefing.phrases",{count:warmups.length})}</summary>
    <div className="crew-course-warmup-list">
     {!chinese&&<p className="meta">{t("briefing.englishPhraseHint")}</p>}
     {warmups.map((phrase,index)=><div className="crew-course-warmup" key={index}>
      <div><strong lang="en">{phrase.en}</strong>
       {(chinese||locale.startsWith("ja"))&&<p>{courseDisplayWarmupGloss(lesson,index,locale)}</p>}
       {!!phrase.ipa&&<small className="crew-course-ipa">{phrase.ipa}</small>}
       {chinese&&!!phrase.note&&<small className="crew-course-warmup-note">{phrase.note}</small>}
      </div>
      {ready&&target==="英文"&&<SaveStudyItem key={phrase.en} text={phrase.en} translation={phrase.zh} notes={phrase.note} language="en" category="phrase"/>}
      <Link className="btn secondary small" to={"/teacher/pronunciation?passage="+encodeURIComponent(`course-${lesson.id}-${index}`)} state={startJourney}
       aria-label={lesson.specialty?(zh?"AI 發音練習：":ja?"AI 発音練習：":"AI pronunciation practice: ")+phrase.en:t("briefing.practiceAria",{phrase:phrase.en})}>{lesson.specialty?(zh?"AI 發音練習":ja?"AI 発音練習":"AI pronunciation practice"):t("briefing.practice")}</Link>
     </div>)}
    </div>
   </details>}
   {lesson.specialty==="grammar"?null:lesson.specialty?<section className="crew-topic-optional-practice" aria-labelledby="topic-optional-practice-heading">
    <h2 id="topic-optional-practice-heading">{optionalTitle}</h2>
    <p>{lesson.specialty==="writing"?(zh?"自學與改寫完成後，可選擇和 AI 老師討論你的草稿並修改；不會自動評定寫作能力。":ja?"自習と書き直しの後、必要に応じて AI 講師と下書きを確認できます。作文能力の自動認定は行いません。":"After studying and revising, optionally discuss your draft with the AI teacher. Writing ability is not automatically certified."):(zh?"讀完教材後，可選擇讓 AI 老師帶你開口練習、解釋與糾錯。":ja?"教材を読んだ後、必要に応じて AI 講師と発話練習や解説、訂正を行えます。":"After studying, optionally practice speaking, ask for explanations and get corrections from the AI teacher.")}</p>
    <Link className="btn secondary crew-learning-full-cta" to={liveCourseHref(lesson.id)} state={startJourney}>{liveCourseCopy(locale).teacher} <Arrow/></Link>
   </section>:<p className="crew-course-briefing-footnote">{t("briefing.footnote")}</p>}
  </section>
 </div>;
}
