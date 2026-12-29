import{lazy,Suspense,useEffect,useState}from"react";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{pictureCourse,pictureStory,recallStory}from"./pictureStoryCourse";
import{Icon}from"../components/Icon";
import"../pages/learnHub.css";
const KooloDuckBuddy=lazy(()=>import("../components/KooloDuckBuddy").then(m=>({default:m.KooloDuckBuddy})));
export default function PictureEnglishEntryCard({compactRow=false}:{compactRow?:boolean}){
 const{t,i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||i18n.language,{getNextPictureEnglishLesson,PICTURE_ENGLISH_LESSONS,readPictureEnglishProgress}=pictureCourse(locale),progress=readPictureEnglishProgress(),lesson=getNextPictureEnglishLesson(progress),zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko"),done=zh?`已打通 ${progress.completed.length}/${PICTURE_ENGLISH_LESSONS.length} 課`:ja?`${progress.completed.length}/${PICTURE_ENGLISH_LESSONS.length}課 完了`:ko?`${progress.completed.length}/${PICTURE_ENGLISH_LESSONS.length}과 완료`:`${progress.completed.length}/${PICTURE_ENGLISH_LESSONS.length} complete`,today=zh?"今天：":ja?"今日：":ko?"오늘: ":"Today: ",duckAction=progress.completed.length>0?"celebrate":"point";
 const [,refresh]=useState(0);
 useEffect(()=>{
  if(!compactRow)return;
  const resume=()=>{if(!document.hidden)refresh(n=>n+1)};
  document.addEventListener("visibilitychange",resume);
  window.addEventListener("pageshow",resume);
  return ()=>{
   document.removeEventListener("visibilitychange",resume);
   window.removeEventListener("pageshow",resume);
  };
 },[compactRow]);
 const recall=recallStory(progress);
 const previous=compactRow&&recall.id&&pictureStory(recall.id);
 return <><Link className={"learn-slim-path-card picture-english-entry"+(compactRow?" picture-english-entry-row":"")} to={"/teacher/course/picture-english?lesson="+lesson.id+"&mode=show"}>{compactRow?<Suspense fallback={<span className="learn-study-icon"><Icon name="sparkles"/></span>}><KooloDuckBuddy variant="badge" interactive={false} size={96} action={duckAction} actionNonce={progress.completed.length} locale={locale}/></Suspense>:<Suspense fallback={<img className="learn-slim-path-art picture-english-entry-thumb" src={"/images/picture-english/"+lesson.id+".webp"} alt="" loading="eager" decoding="async"/>}><KooloDuckBuddy variant="badge" interactive={false} size={64} action={duckAction} actionNonce={progress.completed.length} locale={locale}/></Suspense>}<span className="learn-slim-path-card-copy"><small>{today}{t("learnSlim.pictureTitle")}</small><strong>{lesson.word}</strong>
  <span className="picture-english-entry-progress" role="progressbar" aria-label={done} aria-valuemin={0} aria-valuemax={PICTURE_ENGLISH_LESSONS.length} aria-valuenow={progress.completed.length}><span style={{width:Math.min(100,progress.completed.length/PICTURE_ENGLISH_LESSONS.length*100)+"%"}}/></span><small>{done}</small></span>
  <span className="learn-slim-path-card-arrow" aria-hidden="true">▶</span></Link>
  {previous&&<StoryRecall key={previous.id+String(recall.yesterday)} yesterday={recall.yesterday} story={previous} locale={locale}/>}
 </>;
}

function StoryRecall({story,locale,yesterday}:{yesterday:boolean;story:NonNullable<ReturnType<typeof pictureStory>>;locale:string}){
 const [open,setOpen]=useState(false);
 const [choice,setChoice]=useState<number|null>(null);
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
 const label=yesterday
  ?(zh?"昨天學的，還記得嗎？":ja?"昨日の復習":ko?"어제 배운 내용 복습":"Review yesterday’s lesson")
  :zh?"還記得嗎？":ja?"覚えている？":ko?"기억나나요?":"Remember this?";
 const correct=choice===story.answer;
 const feedback=correct?(zh?"答對了！":ja?"正解！":ko?"정답이에요!":"Correct!"):(zh?"再試一次":ja?"もう一度":ko?"다시 시도해 보세요":"Try again");
 return <div className="tips-recall">
  <button type="button" aria-expanded={open} onClick={()=>{setOpen(!open);setChoice(null)}}>
   {label} {zh?story.titleZh:story.titleEn}<span aria-hidden="true">{open?"−":"+"}</span>
  </button>
  {open&&<fieldset>
   <legend>{zh?story.questionZh:story.question}</legend>
   <div>{story.examples.map(([phrase],i)=><button type="button" key={phrase} lang="en" aria-pressed={choice===i} onClick={()=>setChoice(i)}>{phrase}</button>)}</div>
   <p role="status">{choice!==null&&feedback} {correct&&<span lang="en">{story.examples[story.answer][1]}</span>}</p>
  </fieldset>}
 </div>;
}
