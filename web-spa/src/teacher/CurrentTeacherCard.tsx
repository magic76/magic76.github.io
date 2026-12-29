import {Arrow} from "../components/Arrow";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {lazy,Suspense,useEffect,useState,type ReactNode} from "react";
import {Icon} from "../components/Icon";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {QuickDialog} from "../components/QuickDialog";
import {useAssessmentAccount} from "./useAssessmentAccount";
import {getAssessmentMemberId} from "../lib/accountSession";
import {personalMemoryEnabled,getPersonalMemoryEpoch} from "./studentMemory";
import {checkpointScope,readCheckpoint} from "../live/callCheckpoint.mjs";
import {teacherHomeChoices,selectTeacherHomeChoice} from "./teacherHomeChoice.mjs";

const TeacherProfilePicker=lazy(()=>import("./TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));

/** Start speaking with the selected teacher, with teacher selection as an optional action. */
export type TeacherHomeLesson={href:string;title:string;review:boolean};
export function CurrentTeacherCard({next=null,mission,learnHubHint,hubActions}:{next?:TeacherHomeLesson|null;mission?:ReactNode;learnHubHint?:string;hubActions?:(href:string,state:unknown)=>ReactNode}={}){
 const {t}=useTranslation("teacher");
 const ready=useClientReady();
 const location=useLocation(),navigate=useNavigate();
 const openTeacherPicker=Boolean((location.state as {openTeacherPicker?:boolean}|null)?.openTeacherPicker);
 const [picker,setPicker]=useState(openTeacherPicker);
 useEffect(()=>{if(openTeacherPicker)setPicker(true)},[location.key,openTeacherPicker]);
 const conversationMode=useTeacherStore(s=>s.conversationMode);
 const closePicker=()=>{setPicker(false);if(openTeacherPicker){const state={...location.state};delete state.openTeacherPicker;navigate(location.pathname+location.search+location.hash,{replace:true,state:Object.keys(state).length?state:null})}};
 const [scene,setScene]=useState("hotel_checkin");
 useEffect(()=>{const sync=()=>{try{setScene(localStorage.getItem("crew_teacher_scenario")||"hotel_checkin")}catch{/* Optional preference; keep the default when storage is unavailable. */}};sync();window.addEventListener("crew-teacher-scene-changed",sync);return()=>window.removeEventListener("crew-teacher-scene-changed",sync)},[]);
 const startPath="/teacher/live"+(ready&&conversationMode==="scenario"?"?mission="+encodeURIComponent(scene):"");
 const selectedProfile=useTeacherStore(s=>s.teacherProfile);
 const teacher=getTeacherProfile(ready?selectedProfile:"emma");
 const targetLanguage=useTeacherStore(s=>s.targetLanguage),nativeLanguage=useTeacherStore(s=>s.nativeLanguage),teachingMode=useTeacherStore(s=>s.teachingMode);
 const {account,loading,failed}=useAssessmentAccount();
 const [choicesOpen,setChoicesOpen]=useState(false);
 const [selection,setSelection]=useState<{key:string;id:string}|null>(null);
 // No transcript is displayed here. Only a current, server-confirmed owner
 // with the matching ordinary-call scope may see the resume recommendation.
 let resume=false;
 if(ready&&!loading&&!failed&&account?.enabled&&(account.user?.id??null)===getAssessmentMemberId()){
  try{
   const scope=checkpointScope({pageKey:"teacher",manualSpeaking:true,recoveryCaptionScope:JSON.stringify([teacher.id,targetLanguage,"",null,null,"",undefined]),promptMode:teachingMode,nativeLanguage,checkpointEpoch:()=>personalMemoryEnabled()?String(getPersonalMemoryEpoch()):null});
   const saved=readCheckpoint(sessionStorage,scope);
   resume=Boolean(saved&&saved.owner===(account.user?.id??null));
  }catch{/* Optional tab storage must not block practice. */}
 }
 const choices=teacherHomeChoices(learnHubHint!==undefined?null:next,startPath,resume);
 const choiceKey=JSON.stringify([teacher.id,targetLanguage,nativeLanguage,teachingMode,account?.user?.id??null,choices.map(choice=>[choice.id,choice.href])]);
 const selected=selectTeacherHomeChoice(choices,selection?.key===choiceKey?selection.id:null);
 const avatarBridgeState=ready&&/^\/learn\/?$/.test(location.pathname)&&selected.id==="conversation"&&selected.href==="/teacher/live"?{learnAvatarBridge:teacher.id}:undefined;
 const label=(choice:typeof selected)=>choice.id==="resume"?t("practiceEntry.continueTitle"):choice.id==="course"?t(next?.review?"course.liveReview":"course.liveContinue"):choice.id==="free"?t("tutor.modes.natural"):t("tutor.start",{name:teacher.name});

 const shortcutLabel=(choice:typeof selected)=>choice.id==="free"||choice.id==="conversation"&&choice.href==="/teacher/live"?t("learnStart.freeWithTeacher",{name:teacher.name}):label(choice);
 const extraChoices=mission?choices.filter(choice=>choice.id!==selected.id):[];
 if(learnHubHint!==undefined)return <section className="crew-learn-teacher-card crew-learn-hub-teacher crew-learn-hub-compact" aria-label={t("tutor.current")}>
  <div className="crew-learn-teacher-identity"><button type="button" className="learn-avatar-switch" aria-label={t("tutor.change")} title={t("tutor.change")} aria-haspopup="dialog" onClick={()=>setPicker(true)}><span className="crew-learn-teacher-portrait" aria-hidden="true"><TeacherAvatar profile={teacher} decorative/></span></button><span className="crew-learn-teacher-copy"><strong>{teacher.name}</strong><small>{t("board.teacher")}</small><span className="learn-language-help"><small>{learnHubHint}</small></span>{resume&&<span className="crew-learn-resume"><Icon name="history"/>{t("practiceEntry.continueTitle")}</span>}</span></div>
  <Link className="crew-learn-teacher-start" to={selected.href} state={avatarBridgeState}>{t("learnHub.openChat")}</Link>
  <div className="crew-learn-hub-links">{hubActions&&<div className="crew-learn-hub-actions">{hubActions(selected.href,avatarBridgeState)}</div>}</div>
  {picker&&<Suspense fallback={<p role="status" className="meta">{t("common:loading")}</p>}><TeacherProfilePicker onClose={closePicker}/></Suspense>}
 </section>;
 return <><section className="crew-learn-teacher-card" data-mission={mission?true:undefined} aria-label={t("tutor.current")}>
  <div className="crew-learn-teacher-intro">
  <div className="crew-learn-teacher-identity">
   <span className="crew-learn-teacher-portrait" aria-hidden="true">
    <TeacherAvatar profile={teacher} decorative/>
   </span>
   <span className="crew-learn-teacher-copy">
    <strong>{teacher.name}</strong>
    <small>{t("hub.profile."+teacher.id)}</small>
   </span>
   <button type="button" className="crew-learn-teacher-pick" aria-haspopup="dialog" onClick={()=>setPicker(true)}>
    {t("tutor.change")}
   </button>
  </div>
  {!mission&&selected.id==="course"&&next&&<p className="crew-learn-teacher-lesson"><strong>{t(next.review?"course.review":"course.nextLesson")}</strong> · {next.title}</p>}
  <Link className="crew-learn-teacher-start" to={selected.href} state={avatarBridgeState}>
   <Icon name="mic"/><span className="crew-learn-teacher-start-copy"><span>{mission?shortcutLabel(selected):label(selected)}</span>{mission&&selected.id==="course"&&next&&<small>{next.title}</small>}</span>
  </Link>
  </div>
  {extraChoices.map(choice=><Link key={choice.id} className="crew-learn-mission-shortcut" to={choice.href} state={ready&&/^\/learn\/?$/.test(location.pathname)&&choice.id==="conversation"&&choice.href==="/teacher/live"?{learnAvatarBridge:teacher.id}:undefined}>
   <Icon name={choice.id==="course"?"book-open":"mic"}/> {shortcutLabel(choice)} {choice.id==="course"&&next&&<small>{next.title}</small>} <Arrow/>
  </Link>)}
  {!mission&&choices.length>1&&<button type="button" className="crew-learn-teacher-mode" aria-haspopup="dialog" aria-expanded={choicesOpen} onClick={()=>setChoicesOpen(true)}>{t("practice.choose")}</button>}
  {!mission&&choicesOpen&&<QuickDialog title={t("practice.choose")} onClose={()=>setChoicesOpen(false)}>
   <div className="crew-learn-teacher-choices">{choices.map(choice=><button type="button" className="btn secondary" key={choice.id} aria-pressed={selected.id===choice.id} onClick={()=>{setSelection({key:choiceKey,id:choice.id});setChoicesOpen(false)}}>{label(choice)}{choice.id==="course"&&next&&<small>{next.title}</small>}</button>)}</div>
  </QuickDialog>}
  {picker&&<Suspense fallback={<p role="status" className="meta">{t("common:loading")}</p>}><TeacherProfilePicker onClose={closePicker}/></Suspense>}
 </section>{mission}</>;
}
