import {lazy,Suspense,useState} from "react";
import {useTranslation} from "react-i18next";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {learningRouteAvailable} from "../teacher/learningLanguages";
import {CurrentTeacherCard} from "../teacher/CurrentTeacherCard";
import {LearnHubExtras} from "./LearnHubExtras";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {localizedNativeName} from "../teacher/teacherLocale";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {SectionFrame} from "./SectionFrame";
import type {IconName} from "../components/Icon";

const LearningFocusCard=lazy(()=>import("../teacher/LearningFocusCard").then(m=>({default:m.LearningFocusCard})));
const LearningSnapshot=lazy(()=>import("../teacher/LearningSnapshot").then(m=>({default:m.LearningSnapshot})));

export function LearnSectionPage(){
 const [progressOpen,setProgressOpen]=useState(false);
 const {t,i18n}=useTranslation("home");
 const {t:tTeacher}=useTranslation("teacher");
 const clientReady=useClientReady();
 const targetLanguage=useTeacherStore(s=>s.targetLanguage);
 const nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const teachingMode=useTeacherStore(s=>s.teachingMode);
 // Keep the hydration render aligned with the SSG default preferences.
 const shownTarget=clientReady?targetLanguage:"英文",shownNative=clientReady?nativeLanguage:"zh-TW";
 const uiLanguage=i18n.resolvedLanguage||i18n.language;
 const shownTargetName=t("friends:languages."+shownTarget,{defaultValue:friendSpokenLanguage(shownTarget)});
 const shownNativeName=localizedNativeName(shownNative,uiLanguage);
 const shownHint=t("teacher:languageHint."+(clientReady&&teachingMode==="immersion"?"immersion":"switchHelp"),{native:shownNativeName,target:shownTargetName});
 const en=i18n.language!=="zh-TW";
 const learnTools=[
  {to:"/teacher/vocabulary",icon:"cards" as IconName,title:uiLanguage.startsWith("ja")?"単語・フレーズ":en?"Words & phrases":"單字與片語",desc:uiLanguage.startsWith("ja")?"単語・実用表現・使い分け":en?"Words, phrases and usage":"詞彙、片語與易混淆詞"},
  {to:"/teacher/pronunciation",icon:"mic" as IconName,title:tTeacher("learn.pronunciation"),desc:tTeacher("learn.pronunciationDesc")},
  {to:"/teacher/textbook",icon:"book" as IconName,title:tTeacher("learn.textbook"),desc:tTeacher("learn.textbookDesc")}
 ];
 return <SectionFrame section="learn">
  <header className="crew-section-heading crew-learn-heading">
   <div className="crew-learn-heading-copy"><h1>{tTeacher("learn.title")}</h1></div>
   <RolePreferenceSummary role="teacher"/>
  </header>
  {clientReady&&<div className="actions" role="group" aria-label={uiLanguage.startsWith("zh")?"學習語言":uiLanguage.startsWith("ja")?"学習言語":"Learning language"}>
   {["英文","日文"].map(language=><button key={language} type="button" className={"btn small "+(shownTarget===language?"primary":"secondary")} aria-pressed={shownTarget===language} onClick={()=>useTeacherStore.getState().setTargetLanguage(language)}>{t("friends:languages."+language,{defaultValue:friendSpokenLanguage(language)})}</button>)}
  </div>}
  <CurrentTeacherCard/>
  <p className="meta crew-learn-native-help" role="note">{shownHint}</p>
  <div className="crew-learn-tool-grid-host"><LearnHubExtras tools={learnTools.filter(tool=>learningRouteAvailable(tool.to,shownTarget))}/></div>
  <details className="crew-learn-progress-details" onToggle={event=>setProgressOpen(event.currentTarget.open)}>
   <summary>{tTeacher("my.kicker")}</summary>
   {progressOpen&&<div className="crew-learn-progress-content">
    <Suspense fallback={<p className="meta" role="status">{t("common:loading")}</p>}>
     <LearningFocusCard/>
     <LearningSnapshot compact/>
    </Suspense>
   </div>}
  </details>
 </SectionFrame>;
}
export default LearnSectionPage;
