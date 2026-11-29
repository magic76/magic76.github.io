import {liveCourseCopy,liveCourseHref} from "./liveCourseGuide";
import {SaveStudyItem} from "./LearningStudyNav";
import {TopicCourseMaterial} from "./TopicCourseMaterial";
import {Arrow} from "../components/Arrow";
import {useTranslation} from "react-i18next";
import {useLayoutEffect} from "react";
import {Link,useLocation} from "react-router-dom";
import type {CourseLesson} from "./courseCatalog";
import {courseDisplayTitle,courseDisplayDescription,courseDisplayMission,courseDisplayWarmupGloss} from "./courseLocale";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {localizedNativeName} from "./teacherLocale";
import "./learningFlow.css";

/** UI language never changes the spoken practice target or mission evaluation. */
export function CourseBriefing({lesson}:{lesson:CourseLesson}){
 const {t,i18n}=useTranslation("teacher");
 const location=useLocation();
 // The course list and article can share a pathname; reset on each article navigation.
 useLayoutEffect(()=>{
  if(location.hash==="#teaching-material"&&lesson.specialty){
   document.getElementById("teaching-material")?.scrollIntoView({block:"start",behavior:"instant"});
  }else window.scrollTo({top:0,left:0,behavior:"instant"});
 },[lesson.id,lesson.specialty,location.key,location.hash]);
 const locale=i18n.resolvedLanguage||"en";
 const title=courseDisplayTitle(lesson,locale);
 const warmups=lesson.warmupPhrases||[];
 const chinese=locale==="zh-TW";
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage),native=useTeacherStore(s=>s.nativeLanguage);
 return <div className="crew-learning-focus crew-course-briefing">
  <div className="crew-course-briefing-top">
   <Link className="btn secondary small" to={"/teacher/course?lesson="+encodeURIComponent(lesson.id)} aria-label={t("briefing.back")}><Arrow direction="left" className="crew-arrow--plain"/> {t("briefing.back")}</Link>
   <span className="kicker">{t("briefing.kicker")}</span>
  </div>
  <section className="crew-course-briefing-card" aria-labelledby="crew-briefing-title">
   <span className="kicker">{lesson.specialty?lesson.level+" · "+(chinese?"專題教學":"Topic lesson"):t("briefing.roleplay")}</span>
   <h1 id="crew-briefing-title">{title}</h1>
   <p className="crew-course-briefing-description">{courseDisplayDescription(lesson,locale)}</p>
   <Link className="btn primary crew-learning-full-cta" to={liveCourseHref(lesson.id)}>
    {liveCourseCopy(locale).start} <Arrow/>
   </Link>
   {lesson.specialty?<Link className="btn secondary crew-learning-full-cta" to={{pathname:location.pathname,search:location.search,hash:"#teaching-material"}}>{chinese?"閱讀教學文件":"Read teaching material"}</Link>:<Link className="btn secondary crew-learning-full-cta" to={"/teacher/live?mode=course&lesson="+encodeURIComponent(lesson.id)}>{t("briefing.start")}</Link>}
   {ready&&target!=="英文"&&<p className="crew-course-language-note" role="note">{t("course.materialNotice",{language:t("friends:languages."+target,{defaultValue:target}),native:localizedNativeName(native,locale)})}</p>}
   <h2>{t("briefing.goals",{count:lesson.missions.length})}</h2>
   <ol className="crew-course-briefing-missions">
    {lesson.missions.map((mission,index)=><li key={index}>
     <span aria-hidden="true">{index+1}</span>
     <p>{courseDisplayMission(lesson,index,locale)}</p>
    </li>)}
   </ol>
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
      <Link className="btn secondary small" to={"/teacher/pronunciation?passage="+encodeURIComponent(`course-${lesson.id}-${index}`)}
       aria-label={t("briefing.practiceAria",{phrase:phrase.en})}>{t("briefing.practice")}</Link>
     </div>)}
    </div>
   </details>}
   {lesson.specialty&&<TopicCourseMaterial lesson={lesson} locale={locale}/>}
   <p className="crew-course-briefing-footnote">{lesson.specialty?(chinese?"老師先診斷、講解，再帶你練習與糾錯，最後用新題驗證。寫作課可先在紙上或筆記中完成，再於語音課討論與修改；暫不自動評定寫作能力。":"Diagnose, learn, practice, correct and independently apply the skill. For writing, draft on paper or in your notes, then discuss and revise with the voice teacher; automated writing certification is not available."):t("briefing.footnote")}</p>
  </section>
 </div>;
}
