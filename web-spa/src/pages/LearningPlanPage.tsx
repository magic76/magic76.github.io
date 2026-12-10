import {Link,Navigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {isEnglishPlacement} from "../teacher/coursePlacement";
import {CoursePlacementCard} from "../teacher/CoursePlacementCard";
import "./crewSections.css";
import "./learningPlan.css";
export default function LearningPlanPage(){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 if(!ready)return <p role="status">{t("loading")}</p>;
 if(!isEnglishPlacement(language))return <Navigate to="/learn" replace/>;
 return <div className="crew-section-hub crew-section-learn crew-learning-plan-page" style={{maxWidth:640}}>
  <header className="crew-section-heading"><Link to="/learn" className="btn secondary small">{t("back")}</Link><h1>{t("planTitle")}</h1></header>
  <CoursePlacementCard/>
 </div>;
}
