import {Arrow} from "../components/Arrow";
import {CourseTrackIcon} from "./CourseTrackIcon";
import {lazy,Suspense,useEffect,useMemo,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link,Navigate,useLocation,useNavigate,useParams,useSearchParams} from "react-router-dom";
import {COURSE_TRACKS,COURSE_UNITS,COURSE_LESSONS,courseLesson,lessonsForUnit,unitsForTrack,type CourseLesson,type CourseTrack,type CourseUnit} from "./courseCatalog";
import {courseDisplayTitle,courseDisplayDescription,courseDisplayMission} from "./courseLocale";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {COURSE_SEO_TITLES} from "./courseSeoTitles";
import {bestNextLesson,completedLessons,lessonCompleted,lessonProgress,lessonUnlocked,nextUnlockedLesson,textLessonCompleted,totalStars} from "./courseProgress";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {useManualStudyMarks,ManualStudyStatus} from "./ManualStudyMarks";
import {localizedNativeName} from "./teacherLocale";
import {neutralCourseCopy} from "./teacherLanguageUx";
import "./learningFlow.css";

const CourseBriefing=lazy(()=>import("./CourseBriefing").then(m=>({default:m.CourseBriefing})));
const FreeGrammarPanel=lazy(()=>import("./FreeGrammarPanel").then(m=>({default:m.FreeGrammarPanel})));
const PictureEnglishPage=lazy(()=>import("./PictureEnglishPage"));

const TRACK_KEY="crew_teacher_course_track";
function storedTrack():string{
 try{return localStorage.getItem(TRACK_KEY)||bestNextLesson()?.trackId||COURSE_TRACKS[0].id}catch{return bestNextLesson()?.trackId||COURSE_TRACKS[0].id}
}

