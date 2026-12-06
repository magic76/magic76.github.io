import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {useEffect,useState} from "react";
import {liveCourseCopy,liveCourseHref} from "../teacher/liveCourseGuide";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import {dueDeckItems,learningDeck} from "../teacher/learningDeck";
import {learningLanguageCode} from "../teacher/learningLanguages";
import {AiTalkLabEntry} from "../labs/AiTalkLabEntry";

type Tool={to:string;title:string;desc:string;icon:IconName};
export function LearnHubExtras({tools}:{tools:Tool[]}){
 const {t:tTeacher,i18n}=useTranslation("teacher");
 const clientReady=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const locale=i18n.resolvedLanguage||"en",copy=liveCourseCopy(locale);
 const [recommendedLesson,setRecommendedLesson]=useState<{id:string;title:string;description:string}|null>(null);
 // The general course link is immediately usable; the personalized recommendation is optional.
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
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),hasVocabulary=tools.some(tool=>tool.to==="/teacher/vocabulary");
 const due=clientReady&&hasVocabulary?dueDeckItems(learningDeck().filter(item=>(item.language?learningLanguageCode(item.language):"en")===learningLanguageCode(target))).length:0;
 const englishSelfStudy=!clientReady||target==="英文";
 const japaneseSelfStudy=clientReady&&target==="日文";
 const chineseSelfStudy=clientReady&&target==="中文";

 const structuredCourses=<>
  {lesson&&<div className="crew-live-course-recommendation"><Link className="crew-section-card crew-learn-scenario" to={liveCourseHref(lesson.id)}><span className="crew-section-card-icon"><Icon name="scene"/></span><span className="crew-section-card-copy"><small>{copy.recommended} · {copy.start}</small><strong>{lesson.title}</strong><small>{lesson.description}</small></span></Link></div>}
  {!englishSelfStudy&&!japaneseSelfStudy&&!chineseSelfStudy&&<Link className="crew-section-card crew-learn-scenario" to="/teacher/course">
   <span className="crew-section-card-icon"><Icon name="scene"/></span>
   <span className="crew-section-card-copy"><strong>{tTeacher("learn.course")}</strong><small>{tTeacher("learn.courseDesc")}</small></span>
  </Link>}
 </>;
 return <section className="crew-learn-tools" aria-label={tTeacher("learn.method")}>
  <h2>{zh?"跟 AI 一起學習":ja?"AIと一緒に学ぶ":"Learn with AI"}</h2>
  <nav className="crew-learn-teacher-shortcuts" aria-label={zh?"跟 AI 一起學習":ja?"AIと一緒に学ぶ":"Learn with AI"}>
   <Link className="crew-section-card crew-learn-tool" to="/teacher/live"><span className="crew-section-card-icon"><Icon name="learn-speaking"/></span><span className="crew-section-card-copy"><strong>{zh?"一對一口說":ja?"マンツーマン会話":"One-on-one speaking"}</strong><small>{zh?"自然開口聊天":ja?"自然な会話":"Speak naturally"}</small></span></Link>
   <AiTalkLabEntry locale={locale}/>
   <Link className="crew-section-card crew-learn-tool" to="/games?mode=voice"><span className="crew-section-card-icon"><Icon name="play"/></span><span className="crew-section-card-copy"><strong>{zh?"趣味口說":ja?"会話ゲーム":"Speaking games"}</strong><small>{zh?"在遊戲中練習口說":ja?"ゲームで会話練習":"Practice speaking through games"}</small></span></Link>
   {tools.filter(tool=>tool.to==="/teacher/pronunciation"||tool.to==="/teacher/textbook").map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}><span className="crew-section-card-icon"><Icon name={tool.to==="/teacher/pronunciation"?"learn-pronunciation":"learn-reading"}/></span><span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{zh?(tool.to==="/teacher/pronunciation"?"練發音、重音、連音":"讓老師帶你讀"):tool.desc}</small></span></Link>)}
  </nav>
  {structuredCourses}
  <h2>{zh?"學習教材":ja?"学習教材":"Learning materials"}</h2>
  <div className="crew-section-grid crew-learn-tool-grid">
   {chineseSelfStudy&&[{id:"pinyin",icon:"mic" as IconName,zh:"拼音與發音",cn:"拼音与发音",ja:"ピンインと発音",en:"Pinyin and pronunciation",count:12},{id:"daily",icon:"messages-square" as IconName,zh:"日常中文會話",cn:"日常中文会话",ja:"日常中国語会話",en:"Everyday Chinese",count:10},{id:"grammar",icon:"book-open" as IconName,zh:"中文句型與文法",cn:"中文句型与语法",ja:"中国語の文型と文法",en:"Chinese sentence patterns",count:12},{id:"travel",icon:"scene" as IconName,zh:"旅遊中文",cn:"旅游中文",ja:"旅行中国語",en:"Travel Chinese",count:10},{id:"vocab",icon:"cards" as IconName,zh:"漢字與詞彙",cn:"汉字与词汇",ja:"漢字と語彙",en:"Characters and vocabulary",count:8},{id:"reading",icon:"book" as IconName,zh:"中文閱讀",cn:"中文阅读",ja:"中国語読解",en:"Chinese reading",count:8}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/chinese/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{locale==="zh-CN"?topic.cn:zh?topic.zh:ja?topic.ja:topic.en}</strong><small>{topic.count} {locale==="zh-CN"?"课":zh?"堂課":ja?"レッスン":"lessons"}</small></span></Link>)}
   {japaneseSelfStudy&&[{to:"/teacher/japanese/kana",icon:"mic" as IconName,zh:"五十音與發音",ja:"五十音と発音",en:"Kana and pronunciation",count:10},{to:"/teacher/japanese/grammar",icon:"book-open" as IconName,zh:"日文基礎文法",ja:"日本語の基礎文法",en:"Basic Japanese grammar",count:18},{to:"/teacher/japanese/travel",icon:"scene" as IconName,zh:"旅遊日文",ja:"旅行日本語",en:"Travel Japanese",count:12},{to:"/teacher/japanese/daily",icon:"messages-square" as IconName,zh:"日常日文表達",ja:"日常日本語表現",en:"Everyday Japanese",count:8},{to:"/teacher/japanese/vocab",icon:"cards" as IconName,zh:"日文單字記憶",ja:"日本語の語彙",en:"Japanese vocabulary",count:6},{to:"/teacher/japanese/reading",icon:"book" as IconName,zh:"日文閱讀教材",ja:"日本語読解",en:"Japanese reading",count:6}].map(topic=><Link key={topic.to} className="crew-section-card crew-learn-tool" to={topic.to}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{zh?topic.zh:ja?topic.ja:topic.en}</strong><small>{topic.count} {zh?"堂課":ja?"レッスン":"lessons"}</small></span></Link>)}
   {englishSelfStudy&&[{id:"grammar",icon:"book-open" as IconName,zh:"英文文法",ja:"英文法",en:"Grammar",count:40},{id:"writing",icon:"mail" as IconName,zh:"寫作與發文",ja:"ライティング・投稿",en:"Writing & posts",count:12}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/course/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{zh?topic.zh:ja?topic.ja:topic.en}</strong><small>A1–B2 · {topic.count} {zh?"堂課":ja?"レッスン":"lessons"}</small></span></Link>)}
   {tools.filter(tool=>tool.to!=="/teacher/textbook"&&tool.to!=="/teacher/pronunciation").map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}>
    <span className="crew-section-card-icon"><Icon name={tool.icon}/></span>
    <span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{tool.desc}</small></span>
   </Link>)}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=word-building"><span className="crew-section-card-icon"><Icon name="cards"/></span><span className="crew-section-card-copy"><strong>{zh?"單字拆解":ja?"単語の成り立ち":"Word building"}</strong><small>{zh?"字首、字根、字尾與單字家族":ja?"接頭辞・語根・接尾辞・語族":"Prefixes, roots, suffixes and word families"}</small></span></Link>}
   <Link className="crew-section-card crew-learn-tool" to="/teacher/reading-library"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{tTeacher("learn.library")}</strong><small>{zh?"分級閱讀與理解測驗":ja?"レベル別読解とクイズ":"Graded reading and comprehension"}</small></span></Link>
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/scenarios"><span className="crew-section-card-icon"><Icon name="messages-square"/></span><span className="crew-section-card-copy"><strong>{zh?"情境英文":ja?"シーン別英会話":"English scenarios"}</strong><small>{zh?"生活、旅遊、職場 · 自學與 AI":ja?"日常・旅行・仕事の自習とAIレッスン":"Daily, travel and work · self-study and AI"}</small></span></Link>}
  </div>
  <h2>{zh?"我的學習":ja?"マイ学習":"My learning"}</h2>
  <div className="crew-section-grid crew-learn-tool-grid">
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/level-check"><span className="crew-section-card-icon"><Icon name="chart"/></span><span className="crew-section-card-copy"><strong>{zh?"英文程度自我檢測":"English level self-check"}</strong><small>{zh?"30 題詞彙、文法與閱讀；非正式 CEFR":"30 questions; non-official CEFR guidance"}</small></span></Link>}
  {hasVocabulary&&<Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=review&due=1"><span className="crew-section-card-icon"><Icon name="history"/></span><span className="crew-section-card-copy"><strong>{zh?"學習收藏與複習":ja?"保存した教材と復習":"Saved learning & review"}</strong><small>{zh?`今日待複習 ${due} 個項目`:ja?`今日の復習：${due}件`:`${due} items due for review`}</small></span></Link>}
   <Link className="crew-section-card crew-learn-tool" to="/teacher/reports"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{tTeacher("my.reports")}</strong><small>{tTeacher("my.kicker")}</small></span></Link>
  </div>
 </section>;
}
