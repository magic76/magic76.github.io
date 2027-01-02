import {useEffect,useState} from "react";
import {primeLearningMedia} from "./learningMedia";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {pictureCourse,pictureStory,recallStory} from "./pictureStoryCourse";
import type {PictureStory} from "./pictureStoryData";
import {loadStorySubtitles,storyQuickQuizLines} from "./pictureStorySubtitles";
import {useDuckOutfit,type DuckOutfitId} from "./duckWardrobe";
import {Icon} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";
import "../pages/learnHub.css";

type LearnDuckPose="point"|"think"|"celebrate";
function LearnDuckBadge({outfit,pose,size}:{outfit:DuckOutfitId|null;pose:LearnDuckPose;size:number}){
 return outfit?
  <img className="tips-duck-badge" src={`/images/duck-learn/${outfit}-${pose}.webp`} width={size} height={size} alt="" decoding="async"/>:
  <span className="tips-duck-badge" style={{width:size,height:size}} aria-hidden="true"/>;
}

export default function PictureEnglishEntryCard({compactRow=false}:{compactRow?:boolean}){
 const {t,i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||i18n.language;
 const {getNextPictureEnglishLesson,PICTURE_ENGLISH_LESSONS,readPictureEnglishProgress}=pictureCourse(locale);
 const ready=useClientReady();
 const [duckOutfit]=useDuckOutfit();
 const outfit=ready?duckOutfit:null;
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
 const progress=ready?readPictureEnglishProgress():{completed:[],last:""};
 const lesson=getNextPictureEnglishLesson(progress);
 const recall=recallStory(progress);
 const previous=compactRow&&recall.id&&recall.id!==lesson.id&&pictureStory(recall.id);
 const count=progress.completed.length,total=PICTURE_ENGLISH_LESSONS.length;
 const done=locale==="zh-TW"?`已打通 ${count}/${total} 課`:`${count} / ${total}`;
 const today=locale==="zh-TW"?"今天：":locale==="zh-CN"?"今天：":locale==="ja"?"今日：":locale==="ko"?"오늘: ":locale==="en"?"Today: ":"";
 const href="/teacher/course/picture-english?lesson="+lesson.id+"&mode=show";
 const story=compactRow&&pictureStory(lesson.id);
 return <>
  <Link className={"learn-slim-path-card picture-english-entry"+(compactRow?" picture-english-entry-row":"")} to={href} onClick={primeLearningMedia}>
   {!compactRow&&<LearnDuckBadge outfit={outfit} pose={count?"celebrate":"point"} size={64}/>}
   <span className="learn-slim-path-card-copy">
    <small>{today}{t("learnSlim.pictureTitle")}</small>
    <strong lang={locale.startsWith("zh")?locale:"en"}>{lesson.word}</strong>
    <span className="picture-english-entry-progress" role="progressbar" aria-label={done} aria-valuemin={0} aria-valuemax={total} aria-valuenow={count}><span style={{width:count/total*100+"%"}}/></span>
    <small>{count}/{total}</small>
   </span>
   <span className="learn-slim-path-card-arrow">{compactRow&&t("lesson:quickLesson.watchLesson")}<span aria-hidden="true">▶</span></span>
  </Link>
  {story&&<StoryQuestion key={story.id+locale} story={story} locale={locale} outfit={outfit}/>}
  {previous&&<StoryRecall key={previous.id+locale+recall.yesterday} yesterday={recall.yesterday} story={previous} locale={locale}/>}
 </>;
}

type StoryProps={story:PictureStory;locale:string};
function StoryRecall({story,locale,yesterday}:StoryProps&{yesterday:boolean}){
 const {t}=useTranslation("teacher");
 const [open,setOpen]=useState(false);
 return <div className="tips-recall">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
   {t(yesterday?"lesson:quickLesson.yesterdayRecall":"lesson:quickLesson.recall")} {locale.startsWith("zh")?story.titleZh:story.titleEn}
   <span aria-hidden="true">{open?"−":"+"}</span>
  </button>
  {open&&<fieldset><legend>{locale.startsWith("zh")?story.titleZh:story.titleEn}</legend>
   <StoryQuestion story={story} locale={locale} review/>
  </fieldset>}
 </div>;
}

// A guess is a preview, never a course completion. Reuse the episode's own
// question, example order, answer and subtitle track in both modes.
function StoryQuestion({story,locale,review=false,outfit=null}:StoryProps&{review?:boolean;outfit?:DuckOutfitId|null}){
 const {t}=useTranslation("teacher");
 const [choice,setChoice]=useState<number|null>(null);
 const [lines,setLines]=useState<string[]>();
 useEffect(()=>{
  let active=true;
  loadStorySubtitles(locale)?.then(rows=>{if(active)setLines(storyQuickQuizLines(story.id,rows[story.id]))});
  return ()=>{active=false};
 },[locale,story.id]);
 const zh=locale.startsWith("zh");
 const correct=choice===story.answer;
 const picked=choice===null?null:story.examples[choice];
 const question=lines?.[4]||(zh?story.questionZh:story.question);
 return <div className="tips-question" data-result={choice===null?"waiting":correct?"correct":"retry"}>
  <div className="tips-prompt">
   {!review&&<LearnDuckBadge outfit={outfit} pose={choice===null?"point":correct?"celebrate":"think"} size={88}/>}
   <strong lang={lines||zh?locale:"en"}>{question}</strong>
  </div>
  <div className="tips-options" role="group" aria-label={question}>
   {story.examples.map(([phrase],i)=><button type="button" key={phrase} lang="en" aria-pressed={choice===i} onClick={()=>setChoice(i)}>{phrase}</button>)}
  </div>
  <div role="status" aria-atomic="true">
   {picked&&choice!==null&&<div className="tips-feedback">
    <strong>{t(correct?"lesson:quickLesson.correct":"lesson:quickLesson.tryAgain")}</strong>
    {correct&&<span lang="en">{picked[1]}</span>}
    {!correct&&<em lang="en">{picked[1]}</em>}
    <small>{correct?(lines?.[5]||(zh?story.recapZh:story.recap)):(lines?.[choice+1]||(zh?picked[2]:null))}</small>
   </div>}
  </div>
  {correct&&<Link className="tips-speak" to="/teacher/live" state={{pictureEnglishId:story.id,confirmVoiceStart:true}}><Icon name="mic"/>{t("lesson:quickLesson.practiceLine")}</Link>}
 </div>;
}
