import{useEffect,useState}from"react";
import{primeLearningMedia}from"../teacher/learningMedia";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{ensureTeacherServices}from"../lib/runtime";
import type{TeacherHomeLesson}from"../teacher/CurrentTeacherCard";
type Fallback={kind:"textbook";title:string;page:number;total:number}|{kind:"picture";href:string}|{kind:"level";band:"A1"|"A2"|"B1"|"B2";href:string}|{kind:"free"};
export function LearnSlimPrimaryAction({personalized,hasAssessment,pending,target}:{personalized:TeacherHomeLesson|null;hasAssessment:boolean;pending:boolean;target:string}){
 const{t,i18n}=useTranslation("teacher"),{t:lesson}=useTranslation("lesson");
 const[fallback,setFallback]=useState<Fallback>({kind:"free"});
 useEffect(()=>{let active=true;void(async()=>{
  try{const{readEnglishLevelResult}=await import("../teacher/englishLevelResultStore"),assessment=readEnglishLevelResult();if(active&&assessment){const lessonId={A1:"grammar_a1_be",A2:"grammar_a2_past",B1:"grammar_b1_perfect-past",B2:"grammar_b2_complex"}[assessment.band];setFallback({kind:"level",band:assessment.band,href:"/teacher/course/grammar?briefing="+lessonId+"&level="+assessment.band});return}}catch{/* An unfinished level check is optional device-local progress. */}
  try{await ensureTeacherServices();const last=await window.CrewTextbookStore?.last();if(active&&last?.images?.length){setFallback({kind:"textbook",title:last.plan?.title||lesson("textbook.title"),page:(last.currentPage||0)+1,total:last.images.length});return}}catch{/* Textbook resume is optional device-local state. */}
  if(!active)return;
  if(target==="英文"){const{pictureCourse}=await import("../teacher/pictureStoryCourse");const{getNextPictureEnglishLesson,readPictureEnglishProgress}=pictureCourse(i18n.resolvedLanguage||i18n.language);const next=getNextPictureEnglishLesson(readPictureEnglishProgress());if(active){setFallback({kind:"picture",href:"/teacher/course/picture-english?lesson="+next.id+"&mode=show"});return}}
  setFallback({kind:"free"});
 })();return()=>{active=false}},[lesson,target,i18n,i18n.resolvedLanguage]);
 if(pending)return <section className="learn-slim-primary" aria-live="polite"><p>{t("learnSlim.loading")}</p><button className="crew-learn-teacher-start" type="button" disabled>{t("learnSlim.loading")}</button></section>;
 let href="/teacher/live?intent=continue",label=t("learnSlim.freeLabel"),reason=t("learnSlim.freeReason");
 if(hasAssessment&&personalized){href=personalized.href;label=t("learnSlim.planLabel");reason=t("learnSlim.planReason",{title:personalized.title})}
 else if(fallback.kind==="level"){href=fallback.href;label=t("learnSlim.levelPlanLabel",{band:fallback.band});reason=t("learnSlim.levelPlanReason",{band:fallback.band})}
 else if(fallback.kind==="textbook"){href="/teacher/textbook?entry=resume";label=lesson("textbook.resume");reason=t("learnSlim.textbookReason",{title:fallback.title,page:fallback.page,total:fallback.total})}
 else if(fallback.kind==="picture"){href=fallback.href;label=t("learnSlim.pictureTitle");reason=t("learnSlim.pictureReason")}
 return <section className="learn-slim-primary"><p>{reason}</p><Link className="crew-learn-teacher-start" to={href} onClick={href.includes("/teacher/course/picture-english")?primeLearningMedia:undefined}>{label}</Link></section>;
}
