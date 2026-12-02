import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {lazy,Suspense,useEffect,useState} from "react";
import type {CourseLesson} from "../teacher/courseTypes";
import {courseDisplayTitle,courseDisplayDescription} from "../teacher/courseLocale";
import {liveCourseCopy,liveCourseHref} from "../teacher/liveCourseGuide";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import {dueDeckItems,learningDeck} from "../teacher/learningDeck";
import {learningLanguageCode} from "../teacher/learningLanguages";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {AiTalkLabEntry} from "../labs/AiTalkLabEntry";
const DailySelfStudyPanel=lazy(()=>import("../teacher/DailySelfStudyPanel").then(m=>({default:m.DailySelfStudyPanel})));

type Tool={to:string;title:string;desc:string;icon:IconName};
export function LearnHubExtras({tools,speakingPath}:{tools:Tool[];speakingPath:string}){
 const {t}=useTranslation("lesson");
 const {t:tTeacher,i18n}=useTranslation("teacher");
 const clientReady=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const locale=i18n.resolvedLanguage||"en",copy=liveCourseCopy(locale);
 const [recommendedLesson,setRecommendedLesson]=useState<CourseLesson|null>(null);
 // The general course link is immediately usable; the personalized recommendation is optional.
 useEffect(()=>{
  if(!clientReady||target!=="英文"){setRecommendedLesson(null);return;}
  let active=true;
  void import("../teacher/courseProgress").then(m=>{if(active)setRecommendedLesson(m.bestNextLesson());}).catch(()=>{if(active)setRecommendedLesson(null);});
  return()=>{active=false;};
 },[clientReady,target]);
 const lesson=clientReady&&target==="英文"?recommendedLesson:null;
 const ready=useRouteNamespace("lesson");
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),hasVocabulary=tools.some(tool=>tool.to==="/teacher/vocabulary");
 const due=clientReady&&hasVocabulary?dueDeckItems(learningDeck().filter(item=>(item.language?learningLanguageCode(item.language):"en")===learningLanguageCode(target))).length:0;
 if(!ready)return null;
 const englishSelfStudy=clientReady&&target==="英文";
 const debateEntry=<AiTalkLabEntry locale={locale}/>;
 const topicHeading=zh?"專題教室與口說":ja?"テーマ別レッスンとスピーキング":"Topic lessons & speaking";
 const structuredCourses=<>
  <h2>{englishSelfStudy?(zh?"AI 老師課程":ja?"AI講師のコース":"AI-guided courses"):(zh?"系統化課程":ja?"体系的なコース":"Structured courses")}</h2>
  {lesson&&<div className="crew-live-course-recommendation"><Link className="crew-section-card crew-learn-scenario" to={liveCourseHref(lesson.id)}><span className="crew-section-card-icon"><Icon name="scene"/></span><span className="crew-section-card-copy"><small>{copy.recommended} · {copy.start}</small><strong>{courseDisplayTitle(lesson,locale)}</strong><small>{courseDisplayDescription(lesson,locale)}</small></span></Link><Link className="crew-live-course-browse" to="/teacher/course">{copy.browse}</Link></div>}
  {!lesson&&<Link className="crew-section-card crew-learn-scenario" to="/teacher/course">
   <span className="crew-section-card-icon"><Icon name="scene"/></span>
   <span className="crew-section-card-copy"><strong>{tTeacher("learn.course")}</strong><small>{tTeacher("learn.courseDesc")}</small></span>
  </Link>}
 </>;
 return <section className="crew-learn-tools" aria-label={tTeacher("learn.method")}>
  {structuredCourses}
  <nav className="crew-learn-teacher-shortcuts" aria-label={zh?"跟老師一起學":ja?"講師と学ぶ":"Learn with your teacher"}>
   <Link to="/teacher/live"><Icon name="mic"/><span>{zh?"自由口說":ja?"自由会話":"Free conversation"}</span></Link>
   <Link to="/teacher/course"><Icon name="messages-square"/><span>{zh?"情境課程":ja?"シーン別レッスン":"Scenario lessons"}</span></Link>
   {tools.filter(tool=>tool.to==="/teacher/pronunciation"||tool.to==="/teacher/textbook").map(tool=><Link key={tool.to} to={tool.to}><Icon name={tool.to==="/teacher/pronunciation"?"audio-lines":"book-open"}/><span>{tool.title}</span></Link>)}
  </nav>
  <Suspense fallback={<section aria-busy="true" className="section panel"><p className="meta" role="status">{t("common:loading")}</p></section>}>
   {englishSelfStudy&&<DailySelfStudyPanel locale={locale}/>}
  </Suspense>
  {englishSelfStudy&&<Link className="crew-learn-daily-speaking" to="/teacher/live?intent=review"><Icon name="mic"/><span><strong>{zh?"加練：跟老師口說":ja?"追加練習：講師と会話":"Optional: speaking with your teacher"}</strong><small>{zh?"把學過的內容用在對話中（不影響自學完成）":ja?"学んだ内容を会話で活用（自主学習の進捗とは別）":"Use what you learned in conversation (separate from self-study progress)"}</small></span></Link>}
  {englishSelfStudy&&<section aria-label={topicHeading}><h2>{topicHeading}</h2><div className="crew-section-grid crew-learn-tool-grid">{debateEntry}{[{id:"grammar",icon:"book" as IconName,zh:"英文文法",ja:"英文法",en:"Grammar",count:40},{id:"writing",icon:"chat" as IconName,zh:"寫作與發文",ja:"ライティング・投稿",en:"Writing & posts",count:12}].map(topic=><Link key={topic.id} className="crew-section-card crew-learn-tool" to={"/teacher/course/"+topic.id}><span className="crew-section-card-icon"><Icon name={topic.icon}/></span><span className="crew-section-card-copy"><strong>{zh?topic.zh:ja?topic.ja:topic.en}</strong><small>A1–B2 · {topic.count} {zh?"堂課":ja?"レッスン":"lessons"}</small></span></Link>)}</div></section>}
  <h2>{zh?"自主練習":ja?"自主学習":"Self-study"}</h2>
  <h3 className="crew-learn-group-heading">{zh?"語言基本功":ja?"基礎スキル":"Core skills"}</h3>
  <div className="crew-section-grid crew-learn-tool-grid">
   {!englishSelfStudy&&debateEntry}
   {tools.filter(tool=>tool.to!=="/teacher/textbook"&&(!englishSelfStudy||tool.to!=="/teacher/pronunciation")).map(tool=><Link className="crew-section-card crew-learn-tool" key={tool.to} to={tool.to}>
    <span className="crew-section-card-icon"><Icon name={tool.icon}/></span>
    <span className="crew-section-card-copy"><strong>{tool.title}</strong><small>{tool.desc}</small></span>
   </Link>)}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/pronunciation-practice"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"發音自主練習":ja?"英語の発音練習":"English pronunciation practice"}</strong><small>{zh?"音標、最小音對、重音與跟讀":ja?"発音記号・最小対・強勢・音読":"IPA, minimal pairs, stress and shadowing"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/irregular-verbs"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"不規則動詞":ja?"不規則動詞":"Irregular verbs"}</strong><small>{zh?"100 個動詞變化、例句與自測":"100 verb forms, examples and quizzes"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/confusing-words/"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"易混淆單字":ja?"間違えやすい英単語":"Confusing English words"}</strong><small>{zh?"用法比較、例句與互動測驗":ja?"使い分け・例文・クイズ":"Usage, examples and quizzes"}</small></span></Link>}
   {hasVocabulary&&<Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=listening"><span className="crew-section-card-icon"><Icon name="mic"/></span><span className="crew-section-card-copy"><strong>{zh?"聽力練習":ja?"リスニング練習":"Listening practice"}</strong><small>{zh?"聽音辨識實用表達":ja?"聞いて実用表現を身につける":"Recognize useful expressions by ear"}</small></span></Link>}
   <Link className="crew-section-card crew-learn-tool" to="/teacher/reading-library"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{tTeacher("learn.library")}</strong><small>{zh?"閱讀與自主學習":ja?"読解と自主学習":"Read and study independently"}</small></span></Link>
  </div>
  {englishSelfStudy&&<section className="crew-learn-material-group"><h3 className="crew-learn-group-heading">{zh?"情境與職場":ja?"場面・仕事":"Real-life and work"}</h3><div className="crew-section-grid crew-learn-tool-grid">
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/scenarios"><span className="crew-section-card-icon"><Icon name="chat"/></span><span className="crew-section-card-copy"><strong>{zh?"情境英文":ja?"シーン別英会話":"English scenarios"}</strong><small>{zh?"生活、旅遊、職場對話與測驗":ja?"日常・旅行・仕事の会話とクイズ":"Daily, travel and work dialogues and quizzes"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/workplace-english"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"多益導向職場英文":"Workplace English practice"}</strong><small>{zh?"100 個職場詞與 10 組原創練習（非真題）":"100 words · 10 original unofficial sets"}</small></span></Link>}
  </div></section>}
  {englishSelfStudy&&<section className="crew-learn-material-group"><h3 className="crew-learn-group-heading">{zh?"測驗、遊戲與工具":ja?"クイズ・ゲーム・ツール":"Quizzes, games and tools"}</h3><div className="crew-section-grid crew-learn-tool-grid">
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/mixed-quiz"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"綜合測驗":ja?"ミックスクイズ":"Mixed quizzes"}</strong><small>{zh?"文法與單字 10 題一組":ja?"文法・単語10問":"10 grammar and vocabulary questions"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/level-check"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"英文程度自我檢測":"English level self-check"}</strong><small>{zh?"30 題詞彙、文法與閱讀；非正式 CEFR":"30 questions; non-official CEFR guidance"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/english-games"><span className="crew-section-card-icon"><Icon name="cards"/></span><span className="crew-section-card-copy"><strong>{zh?"英文遊戲":"English games"}</strong><small>{zh?"單字拼字與句子重組，可重玩":"Spelling and sentence builder"}</small></span></Link>}
   {englishSelfStudy&&<Link className="crew-section-card crew-learn-tool" to="/teacher/english-tools"><span className="crew-section-card-icon"><Icon name="book"/></span><span className="crew-section-card-copy"><strong>{zh?"英文查詢工具":"English usage lookup"}</strong><small>{zh?"介系詞、常見錯誤、搭配詞的可查詢教材":"Curated prepositions, mistakes and collocations"}</small></span></Link>}
  </div></section>}
  {hasVocabulary&&<><h2>{zh?"我的學習":ja?"マイ学習":"My learning"}</h2><Link className="crew-section-card crew-learn-tool" to="/teacher/phrasebook?view=review&due=1"><span className="crew-section-card-icon"><Icon name="cards"/></span><span className="crew-section-card-copy"><strong>{zh?"學習收藏與複習":ja?"保存した教材と復習":"Saved learning & review"}</strong><small>{zh?`今日待複習 ${due} 個項目`:ja?`今日の復習：${due}件`:`${due} items due for review`}</small></span></Link></>}
  <h2>{zh?"其他老師練習":ja?"その他の講師との練習":"More teacher practice"}</h2>
  <nav className="crew-learn-secondary-links" aria-label={t("learnToday.more")}>
   <Link to={speakingPath}><Icon name="chat"/><span>{zh?"跟 AI 朋友口說":ja?"AIフレンドと会話":"Speak with an AI friend"}</span></Link>
   {tools.filter(tool=>tool.to==="/teacher/textbook"||(englishSelfStudy&&tool.to==="/teacher/pronunciation")).map(tool=><Link key={tool.to} to={tool.to}><Icon name={tool.icon}/><span>{tool.title}</span></Link>)}
   <Link to="/teacher/reports"><Icon name="history"/><span>{t("learnToday.records")}</span></Link>
   <Link to="/settings#settings-learning"><Icon name="settings"/><span>{t("learnToday.settings")}</span></Link>
  </nav>
 </section>;
}
