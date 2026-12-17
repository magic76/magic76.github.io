import {Link} from "react-router-dom";
import {lazy,Suspense,useState} from "react";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {learningRouteAvailable} from "../teacher/learningLanguages";
import {LearningPlanEntry} from "../teacher/LearningPlanEntry";
import {LearnHubExtras} from "./LearnHubExtras";
import {LearnStartCard} from "./LearnStartCard";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {localizedNativeName} from "../teacher/teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {SectionFrame} from "./SectionFrame";
import {Icon,type IconName} from "../components/Icon";

const PictureTeachingPicker=lazy(()=>import("../teacher/PictureTeachingPicker").then(m=>({default:m.PictureTeachingPicker})));
const FocusPractice=lazy(()=>import("../teacher/FocusPractice").then(m=>({default:m.FocusPractice})));
const LearningFocusCard=lazy(()=>import("../teacher/LearningFocusCard").then(m=>({default:m.LearningFocusCard})));
const LearningSnapshot=lazy(()=>import("../teacher/LearningSnapshot").then(m=>({default:m.LearningSnapshot})));

export function LearnSectionPage(){
 const [progressOpen,setProgressOpen]=useState(false);
 const [focusOpen,setFocusOpen]=useState(false);
 const [pictureOpen,setPictureOpen]=useState(false);
 const {t,i18n}=useTranslation("home");
 const {t:tTeacher}=useTranslation("teacher");
 const clientReady=useClientReady();
 const targetLanguage=useTeacherStore(s=>s.targetLanguage);
 const nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const teachingMode=useTeacherStore(s=>s.teachingMode);
 // Keep the hydration render aligned with the SSG default preferences.
 const shownTarget=clientReady?targetLanguage:"英文",shownNative=clientReady?nativeLanguage:"zh-TW";
 const uiLanguage=i18n.resolvedLanguage||i18n.language;
 const focusTitle=uiLanguage==="zh-CN"?"每日专注练习":uiLanguage.startsWith("zh")?"每日專注練習":uiLanguage.startsWith("ja")?"今日の集中練習":"Daily focus practice";
 const focusHint=uiLanguage==="zh-CN"?"约 5 分钟 · 听力、选择、组句、配对":uiLanguage.startsWith("zh")?"約 5 分鐘 · 聽力、選擇、組句、配對":uiLanguage.startsWith("ja")?"約5分 · 聞く・選ぶ・組み立てる・組み合わせる":"About 5 min · Listen, choose, build, match";
 const shownTargetName=t("friends:languages."+shownTarget,{defaultValue:friendSpokenLanguage(shownTarget)});
 const shownNativeName=localizedNativeName(shownNative,uiLanguage);
 const shownHint=t("teacher:languageHint."+(clientReady&&teachingMode==="immersion"?"immersion":"switchHelp"),{native:shownNativeName,target:shownTargetName});
 const learnTools=[
  {to:"/teacher/vocabulary",icon:"cards" as IconName,title:tTeacher("hub.words"),desc:tTeacher("hub.wordsDesc")},
  {to:"/teacher/textbook",icon:"book" as IconName,title:tTeacher("learn.textbook"),desc:tTeacher("learn.textbookDesc")}
 ];
 return <SectionFrame section="learn">
  <header className="crew-section-heading crew-learn-heading">
   <div className="crew-learn-heading-row"><div className="crew-learn-heading-copy"><h1>{tTeacher("learn.title")}</h1></div><button type="button" className="btn secondary small crew-learn-progress-trigger" aria-haspopup="dialog" aria-expanded={progressOpen} onClick={()=>setProgressOpen(true)}>{tTeacher("my.kicker")}</button></div>
   <RolePreferenceSummary role="teacher"/>
  </header>
  {shownTarget==="英文"&&<button type="button" className="crew-section-card crew-learn-tool" aria-haspopup="dialog" onClick={()=>setFocusOpen(true)}><span className="crew-section-card-icon"><Icon name="book-open"/></span><span className="crew-section-card-copy"><strong>{focusTitle}</strong><small>{focusHint}</small></span></button>}
  {focusOpen&&shownTarget==="英文"&&<QuickDialog title={focusTitle} onClose={()=>setFocusOpen(false)}><Suspense fallback={<p className="meta" role="status">{t("common:loading")}</p>}><FocusPractice locale={uiLanguage}/></Suspense></QuickDialog>}
  {shownTarget==="英文"&&<button type="button" className="crew-section-card crew-learn-tool" aria-haspopup="dialog" onClick={()=>setPictureOpen(true)}><span className="crew-section-card-icon"><Icon name="book-open"/></span><span className="crew-section-card-copy"><strong>{uiLanguage==="zh-CN"?"情境教学":uiLanguage.startsWith("zh")?"情境教學":"Picture conversation"}</strong><small>{uiLanguage==="zh-CN"?"看着照片，和老师自由讨论":uiLanguage.startsWith("zh")?"看著照片，和老師自由討論":"Explore a picture with your teacher"}</small></span></button>}
  {pictureOpen&&<QuickDialog title={uiLanguage==="zh-CN"?"选择照片":uiLanguage.startsWith("zh")?"選擇照片":"Choose a picture"} onClose={()=>setPictureOpen(false)}><Suspense fallback={<p role="status">{t("common:loading")}</p>}><PictureTeachingPicker locale={uiLanguage}/></Suspense></QuickDialog>}
  <LearningPlanEntry withTeacher afterTeacher={banner=><>
   <p className="meta crew-learn-native-help" role="note">{shownHint}</p>
   {shownTarget==="英文"&&<Link className="btn secondary" to="/teacher/live?scene=Bedroom">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{flex:"0 0 24px"}}><path d="M3 18V6m18 12v-7a2 2 0 0 0-2-2H10v6M3 15h18M3 18v2m18-2v2"/><rect x="5" y="9" width="5" height="6" rx="1"/></svg>{uiLanguage==="zh-TW"?"3D 臥室 · 用英文控制房間":uiLanguage==="zh-CN"?"3D 卧室 · 用英语控制房间":"3D Bedroom · Speak English"}
   </Link>}
   <details className="crew-learn-more crew-learn-all">
    <summary><span className="crew-learn-all-label"><Icon name="book-open"/>{tTeacher("learnStart.all")}</span><span className="crew-learn-all-status" aria-hidden="true"><span>{tTeacher("learnStart.expand")}</span><span>{tTeacher("learnStart.collapse")}</span></span></summary>
    <div className="crew-learn-tool-grid-host">{banner}<LearnHubExtras tools={learnTools.filter(tool=>learningRouteAvailable(tool.to,shownTarget))}/></div>
   </details>
  </>} renderMission={continuation=><LearnStartCard target={shownTarget} continuation={continuation}/>}/>
  {progressOpen&&<QuickDialog title={tTeacher("my.kicker")} onClose={()=>setProgressOpen(false)}>
   <div className="crew-learn-progress-content">
    <Suspense fallback={<p className="meta" role="status">{t("common:loading")}</p>}>
     <LearningFocusCard/>
     <LearningSnapshot compact/>
    </Suspense>
   </div>
  </QuickDialog>}
 </SectionFrame>;
}
export default LearnSectionPage;
