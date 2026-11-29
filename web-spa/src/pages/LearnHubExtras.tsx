import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {bestNextLesson} from "../teacher/courseProgress";
import {courseDisplayTitle,courseDisplayDescription} from "../teacher/courseLocale";
import {liveCourseCopy,liveCourseHref} from "../teacher/liveCourseGuide";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import {useRouteNamespace} from "../i18n/useRouteNamespace";

type Tool={to:string;title:string;desc:string;icon:IconName};
export function LearnHubExtras({tools,speakingPath}:{tools:Tool[];speakingPath:string}){
 const {t}=useTranslation("lesson");
 const {t:tTeacher,i18n}=useTranslation("teacher");
 const clientReady=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const locale=i18n.resolvedLanguage||"en",copy=liveCourseCopy(locale);
 const lesson=clientReady&&target==="英文"?bestNextLesson():null;
 const ready=useRouteNamespace("lesson");
 if(!ready)return null;
 return <section className="crew-learn-tools" aria-label={tTeacher("learn.method")}>
  {lesson&&<div className="crew-live-course-recommendation"><Link className="crew-section-card crew-learn-scenario" to={liveCourseHref(lesson.id)}><span className="crew-section-card-icon"><Icon name="scene"/></span><span className="crew-section-card-copy"><small>{copy.recommended} · {copy.start}</small><strong>{courseDisplayTitle(lesson,locale)}</strong><small>{courseDisplayDescription(lesson,locale)}</small></span></Link><Link className="crew-live-course-browse" to="/teacher/course">{copy.browse}</Link></div>}
  {!lesson&&<Link className="crew-section-card crew-learn-scenario" to="/teacher/course">
   <span className="crew-section-card-icon"><Icon name="scene"/></span>
   <span className="crew-section-card-copy"><strong>{tTeacher("learn.course")}</strong><small>{tTeacher("learn.courseDesc")}</small></span>
  </Link>}
  {clientReady&&target==="英文"&&<section aria-label={locale.startsWith("zh")?"專題教室":"Topic lessons"}><h2>{locale.startsWith("zh")?"專題教室":"Topic lessons"}</h2><div className="crew-section-grid crew-learn-tool-grid">{[{id:"grammar",icon:"book" as IconName,zh:"英文文法",en:"Grammar",count:24},{id:"writing",icon:"chat" as IconName,zh:"寫作與發文",en:"Writing & posts",count:12}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/course/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{locale.startsWith("zh")?topic.zh:topic.en}</strong><small>A1–B2 · {topic.count} {locale.startsWith("zh")?"堂課":"lessons"}</small></span></Link>)}</div></section>}
  <div className="crew-section-grid crew-learn-tool-grid">
   {tools.map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}>
    <span className="crew-section-card-icon"><Icon name={tool.icon}/></span>
    <span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{tool.desc}</small></span>
   </Link>)}
  </div>
  <nav className="crew-learn-secondary-links" aria-label={t("learnToday.more")}>
   <Link to={speakingPath}><Icon name="mic"/><span>{t("learnToday.threeMinute")}</span></Link>
   <Link to="/teacher/reading-library"><Icon name="book"/><span>{tTeacher("learn.library")}</span></Link>
   <Link to="/teacher/reports"><Icon name="history"/><span>{t("learnToday.records")}</span></Link>
   <Link to="/settings#settings-learning"><Icon name="settings"/><span>{t("learnToday.settings")}</span></Link>
  </nav>
 </section>;
}