export function CoursePage(){
 const {t,i18n}=useTranslation("teacher");
 const {t:tLesson}=useTranslation("lesson");
 const locale=i18n.resolvedLanguage||"en";
 const english=locale==="en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const ready=useClientReady(),storedTarget=useTeacherStore(s=>s.targetLanguage),native=useTeacherStore(s=>s.nativeLanguage);
 const target=ready?storedTarget:"英文",otherLanguage=target!=="英文";
 const learnerName=t("friends:languages."+target,{defaultValue:target});
 const [params]=useSearchParams();const {slug}=useParams();const navigate=useNavigate();const location=useLocation();
 const portalMode=readPortalMode(location.state),journey=portalState(portalMode);
 const pathTrack=COURSE_TRACKS.find(item=>item.id===slug);
 const requested=courseLesson(params.get("lesson")||"");
 const briefing=courseLesson(params.get("briefing")||"");
 const reading=useManualStudyMarks("en-course-reading",ready&&!otherLanguage?briefing?.id??null:null);
 const[trackId,setTrackId]=useState(()=>requested?.trackId||briefing?.trackId||pathTrack?.id||storedTrack());
 const visibleTracks=COURSE_TRACKS.filter(item=>!item.englishOnly||!otherLanguage);
 const track=visibleTracks.find(item=>item.id===trackId)||visibleTracks[0];
 useEffect(()=>{if(pathTrack?.id)setTrackId(current=>current===pathTrack.id?current:pathTrack.id)},[pathTrack?.id]);
 useEffect(()=>{if(pathTrack){const entry=COURSE_SEO_TITLES[pathTrack.id];document.title=neutralCourseCopy(locale.startsWith("ja")?courseDisplayTitle(pathTrack,locale)+" | Koolo Teacher":entry?(english?entry.en:entry.zh):courseDisplayTitle(pathTrack,locale)+" | Koolo Teacher",locale,target)}},[pathTrack?.id,locale,target]);
 const units=useMemo(()=>unitsForTrack(track.id),[track.id]);
 const next=nextUnlockedLesson(track.id);
 const completed=completedLessons(track.id);
 const total=units.reduce((n,u)=>n+lessonsForUnit(u.id).length,0);
 const featuredUnit=requested?.trackId===track.id?requested.unitId:next?.unitId||units[0]?.id;
 const[expandedUnits,setExpandedUnits]=useState<string[]>(()=>featuredUnit?[featuredUnit]:[]);
 // A bookmark points to a specific lesson and must open the correct track/unit.
 useEffect(()=>{
  if(requested?.trackId&&requested.trackId!==trackId)setTrackId(requested.trackId);
 },[requested?.id]);
 useEffect(()=>{
  const focus=requested?.trackId===track.id?requested.unitId:next?.unitId||units[0]?.id;
  setExpandedUnits(focus?[focus]:[]);
 },[track.id,requested?.id]);
 // A deep link must reveal the bookmarked lesson, not just switch tracks.
 useEffect(()=>{
  if(!requested||requested.trackId!==track.id)return;
  const timer=window.setTimeout(()=>{
   document.querySelector(".crew-course-lesson.highlighted")?.scrollIntoView({block:"center",behavior:"auto"});
  },120);
  return()=>window.clearTimeout(timer);
 },[track.id,requested?.id]);

 function chooseTrack(id:string){
  if(id===track.id)return;
  setTrackId(id);navigate("/teacher/course/"+id,{state:journey});
  try{localStorage.setItem(TRACK_KEY,id)}catch{/* Optional local preference. */}
 }
 const title=(item:CourseTrack|CourseUnit|CourseLesson)=>neutralCourseCopy(courseDisplayTitle(item,locale),locale,target);
 const description=(item:CourseTrack|CourseUnit|CourseLesson)=>neutralCourseCopy(courseDisplayDescription(item,locale),locale,target);
 const route=(id:string)=>"/teacher/course/"+track.id+"?briefing="+encodeURIComponent(id);
 // Unknown course URLs must not silently show a previously stored track.
 if(ready&&otherLanguage&&(pathTrack?.englishOnly||requested?.specialty||briefing?.specialty))return <Navigate to="/learn" replace/>;
 if(slug==="picture-english")return <PictureEnglishPage/>;
 if(slug&&!pathTrack)return <Navigate to={"/teacher/course"+location.search} replace/>;
 // Valid catalog lessons are freely selectable; language gates above remain.
 if(briefing&&lessonUnlocked(briefing.id))return <CourseBriefing lesson={briefing}/>;
 if(slug==="grammar"&&params.has("study"))return <FreeGrammarPanel locale={locale} selectedId={params.get("study")||""}/>;

 return <div className="crew-learning-focus crew-course-focus">
  {portalMode&&<Link className="btn secondary small" to="/" state={journey}><Arrow direction="left" className="crew-arrow--plain"/> {t("common:nav.home")}</Link>}
  <header className="crew-learning-page-heading">
   <span className="kicker">{t("course.kicker")}</span>
   <h1>{pathTrack?title(track):t("course.title")}</h1>
   <p>{track.id==="grammar"&&!otherLanguage?(zh?"從下一堂開始，或自行選課。下方另有依程度分類的延伸練習。":ja?"次のレッスンから始めるか、好きなレッスンを選べます。レベル別の追加練習もあります。":"Start with the next lesson or choose your own. Extra practice is grouped by level below."):t("course.intro",{tracks:visibleTracks.length,units:COURSE_UNITS.filter(u=>visibleTracks.some(track=>track.id===u.trackId)).length,lessons:COURSE_LESSONS.filter(l=>visibleTracks.some(track=>track.id===l.trackId)).length})}</p>
   {otherLanguage&&<p className="crew-course-language-note" role="note">{t("course.materialNotice",{language:learnerName,native:localizedNativeName(native,locale)})}</p>}
  </header>
  <section className="crew-course-resume" aria-label={t("course.nextLesson")}>
   <span className="kicker">{next?t("course.nextLesson"):t("course.trackComplete")}</span>
   <div className="crew-course-resume-header">
    <div>
     <h2>{next?title(next):title(track)}</h2>
     <p>{next?description(next):t("course.trackCompleteDesc")}</p>
    </div>
    <span className="crew-course-progress-pill">{title(track)} · {tLesson("learnToday.trackProgress",{done:completed,total})}</span>
   </div>
   {next&&<>
    <div className="crew-course-mission-summary">
     {next.missions.map((m,index)=><span key={m.titleZh}>{index+1}. {courseDisplayMission(next,index,locale)}</span>)}
    </div>
    <Link to={route(next.id)} state={journey} className="btn primary crew-learning-full-cta">{t("course.continue")} <Arrow/></Link>
   </>}
  </section>

  <section className="crew-course-selector" aria-label={t("course.selectTrack")}>
   <h2>{t("course.selectTrack")}</h2>
   <div className="crew-course-track-tabs" role="group" aria-label={t("course.selectTrack")}>
    {visibleTracks.map(item=><button key={item.id} type="button" onClick={()=>chooseTrack(item.id)}
     className={item.id===track.id?"active":""} aria-pressed={item.id===track.id}>
     <span aria-hidden="true"><CourseTrackIcon id={item.id}/></span>
     <strong>{title(item)}</strong>
     <small>{tLesson("learnToday.trackProgress",{done:completedLessons(item.id),total:unitsForTrack(item.id).reduce((n,u)=>n+lessonsForUnit(u.id).length,0)})}</small>
    </button>)}
   </div>
  </section>

  <section className="crew-course-map" aria-label={t("course.courseMap")}>
   <div className="crew-course-map-heading">
    <div><h2>{track.id==="grammar"&&!otherLanguage?(zh?"文法課程 · "+total+" 堂":ja?"文法レッスン · "+total+" 課":"Grammar · "+total+" lessons"):title(track)}</h2><p>{description(track)}</p></div>
    <span>★ {totalStars()}</span>
   </div>
   <div className="progress-track" role="progressbar" aria-label={t("course.progress")}
    aria-valuenow={completed} aria-valuemin={0} aria-valuemax={total}>
    <div className="progress-fill" style={{width:(total?completed/total*100:0)+"%"}}/>
   </div>
   {units.map((unit,ui)=>{
    const lessons=lessonsForUnit(unit.id);
    const count=lessons.filter(lesson=>lessonCompleted(lesson.id)).length;
    return <details className="crew-course-unit" key={unit.id} open={expandedUnits.includes(unit.id)}
     onToggle={event=>{
      const opened=event.currentTarget.open;
      setExpandedUnits(previous=>opened
       ?previous.includes(unit.id)?previous:[...previous,unit.id]
       :previous.filter(id=>id!==unit.id));
     }}>
     <summary>
      <span className="crew-course-unit-number">{ui+1}</span>
      <span className="crew-course-unit-title"><strong>{title(unit)}</strong><small>{count} / {lessons.length} · {description(unit)}</small></span>
      <Arrow direction="down" className="crew-course-unit-chevron crew-arrow--plain"/>
     </summary>
     <div className="crew-course-lessons">
      {lessons.map((lesson,li)=>{
       const progress=lessonProgress(lesson.id),textDone=textLessonCompleted(lesson.id),finished=progress.completed||textDone;
       const unlocked=lessonUnlocked(lesson.id);
       const isNext=next?.id===lesson.id;
       const inner=<>
        <span className="crew-course-lesson-index">{finished?"✓":unlocked?li+1:<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={zh?"尚未解鎖":ja?"未解放":"Locked"}><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>}</span>
        <span className="crew-course-lesson-copy">
         <strong>{title(lesson)}</strong>
         <small>{description(lesson)}</small>
         {!otherLanguage&&<ManualStudyStatus marks={reading} id={lesson.id} locale={locale}/>}
         {progress.completed&&(progress.stars>0?<em>★ {progress.stars} · {t("course.best",{score:progress.bestScore})}</em>:<em className="crew-course-text-badge">{zh?"已口說練習":ja?"発話練習済み":"Speaking practiced"}</em>)}
         {!lesson.specialty&&!progress.completed&&reading.ready&&!otherLanguage&&<small>{zh?"未口說練習":ja?"発話練習前":"Not yet speaking practiced"}</small>}
          {textDone&&<em className="crew-course-text-badge">{tLesson("live.textCourseBadge")}</em>}
        </span>
        <span className="crew-course-lesson-action" aria-hidden="true">{unlocked?<Arrow/>:"·"}</span>
       </>;
       const className="crew-course-lesson "+(finished?"completed":unlocked?"unlocked":"locked")+(textDone?" text-completed":"")+(isNext?" is-next":"")+(requested?.id===lesson.id?" highlighted":"");
       return unlocked
        ?<Link key={lesson.id} to={route(lesson.id)} state={journey} className={className} aria-label={title(lesson)+" · "+(finished?t("course.review"):t("course.start"))}>{inner}</Link>
        :<div key={lesson.id} className={className} aria-disabled="true">{inner}</div>;
      })}
     </div>
    </details>;
   })}
  </section>
  {track.id==="grammar"&&!otherLanguage&&<><section className="crew-course-map crew-grammar-extension"><h2>{zh?"文法參考與練習":ja?"文法の参考・練習":"Grammar reference and practice"}</h2><div className="actions"><Link className="btn secondary small" to="/teacher/irregular-verbs">{zh?"不規則動詞":ja?"不規則動詞":"Irregular verbs"}</Link><Link className="btn secondary small" to="/teacher/english-tools?group=prepositions">{zh?"介系詞":ja?"前置詞":"Prepositions"}</Link><Link className="btn secondary small" to="/teacher/english-tools?group=mistakes">{zh?"常見錯誤":ja?"よくある間違い":"Common mistakes"}</Link></div></section><Suspense fallback={null}><FreeGrammarPanel locale={locale}/></Suspense></>}
 </div>;
}
