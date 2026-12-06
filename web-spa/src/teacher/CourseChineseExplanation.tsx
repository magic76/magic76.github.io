import {useTranslation} from "react-i18next";
import type {CourseLesson} from "./courseTypes";
import explanations from "./explanations/zh-TW/travel.json";

/** Only the zh-TW lesson briefing imports this component; its curriculum stays on demand. */
export default function CourseChineseExplanation({lesson}:{lesson:CourseLesson}){
 const {t,i18n}=useTranslation("teacher");
 if(i18n.resolvedLanguage!=="zh-TW"||lesson.trackId!=="travel")return null;
 const entry=explanations[lesson.id as keyof typeof explanations];
 if(!entry)return null;
 return <details className="crew-course-warmups crew-course-zh-explanations">
  <summary>{t("briefing.chineseExplanation")}</summary>
  <div className="crew-course-warmup-list">
   <section aria-label={t("briefing.explanationOverview")}>
    <h3 className="crew-course-zh-heading">{t("briefing.explanationOverview")}</h3>
    <p className="crew-course-zh-overview">{entry.overview}</p>
   </section>
   <section aria-label={t("briefing.explanationPhrases")}>
    <h3 className="crew-course-zh-heading">{t("briefing.explanationPhrases")}</h3>
    {(lesson.warmupPhrases||[]).map(phrase=><div className="crew-course-warmup" key={phrase.en}>
     <strong lang="en">{phrase.en}</strong>
     <p>{entry.phrases[phrase.en as keyof typeof entry.phrases]}</p>
    </div>)}
   </section>
  </div>
 </details>;
}
