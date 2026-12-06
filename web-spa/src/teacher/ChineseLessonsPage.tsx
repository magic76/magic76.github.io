import {useEffect,useRef,useState} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {CHINESE_LESSONS,type ChineseLesson,type ChineseGroup} from "./chineseLessons.mjs";
import {chineseLessonCopy,chineseMaterialLanguage,chineseLearningOrder,chineseGroupOrder,type ChineseMaterialLanguage} from "./chineseLessonCopy.mjs";
import {detectNativeLanguage} from "./teacherLocale";
import {ManualStudyFilter,ManualStudyMark,ManualStudyStatus,useManualStudyMarks} from "./ManualStudyMarks";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {queueReviewFocus} from "./learningReview";
import "./learningFlow.css";

const root="/teacher/chinese";
const groupNames:Record<ChineseGroup,Record<ChineseMaterialLanguage,string>>={
 pinyin:{"zh-TW":"拼音與發音","zh-CN":"拼音与发音",ja:"ピンインと発音",en:"Pinyin and pronunciation"},
 daily:{"zh-TW":"日常中文會話","zh-CN":"日常中文会话",ja:"日常中国語会話",en:"Everyday conversation"},
 grammar:{"zh-TW":"中文句型與文法","zh-CN":"中文句型与语法",ja:"中国語の文型と文法",en:"Chinese sentence patterns"},
 travel:{"zh-TW":"旅遊中文","zh-CN":"旅游中文",ja:"旅行中国語",en:"Travel Chinese"},
 vocab:{"zh-TW":"漢字與詞彙","zh-CN":"汉字与词汇",ja:"漢字と語彙",en:"Characters and vocabulary"},
 reading:{"zh-TW":"中文閱讀","zh-CN":"中文阅读",ja:"中国語読解",en:"Chinese reading"}
};
const uiCopy={
 "zh-TW":{all:"全部中文教材",back:"返回學習",title:"中文教材",intro:"學習簡體漢字、漢語拼音與普通話。先閱讀、聽示範，再開口練習。",pinyin:"顯示拼音",examples:"練習例句",play:"播放普通話",slow:"慢速",coach:"AI 朗讀糾音",answer:"查看參考答案",stop:"停止",error:"目前裝置無法播放普通話，可繼續閱讀或使用 AI 朗讀糾音。",practice:"跟 AI 老師練習",switchPractice:"切換為中文並練習",next:"下一課",missing:"找不到教材。",count:"堂課",advanced:"進階句型 · 建議完成基礎後練習",fallback:"目前以英文提供教材講解。"},
 "zh-CN":{all:"全部中文教材",back:"返回学习",title:"中文教材",intro:"学习简体汉字、汉语拼音与普通话。先阅读、听示范，再开口练习。",pinyin:"显示拼音",examples:"练习例句",play:"播放普通话",slow:"慢速",coach:"AI 朗读纠音",answer:"查看参考答案",stop:"停止",error:"当前设备无法播放普通话，可继续阅读或使用 AI 朗读纠音。",practice:"跟 AI 老师练习",switchPractice:"切换为中文并练习",next:"下一课",missing:"找不到教材。",count:"课",advanced:"进阶句型 · 建议完成基础后练习",fallback:"目前以英文提供教材讲解。"},
 ja:{all:"中国語教材一覧",back:"学習に戻る",title:"中国語教材",intro:"簡体字、ピンイン、普通話を学びます。読んで、聞いて、話してみましょう。",pinyin:"ピンインを表示",examples:"練習例文",play:"普通話を再生",slow:"ゆっくり",coach:"AI 発音練習",answer:"解答例を見る",stop:"停止",error:"この端末では音声を再生できません。読解や AI 発音練習は利用できます。",practice:"AI 先生と練習",switchPractice:"中国語に切り替えて練習",next:"次のレッスン",missing:"教材が見つかりません。",count:"レッスン",advanced:"応用文型 · 基礎を学んだ後に練習",fallback:"教材の解説は現在英語で提供しています。"},
 en:{all:"All Chinese lessons",back:"Back to learning",title:"Chinese lessons",intro:"Study simplified characters, pinyin and Mandarin. Read, listen, then practice speaking.",pinyin:"Show pinyin",examples:"Practice examples",play:"Play Mandarin",slow:"Slow",coach:"AI pronunciation coach",answer:"Show suggested answer",stop:"Stop",error:"Mandarin audio is unavailable on this device. You can still read or use the AI coach.",practice:"Practice with AI teacher",switchPractice:"Switch to Chinese and practice",next:"Next lesson",missing:"Lesson not found.",count:"lessons",advanced:"More advanced patterns · practice after the basics",fallback:"Lesson explanations are currently available in English."}
};
type Copy=typeof uiCopy.en;
function preview(value:string,limit:number){return value.length>limit?value.slice(0,limit)+"…":value}
function Lesson({lesson,language,ui}:{lesson:ChineseLesson;language:ChineseMaterialLanguage;ui:Copy}){
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage),navigate=useNavigate();
 const copy=chineseLessonCopy(lesson,language);
 const [showPinyin,setShowPinyin]=useState(true),[playing,setPlaying]=useState(false),[error,setError]=useState(false);
 const generation=useRef(0),owned=useRef(false);
 useEffect(()=>()=>{generation.current++;if(owned.current)stopLearningSpeech()},[]);
 async function listen(text:string,slow=false){
  const token=++generation.current;owned.current=true;setPlaying(true);setError(false);
  try{await speakLearningText(text,"zh-CN",{speed:slow?"slow":"normal"})}catch{if(generation.current===token)setError(true)}
  finally{if(generation.current===token){owned.current=false;setPlaying(false)}}
 }
 function stop(){generation.current++;if(owned.current)stopLearningSpeech();owned.current=false;setPlaying(false)}
 function practice(){
  if(!ready)return;
  if(target!=="中文")useTeacherStore.getState().setTargetLanguage("中文");
  queueReviewFocus("中文","Practice mainland Mandarin and simplified characters; correct tones. "+lesson.title.en+": "+lesson.examples.map(e=>e[0]).join(" / "));
  navigate("/teacher/live?intent=review");
 }
 const ordered=chineseLearningOrder(CHINESE_LESSONS),next=ordered[ordered.indexOf(lesson)+1];
 return <article className="crew-course-briefing-card crew-topic-material">
  <p lang={language}>{copy.explanation}</p>
  <label className="label"><input type="checkbox" checked={showPinyin} onChange={e=>setShowPinyin(e.target.checked)}/> {ui.pinyin}</label>
  <h2>{ui.examples}</h2>
  <div className="crew-course-warmup-list">{lesson.examples.map(([text,pinyin],index)=>{
   const item=<div className="crew-course-warmup" key={index}>
    <div><strong lang="zh-CN">{text}</strong>{showPinyin&&<p lang="zh-Latn">{pinyin}</p>}{language!=="zh-CN"&&<p lang={language}>{copy.glosses[index]}</p>}</div>
    <div className="actions"><button type="button" className="btn secondary small" disabled={playing} onClick={()=>void listen(text)}>{ui.play}</button><button type="button" className="btn secondary small" disabled={playing} onClick={()=>void listen(text,true)}>{ui.slow}</button><Link className="btn secondary small" to="/teacher/pronunciation" state={{phrase:text,language:"zh"}}>{ui.coach}</Link></div>
   </div>;
   return lesson.group==="reading"&&index>0?<details key={index}><summary>{ui.answer}</summary>{item}</details>:item;
  })}</div>
  {playing&&<button type="button" className="btn secondary small" onClick={stop}>{ui.stop}</button>}
  {error&&<p role="status" className="meta">{ui.error}</p>}
  {ready&&<button type="button" className="btn primary crew-learning-full-cta" onClick={practice}>{target==="中文"?ui.practice:ui.switchPractice}</button>}
  {next&&<Link className="btn secondary crew-learning-full-cta" to={root+"/"+next.id}>{ui.next}: <span lang={language}>{chineseLessonCopy(next,language).title}</span> <Arrow/></Link>}
 </article>;
}
export function ChineseLessonsPage(){
 const {slug}=useParams(),{i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en";
 const native=useTeacherStore(s=>s.nativeLanguage),ready=useClientReady();
 const uiLanguage=chineseMaterialLanguage(detectNativeLanguage(locale)),ui=uiCopy[uiLanguage];
 const preferred=ready?native:detectNativeLanguage(locale),language=chineseMaterialLanguage(preferred);
 const marks=useManualStudyMarks("zh-lessons");
 const lesson=CHINESE_LESSONS.find(item=>item.id===slug),group=chineseGroupOrder.find(item=>item===slug);
 const shown=chineseGroupOrder.filter(g=>(!group||g===group)&&CHINESE_LESSONS.some(item=>item.group===g));
 useEffect(()=>{window.scrollTo(0,0)},[slug]);
 const renderLessons=(items:ChineseLesson[],offset=0)=><div className="crew-course-lessons">{items.map((item,i)=>{
  if(!marks.visible(item.id))return null;
  const copy=chineseLessonCopy(item,language),[example,pinyin]=item.examples[0];
  return <Link className="crew-course-lesson unlocked" to={root+"/"+item.id} key={item.id}>
   <span className="crew-course-lesson-index">{i+1+offset}</span>
   <span className="crew-course-lesson-copy">
    <strong lang={language}>{copy.title}</strong>
    <small lang="zh-CN">{preview(example,36)}</small>
    <small lang="zh-Latn">{preview(pinyin,72)}</small>
    {language!=="zh-CN"&&<small lang={language}>{preview(copy.glosses[0],90)}</small>}
    <ManualStudyStatus marks={marks} id={item.id} locale={locale}/>
   </span><Arrow/>
  </Link>
 })}</div>;
 return <div className="crew-learning-focus">
  <Link className="btn secondary small" to={slug?root:"/learn"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?ui.all:ui.back}</Link>
  <header className="crew-learning-page-heading"><h1 lang={lesson||group?language:uiLanguage}>{lesson?chineseLessonCopy(lesson,language).title:group?groupNames[group][language]:ui.title}</h1><p>{ui.intro}</p>{preferred!==language&&<p className="meta" role="note">{ui.fallback}</p>}</header>
  {lesson?<>{lesson.id==="ba"&&<p className="meta">{ui.advanced}</p>}<ManualStudyMark marks={marks} id={lesson.id} locale={locale}/><Lesson key={lesson.id} lesson={lesson} language={language} ui={ui}/></>:slug&&!group?<p role="status">{ui.missing} <Link to={root}>{ui.all}</Link></p>:<>
   <ManualStudyFilter marks={marks} locale={locale}/>
   {shown.map(g=>{const items=CHINESE_LESSONS.filter(x=>x.group===g&&x.id!=="ba");return <section className="section" key={g}><h2><span lang={language}>{groupNames[g][language]}</span> · {items.length} {ui.count}</h2>{renderLessons(items)}</section>})}
   {(!group||group==="grammar")&&<section className="section"><h2>{ui.advanced}</h2>{renderLessons(CHINESE_LESSONS.filter(x=>x.id==="ba"),11)}</section>}
  </>}
 </div>;
}
