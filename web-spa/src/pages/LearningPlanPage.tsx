import {lazy,Suspense} from "react";
import {Link,useSearchParams,Navigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {isEnglishPlacement} from "../teacher/coursePlacementContext";
import {CoursePlacementCard} from "../teacher/CoursePlacementCard";
import "./crewSections.css";
import "./learningPlan.css";
const EnglishLevelCheckPage=lazy(()=>import("../teacher/EnglishLevelCheckPage").then(m=>({default:m.EnglishLevelCheckPage})));
export default function LearningPlanPage(){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage),[params]=useSearchParams();
 const selfCheck=params.get("view")==="self-check";
 if(!ready)return <p role="status">{t("loading")}</p>;
 if(!isEnglishPlacement(language))return <Navigate to="/learn" replace/>;
 return <div className="crew-section-hub crew-section-learn crew-learning-plan-page" style={{maxWidth:640}}>
  <nav className="learn-assessment-tabs" aria-label={t("title")}><Link className={"btn small "+(!selfCheck?"primary":"secondary")} aria-current={!selfCheck?"page":undefined} to="/learn/plan">{t("planTitle")}</Link><Link className={"btn small "+(selfCheck?"primary":"secondary")} aria-current={selfCheck?"page":undefined} to="/learn/plan?view=self-check">{t("reportTitle")}</Link></nav>
  {selfCheck?<Suspense fallback={<p role="status">{t("loading")}</p>}><EnglishLevelCheckPage/></Suspense>:<CoursePlacementCard/>}
 </div>;
}
