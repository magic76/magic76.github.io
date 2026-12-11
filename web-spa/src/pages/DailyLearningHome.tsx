import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {learningRouteAvailable} from "../teacher/learningLanguages";
import {LearningPlanEntry} from "../teacher/LearningPlanEntry";
import {TodayLearningCard} from "../teacher/TodayLearningCard";
import {trackUsageEvent} from "../analytics/usage";
import {newsCopy} from "../news/newsCopy";
import {GuideHub} from "../guides/GuideHub";
import "./crewSections.css";
import "./dailyLearningHome.css";

export function DailyLearningHome(){
 const {t,i18n}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||i18n.language,zh=locale.startsWith("zh");
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const shownTarget=ready?target:"英文",english=shownTarget==="英文";
 const track=()=>trackUsageEvent("home_entry_click","learn");
 return <div className="crew-section-hub crew-section-learn crew-daily-home">
  <header className="crew-daily-home-heading"><h2>{zh?"今天的學習":"Today's learning"}</h2><p>{zh?"每天進步一點，從一次真實對話開始。":"Make progress every day, one real conversation at a time."}</p></header>
  <TodayLearningCard compact/>
  <section className="crew-daily-home-primary" aria-label={zh?"今日口說課程":"Today's speaking practice"}><LearningPlanEntry withTeacher/></section>
  {english&&<section className="crew-daily-home-story">
   <span className="crew-daily-home-kicker">{zh?"沉浸式英文冒險":"Immersive English adventure"}</span><h2>{zh?"穿越後，我成了皇帝":"I woke up as the emperor"}</h2>
   <p>{zh?"用英文回應異國使者，讓你的決定改變劇情。":"Speak English with a foreign envoy and shape the story with your choices."}</p>
   <Link className="btn" to="/teacher/scenarios?story=emperor" onClick={track}>{zh?"開始／繼續冒險":"Start or continue adventure"} <span aria-hidden="true">→</span></Link>
  </section>}
  <section aria-label={zh?"每日挑戰":"Daily practice"}><h2>{zh?"每日練習":"Daily practice"}</h2><div className="crew-section-grid crew-daily-home-tools">
   {learningRouteAvailable("/teacher/pronunciation",shownTarget)&&<Link className="crew-section-card crew-learn-tool" to="/teacher/pronunciation" onClick={track}><span className="crew-section-card-icon"><Icon name="mic"/></span><span className="crew-section-card-copy"><strong>{t("learn.pronunciation")}</strong><small>{t("hub.pronunciationShort")}</small></span></Link>}
   {english&&<Link className="crew-section-card crew-learn-tool" to="/news" onClick={track}><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{newsCopy(locale).title}</strong><small>{newsCopy(locale).intro}</small></span></Link>}
  </div></section>
  <GuideHub/>
 </div>;
}
