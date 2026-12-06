import {useEffect,useRef,useState} from "react";
import {Link,useNavigate,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {CHINESE_LESSONS,type ChineseLesson} from "./chineseLessons.mjs";
import {ManualStudyFilter,ManualStudyMark,ManualStudyStatus,useManualStudyMarks} from "./ManualStudyMarks";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {queueReviewFocus} from "./learningReview";
import "./learningFlow.css";

const root="/teacher/chinese";
const groups=[{id:"pinyin",zh:"拼音与发音",en:"Pinyin and pronunciation"},{id:"grammar",zh:"基础语法",en:"Basic grammar"},{id:"daily",zh:"日常会话",en:"Everyday conversation"},{id:"travel",zh:"旅游中文",en:"Travel Chinese"},{id:"vocab",zh:"汉字与词汇",en:"Characters and vocabulary"},{id:"reading",zh:"中文阅读",en:"Chinese reading"}] as const;
function Lesson({lesson,locale}:{lesson:ChineseLesson;locale:string}){
 const zh=locale.startsWith("zh"),native=useTeacherStore(s=>s.nativeLanguage),ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage),navigate=useNavigate();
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
 const next=CHINESE_LESSONS[CHINESE_LESSONS.indexOf(lesson)+1];
 return <article className="crew-course-briefing-card crew-topic-material">
  <p lang={zh?"zh-CN":"en"}>{lesson.explanation[zh?"zh":"en"]}</p>
  <label className="label"><input type="checkbox" checked={showPinyin} onChange={e=>setShowPinyin(e.target.checked)}/> {zh?"显示拼音":"Show pinyin"}</label>
  <h2>{zh?"练习例句":"Practice examples"}</h2>
  <div className="crew-course-warmup-list">{lesson.examples.map(([text,pinyin,en],index)=>{
   const item=<div className="crew-course-warmup" key={index}>
    <div><strong lang="zh-CN">{text}</strong>{showPinyin&&<p lang="zh-Latn">{pinyin}</p>}{(!zh||native!=="zh-CN")&&<p lang="en">{en}</p>}</div>
    <div className="actions"><button type="button" className="btn secondary small" disabled={playing} onClick={()=>void listen(text)}>{zh?"播放普通话":"Play Mandarin"}</button><button type="button" className="btn secondary small" disabled={playing} onClick={()=>void listen(text,true)}>{zh?"慢速":"Slow"}</button><Link className="btn secondary small" to="/teacher/pronunciation" state={{phrase:text,language:"zh"}}>{zh?"AI 朗读纠音":"AI pronunciation coach"}</Link></div>
   </div>;
   return lesson.group==="reading"&&index>0?<details key={index}><summary>{zh?"查看参考答案":"Show suggested answer"}</summary>{item}</details>:item;
  })}</div>
  {playing&&<button type="button" className="btn secondary small" onClick={stop}>{zh?"停止":"Stop"}</button>}
  {error&&<p role="status" className="meta">{zh?"当前设备无法播放普通话，可继续阅读或使用 AI 朗读纠音。":"Mandarin audio is unavailable on this device. You can still read or use the AI coach."}</p>}
  {ready&&<button type="button" className="btn primary crew-learning-full-cta" onClick={practice}>{target==="中文"?(zh?"跟 AI 老师练习":"Practice with AI teacher"):(zh?"切换为中文并练习":"Switch to Chinese and practice")}</button>}
  {next&&<Link className="btn secondary crew-learning-full-cta" to={root+"/"+next.id}>{zh?"下一课":"Next lesson"}: {next.title[zh?"zh":"en"]} <Arrow/></Link>}
 </article>;
}
export function ChineseLessonsPage(){
 const {slug}=useParams(),{i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),key=zh?"zh":"en";
 const marks=useManualStudyMarks("zh-lessons");
 const lesson=CHINESE_LESSONS.find(item=>item.id===slug),group=groups.find(item=>item.id===slug);
 const shown=groups.filter(g=>(!group||g.id===group.id)&&CHINESE_LESSONS.some(item=>item.group===g.id));
 useEffect(()=>{window.scrollTo(0,0)},[slug]);
 return <div className="crew-learning-focus">
  <Link className="btn secondary small" to={slug?root:"/learn"}><Arrow direction="left" className="crew-arrow--plain"/> {slug?(zh?"全部中文教材":"All Chinese lessons"):(zh?"返回学习":"Back to learning")}</Link>
  <header className="crew-learning-page-heading"><h1>{lesson?lesson.title[key]:group?group[key]:zh?"中文教材":"Chinese lessons"}</h1><p>{zh?"学习简体汉字、汉语拼音与普通话。先阅读、听示范，再开口练习。":"Study simplified characters, pinyin and Mandarin. Read, listen, then practice speaking."}</p></header>
  {lesson?<><ManualStudyMark marks={marks} id={lesson.id} locale={locale}/><Lesson key={lesson.id} lesson={lesson} locale={locale}/></>:slug&&!shown.length?<p role="status">{zh?"找不到教材。":"Lesson not found."} <Link to={root}>{zh?"全部中文教材":"All Chinese lessons"}</Link></p>:<>
   <ManualStudyFilter marks={marks} locale={locale}/>
   {shown.map(g=>{const items=CHINESE_LESSONS.filter(x=>x.group===g.id);return <section className="section" key={g.id}><h2>{g[key]} · {items.length} {zh?"课":"lessons"}</h2><div className="crew-course-lessons">{items.filter(x=>marks.visible(x.id)).map((item,i)=><Link className="crew-course-lesson unlocked" to={root+"/"+item.id} key={item.id}><span className="crew-course-lesson-index">{i+1}</span><span className="crew-course-lesson-copy"><strong>{item.title[key]}</strong><small lang="zh-CN">{item.examples[0][0].slice(0,36)}</small><ManualStudyStatus marks={marks} id={item.id} locale={locale}/></span><Arrow/></Link>)}</div></section>})}
  </>}
 </div>;
}
