import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {useEffect,useState} from "react";
import {liveCourseCopy,liveCourseHref} from "../teacher/liveCourseGuide";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import {dueDeckItems,learningDeck} from "../teacher/learningDeck";
import {learningLanguageCode} from "../teacher/learningLanguages";
import {newsCopy} from "../news/newsCopy";
import {AiTalkLabEntry} from "../labs/AiTalkLabEntry";

type Tool={to:string;title:string;desc:string;icon:IconName};
export function LearnHubExtras({tools}:{tools:Tool[]}){
 const {t:tTeacher,i18n}=useTranslation("teacher");
 const clientReady=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const locale=i18n.resolvedLanguage||"en",copy=liveCourseCopy(locale);
 const [recommendedLesson,setRecommendedLesson]=useState<{id:string;title:string;description:string}|null>(null);
 // The course slot is immediately usable; only its optional recommendation waits for the lazy modules.
 useEffect(()=>{
  if(!clientReady||target!=="英文"){setRecommendedLesson(null);return;}
  let active=true;
  void Promise.all([import("../teacher/courseProgress"),import("../teacher/courseLocale")]).then(([progress,display])=>{
   const next=progress.bestNextLesson();
   if(active)setRecommendedLesson(next?{id:next.id,title:display.courseDisplayTitle(next,locale),description:display.courseDisplayDescription(next,locale)}:null);
  }).catch(()=>{if(active)setRecommendedLesson(null);});
  return()=>{active=false;};
 },[clientReady,target,locale]);
 const lesson=clientReady&&target==="英文"?recommendedLesson:null;
 const hasVocabulary=tools.some(tool=>tool.to==="/teacher/vocabulary");
 const due=clientReady&&hasVocabulary?dueDeckItems(learningDeck().filter(item=>(item.language?learningLanguageCode(item.language):"en")===learningLanguageCode(target))).length:0;
 const englishSelfStudy=!clientReady||target==="英文";
 const japaneseSelfStudy=clientReady&&target==="日文";
 const chineseSelfStudy=clientReady&&target==="中文";

 const structuredCourses=<>
  {englishSelfStudy&&<div className="crew-live-course-recommendation"><Link className="crew-section-card crew-learn-scenario" to={lesson?liveCourseHref(lesson.id):"/teacher/course"}><span className="crew-section-card-icon"><Icon name="scene"/></span><span className="crew-section-card-copy"><small>{lesson?copy.recommended+" · "+copy.start:copy.browse}</small><strong>{lesson?lesson.title:tTeacher("learn.course")}</strong><small>{lesson?lesson.description:tTeacher("learn.courseDesc")}</small></span></Link></div>}
  {!englishSelfStudy&&!japaneseSelfStudy&&!chineseSelfStudy&&<Link className="crew-section-card crew-learn-scenario" to="/teacher/course">
   <span className="crew-section-card-icon"><Icon name="scene"/></span>
   <span className="crew-section-card-copy"><strong>{tTeacher("learn.course")}</strong><small>{tTeacher("learn.courseDesc")}</small></span>
  </Link>}
 </>;
 return <section className="crew-learn-tools" aria-label={tTeacher("learn.method")}>
  <h2>{tTeacher("hub.ai")}</h2>
  <nav className="crew-learn-teacher-shortcuts" aria-label={tTeacher("hub.ai")}>
   <Link className="crew-section-card crew-learn-tool" to="/teacher/live"><span className="crew-section-card-icon"><Icon name="learn-speaking"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.speaking")}</strong><small>{tTeacher("hub.speakingDesc")}</small></span></Link>
   <AiTalkLabEntry locale={locale}/>
   <Link className="crew-section-card crew-learn-tool" to="/games?mode=voice"><span className="crew-section-card-icon"><Icon name="play"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.games")}</strong><small>{tTeacher("hub.gamesDesc")}</small></span></Link>
   {tools.filter(tool=>tool.to==="/teacher/pronunciation"||tool.to==="/teacher/textbook").map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}><span className="crew-section-card-icon"><Icon name={tool.to==="/teacher/pronunciation"?"learn-pronunciation":"learn-reading"}/></span><span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{tTeacher(tool.to==="/teacher/pronunciation"?"hub.pronunciationShort":"hub.textbookShort")}</small></span></Link>)}
  </nav>
  {structuredCourses}
  <h2>{tTeacher("hub.materials")}</h2>
  <div className="crew-section-grid crew-learn-tool-grid">
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/news"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{newsCopy(locale).title}</strong><small>{newsCopy(locale).intro}</small></span></Link>}
   {chineseSelfStudy&&[{id:"pinyin",icon:"mic" as IconName,key:"chinesePinyin",count:12},{id:"daily",icon:"messages-square" as IconName,key:"chineseDaily",count:10},{id:"grammar",icon:"book-open" as IconName,key:"chineseGrammar",count:12},{id:"travel",icon:"scene" as IconName,key:"chineseTravel",count:10},{id:"vocab",icon:"cards" as IconName,key:"chineseVocab",count:8},{id:"reading",icon:"book" as IconName,key:"chineseReading",count:8}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/chinese/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub."+topic.key)}</strong><small>{tTeacher("hub.count",{count:topic.count})}</small></span></Link>)}
   {japaneseSelfStudy&&[{to:"/teacher/japanese/kana",icon:"mic" as IconName,key:"japaneseKana",count:10},{to:"/teacher/japanese/grammar",icon:"book-open" as IconName,key:"japaneseGrammar",count:18},{to:"/teacher/japanese/travel",icon:"scene" as IconName,key:"japaneseTravel",count:12},{to:"/teacher/japanese/daily",icon:"messages-square" as IconName,key:"japaneseDaily",count:8},{to:"/teacher/japanese/vocab",icon:"cards" as IconName,key:"japaneseVocab",count:6},{to:"/teacher/japanese/reading",icon:"book" as IconName,key:"japaneseReading",count:6}].map(topic=><Link key={topic.to} className="crew-section-card crew-learn-tool" to={topic.to}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub."+topic.key)}</strong><small>{tTeacher("hub.count",{count:topic.count})}</small></span></Link>)}
   {englishSelfStudy&&[{id:"grammar",icon:"book-open" as IconName,key:"englishGrammar",count:40},{id:"writing",icon:"mail" as IconName,key:"englishWriting",count:12}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/course/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub."+topic.key)}</strong><small>A1–B2 · {tTeacher("hub.count",{count:topic.count})}</small></span></Link>)}
   {tools.filter(tool=>tool.to!=="/teacher/textbook"&&tool.to!=="/teacher/pronunciation").map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}>
    <span className="crew-section-card-icon"><Icon name={tool.icon}/></span>
    <span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{tool.desc}</small></span>
   </Link>)}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=word-building"><span className="crew-section-card-icon"><Icon name="cards"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.wordBuilding")}</strong><small>{tTeacher("hub.wordBuildingDesc")}</small></span></Link>}
   <Link className="crew-section-card crew-learn-tool" to="/teacher/reading-library"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{tTeacher("learn.library")}</strong><small>{tTeacher("hub.gradedReading")}</small></span></Link>
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/scenarios"><span className="crew-section-card-icon"><Icon name="messages-square"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.scenarios")}</strong><small>{tTeacher("hub.scenariosDesc")}</small></span></Link>}
  </div>
  <h2>{tTeacher("hub.myLearning")}</h2>
  <div className="crew-section-grid crew-learn-tool-grid">
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/level-check"><span className="crew-section-card-icon"><Icon name="chart"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.level")}</strong><small>{tTeacher("hub.levelDesc")}</small></span></Link>}
  {hasVocabulary&&<Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=review&due=1"><span className="crew-section-card-icon"><Icon name="history"/></span><span className="crew-section-card-copy"><strong>{tTeacher("hub.saved")}</strong><small>{tTeacher("hub.due",{count:due})}</small></span></Link>}
   <Link className="crew-section-card crew-learn-tool" to="/teacher/reports"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{tTeacher("my.reports")}</strong><small>{tTeacher("my.kicker")}</small></span></Link>
  </div>
 </section>;
}
