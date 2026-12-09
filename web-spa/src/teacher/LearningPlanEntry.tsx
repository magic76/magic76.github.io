import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {Icon} from "../components/Icon";
import {isEnglishPlacement} from "./coursePlacement";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {personalMemoryEnabled} from "./studentMemory";
import {useAssessmentAccount} from "./useAssessmentAccount";
export function LearningPlanEntry(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 return ready&&isEnglishPlacement(language)?<PlanEntry/>:null;
}
function PlanEntry(){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const {account}=useAssessmentAccount();
 const result=account?.user?loadEnglishAssessment(personalMemoryEnabled()):null;
 return <Link className="crew-section-card crew-learn-tool" style={{minHeight:64}} to="/learn/plan">
  <span className="crew-section-card-icon">{result?<strong>{result.level}</strong>:<Icon name="chart"/>}</span>
  <span className="crew-section-card-copy"><strong>{t("planTitle")}</strong><small>{result?.focus.length? t("practiceNext")+" "+result.focus.map(f=>t(f==="listening"?"listeningSkill":f)).join(" · "):result?t("reportTitle"):t("planStart")}</small></span>
  <span aria-hidden="true">›</span>
 </Link>;
}
