import {StudyRegionHelp} from "./StudyRegionHelp";
import {useEffect,useState} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {JAPANESE_LESSONS,type JapaneseLesson,type JapaneseGroup} from "./japaneseLessons.mjs";
import {ManualStudyFilter,ManualStudyStatus,useManualStudyMarks} from "./ManualStudyMarks";
import {speakLearningText} from "./learningSpeech";
import {useLessonPlayback} from "./useLessonPlayback";
import {LessonSpeechButton} from "./LessonSpeechButton";
import {KanaTouchChallenge} from "./KanaTouchChallenge";
import "./learningFlow.css";

const root="/teacher/japanese";
const groups=[{id:"kana",zh:"五十音與發音",en:"Kana and pronunciation",ja:"五十音と発音"},{id:"grammar",zh:"基礎文法",en:"Basic grammar",ja:"基礎文法"},{id:"travel",zh:"旅遊日文",en:"Travel Japanese",ja:"旅行日本語"},{id:"daily",zh:"日常日文表達",en:"Everyday Japanese",ja:"日常日本語表現"},{id:"vocab",zh:"日文單字記憶",en:"Japanese vocabulary",ja:"日本語の語彙"},{id:"reading",zh:"日文閱讀教材",en:"Japanese reading",ja:"日本語読解"}] as const;
const words={
 zh:{title:"日文教材",back:"返回學習",all:"全部日文教材",intro:"從假名、文法、旅遊會話到日常表達、單字與閱讀。先看教材、聽示範，再與老師練習。",examples:"練習例句",play:"播放日文",playing:"播放中",stop:"停止",speakError:"目前裝置無法播放日文。仍可閱讀教材或使用 AI 朗讀糾音。",teacher:"跟老師上這堂課",read:"AI 朗讀糾音",switchTarget:"切換為日文並上課",missing:"找不到這堂課。",next:"下一堂",count:"堂課",passage:"閱讀文章",answer:"查看參考答案"},
 en:{title:"Japanese lessons",back:"Back to learning",all:"All Japanese lessons",intro:"Learn kana, grammar, travel and everyday conversation, vocabulary and reading. Read, listen and speak with your teacher.",examples:"Practice examples",play:"Play Japanese",playing:"Playing",stop:"Stop",speakError:"Japanese audio is unavailable on this device. You can still read or use the AI pronunciation coach.",teacher:"Study with AI teacher",read:"AI pronunciation coach",switchTarget:"Switch learning language to Japanese and practice",missing:"Lesson not found.",next:"Next lesson",count:"lessons",passage:"Reading passage",answer:"Show suggested answer"},
 ja:{title:"日本語教材",back:"学習に戻る",all:"すべての日本語教材",intro:"仮名・基礎文法・旅行会話から日常表現、語彙、読解まで。読んで聞いて、講師と練習しましょう。",examples:"練習例文",play:"日本語を再生",playing:"再生中",stop:"停止",speakError:"日本語音声を再生できません。教材を読むかAI発音指導を利用できます。",teacher:"AI講師と学ぶ",read:"AI発音指導",switchTarget:"学習言語を日本語に切り替えて練習",missing:"レッスンが見つかりません。",next:"次のレッスン",count:"課",passage:"読解文",answer:"解答例を見る"}
};
function localeKey(locale:string){return locale.startsWith("zh")?"zh":locale.startsWith("ja")?"ja":"en"}
function Lesson({lesson,locale}:{lesson:JapaneseLesson;locale:string}){
 const key=localeKey(locale),copy=words[key],navigate=useNavigate();
 const {t}=useTranslation("teacher",{keyPrefix:"learnStart"}),firstStep=lesson.id==="hira-1"&&lesson.group==="kana";
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const [selectedKana,setSelectedKana]=useState<string|null>(null);
 const {activeId,error,toggle}=useLessonPlayback(text=>speakLearningText(text,"ja"));
 function practice(){
  if(!ready)return;
  if(target!=="日文")useTeacherStore.getState().setTargetLanguage("日文");
  navigate("/teacher/live?intent=review&material=ja:"+encodeURIComponent(lesson.id));
 }
 const next=JAPANESE_LESSONS[JAPANESE_LESSONS.indexOf(lesson)+1];
 const play=(id:string,text:string,first=false)=><LessonSpeechButton active={activeId===id} label={copy.play+": "+text} stopLabel={copy.stop+": "+text} slowLabel={first?(activeId===id?copy.stop:t("kanaFirstPlay")):undefined} onClick={()=>void toggle(id,text)}/>;
 const kanaPractice=lesson.kana&&<div className="crew-course-warmup-list">
   {lesson.kana.split(" / ").map((row,index)=><div className="crew-course-warmup crew-kana-playback-row" key={index}><div className="crew-kana-playback-text" lang="ja">{row.split(" ").filter(Boolean).map((kana,i)=>{const id="kana-"+index+"-"+i;return <button key={i} type="button" className="btn secondary small crew-kana-character" aria-label={(activeId===id?copy.stop:copy.play)+": "+kana} aria-pressed={activeId===id} onClick={()=>{setSelectedKana(kana);void toggle(id,kana)}}>{kana}</button>})}</div>{play("kana-"+index,row)}</div>)}
   {selectedKana&&<Link className="btn secondary small" to="/teacher/pronunciation" state={{phrase:selectedKana,language:"ja"}}>{copy.read}: {selectedKana}</Link>}
  </div>;
 return <article className="crew-course-briefing-card crew-topic-material crew-japanese-study">
  <StudyRegionHelp/>
  {firstStep&&<KanaTouchChallenge locale={locale} activeId={activeId} toggle={toggle}/>}
  {firstStep&&<p className="crew-study-first-step" id="crew-kana-first-step">{t("kanaFirstStep")}</p>}
  {!firstStep&&<><p>{lesson.explanation[key]}</p>{kanaPractice}</>}
  <h2>{lesson.group==="reading"?copy.passage:copy.examples}</h2>
  <div className="crew-course-warmup-list">{lesson.examples.map(([jp,zh,en],index)=>{
   const content=<div className="crew-course-warmup" key={jp} data-first-example={firstStep&&index===0||undefined} aria-describedby={firstStep&&index===0?"crew-kana-first-step":undefined}>
    <div><strong lang="ja">{jp}</strong>{key!=="ja"&&(lesson.group==="reading"&&index===0?<details><summary>{key==="zh"?"查看中文翻譯":"Show English translation"}</summary><p>{key==="zh"?zh:en}</p></details>:<p>{key==="zh"?zh:en}</p>)}</div>
    <div className="actions crew-japanese-study-actions">{!jp.includes("→")&&play("example-"+index,jp,firstStep&&index===0)}{!jp.includes("→")&&<Link className="btn secondary small" to="/teacher/pronunciation" state={{phrase:jp,language:"ja"}}>{copy.read}</Link>}</div>
   </div>;
   return lesson.group==="reading"&&index>0?<details key={jp}><summary>{copy.answer}</summary>{content}</details>:content;
  })}</div>
  {firstStep&&<><p>{lesson.explanation[key]}</p>{kanaPractice}</>}
  {error&&<p role="status" className="meta">{copy.speakError}</p>}
  {ready&&<button type="button" className="btn primary crew-learning-full-cta" onClick={practice}>{target==="日文"?copy.teacher:copy.switchTarget}</button>}
  {next&&<Link className="btn secondary crew-learning-full-cta" to={root+"/"+next.id}>{copy.next}: {next.title[key]} <Arrow/></Link>}
 </article>;
}
export function JapaneseLessonsPage(){
 const {slug}=useParams(),{i18n}=useTranslation("teacher");
 const locale=i18n.resolvedLanguage||"en",key=localeKey(locale),copy=words[key];
 const lesson=JAPANESE_LESSONS.find(item=>item.id===slug);
 const group=groups.find(item=>item.id===slug);
 const marks=useManualStudyMarks("ja-lessons",lesson?.id??null);
 const shown=groups.filter(item=>!group||item.id===group.id);
 useEffect(()=>{window.scrollTo(0,0)},[slug]);
 const groupLessons=(id:JapaneseGroup)=>JAPANESE_LESSONS.filter(item=>item.group===id);
 return <div className="crew-learning-focus">
  <Link className="btn secondary small" to={slug?root:"/learn"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?copy.all:copy.back}</Link>
  <header className="crew-learning-page-heading"><h1>{lesson?lesson.title[key]:group?group[key]+" · "+groupLessons(group.id).length+" "+copy.count:copy.title}</h1>{!slug&&<p>{copy.intro}</p>}</header>
  {lesson?<><ManualStudyStatus marks={marks} id={lesson.id} locale={locale}/><Lesson key={lesson.id} lesson={lesson} locale={locale}/></>:slug&&!group?<p role="status">{copy.missing} <Link to={root}>{copy.all}</Link></p>:<>
   <ManualStudyFilter marks={marks} locale={locale}/>
   {shown.map(item=><section className="section" key={item.id}>{!group&&<h2>{item[key]} · {groupLessons(item.id).length} {copy.count}</h2>}
    <div className="crew-course-lessons">{groupLessons(item.id).filter(material=>marks.visible(material.id)).map((material,i)=><Link className="crew-course-lesson unlocked" to={root+"/"+material.id} key={material.id}>
     <span className="crew-course-lesson-index">{i+1}</span><span className="crew-course-lesson-copy"><strong>{material.title[key]}</strong><small lang="ja">{material.group==="reading"?material.examples[0][0].slice(0,30)+"…":material.examples[0][0]}</small><ManualStudyStatus marks={marks} id={material.id} locale={locale}/></span><Arrow/>
    </Link>)}</div>
   </section>)}
  </>}
 </div>;
}
